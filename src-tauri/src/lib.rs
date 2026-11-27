pub mod history;
pub mod rules;
pub mod server;

use std::path::PathBuf;
use std::process::Command;
use std::sync::Arc;

use serde::Serialize;
use tauri::{
    window::Color, AppHandle, Emitter, Manager, PhysicalPosition, State, WebviewUrl,
    WebviewWindowBuilder, WindowEvent,
};

use crate::history::{write_csv_export, MatchHistoryRecord};
use crate::rules::{
    ActionOutcome, Competitor, EndReason, JudgeActionKind, MatchConfig, MatchEngine, MatchSnapshot,
    PenaltyKind,
};
use crate::server::{
    bind_local_listener, current_epoch_ms, run_clock_loop, run_http_server, LiveStatePayload,
    NetworkInfo, PublicDisplayMode, SharedCore,
};

struct ManagedCore(Arc<SharedCore>);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ActionResponse {
    outcome: ActionOutcome,
    snapshot: MatchSnapshot,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PublicWindowStatus {
    is_open: bool,
    is_fullscreen: bool,
    has_secondary_monitor: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ExportResult {
    file_path: String,
    record_count: usize,
}

fn emit_public_window_status(app: &AppHandle) {
    let status = compute_public_window_status(app);
    let _ = app.emit("public_window_status", &status);
}

fn compute_public_window_status(app: &AppHandle) -> PublicWindowStatus {
    let has_secondary_monitor = app
        .available_monitors()
        .map(|m| m.len() > 1)
        .unwrap_or(false);

    if let Some(win) = app.get_webview_window("public") {
        let is_fullscreen = win.is_fullscreen().unwrap_or(false);
        PublicWindowStatus {
            is_open: true,
            is_fullscreen,
            has_secondary_monitor,
        }
    } else {
        PublicWindowStatus {
            is_open: false,
            is_fullscreen: false,
            has_secondary_monitor,
        }
    }
}

#[tauri::command]
fn get_app_info() -> serde_json::Value {
    serde_json::json!({
        "name": "ITF Point System",
        "version": env!("CARGO_PKG_VERSION"),
        "stage": 6
    })
}

#[tauri::command]
fn get_public_window_status(app: AppHandle) -> PublicWindowStatus {
    compute_public_window_status(&app)
}

#[tauri::command]
async fn open_public_window(app: AppHandle) -> Result<PublicWindowStatus, String> {
    if let Some(existing) = app.get_webview_window("public") {
        let _ = existing.unminimize();
        let _ = existing.show();
        let _ = existing.set_focus();
        emit_public_window_status(&app);
        return Ok(compute_public_window_status(&app));
    }

    let main_monitor_name = app
        .get_webview_window("main")
        .and_then(|w| w.current_monitor().ok().flatten())
        .and_then(|m| m.name().cloned());

    let secondary_monitor = app.available_monitors().ok().and_then(|monitors| {
        if monitors.len() <= 1 {
            return None;
        }
        monitors
            .into_iter()
            .find(|m| m.name().cloned() != main_monitor_name)
    });

    let mut builder =
        WebviewWindowBuilder::new(&app, "public", WebviewUrl::App("index.html".into()))
            .title("ITF Point System — Pantalla del Público")
            .background_color(Color(6, 9, 17, 255))
            .inner_size(1200.0, 720.0)
            .min_inner_size(800.0, 520.0)
            .resizable(true);

    if secondary_monitor.is_none() {
        builder = builder.center();
    }

    let public_win = builder
        .build()
        .map_err(|e| format!("No se pudo abrir la ventana del público: {e}"))?;

    if let Some(monitor) = secondary_monitor {
        let pos = monitor.position();
        let _ = public_win.set_position(PhysicalPosition::new(pos.x, pos.y));
        let _ = public_win.set_fullscreen(true);
    }

    let app_for_close = app.clone();
    public_win.on_window_event(move |event| {
        if matches!(event, WindowEvent::Destroyed) {
            emit_public_window_status(&app_for_close);
        }
    });

    emit_public_window_status(&app);
    Ok(compute_public_window_status(&app))
}

#[tauri::command]
async fn toggle_public_fullscreen(app: AppHandle) -> Result<PublicWindowStatus, String> {
    let win = app
        .get_webview_window("public")
        .ok_or_else(|| "La ventana del público no está abierta.".to_string())?;
    let currently_fs = win.is_fullscreen().unwrap_or(false);
    win.set_fullscreen(!currently_fs)
        .map_err(|e| format!("No se pudo cambiar pantalla completa: {e}"))?;
    emit_public_window_status(&app);
    Ok(compute_public_window_status(&app))
}

#[tauri::command]
async fn close_public_window(app: AppHandle) -> Result<PublicWindowStatus, String> {
    if let Some(win) = app.get_webview_window("public") {
        let _ = win.close();
    }
    emit_public_window_status(&app);
    Ok(compute_public_window_status(&app))
}

#[tauri::command]
fn set_public_display_mode(
    mode: PublicDisplayMode,
    state: State<'_, ManagedCore>,
) -> LiveStatePayload {
    state.0.set_public_display_mode(mode);
    state.0.broadcast_state();
    state.0.build_live_payload()
}

#[tauri::command]
fn prepare_next_match(state: State<'_, ManagedCore>) -> LiveStatePayload {
    state.0.set_public_display_mode(PublicDisplayMode::Preparing);
    state.0.broadcast_state();
    state.0.build_live_payload()
}

#[tauri::command]
fn get_history(state: State<'_, ManagedCore>) -> Result<Vec<MatchHistoryRecord>, String> {
    let store = state
        .0
        .history
        .lock()
        .map_err(|_| "Error interno al leer historial".to_string())?;
    Ok(store.list())
}

#[tauri::command]
fn delete_history_record(
    id: String,
    state: State<'_, ManagedCore>,
) -> Result<Vec<MatchHistoryRecord>, String> {
    let mut store = state
        .0
        .history
        .lock()
        .map_err(|_| "Error interno al editar historial".to_string())?;
    store.delete_by_id(&id)?;
    Ok(store.list())
}

#[tauri::command]
fn clear_history(state: State<'_, ManagedCore>) -> Result<Vec<MatchHistoryRecord>, String> {
    let mut store = state
        .0
        .history
        .lock()
        .map_err(|_| "Error interno al limpiar historial".to_string())?;
    store.clear()?;
    Ok(store.list())
}

#[tauri::command]
fn export_history_csv(
    app: AppHandle,
    state: State<'_, ManagedCore>,
) -> Result<ExportResult, String> {
    let records = {
        let store = state
            .0
            .history
            .lock()
            .map_err(|_| "Error interno al leer historial".to_string())?;
        store.list()
    };

    if records.is_empty() {
        return Err("Todavía no hay peleas registradas para exportar.".into());
    }

    let base_dir: PathBuf = app
        .path()
        .document_dir()
        .or_else(|_| app.path().app_data_dir())
        .unwrap_or_else(|_| std::env::temp_dir());
    let export_dir = base_dir.join("ITF-Point-System");

    let path = write_csv_export(&export_dir, current_epoch_ms(), &records)?;
    Ok(ExportResult {
        file_path: path.to_string_lossy().to_string(),
        record_count: records.len(),
    })
}

#[tauri::command]
fn reveal_file_in_explorer(file_path: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .args(["/select,", &file_path])
            .spawn()
            .map_err(|e| format!("No se pudo abrir el Explorador de Windows: {e}"))?;
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .args(["-R", &file_path])
            .spawn()
            .map_err(|e| format!("No se pudo abrir Finder: {e}"))?;
    }
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    {
        let _ = file_path;
    }
    Ok(())
}

#[tauri::command]
fn get_network_info(state: State<'_, ManagedCore>) -> Result<NetworkInfo, String> {
    state.0.get_network_info()
}

#[tauri::command]
fn refresh_network_info(state: State<'_, ManagedCore>) -> Result<NetworkInfo, String> {
    state.0.refresh_network_info()
}

#[tauri::command]
fn set_active_ip(ip: String, state: State<'_, ManagedCore>) -> Result<NetworkInfo, String> {
    state.0.set_active_ip(ip)
}

#[tauri::command]
fn get_live_state(state: State<'_, ManagedCore>) -> LiveStatePayload {
    state.0.build_live_payload()
}

#[tauri::command]
fn create_match(config: MatchConfig, state: State<'_, ManagedCore>) -> Result<MatchSnapshot, String> {
    let engine = MatchEngine::new(config)?;
    let snap = engine.snapshot(current_epoch_ms());
    {
        let mut guard = state
            .0
            .match_engine
            .lock()
            .map_err(|_| "Error interno de estado".to_string())?;
        *guard = Some(engine);
    }
    state.0.set_new_match_id();
    if let Ok(mut conns) = state.0.connections.lock() {
        for slot in conns.iter_mut() {
            slot.ever_connected = slot.connected;
        }
    }
    state.0.set_public_display_mode(PublicDisplayMode::Match);
    state.0.broadcast_state();
    Ok(snap)
}

#[tauri::command]
fn get_match_snapshot(state: State<'_, ManagedCore>) -> Result<Option<MatchSnapshot>, String> {
    let guard = state
        .0
        .match_engine
        .lock()
        .map_err(|_| "Error interno de estado".to_string())?;
    let now = current_epoch_ms();
    Ok(guard.as_ref().map(|e| e.snapshot(now)))
}

#[tauri::command]
fn start_or_resume_match(state: State<'_, ManagedCore>) -> Result<MatchSnapshot, String> {
    let snap = {
        let mut guard = state
            .0
            .match_engine
            .lock()
            .map_err(|_| "Error interno de estado".to_string())?;
        let engine = guard
            .as_mut()
            .ok_or_else(|| "No hay ninguna pelea configurada.".to_string())?;
        engine.start_or_resume()?;
        engine.snapshot(current_epoch_ms())
    };
    state.0.set_public_display_mode(PublicDisplayMode::Match);
    state.0.broadcast_state();
    Ok(snap)
}

#[tauri::command]
fn pause_match(state: State<'_, ManagedCore>) -> Result<MatchSnapshot, String> {
    let snap = {
        let mut guard = state
            .0
            .match_engine
            .lock()
            .map_err(|_| "Error interno de estado".to_string())?;
        let engine = guard
            .as_mut()
            .ok_or_else(|| "No hay ninguna pelea configurada.".to_string())?;
        engine.pause()?;
        engine.snapshot(current_epoch_ms())
    };
    state.0.broadcast_state();
    Ok(snap)
}

#[tauri::command]
fn set_pause_unlock(unlocked: bool, state: State<'_, ManagedCore>) -> Result<MatchSnapshot, String> {
    let snap = {
        let mut guard = state
            .0
            .match_engine
            .lock()
            .map_err(|_| "Error interno de estado".to_string())?;
        let engine = guard
            .as_mut()
            .ok_or_else(|| "No hay ninguna pelea configurada.".to_string())?;
        engine.set_judges_unlocked_in_pause(unlocked)?;
        engine.snapshot(current_epoch_ms())
    };
    state.0.broadcast_state();
    Ok(snap)
}

#[tauri::command]
fn finish_match_by_time(state: State<'_, ManagedCore>) -> Result<MatchSnapshot, String> {
    let snap = {
        let mut guard = state
            .0
            .match_engine
            .lock()
            .map_err(|_| "Error interno de estado".to_string())?;
        let engine = guard
            .as_mut()
            .ok_or_else(|| "No hay ninguna pelea configurada.".to_string())?;
        engine.finish_by_time();
        engine.snapshot(current_epoch_ms())
    };
    state.0.record_finished_match(&snap);
    state.0.broadcast_state();
    Ok(snap)
}

#[tauri::command]
fn close_match_manually(
    winner: Competitor,
    reason: EndReason,
    state: State<'_, ManagedCore>,
) -> Result<MatchSnapshot, String> {
    let snap = {
        let mut guard = state
            .0
            .match_engine
            .lock()
            .map_err(|_| "Error interno de estado".to_string())?;
        let engine = guard
            .as_mut()
            .ok_or_else(|| "No hay ninguna pelea configurada.".to_string())?;
        engine.close_manually(winner, reason)?;
        engine.snapshot(current_epoch_ms())
    };
    state.0.record_finished_match(&snap);
    state.0.broadcast_state();
    Ok(snap)
}

#[tauri::command]
fn create_tiebreaker_round(
    duration_seconds: u32,
    state: State<'_, ManagedCore>,
) -> Result<MatchSnapshot, String> {
    let snap = {
        let mut guard = state
            .0
            .match_engine
            .lock()
            .map_err(|_| "Error interno de estado".to_string())?;
        let engine = guard
            .as_mut()
            .ok_or_else(|| "No hay ninguna pelea configurada.".to_string())?;
        engine.create_tiebreaker(duration_seconds)?;
        engine.snapshot(current_epoch_ms())
    };
    state.0.set_public_display_mode(PublicDisplayMode::Match);
    state.0.broadcast_state();
    Ok(snap)
}

#[tauri::command]
fn apply_judge_action(
    judge_id: u8,
    competitor: Competitor,
    action: JudgeActionKind,
    state: State<'_, ManagedCore>,
) -> Result<ActionResponse, String> {
    let resp = {
        let mut guard = state
            .0
            .match_engine
            .lock()
            .map_err(|_| "Error interno de estado".to_string())?;
        let engine = guard
            .as_mut()
            .ok_or_else(|| "No hay ninguna pelea configurada.".to_string())?;
        let now = current_epoch_ms();
        let outcome = engine.apply_judge_action(judge_id, competitor, action, now)?;
        ActionResponse {
            outcome,
            snapshot: engine.snapshot(now),
        }
    };
    state.0.broadcast_state();
    Ok(resp)
}

#[tauri::command]
fn apply_chief_penalty(
    competitor: Competitor,
    kind: PenaltyKind,
    state: State<'_, ManagedCore>,
) -> Result<ActionResponse, String> {
    let resp = {
        let mut guard = state
            .0
            .match_engine
            .lock()
            .map_err(|_| "Error interno de estado".to_string())?;
        let engine = guard
            .as_mut()
            .ok_or_else(|| "No hay ninguna pelea configurada.".to_string())?;
        let now = current_epoch_ms();
        let outcome = engine.apply_chief_penalty(competitor, kind)?;
        ActionResponse {
            outcome,
            snapshot: engine.snapshot(now),
        }
    };
    state.0.broadcast_state();
    Ok(resp)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let handle = app.handle().clone();
            let history_path = app
                .path()
                .app_data_dir()
                .unwrap_or_else(|_| std::env::temp_dir())
                .join("history.json");

            let (listener, port) = tauri::async_runtime::block_on(bind_local_listener());
            let core = Arc::new(SharedCore::new(handle, port, history_path));
            let server_core = Arc::clone(&core);
            let clock_core = Arc::clone(&core);

            tauri::async_runtime::spawn(async move {
                run_http_server(listener, server_core).await;
            });

            tauri::async_runtime::spawn(async move {
                run_clock_loop(clock_core).await;
            });

            if let Some(main_win) = app.get_webview_window("main") {
                let app_handle = app.handle().clone();
                main_win.on_window_event(move |event| {
                    if matches!(event, WindowEvent::CloseRequested { .. }) {
                        if let Some(pub_win) = app_handle.get_webview_window("public") {
                            let _ = pub_win.close();
                        }
                    }
                });
            }

            app.manage(ManagedCore(core));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_app_info,
            get_public_window_status,
            open_public_window,
            toggle_public_fullscreen,
            close_public_window,
            set_public_display_mode,
            prepare_next_match,
            get_history,
            delete_history_record,
            clear_history,
            export_history_csv,
            reveal_file_in_explorer,
            get_network_info,
            refresh_network_info,
            set_active_ip,
            get_live_state,
            create_match,
            get_match_snapshot,
            start_or_resume_match,
            pause_match,
            set_pause_unlock,
            finish_match_by_time,
            close_match_manually,
            create_tiebreaker_round,
            apply_judge_action,
            apply_chief_penalty,
        ])
        .run(tauri::generate_context!())
        .expect("error al iniciar ITF Point System");
}
