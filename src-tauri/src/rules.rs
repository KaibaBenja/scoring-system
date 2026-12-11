use serde::{Deserialize, Serialize};

/// Ventana oficial de consenso para advertencias y puntos menos marcados por jueces (3 segundos).
pub const CONSENSUS_WINDOW_MS: u64 = 3_000;
/// Margen mínimo de absorción tras confirmar consenso para que un 3.º o 4.º juez no duplique la misma falta.
const CONSENSUS_MIN_COOLDOWN_MS: u64 = 1_500;
/// Cantidad mínima de jueces distintos necesarios para confirmar una falta por consenso.
pub const CONSENSUS_MIN_JUDGES: usize = 2;
/// Cantidad de advertencias oficiales que se convierten automáticamente en 1 punto menos.
pub const WARNINGS_PER_MINUS_POINT: u32 = 3;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Competitor {
    Blue,
    Red,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum PenaltyMode {
    /// Los jueces ven los 6 botones (+1, advertencia y -1 con consenso de 2+ jueces en 3s).
    /// El jefe de mesa también puede aplicar advertencias y -1 directamente.
    JudgesWithConsensus,
    /// Los jueces solo ven +1 Azul y +1 Rojo. Solo el jefe de mesa aplica faltas.
    ChiefOnly,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum JudgeActionKind {
    Point,
    Warning,
    MinusPoint,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum PenaltyKind {
    Warning,
    MinusPoint,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum MatchStatus {
    Ready,
    Running,
    Paused,
    Finished,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Decision {
    Blue,
    Red,
    Draw,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum EndReason {
    TimeExpired,
    Disqualification,
    Knockout,
    Abandonment,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MatchConfig {
    pub blue_competitor: String,
    pub red_competitor: String,
    /// Duración del round en segundos (ej. 120 = 2:00).
    pub duration_seconds: u32,
    /// Cantidad de jueces: solo 3 o 4.
    pub judge_count: u8,
    pub penalty_mode: PenaltyMode,
    /// Etiqueta opcional cuando la pelea se lanza desde una llave de torneo.
    #[serde(default)]
    pub category_label: Option<String>,
}

impl MatchConfig {
    pub fn validate(&self) -> Result<(), String> {
        if self.blue_competitor.trim().is_empty() {
            return Err("Ingresá el nombre o número del competidor Azul.".into());
        }
        if self.red_competitor.trim().is_empty() {
            return Err("Ingresá el nombre o número del competidor Rojo.".into());
        }
        if self.duration_seconds < 10 || self.duration_seconds > 3600 {
            return Err("La duración del round debe estar entre 10 segundos y 60 minutos.".into());
        }
        if self.judge_count != 3 && self.judge_count != 4 {
            return Err("La cantidad de jueces debe ser 3 o 4.".into());
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct JudgeCard {
    pub judge_id: u8,
    pub blue_points: u32,
    pub red_points: u32,
    /// Puntaje neto de Azul en esta tarjeta (puntos propios - puntos menos globales).
    pub blue_net: i32,
    /// Puntaje neto de Rojo en esta tarjeta (puntos propios - puntos menos globales).
    pub red_net: i32,
    pub winner: Decision,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct OfficialPenalties {
    /// Advertencias vigentes (0, 1 o 2; al llegar a 3 suma 1 punto menos y vuelve a 0).
    pub blue_warnings: u32,
    pub red_warnings: u32,
    /// Puntos menos oficiales acumulados (aplican por igual sobre todas las tarjetas).
    pub blue_minus_points: u32,
    pub red_minus_points: u32,
    /// Total histórico de advertencias en este round (solo informativo).
    pub blue_total_warnings: u32,
    pub red_total_warnings: u32,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PendingConsensusInfo {
    pub blue_warning_judges: Vec<u8>,
    pub red_warning_judges: Vec<u8>,
    pub blue_minus_judges: Vec<u8>,
    pub red_minus_judges: Vec<u8>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RoundSummary {
    pub round_number: u8,
    pub is_tiebreaker: bool,
    pub duration_seconds: u32,
    pub judges: Vec<JudgeCard>,
    pub penalties: OfficialPenalties,
    pub blue_votes: u8,
    pub red_votes: u8,
    pub draw_votes: u8,
    pub winner: Decision,
    pub end_reason: EndReason,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MatchSnapshot {
    pub config: MatchConfig,
    pub round_number: u8,
    pub is_tiebreaker: bool,
    pub status: MatchStatus,
    pub remaining_seconds: u32,
    pub judges_unlocked_in_pause: bool,
    pub judges_can_score: bool,
    pub judges: Vec<JudgeCard>,
    pub penalties: OfficialPenalties,
    pub pending_consensus: PendingConsensusInfo,
    pub blue_votes: u8,
    pub red_votes: u8,
    pub draw_votes: u8,
    pub current_leader: Decision,
    pub final_winner: Option<Decision>,
    pub end_reason: Option<EndReason>,
    pub can_create_tiebreaker: bool,
    pub previous_rounds: Vec<RoundSummary>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ActionOutcome {
    PointAdded,
    ConsensusPending,
    ConsensusConfirmed,
    ConsensusAbsorbed,
    ChiefPenaltyApplied,
    Ignored,
}

#[derive(Debug, Clone, Default)]
struct ConsensusTracker {
    pending_votes: Vec<(u8, u64)>,
    cooldown_until_ms: Option<u64>,
    cooldown_judges: Vec<u8>,
}

impl ConsensusTracker {
    fn prune(&mut self, now_ms: u64) {
        self.pending_votes
            .retain(|&(_, ts)| now_ms.saturating_sub(ts) <= CONSENSUS_WINDOW_MS);
        if let Some(until) = self.cooldown_until_ms {
            if now_ms > until {
                self.cooldown_until_ms = None;
                self.cooldown_judges.clear();
            }
        }
    }

    fn clear_all(&mut self) {
        self.pending_votes.clear();
        self.cooldown_until_ms = None;
        self.cooldown_judges.clear();
    }

    fn record_vote(&mut self, judge_id: u8, now_ms: u64) -> ActionOutcome {
        self.prune(now_ms);

        // Si estamos dentro de la ventana de absorción de una falta recién confirmada:
        if let Some(until) = self.cooldown_until_ms {
            if now_ms <= until {
                if !self.cooldown_judges.contains(&judge_id) {
                    self.cooldown_judges.push(judge_id);
                }
                return ActionOutcome::ConsensusAbsorbed;
            }
        }

        // Evitar que un mismo juez cuente dos veces en el consenso.
        if let Some(existing) = self.pending_votes.iter_mut().find(|(id, _)| *id == judge_id) {
            existing.1 = now_ms;
            return ActionOutcome::ConsensusPending;
        }

        self.pending_votes.push((judge_id, now_ms));

        if self.pending_votes.len() >= CONSENSUS_MIN_JUDGES {
            let earliest_ts = self
                .pending_votes
                .iter()
                .map(|&(_, ts)| ts)
                .min()
                .unwrap_or(now_ms);
            let participants: Vec<u8> = self.pending_votes.iter().map(|&(id, _)| id).collect();
            self.pending_votes.clear();
            self.cooldown_judges = participants;
            self.cooldown_until_ms = Some(
                (earliest_ts + CONSENSUS_WINDOW_MS).max(now_ms + CONSENSUS_MIN_COOLDOWN_MS),
            );
            ActionOutcome::ConsensusConfirmed
        } else {
            ActionOutcome::ConsensusPending
        }
    }

    fn active_judges(&self, now_ms: u64) -> Vec<u8> {
        self.pending_votes
            .iter()
            .filter(|&&(_, ts)| now_ms.saturating_sub(ts) <= CONSENSUS_WINDOW_MS)
            .map(|&(id, _)| id)
            .collect()
    }
}

#[derive(Debug, Clone)]
pub struct MatchEngine {
    config: MatchConfig,
    round_number: u8,
    is_tiebreaker: bool,
    status: MatchStatus,
    remaining_ms: u64,
    judges_unlocked_in_pause: bool,
    judge_points: Vec<(u8, u32, u32)>, // (judge_id, blue_points, red_points)
    penalties: OfficialPenalties,
    blue_warning_consensus: ConsensusTracker,
    red_warning_consensus: ConsensusTracker,
    blue_minus_consensus: ConsensusTracker,
    red_minus_consensus: ConsensusTracker,
    final_winner: Option<Decision>,
    end_reason: Option<EndReason>,
    previous_rounds: Vec<RoundSummary>,
}

impl MatchEngine {
    pub fn new(config: MatchConfig) -> Result<Self, String> {
        config.validate()?;
        let judge_points = (1..=config.judge_count).map(|id| (id, 0, 0)).collect();
        let duration = config.duration_seconds;

        Ok(Self {
            config,
            round_number: 1,
            is_tiebreaker: false,
            status: MatchStatus::Ready,
            remaining_ms: (duration as u64) * 1_000,
            judges_unlocked_in_pause: false,
            judge_points,
            penalties: OfficialPenalties::default(),
            blue_warning_consensus: ConsensusTracker::default(),
            red_warning_consensus: ConsensusTracker::default(),
            blue_minus_consensus: ConsensusTracker::default(),
            red_minus_consensus: ConsensusTracker::default(),
            final_winner: None,
            end_reason: None,
            previous_rounds: Vec::new(),
        })
    }

    pub fn judges_can_score(&self) -> bool {
        match self.status {
            MatchStatus::Running => true,
            MatchStatus::Paused => self.judges_unlocked_in_pause,
            MatchStatus::Ready | MatchStatus::Finished => false,
        }
    }

    pub fn start_or_resume(&mut self) -> Result<(), String> {
        match self.status {
            MatchStatus::Ready | MatchStatus::Paused => {
                self.status = MatchStatus::Running;
                self.judges_unlocked_in_pause = false;
                Ok(())
            }
            MatchStatus::Running => Ok(()),
            MatchStatus::Finished => Err("La pelea ya finalizó.".into()),
        }
    }

    pub fn pause(&mut self) -> Result<(), String> {
        match self.status {
            MatchStatus::Running => {
                self.status = MatchStatus::Paused;
                self.judges_unlocked_in_pause = false;
                Ok(())
            }
            MatchStatus::Paused => Ok(()),
            MatchStatus::Ready => Err("La pelea todavía no comenzó.".into()),
            MatchStatus::Finished => Err("La pelea ya finalizó.".into()),
        }
    }

    pub fn set_judges_unlocked_in_pause(&mut self, unlocked: bool) -> Result<(), String> {
        if self.status != MatchStatus::Paused {
            return Err("El desbloqueo manual solo aplica mientras el reloj está en pausa.".into());
        }
        self.judges_unlocked_in_pause = unlocked;
        Ok(())
    }

    pub fn remaining_seconds(&self) -> u32 {
        ((self.remaining_ms + 999) / 1_000) as u32
    }

    pub fn is_running(&self) -> bool {
        self.status == MatchStatus::Running
    }

    /// Avanza el reloj con precisión de milisegundos.
    /// Retorna `(cambio_segundo_visible, termino_por_tiempo)`.
    pub fn advance_clock(&mut self, elapsed_ms: u64) -> (bool, bool) {
        if self.status != MatchStatus::Running || elapsed_ms == 0 {
            return (false, false);
        }
        let prev_sec = self.remaining_seconds();
        self.remaining_ms = self.remaining_ms.saturating_sub(elapsed_ms);
        let new_sec = self.remaining_seconds();

        if self.remaining_ms == 0 {
            self.finish_by_time();
            return (true, true);
        }

        (new_sec != prev_sec, false)
    }

    pub fn tick_second(&mut self) -> bool {
        self.advance_clock(1_000).1
    }

    pub fn finish_by_time(&mut self) {
        if self.status == MatchStatus::Finished {
            return;
        }
        self.remaining_ms = 0;
        self.status = MatchStatus::Finished;
        self.judges_unlocked_in_pause = false;
        let (_, _, _, leader) = self.compute_votes();
        self.final_winner = Some(leader);
        self.end_reason = Some(EndReason::TimeExpired);
        self.clear_all_consensus();
    }

    pub fn close_manually(
        &mut self,
        winner: Competitor,
        reason: EndReason,
    ) -> Result<(), String> {
        if reason == EndReason::TimeExpired {
            return Err("El cierre manual requiere un motivo (DQ, KO o abandono).".into());
        }
        if self.status == MatchStatus::Finished {
            return Err("La pelea ya se encuentra finalizada.".into());
        }
        self.status = MatchStatus::Finished;
        self.judges_unlocked_in_pause = false;
        self.final_winner = Some(match winner {
            Competitor::Blue => Decision::Blue,
            Competitor::Red => Decision::Red,
        });
        self.end_reason = Some(reason);
        self.clear_all_consensus();
        Ok(())
    }

    pub fn create_tiebreaker(&mut self, duration_seconds: u32) -> Result<(), String> {
        if duration_seconds < 10 || duration_seconds > 3600 {
            return Err(
                "La duración del round de desempate debe estar entre 10 segundos y 60 minutos."
                    .into(),
            );
        }
        if self.status != MatchStatus::Finished || self.final_winner != Some(Decision::Draw) {
            return Err(
                "Solo se puede crear un round de desempate cuando el round actual terminó empatado."
                    .into(),
            );
        }

        let (blue_votes, red_votes, draw_votes, winner) = self.compute_votes();
        let summary = RoundSummary {
            round_number: self.round_number,
            is_tiebreaker: self.is_tiebreaker,
            duration_seconds: self.config.duration_seconds,
            judges: self.build_judge_cards(),
            penalties: self.penalties.clone(),
            blue_votes,
            red_votes,
            draw_votes,
            winner,
            end_reason: self.end_reason.unwrap_or(EndReason::TimeExpired),
        };
        self.previous_rounds.push(summary);

        // El desempate arranca desde 0 a 0
        self.round_number += 1;
        self.is_tiebreaker = true;
        self.config.duration_seconds = duration_seconds;
        self.remaining_ms = (duration_seconds as u64) * 1_000;
        self.status = MatchStatus::Ready;
        self.judges_unlocked_in_pause = false;
        for (_, blue, red) in &mut self.judge_points {
            *blue = 0;
            *red = 0;
        }
        self.penalties = OfficialPenalties::default();
        self.final_winner = None;
        self.end_reason = None;
        self.clear_all_consensus();
        Ok(())
    }

    /// Registra una acción enviada desde el celular de un juez.
    pub fn apply_judge_action(
        &mut self,
        judge_id: u8,
        competitor: Competitor,
        action: JudgeActionKind,
        now_ms: u64,
    ) -> Result<ActionOutcome, String> {
        if judge_id == 0 || judge_id > self.config.judge_count {
            return Err(format!("Número de juez inválido: {judge_id}."));
        }

        if !self.judges_can_score() {
            return Ok(ActionOutcome::Ignored);
        }

        match action {
            JudgeActionKind::Point => {
                if let Some((_, blue, red)) =
                    self.judge_points.iter_mut().find(|(id, _, _)| *id == judge_id)
                {
                    match competitor {
                        Competitor::Blue => *blue += 1,
                        Competitor::Red => *red += 1,
                    }
                }
                Ok(ActionOutcome::PointAdded)
            }
            JudgeActionKind::Warning => {
                if self.config.penalty_mode == PenaltyMode::ChiefOnly {
                    return Ok(ActionOutcome::Ignored);
                }
                let outcome = match competitor {
                    Competitor::Blue => self.blue_warning_consensus.record_vote(judge_id, now_ms),
                    Competitor::Red => self.red_warning_consensus.record_vote(judge_id, now_ms),
                };
                if outcome == ActionOutcome::ConsensusConfirmed {
                    self.add_official_warning(competitor);
                }
                Ok(outcome)
            }
            JudgeActionKind::MinusPoint => {
                if self.config.penalty_mode == PenaltyMode::ChiefOnly {
                    return Ok(ActionOutcome::Ignored);
                }
                let outcome = match competitor {
                    Competitor::Blue => self.blue_minus_consensus.record_vote(judge_id, now_ms),
                    Competitor::Red => self.red_minus_consensus.record_vote(judge_id, now_ms),
                };
                if outcome == ActionOutcome::ConsensusConfirmed {
                    self.add_official_minus_point(competitor);
                }
                Ok(outcome)
            }
        }
    }

    /// Aplica una falta directa desde la mesa del jefe de mesa (sin esperar consenso).
    /// Impacta inmediatamente por igual sobre las tarjetas de todos los jueces.
    pub fn apply_chief_penalty(
        &mut self,
        competitor: Competitor,
        kind: PenaltyKind,
    ) -> Result<ActionOutcome, String> {
        if self.status == MatchStatus::Ready || self.status == MatchStatus::Finished {
            return Err(
                "Solo se pueden aplicar faltas mientras la pelea está en curso o en pausa.".into(),
            );
        }

        match kind {
            PenaltyKind::Warning => {
                self.add_official_warning(competitor);
                match competitor {
                    Competitor::Blue => self.blue_warning_consensus.clear_all(),
                    Competitor::Red => self.red_warning_consensus.clear_all(),
                }
            }
            PenaltyKind::MinusPoint => {
                self.add_official_minus_point(competitor);
                match competitor {
                    Competitor::Blue => self.blue_minus_consensus.clear_all(),
                    Competitor::Red => self.red_minus_consensus.clear_all(),
                }
            }
        }
        Ok(ActionOutcome::ChiefPenaltyApplied)
    }

    fn add_official_warning(&mut self, competitor: Competitor) {
        match competitor {
            Competitor::Blue => {
                self.penalties.blue_total_warnings += 1;
                self.penalties.blue_warnings += 1;
                if self.penalties.blue_warnings >= WARNINGS_PER_MINUS_POINT {
                    self.penalties.blue_warnings = 0;
                    self.penalties.blue_minus_points += 1;
                }
            }
            Competitor::Red => {
                self.penalties.red_total_warnings += 1;
                self.penalties.red_warnings += 1;
                if self.penalties.red_warnings >= WARNINGS_PER_MINUS_POINT {
                    self.penalties.red_warnings = 0;
                    self.penalties.red_minus_points += 1;
                }
            }
        }
    }

    fn add_official_minus_point(&mut self, competitor: Competitor) {
        match competitor {
            Competitor::Blue => self.penalties.blue_minus_points += 1,
            Competitor::Red => self.penalties.red_minus_points += 1,
        }
    }

    fn clear_all_consensus(&mut self) {
        self.blue_warning_consensus.clear_all();
        self.red_warning_consensus.clear_all();
        self.blue_minus_consensus.clear_all();
        self.red_minus_consensus.clear_all();
    }

    fn build_judge_cards(&self) -> Vec<JudgeCard> {
        let blue_minus = self.penalties.blue_minus_points as i32;
        let red_minus = self.penalties.red_minus_points as i32;

        self.judge_points
            .iter()
            .map(|&(judge_id, blue_points, red_points)| {
                let blue_net = (blue_points as i32) - blue_minus;
                let red_net = (red_points as i32) - red_minus;
                let winner = if blue_net > red_net {
                    Decision::Blue
                } else if red_net > blue_net {
                    Decision::Red
                } else {
                    Decision::Draw
                };
                JudgeCard {
                    judge_id,
                    blue_points,
                    red_points,
                    blue_net,
                    red_net,
                    winner,
                }
            })
            .collect()
    }

    fn compute_votes(&self) -> (u8, u8, u8, Decision) {
        let cards = self.build_judge_cards();
        let mut blue_votes = 0u8;
        let mut red_votes = 0u8;
        let mut draw_votes = 0u8;

        for card in &cards {
            match card.winner {
                Decision::Blue => blue_votes += 1,
                Decision::Red => red_votes += 1,
                Decision::Draw => draw_votes += 1,
            }
        }

        let leader = if blue_votes > red_votes {
            Decision::Blue
        } else if red_votes > blue_votes {
            Decision::Red
        } else {
            Decision::Draw
        };

        (blue_votes, red_votes, draw_votes, leader)
    }

    pub fn snapshot(&self, now_ms: u64) -> MatchSnapshot {
        let judges = self.build_judge_cards();
        let (blue_votes, red_votes, draw_votes, current_leader) = self.compute_votes();
        let can_create_tiebreaker =
            self.status == MatchStatus::Finished && self.final_winner == Some(Decision::Draw);

        MatchSnapshot {
            config: self.config.clone(),
            round_number: self.round_number,
            is_tiebreaker: self.is_tiebreaker,
            status: self.status,
            remaining_seconds: self.remaining_seconds(),
            judges_unlocked_in_pause: self.judges_unlocked_in_pause,
            judges_can_score: self.judges_can_score(),
            judges,
            penalties: self.penalties.clone(),
            pending_consensus: PendingConsensusInfo {
                blue_warning_judges: self.blue_warning_consensus.active_judges(now_ms),
                red_warning_judges: self.red_warning_consensus.active_judges(now_ms),
                blue_minus_judges: self.blue_minus_consensus.active_judges(now_ms),
                red_minus_judges: self.red_minus_consensus.active_judges(now_ms),
            },
            blue_votes,
            red_votes,
            draw_votes,
            current_leader,
            final_winner: self.final_winner,
            end_reason: self.end_reason,
            can_create_tiebreaker,
            previous_rounds: self.previous_rounds.clone(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_config(judge_count: u8, penalty_mode: PenaltyMode) -> MatchConfig {
        MatchConfig {
            blue_competitor: "Azul #10".into(),
            red_competitor: "Rojo #20".into(),
            duration_seconds: 120,
            judge_count,
            penalty_mode,
            category_label: None,
        }
    }

    #[test]
    fn config_validates_judges_names_and_duration() {
        let mut cfg = sample_config(5, PenaltyMode::JudgesWithConsensus);
        assert!(MatchEngine::new(cfg.clone()).is_err());

        cfg.judge_count = 3;
        cfg.blue_competitor = "   ".into();
        assert!(MatchEngine::new(cfg.clone()).is_err());

        cfg.blue_competitor = "Azul".into();
        cfg.duration_seconds = 5;
        assert!(MatchEngine::new(cfg).is_err());
    }

    #[test]
    fn judges_locked_until_running_and_during_pause_unless_unlocked() {
        let mut engine = MatchEngine::new(sample_config(3, PenaltyMode::JudgesWithConsensus)).unwrap();

        // Antes de iniciar: bloqueado
        let out = engine
            .apply_judge_action(1, Competitor::Blue, JudgeActionKind::Point, 1000)
            .unwrap();
        assert_eq!(out, ActionOutcome::Ignored);
        assert_eq!(engine.snapshot(1000).judges[0].blue_points, 0);

        // Iniciando pelea: habilitado
        engine.start_or_resume().unwrap();
        let out = engine
            .apply_judge_action(1, Competitor::Blue, JudgeActionKind::Point, 2000)
            .unwrap();
        assert_eq!(out, ActionOutcome::PointAdded);
        assert_eq!(engine.snapshot(2000).judges[0].blue_points, 1);

        // En pausa normal: bloqueado
        engine.pause().unwrap();
        let out = engine
            .apply_judge_action(1, Competitor::Blue, JudgeActionKind::Point, 3000)
            .unwrap();
        assert_eq!(out, ActionOutcome::Ignored);

        // Destrabe manual en pausa: habilitado
        engine.set_judges_unlocked_in_pause(true).unwrap();
        let out = engine
            .apply_judge_action(1, Competitor::Blue, JudgeActionKind::Point, 4000)
            .unwrap();
        assert_eq!(out, ActionOutcome::PointAdded);
        assert_eq!(engine.snapshot(4000).judges[0].blue_points, 2);
    }

    #[test]
    fn warning_consensus_requires_two_distinct_judges_within_3s_and_absorbs_third_and_fourth() {
        let mut engine = MatchEngine::new(sample_config(4, PenaltyMode::JudgesWithConsensus)).unwrap();
        engine.start_or_resume().unwrap();

        // Juez 1 marca dos veces: NO debe confirmar
        assert_eq!(
            engine
                .apply_judge_action(1, Competitor::Blue, JudgeActionKind::Warning, 1_000)
                .unwrap(),
            ActionOutcome::ConsensusPending
        );
        assert_eq!(
            engine
                .apply_judge_action(1, Competitor::Blue, JudgeActionKind::Warning, 1_500)
                .unwrap(),
            ActionOutcome::ConsensusPending
        );
        assert_eq!(engine.snapshot(1_500).penalties.blue_warnings, 0);

        // Juez 2 marca dentro de los 3 segundos: CONFIRMA 1 advertencia
        assert_eq!(
            engine
                .apply_judge_action(2, Competitor::Blue, JudgeActionKind::Warning, 2_200)
                .unwrap(),
            ActionOutcome::ConsensusConfirmed
        );
        assert_eq!(engine.snapshot(2_200).penalties.blue_warnings, 1);

        // Juez 3 y Juez 4 marcan la misma falta poco después: se absorben sin duplicar
        assert_eq!(
            engine
                .apply_judge_action(3, Competitor::Blue, JudgeActionKind::Warning, 2_600)
                .unwrap(),
            ActionOutcome::ConsensusAbsorbed
        );
        assert_eq!(
            engine
                .apply_judge_action(4, Competitor::Blue, JudgeActionKind::Warning, 3_000)
                .unwrap(),
            ActionOutcome::ConsensusAbsorbed
        );
        assert_eq!(engine.snapshot(3_000).penalties.blue_warnings, 1);
    }

    #[test]
    fn consensus_vote_expires_after_3_seconds() {
        let mut engine = MatchEngine::new(sample_config(3, PenaltyMode::JudgesWithConsensus)).unwrap();
        engine.start_or_resume().unwrap();

        assert_eq!(
            engine
                .apply_judge_action(1, Competitor::Red, JudgeActionKind::Warning, 1_000)
                .unwrap(),
            ActionOutcome::ConsensusPending
        );
        // 3001 ms después el voto del Juez 1 venció
        assert_eq!(
            engine
                .apply_judge_action(2, Competitor::Red, JudgeActionKind::Warning, 4_001)
                .unwrap(),
            ActionOutcome::ConsensusPending
        );
        assert_eq!(engine.snapshot(4_001).penalties.red_warnings, 0);
    }

    #[test]
    fn three_warnings_convert_to_minus_point_and_reset_warnings_to_zero() {
        let mut engine = MatchEngine::new(sample_config(3, PenaltyMode::JudgesWithConsensus)).unwrap();
        engine.start_or_resume().unwrap();

        // 1.ª advertencia por consenso
        engine
            .apply_judge_action(1, Competitor::Blue, JudgeActionKind::Warning, 1_000)
            .unwrap();
        engine
            .apply_judge_action(2, Competitor::Blue, JudgeActionKind::Warning, 1_500)
            .unwrap();
        assert_eq!(engine.snapshot(1_500).penalties.blue_warnings, 1);
        assert_eq!(engine.snapshot(1_500).penalties.blue_minus_points, 0);

        // 2.ª advertencia por consenso (después de pasar la ventana de absorción)
        engine
            .apply_judge_action(1, Competitor::Blue, JudgeActionKind::Warning, 6_000)
            .unwrap();
        engine
            .apply_judge_action(3, Competitor::Blue, JudgeActionKind::Warning, 6_400)
            .unwrap();
        assert_eq!(engine.snapshot(6_400).penalties.blue_warnings, 2);
        assert_eq!(engine.snapshot(6_400).penalties.blue_minus_points, 0);

        // 3.ª advertencia: convierte a 1 punto menos global y reinicia advertencias a 0
        engine
            .apply_judge_action(2, Competitor::Blue, JudgeActionKind::Warning, 12_000)
            .unwrap();
        engine
            .apply_judge_action(3, Competitor::Blue, JudgeActionKind::Warning, 12_800)
            .unwrap();

        let snap = engine.snapshot(12_800);
        assert_eq!(snap.penalties.blue_warnings, 0);
        assert_eq!(snap.penalties.blue_minus_points, 1);
        assert_eq!(snap.penalties.blue_total_warnings, 3);
        // Impacta en las 3 tarjetas (0 - 1 = -1 vs 0 -> gana Rojo en las 3 tarjetas)
        assert_eq!(snap.red_votes, 3);
        assert_eq!(snap.blue_votes, 0);
        assert_eq!(snap.judges[0].blue_net, -1);
    }

    #[test]
    fn minus_point_also_requires_two_judge_consensus_in_judges_mode() {
        let mut engine = MatchEngine::new(sample_config(3, PenaltyMode::JudgesWithConsensus)).unwrap();
        engine.start_or_resume().unwrap();

        assert_eq!(
            engine
                .apply_judge_action(1, Competitor::Red, JudgeActionKind::MinusPoint, 1_000)
                .unwrap(),
            ActionOutcome::ConsensusPending
        );
        assert_eq!(engine.snapshot(1_000).penalties.red_minus_points, 0);

        assert_eq!(
            engine
                .apply_judge_action(3, Competitor::Red, JudgeActionKind::MinusPoint, 2_500)
                .unwrap(),
            ActionOutcome::ConsensusConfirmed
        );
        let snap = engine.snapshot(2_500);
        assert_eq!(snap.penalties.red_minus_points, 1);
        assert_eq!(snap.blue_votes, 3);
    }

    #[test]
    fn chief_only_mode_blocks_judge_penalties_and_applies_chief_penalties_directly() {
        let mut engine = MatchEngine::new(sample_config(3, PenaltyMode::ChiefOnly)).unwrap();
        engine.start_or_resume().unwrap();

        // Jueces no pueden cargar faltas en este modo
        assert_eq!(
            engine
                .apply_judge_action(1, Competitor::Blue, JudgeActionKind::Warning, 1_000)
                .unwrap(),
            ActionOutcome::Ignored
        );
        assert_eq!(
            engine
                .apply_judge_action(2, Competitor::Blue, JudgeActionKind::MinusPoint, 1_200)
                .unwrap(),
            ActionOutcome::Ignored
        );

        // Jefe de mesa aplica 3 advertencias directas -> 1 punto menos global y reinicio a 0
        engine
            .apply_chief_penalty(Competitor::Blue, PenaltyKind::Warning)
            .unwrap();
        engine
            .apply_chief_penalty(Competitor::Blue, PenaltyKind::Warning)
            .unwrap();
        assert_eq!(engine.snapshot(1_500).penalties.blue_warnings, 2);
        engine
            .apply_chief_penalty(Competitor::Blue, PenaltyKind::Warning)
            .unwrap();

        let snap = engine.snapshot(1_600);
        assert_eq!(snap.penalties.blue_warnings, 0);
        assert_eq!(snap.penalties.blue_minus_points, 1);
        assert_eq!(snap.red_votes, 3);
    }

    #[test]
    fn four_judge_majority_tie_and_tiebreaker_from_zero() {
        let mut engine = MatchEngine::new(sample_config(4, PenaltyMode::JudgesWithConsensus)).unwrap();
        engine.start_or_resume().unwrap();

        // J1 y J2 dan ganador a Azul; J3 y J4 dan ganador a Rojo -> empate 2-2
        engine
            .apply_judge_action(1, Competitor::Blue, JudgeActionKind::Point, 1_000)
            .unwrap();
        engine
            .apply_judge_action(2, Competitor::Blue, JudgeActionKind::Point, 1_100)
            .unwrap();
        engine
            .apply_judge_action(3, Competitor::Red, JudgeActionKind::Point, 1_200)
            .unwrap();
        engine
            .apply_judge_action(4, Competitor::Red, JudgeActionKind::Point, 1_300)
            .unwrap();

        engine.finish_by_time();
        let snap = engine.snapshot(2_000);
        assert_eq!(snap.blue_votes, 2);
        assert_eq!(snap.red_votes, 2);
        assert_eq!(snap.final_winner, Some(Decision::Draw));
        assert!(snap.can_create_tiebreaker);

        // Jefe de mesa crea round de desempate de 60 segundos desde 0
        engine.create_tiebreaker(60).unwrap();
        let tb = engine.snapshot(3_000);
        assert_eq!(tb.round_number, 2);
        assert!(tb.is_tiebreaker);
        assert_eq!(tb.remaining_seconds, 60);
        assert_eq!(tb.previous_rounds.len(), 1);
        assert!(tb.judges.iter().all(|j| j.blue_points == 0 && j.red_points == 0));

        // En desempate, J1, J2, J3 dan punto a Azul -> gana Azul 3-0-1
        engine.start_or_resume().unwrap();
        engine
            .apply_judge_action(1, Competitor::Blue, JudgeActionKind::Point, 4_000)
            .unwrap();
        engine
            .apply_judge_action(2, Competitor::Blue, JudgeActionKind::Point, 4_100)
            .unwrap();
        engine
            .apply_judge_action(3, Competitor::Blue, JudgeActionKind::Point, 4_200)
            .unwrap();
        engine.finish_by_time();

        let final_snap = engine.snapshot(5_000);
        assert_eq!(final_snap.blue_votes, 3);
        assert_eq!(final_snap.red_votes, 0);
        assert_eq!(final_snap.draw_votes, 1);
        assert_eq!(final_snap.final_winner, Some(Decision::Blue));
        assert!(!final_snap.can_create_tiebreaker);
    }

    #[test]
    fn manual_early_close_sets_winner_and_reason() {
        let mut engine = MatchEngine::new(sample_config(3, PenaltyMode::ChiefOnly)).unwrap();
        engine.start_or_resume().unwrap();

        engine
            .close_manually(Competitor::Red, EndReason::Disqualification)
            .unwrap();
        let snap = engine.snapshot(1_000);
        assert_eq!(snap.status, MatchStatus::Finished);
        assert_eq!(snap.final_winner, Some(Decision::Red));
        assert_eq!(snap.end_reason, Some(EndReason::Disqualification));
        assert!(!snap.can_create_tiebreaker);
    }

    #[test]
    fn monotonic_clock_advances_accurately_and_finishes_at_zero() {
        let mut cfg = sample_config(3, PenaltyMode::ChiefOnly);
        cfg.duration_seconds = 10;
        let mut engine = MatchEngine::new(cfg).unwrap();

        // Detenido no avanza
        assert_eq!(engine.advance_clock(1_000), (false, false));
        assert_eq!(engine.remaining_seconds(), 10);

        engine.start_or_resume().unwrap();
        // 400ms no baja del segundo 10 (ceil(9600/1000) == 10)
        assert_eq!(engine.advance_clock(400), (false, false));
        assert_eq!(engine.remaining_seconds(), 10);

        // Otros 600ms completan 1 segundo exacto -> 9
        assert_eq!(engine.advance_clock(600), (true, false));
        assert_eq!(engine.remaining_seconds(), 9);

        // Al pausar, conserva tiempo exacto
        engine.pause().unwrap();
        assert_eq!(engine.advance_clock(5_000), (false, false));
        assert_eq!(engine.remaining_seconds(), 9);

        // Al reanudar y agotar los 9000ms restantes -> finaliza por tiempo
        engine.start_or_resume().unwrap();
        assert_eq!(engine.advance_clock(9_000), (true, true));
        let snap = engine.snapshot(10_000);
        assert_eq!(snap.status, MatchStatus::Finished);
        assert_eq!(snap.remaining_seconds, 0);
        assert_eq!(snap.end_reason, Some(EndReason::TimeExpired));
    }
}
