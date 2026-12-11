use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::rules::{
    Decision, EndReason, JudgeCard, MatchSnapshot, OfficialPenalties, PenaltyMode, RoundSummary,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MatchHistoryRecord {
    pub id: String,
    pub finished_at_ms: u64,
    pub blue_competitor: String,
    pub red_competitor: String,
    pub judge_count: u8,
    pub penalty_mode: PenaltyMode,
    pub total_rounds: u8,
    pub had_tiebreaker: bool,
    pub final_winner: Decision,
    pub end_reason: EndReason,
    pub blue_votes: u8,
    pub red_votes: u8,
    pub draw_votes: u8,
    pub final_penalties: OfficialPenalties,
    pub final_judges: Vec<JudgeCard>,
    pub previous_rounds: Vec<RoundSummary>,
}

impl MatchHistoryRecord {
    pub fn from_snapshot(match_id: String, finished_at_ms: u64, snap: &MatchSnapshot) -> Self {
        Self {
            id: match_id,
            finished_at_ms,
            blue_competitor: snap.config.blue_competitor.clone(),
            red_competitor: snap.config.red_competitor.clone(),
            judge_count: snap.config.judge_count,
            penalty_mode: snap.config.penalty_mode,
            total_rounds: snap.round_number,
            had_tiebreaker: snap.is_tiebreaker || snap.previous_rounds.iter().any(|r| r.is_tiebreaker),
            final_winner: snap.final_winner.unwrap_or(snap.current_leader),
            end_reason: snap.end_reason.unwrap_or(EndReason::TimeExpired),
            blue_votes: snap.blue_votes,
            red_votes: snap.red_votes,
            draw_votes: snap.draw_votes,
            final_penalties: snap.penalties.clone(),
            final_judges: snap.judges.clone(),
            previous_rounds: snap.previous_rounds.clone(),
        }
    }
}

pub struct HistoryStore {
    file_path: PathBuf,
    records: Vec<MatchHistoryRecord>,
}

impl HistoryStore {
    pub fn load(file_path: PathBuf) -> Self {
        let records = if file_path.exists() {
            fs::read_to_string(&file_path)
                .ok()
                .and_then(|raw| serde_json::from_str::<Vec<MatchHistoryRecord>>(&raw).ok())
                .unwrap_or_default()
        } else {
            Vec::new()
        };

        Self { file_path, records }
    }

    pub fn list(&self) -> Vec<MatchHistoryRecord> {
        self.records.clone()
    }

    /// Inserta o actualiza por `id` (si un empate luego tiene round de desempate,
    /// actualiza el mismo registro conservando el round previo).
    pub fn upsert(&mut self, record: MatchHistoryRecord) -> Result<(), String> {
        if let Some(pos) = self.records.iter().position(|r| r.id == record.id) {
            self.records[pos] = record;
        } else {
            self.records.insert(0, record);
        }
        self.persist()
    }

    pub fn delete_by_id(&mut self, id: &str) -> Result<(), String> {
        self.records.retain(|r| r.id != id);
        self.persist()
    }

    pub fn clear(&mut self) -> Result<(), String> {
        self.records.clear();
        self.persist()
    }

    fn persist(&self) -> Result<(), String> {
        if let Some(parent) = self.file_path.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("No se pudo crear carpeta de datos: {e}"))?;
        }
        let json = serde_json::to_string_pretty(&self.records)
            .map_err(|e| format!("Error al serializar historial: {e}"))?;
        fs::write(&self.file_path, json)
            .map_err(|e| format!("No se pudo guardar el historial en disco: {e}"))
    }
}

fn csv_escape(field: &str) -> String {
    if field.contains(';') || field.contains('"') || field.contains('\n') || field.contains('\r') {
        format!("\"{}\"", field.replace('"', "\"\""))
    } else {
        field.to_string()
    }
}

fn format_winner(decision: Decision, blue: &str, red: &str) -> String {
    match decision {
        Decision::Blue => format!("Azul ({blue})"),
        Decision::Red => format!("Rojo ({red})"),
        Decision::Draw => "Empate".to_string(),
    }
}

fn format_end_reason(reason: EndReason) -> &'static str {
    match reason {
        EndReason::TimeExpired => "Tiempo cumplido",
        EndReason::Disqualification => "Descalificación (DQ)",
        EndReason::Knockout => "KO",
        EndReason::Abandonment => "Abandono / Lesión",
    }
}

fn format_penalty_mode(mode: PenaltyMode) -> &'static str {
    match mode {
        PenaltyMode::JudgesWithConsensus => "Jueces (consenso 2+)",
        PenaltyMode::ChiefOnly => "Solo jefe de mesa",
    }
}

fn format_utc_datetime(epoch_ms: u64) -> String {
    // Convierte epoch_ms a YYYY-MM-DD HH:MM:SS (UTC) usando aritmética civil estándar sin crates externos
    let total_secs = (epoch_ms / 1000) as i64;
    let secs_of_day = total_secs.rem_euclid(86_400);
    let days = total_secs.div_euclid(86_400);

    let hour = secs_of_day / 3600;
    let minute = (secs_of_day % 3600) / 60;
    let second = secs_of_day % 60;

    // Algoritmo de Howard Hinnant para días desde 1970-01-01
    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146_096) / 365;
    let y = (yoe as i64) + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = if m <= 2 { y + 1 } else { y };

    format!("{year:04}-{m:02}-{d:02} {hour:02}:{minute:02}:{second:02}")
}

/// Genera un CSV UTF-8 con BOM y separador `;` para abrirse directamente en Excel en español
/// conservando acentos, eñes y columnas ordenadas.
pub fn build_excel_csv(records: &[MatchHistoryRecord]) -> String {
    let mut out = String::from("\u{FEFF}");
    out.push_str(
        "Fecha (UTC);Competidor Azul;Competidor Rojo;Jueces;Modalidad Faltas;Rounds;Desempate;Ganador Final;Motivo;Tarjetas Azul;Tarjetas Rojo;Tarjetas Empate;Adv. Azul;Menos Azul;Adv. Rojo;Menos Rojo;Detalle por Juez\r\n",
    );

    for r in records {
        let judges_detail = r
            .final_judges
            .iter()
            .map(|j| format!("J{}: {}-{}", j.judge_id, j.blue_net, j.red_net))
            .collect::<Vec<_>>()
            .join(" | ");

        let cols = [
            format_utc_datetime(r.finished_at_ms),
            r.blue_competitor.clone(),
            r.red_competitor.clone(),
            r.judge_count.to_string(),
            format_penalty_mode(r.penalty_mode).to_string(),
            r.total_rounds.to_string(),
            if r.had_tiebreaker { "Sí" } else { "No" }.to_string(),
            format_winner(r.final_winner, &r.blue_competitor, &r.red_competitor),
            format_end_reason(r.end_reason).to_string(),
            r.blue_votes.to_string(),
            r.red_votes.to_string(),
            r.draw_votes.to_string(),
            r.final_penalties.blue_warnings.to_string(),
            r.final_penalties.blue_minus_points.to_string(),
            r.final_penalties.red_warnings.to_string(),
            r.final_penalties.red_minus_points.to_string(),
            judges_detail,
        ];

        let line = cols
            .iter()
            .map(|c| csv_escape(c))
            .collect::<Vec<_>>()
            .join(";");
        out.push_str(&line);
        out.push_str("\r\n");
    }

    out
}

pub fn write_csv_export(target_dir: &Path, timestamp_ms: u64, records: &[MatchHistoryRecord]) -> Result<PathBuf, String> {
    fs::create_dir_all(target_dir)
        .map_err(|e| format!("No se pudo crear la carpeta de exportación: {e}"))?;
    let stamp = format_utc_datetime(timestamp_ms)
        .replace(':', "")
        .replace(' ', "-")
        .replace('-', "");
    let filename = format!("historial-torneo-itf-{stamp}.csv");
    let full_path = target_dir.join(filename);
    let content = build_excel_csv(records);
    fs::write(&full_path, content)
        .map_err(|e| format!("No se pudo escribir el archivo CSV: {e}"))?;
    Ok(full_path)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::rules::{Competitor, JudgeActionKind, MatchConfig, MatchEngine};

    #[test]
    fn history_upsert_merges_tiebreaker_and_exports_excel_csv() {
        let mut engine = MatchEngine::new(MatchConfig {
            blue_competitor: "M. González".into(),
            red_competitor: "L. Pérez".into(),
            duration_seconds: 60,
            judge_count: 4,
            penalty_mode: PenaltyMode::ChiefOnly,
            category_label: None,
        })
        .unwrap();

        engine.start_or_resume().unwrap();
        engine
            .apply_judge_action(1, Competitor::Blue, JudgeActionKind::Point, 1000)
            .unwrap();
        engine
            .apply_judge_action(2, Competitor::Blue, JudgeActionKind::Point, 1100)
            .unwrap();
        engine
            .apply_judge_action(3, Competitor::Red, JudgeActionKind::Point, 1200)
            .unwrap();
        engine
            .apply_judge_action(4, Competitor::Red, JudgeActionKind::Point, 1300)
            .unwrap();
        engine.finish_by_time();

        let tmp = std::env::temp_dir().join("itf_point_system_history_test.json");
        let _ = fs::remove_file(&tmp);
        let mut store = HistoryStore::load(tmp.clone());

        let rec1 = MatchHistoryRecord::from_snapshot(
            "match-1".into(),
            1_764_250_000_000,
            &engine.snapshot(2000),
        );
        store.upsert(rec1).unwrap();
        assert_eq!(store.list().len(), 1);
        assert_eq!(store.list()[0].final_winner, Decision::Draw);

        // Ahora jugamos desempate y actualizamos el mismo match-1
        engine.create_tiebreaker(30).unwrap();
        engine.start_or_resume().unwrap();
        engine
            .apply_judge_action(1, Competitor::Blue, JudgeActionKind::Point, 3000)
            .unwrap();
        engine.finish_by_time();

        let rec2 = MatchHistoryRecord::from_snapshot(
            "match-1".into(),
            1_764_250_060_000,
            &engine.snapshot(4000),
        );
        store.upsert(rec2).unwrap();

        let list = store.list();
        assert_eq!(list.len(), 1);
        assert!(list[0].had_tiebreaker);
        assert_eq!(list[0].total_rounds, 2);
        assert_eq!(list[0].final_winner, Decision::Blue);
        assert_eq!(list[0].previous_rounds.len(), 1);

        let csv = build_excel_csv(&list);
        assert!(csv.starts_with('\u{FEFF}'));
        assert!(csv.contains("M. González;L. Pérez;4;Solo jefe de mesa;2;Sí;Azul (M. González)"));
        assert!(csv.contains("J1: 1-0 | J2: 0-0 | J3: 0-0 | J4: 0-0"));

        let _ = fs::remove_file(&tmp);
    }
}
