use std::net::IpAddr;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::extract::State as AxumState;
use axum::response::{Html, IntoResponse};
use axum::routing::get;
use axum::Router;
use futures_util::{SinkExt, StreamExt};
use qrcode::render::svg;
use qrcode::QrCode;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};
use tokio::net::TcpListener;
use tokio::sync::broadcast;

use crate::brackets::BracketStore;
use crate::history::{HistoryStore, MatchHistoryRecord};
use crate::rules::{Competitor, JudgeActionKind, MatchEngine, MatchSnapshot};

const JUDGE_MOBILE_HTML: &str = include_str!("judge_mobile.html");
const PREFERRED_PORTS: [u16; 6] = [8765, 8766, 8767, 8768, 8769, 8770];

pub fn current_epoch_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JudgeConnectionSlot {
    pub judge_id: u8,
    pub connected: bool,
    pub ever_connected: bool,
    pub client_id: Option<String>,
    pub last_seen_ms: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NetworkInfo {
    pub port: u16,
    pub active_ip: String,
    pub available_ips: Vec<String>,
    pub url: String,
    pub qr_svg: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum PublicDisplayMode {
    Preparing,
    Match,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActiveBracketLink {
    pub tournament_id: String,
    pub bracket_id: String,
    pub bracket_match_id: String,
    pub tournament_name: String,
    pub bracket_name: String,
    pub round_label: String,
    pub blue_competitor_id: String,
    pub red_competitor_id: String,
    pub advanced: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LiveStatePayload {
    pub match_state: Option<MatchSnapshot>,
    pub judges: Vec<JudgeConnectionSlot>,
    pub all_judges_connected: bool,
    pub disconnected_during_match: Vec<u8>,
    pub public_display_mode: PublicDisplayMode,
    pub active_bracket_link: Option<ActiveBracketLink>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "type", rename_all = "snake_case")]
enum ServerWsMessage {
    State {
        #[serde(rename = "match")]
        match_state: Option<MatchSnapshot>,
        judges: Vec<JudgeConnectionSlot>,
    },
    Claimed {
        #[serde(rename = "judgeId")]
        judge_id: u8,
    },
    ClaimError {
        message: String,
    },
    ActionAck {
        competitor: Competitor,
        action: JudgeActionKind,
        outcome: crate::rules::ActionOutcome,
    },
}

#[derive(Debug, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
enum ClientWsMessage {
    Hello {
        #[allow(dead_code)]
        #[serde(rename = "clientId")]
        client_id: String,
    },
    Ping {
        #[allow(dead_code)]
        #[serde(rename = "clientId")]
        client_id: String,
    },
    Claim {
        #[serde(rename = "judgeId")]
        judge_id: u8,
        #[serde(rename = "clientId")]
        client_id: String,
    },
    Release {
        #[serde(rename = "judgeId")]
        judge_id: u8,
        #[serde(rename = "clientId")]
        client_id: String,
    },
    Action {
        #[serde(rename = "judgeId")]
        judge_id: u8,
        #[serde(rename = "clientId")]
        client_id: String,
        competitor: Competitor,
        action: JudgeActionKind,
    },
}

pub struct SharedCore {
    pub match_engine: Mutex<Option<MatchEngine>>,
    pub active_match_id: Mutex<Option<String>>,
    pub active_bracket_link: Mutex<Option<ActiveBracketLink>>,
    pub history: Mutex<HistoryStore>,
    pub brackets: Mutex<BracketStore>,
    pub connections: Mutex<Vec<JudgeConnectionSlot>>,
    pub network: Mutex<NetworkInfo>,
    pub public_display_mode: Mutex<PublicDisplayMode>,
    pub ws_tx: broadcast::Sender<String>,
    pub app_handle: AppHandle,
}

impl SharedCore {
    pub fn new(
        app_handle: AppHandle,
        port: u16,
        history_path: std::path::PathBuf,
        templates_path: std::path::PathBuf,
        tournaments_path: std::path::PathBuf,
    ) -> Self {
        let (ws_tx, _) = broadcast::channel(64);
        let connections = (1..=4)
            .map(|id| JudgeConnectionSlot {
                judge_id: id,
                connected: false,
                ever_connected: false,
                client_id: None,
                last_seen_ms: 0,
            })
            .collect();

        let (active_ip, available_ips) = detect_local_ipv4s();
        let url = format!("http://{active_ip}:{port}");
        let qr_svg = build_qr_svg(&url);
        let now = current_epoch_ms();

        Self {
            match_engine: Mutex::new(None),
            active_match_id: Mutex::new(None),
            active_bracket_link: Mutex::new(None),
            history: Mutex::new(HistoryStore::load(history_path)),
            brackets: Mutex::new(BracketStore::load(templates_path, tournaments_path, now)),
            connections: Mutex::new(connections),
            network: Mutex::new(NetworkInfo {
                port,
                active_ip,
                available_ips,
                url,
                qr_svg,
            }),
            public_display_mode: Mutex::new(PublicDisplayMode::Preparing),
            ws_tx,
            app_handle,
        }
    }

    pub fn set_active_bracket_link(&self, link: Option<ActiveBracketLink>) {
        if let Ok(mut guard) = self.active_bracket_link.lock() {
            *guard = link;
        }
    }

    pub fn set_new_match_id(&self) -> String {
        let id = format!("match-{}", current_epoch_ms());
        if let Ok(mut guard) = self.active_match_id.lock() {
            *guard = Some(id.clone());
        }
        id
    }

    pub fn record_finished_match(&self, snap: &MatchSnapshot) {
        if snap.status != crate::rules::MatchStatus::Finished {
            return;
        }
        let now = current_epoch_ms();
        let match_id = self
            .active_match_id
            .lock()
            .ok()
            .and_then(|g| g.clone())
            .unwrap_or_else(|| format!("match-{now}"));
        let rec = MatchHistoryRecord::from_snapshot(match_id, now, snap);
        if let Ok(mut store) = self.history.lock() {
            let _ = store.upsert(rec);
        }

        // Si esta pelea proviene de una llave y hay un ganador definitivo (Azul o Rojo),
        // avanzar automáticamente en el árbol de llaves y persistir en disco.
        let winner_decision = match snap.final_winner {
            Some(crate::rules::Decision::Blue) => Some(crate::rules::Decision::Blue),
            Some(crate::rules::Decision::Red) => Some(crate::rules::Decision::Red),
            _ => None, // En empate se espera el round de desempate antes de avanzar
        };

        if let Some(decision) = winner_decision {
            let link_opt = self
                .active_bracket_link
                .lock()
                .ok()
                .and_then(|g| g.clone());

            if let Some(mut link) = link_opt {
                if !link.advanced {
                    let winner_id = match decision {
                        crate::rules::Decision::Blue => link.blue_competitor_id.clone(),
                        crate::rules::Decision::Red => link.red_competitor_id.clone(),
                        crate::rules::Decision::Draw => return,
                    };
                    let score_summary = match snap.end_reason {
                        Some(crate::rules::EndReason::Disqualification) => "DQ".to_string(),
                        Some(crate::rules::EndReason::Knockout) => "KO".to_string(),
                        Some(crate::rules::EndReason::Abandonment) => "Abandono".to_string(),
                        _ => {
                            if snap.is_tiebreaker {
                                format!("{}-{} (Desemp.)", snap.blue_votes, snap.red_votes)
                            } else {
                                format!("{}-{}", snap.blue_votes, snap.red_votes)
                            }
                        }
                    };

                    let updated_tournament = self.brackets.lock().ok().and_then(|mut store| {
                        let tourn = store.get_tournament_mut(&link.tournament_id).ok()?;
                        let bracket = tourn
                            .brackets
                            .iter_mut()
                            .find(|b| b.id == link.bracket_id)?;
                        bracket
                            .record_match_result(
                                &link.bracket_match_id,
                                &winner_id,
                                score_summary,
                                false,
                            )
                            .ok()?;
                        tourn.updated_at_ms = now;
                        let cloned = tourn.clone();
                        let _ = store.save_all_tournaments();
                        Some(cloned)
                    });

                    if let Some(tourn) = updated_tournament {
                        link.advanced = true;
                        self.set_active_bracket_link(Some(link));
                        let _ = self.app_handle.emit("tournament_updated", &tourn);
                    }
                }
            }
        }
    }

    pub fn set_public_display_mode(&self, mode: PublicDisplayMode) {
        if let Ok(mut guard) = self.public_display_mode.lock() {
            *guard = mode;
        }
    }

    pub fn build_live_payload(&self) -> LiveStatePayload {
        let now = current_epoch_ms();
        let match_state = self
            .match_engine
            .lock()
            .ok()
            .and_then(|g| g.as_ref().map(|e| e.snapshot(now)));

        let expected_judges = match_state
            .as_ref()
            .map(|m| m.config.judge_count)
            .unwrap_or(4);

        let all_slots = self
            .connections
            .lock()
            .map(|g| g.clone())
            .unwrap_or_default();

        let relevant_slots: Vec<JudgeConnectionSlot> = all_slots
            .into_iter()
            .filter(|s| s.judge_id <= expected_judges)
            .collect();

        let all_judges_connected = relevant_slots.len() == expected_judges as usize
            && relevant_slots.iter().all(|s| s.connected);

        let is_live_round = match_state.as_ref().is_some_and(|m| {
            matches!(
                m.status,
                crate::rules::MatchStatus::Running | crate::rules::MatchStatus::Paused
            )
        });

        let disconnected_during_match = if is_live_round {
            relevant_slots
                .iter()
                .filter(|s| !s.connected && s.ever_connected)
                .map(|s| s.judge_id)
                .collect()
        } else {
            Vec::new()
        };

        let public_display_mode = self
            .public_display_mode
            .lock()
            .map(|g| *g)
            .unwrap_or(PublicDisplayMode::Preparing);

        let active_bracket_link = self
            .active_bracket_link
            .lock()
            .ok()
            .and_then(|g| g.clone());

        LiveStatePayload {
            match_state,
            judges: relevant_slots,
            all_judges_connected,
            disconnected_during_match,
            public_display_mode,
            active_bracket_link,
        }
    }

    pub fn broadcast_state(&self) {
        let payload = self.build_live_payload();
        let _ = self.app_handle.emit("state_updated", &payload);

        let ws_msg = ServerWsMessage::State {
            match_state: payload.match_state,
            judges: payload.judges,
        };
        if let Ok(json) = serde_json::to_string(&ws_msg) {
            let _ = self.ws_tx.send(json);
        }
    }

    pub fn set_active_ip(&self, ip: String) -> Result<NetworkInfo, String> {
        let mut net = self
            .network
            .lock()
            .map_err(|_| "Error interno de red".to_string())?;
        if !net.available_ips.contains(&ip) {
            return Err("La dirección IP seleccionada no está disponible.".into());
        }
        net.active_ip = ip;
        net.url = format!("http://{}:{}", net.active_ip, net.port);
        net.qr_svg = build_qr_svg(&net.url);
        Ok(net.clone())
    }

    pub fn refresh_network_info(&self) -> Result<NetworkInfo, String> {
        let mut net = self
            .network
            .lock()
            .map_err(|_| "Error interno de red".to_string())?;
        let (default_ip, available_ips) = detect_local_ipv4s();
        if !available_ips.contains(&net.active_ip) {
            net.active_ip = default_ip;
        }
        net.available_ips = available_ips;
        net.url = format!("http://{}:{}", net.active_ip, net.port);
        net.qr_svg = build_qr_svg(&net.url);
        Ok(net.clone())
    }

    pub fn get_network_info(&self) -> Result<NetworkInfo, String> {
        self.network
            .lock()
            .map(|n| n.clone())
            .map_err(|_| "Error interno de red".to_string())
    }
}

pub fn build_qr_svg(content: &str) -> String {
    match QrCode::new(content.as_bytes()) {
        Ok(code) => code
            .render::<svg::Color>()
            .min_dimensions(220, 220)
            .quiet_zone(true)
            .dark_color(svg::Color("#060911"))
            .light_color(svg::Color("#FFFFFF"))
            .build(),
        Err(_) => String::new(),
    }
}

fn ip_priority(ip: &str) -> u8 {
    if ip.starts_with("192.168.") {
        0
    } else if ip.starts_with("10.") {
        1
    } else if ip.starts_with("172.") {
        2
    } else {
        3
    }
}

pub fn detect_local_ipv4s() -> (String, Vec<String>) {
    let mut ips: Vec<String> = Vec::new();

    if let Ok(primary) = local_ip_address::local_ip() {
        if let IpAddr::V4(v4) = primary {
            if !v4.is_loopback() && !v4.is_link_local() {
                ips.push(v4.to_string());
            }
        }
    }

    if let Ok(ifaces) = local_ip_address::list_afinet_netifas() {
        for (_name, addr) in ifaces {
            if let IpAddr::V4(v4) = addr {
                if !v4.is_loopback() && !v4.is_link_local() {
                    let s = v4.to_string();
                    if !ips.contains(&s) {
                        ips.push(s);
                    }
                }
            }
        }
    }

    ips.sort_by_key(|ip| (ip_priority(ip), ip.clone()));

    if ips.is_empty() {
        ips.push("127.0.0.1".to_string());
    }

    let primary = ips[0].clone();
    (primary, ips)
}

pub async fn bind_local_listener() -> (TcpListener, u16) {
    for port in PREFERRED_PORTS {
        if let Ok(listener) = TcpListener::bind(("0.0.0.0", port)).await {
            return (listener, port);
        }
    }
    let listener = TcpListener::bind(("0.0.0.0", 0))
        .await
        .expect("No se pudo abrir un puerto local para los celulares");
    let port = listener
        .local_addr()
        .map(|a| a.port())
        .unwrap_or(8765);
    (listener, port)
}

pub async fn run_http_server(listener: TcpListener, core: Arc<SharedCore>) {
    let app = Router::new()
        .route("/", get(serve_judge_html))
        .route("/ws", get(ws_handler))
        .with_state(core);

    let _ = axum::serve(listener, app).await;
}

/// Bucle autoritativo del reloj de combate en Rust (precisión de ~100ms).
/// Evita desfases al pausar/reanudar y dispara el evento `match_horn` al llegar a 00:00.
pub async fn run_clock_loop(core: Arc<SharedCore>) {
    let mut ticker = tokio::time::interval(Duration::from_millis(100));
    let mut last_tick = Instant::now();

    loop {
        ticker.tick().await;
        let now_instant = Instant::now();
        let elapsed_ms = now_instant.duration_since(last_tick).as_millis() as u64;
        last_tick = now_instant;

        let (changed, finished_snap) = {
            if let Ok(mut guard) = core.match_engine.lock() {
                if let Some(engine) = guard.as_mut() {
                    if engine.is_running() {
                        let (ch, fin) = engine.advance_clock(elapsed_ms);
                        let snap = if fin {
                            Some(engine.snapshot(current_epoch_ms()))
                        } else {
                            None
                        };
                        (ch, snap)
                    } else {
                        (false, None)
                    }
                } else {
                    (false, None)
                }
            } else {
                (false, None)
            }
        };

        if let Some(ref snap) = finished_snap {
            core.record_finished_match(snap);
        }
        if changed {
            core.broadcast_state();
        }
        if finished_snap.is_some() {
            let _ = core.app_handle.emit("match_horn", ());
        }
    }
}

async fn serve_judge_html() -> impl IntoResponse {
    Html(JUDGE_MOBILE_HTML)
}

async fn ws_handler(
    ws: WebSocketUpgrade,
    AxumState(core): AxumState<Arc<SharedCore>>,
) -> impl IntoResponse {
    ws.on_upgrade(move |socket| handle_socket(socket, core))
}

async fn handle_socket(socket: WebSocket, core: Arc<SharedCore>) {
    let (mut sender, mut receiver) = socket.split();
    let mut rx = core.ws_tx.subscribe();

    // Enviar estado inicial al conectarse
    {
        let payload = core.build_live_payload();
        let initial = ServerWsMessage::State {
            match_state: payload.match_state,
            judges: payload.judges,
        };
        if let Ok(json) = serde_json::to_string(&initial) {
            let _ = sender.send(Message::Text(json.into())).await;
        }
    }

    // Canal dedicado para respuestas directas a este cliente
    let (direct_tx, mut direct_rx) = tokio::sync::mpsc::unbounded_channel::<String>();

    let send_task = tokio::spawn(async move {
        loop {
            tokio::select! {
                Ok(broadcast_msg) = rx.recv() => {
                    if sender.send(Message::Text(broadcast_msg.into())).await.is_err() {
                        break;
                    }
                }
                Some(direct_msg) = direct_rx.recv() => {
                    if sender.send(Message::Text(direct_msg.into())).await.is_err() {
                        break;
                    }
                }
                else => break,
            }
        }
    });

    let mut bound_slot: Option<(u8, String)> = None;

    while let Some(Ok(msg)) = receiver.next().await {
        let text = match msg {
            Message::Text(t) => t.to_string(),
            Message::Close(_) => break,
            _ => continue,
        };

        let parsed: ClientWsMessage = match serde_json::from_str(&text) {
            Ok(v) => v,
            Err(_) => continue,
        };

        match parsed {
            ClientWsMessage::Hello { .. } | ClientWsMessage::Ping { .. } => {
                if let Some((judge_id, ref cid)) = bound_slot {
                    if let Ok(mut conns) = core.connections.lock() {
                        if let Some(slot) = conns.iter_mut().find(|s| s.judge_id == judge_id) {
                            if slot.client_id.as_deref() == Some(cid.as_str()) {
                                slot.last_seen_ms = current_epoch_ms();
                            }
                        }
                    }
                }
            }
            ClientWsMessage::Claim {
                judge_id,
                client_id,
            } => {
                let claim_result = {
                    let max_judges = core
                        .match_engine
                        .lock()
                        .ok()
                        .and_then(|g| g.as_ref().map(|e| e.snapshot(current_epoch_ms()).config.judge_count))
                        .unwrap_or(4);

                    if judge_id == 0 || judge_id > max_judges {
                        Err("Número de juez inválido para esta pelea.".to_string())
                    } else if let Ok(mut conns) = core.connections.lock() {
                        // Liberar puesto previo de este mismo cliente si cambio de silla
                        for s in conns.iter_mut() {
                            if s.client_id.as_deref() == Some(client_id.as_str())
                                && s.judge_id != judge_id
                            {
                                s.connected = false;
                                s.client_id = None;
                            }
                        }

                        if let Some(slot) = conns.iter_mut().find(|s| s.judge_id == judge_id) {
                            if slot.connected
                                && slot.client_id.as_deref() != Some(client_id.as_str())
                            {
                                Err(format!(
                                    "El puesto Juez {judge_id} ya está ocupado por otro celular."
                                ))
                            } else {
                                slot.connected = true;
                                slot.ever_connected = true;
                                slot.client_id = Some(client_id.clone());
                                slot.last_seen_ms = current_epoch_ms();
                                Ok(())
                            }
                        } else {
                            Err("Puesto no encontrado.".to_string())
                        }
                    } else {
                        Err("Error interno de conexión.".to_string())
                    }
                };

                match claim_result {
                    Ok(()) => {
                        bound_slot = Some((judge_id, client_id));
                        if let Ok(json) =
                            serde_json::to_string(&ServerWsMessage::Claimed { judge_id })
                        {
                            let _ = direct_tx.send(json);
                        }
                        core.broadcast_state();
                    }
                    Err(message) => {
                        if let Ok(json) =
                            serde_json::to_string(&ServerWsMessage::ClaimError { message })
                        {
                            let _ = direct_tx.send(json);
                        }
                    }
                }
            }
            ClientWsMessage::Release {
                judge_id,
                client_id,
            } => {
                if let Ok(mut conns) = core.connections.lock() {
                    if let Some(slot) = conns.iter_mut().find(|s| s.judge_id == judge_id) {
                        if slot.client_id.as_deref() == Some(client_id.as_str()) {
                            slot.connected = false;
                            slot.client_id = None;
                        }
                    }
                }
                bound_slot = None;
                core.broadcast_state();
            }
            ClientWsMessage::Action {
                judge_id,
                client_id,
                competitor,
                action,
            } => {
                // Validar que el cliente sea dueño de ese puesto
                let owns_slot = core.connections.lock().ok().is_some_and(|conns| {
                    conns.iter().any(|s| {
                        s.judge_id == judge_id
                            && s.connected
                            && s.client_id.as_deref() == Some(client_id.as_str())
                    })
                });

                if !owns_slot {
                    continue;
                }

                let outcome = {
                    let now = current_epoch_ms();
                    core.match_engine
                        .lock()
                        .ok()
                        .and_then(|mut guard| {
                            guard
                                .as_mut()
                                .and_then(|engine| {
                                    engine
                                        .apply_judge_action(judge_id, competitor, action, now)
                                        .ok()
                                })
                        })
                };

                if let Some(outcome) = outcome {
                    if let Ok(json) = serde_json::to_string(&ServerWsMessage::ActionAck {
                        competitor,
                        action,
                        outcome,
                    }) {
                        let _ = direct_tx.send(json);
                    }
                    core.broadcast_state();
                }
            }
        }
    }

    // Desconexión limpia: marcar slot como desconectado conservando ever_connected para alerta en vivo
    if let Some((judge_id, cid)) = bound_slot {
        if let Ok(mut conns) = core.connections.lock() {
            if let Some(slot) = conns.iter_mut().find(|s| s.judge_id == judge_id) {
                if slot.client_id.as_deref() == Some(cid.as_str()) {
                    slot.connected = false;
                }
            }
        }
        core.broadcast_state();
    }

    send_task.abort();
}
