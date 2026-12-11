import { useState, type FormEvent } from "react";
import { Play, ShieldAlert, Users, X } from "lucide-react";
import {
  formatSeconds,
  type MatchConfig,
  type PenaltyMode,
} from "../types/match";
import type { Bracket, BracketMatch } from "../types/brackets";
import { roundLabel } from "../types/brackets";

interface LaunchBracketMatchModalProps {
  bracket: Bracket;
  match: BracketMatch;
  defaultConfig?: MatchConfig | null;
  onClose: () => void;
  onConfirm: (settings: {
    durationSeconds: number;
    judgeCount: 3 | 4;
    penaltyMode: PenaltyMode;
  }) => Promise<void>;
}

const PRESETS = [
  { label: "0:30", seconds: 30 },
  { label: "1:00", seconds: 60 },
  { label: "1:30", seconds: 90 },
  { label: "2:00", seconds: 120 },
  { label: "3:00", seconds: 180 },
];

export function LaunchBracketMatchModal({
  bracket,
  match,
  defaultConfig,
  onClose,
  onConfirm,
}: LaunchBracketMatchModalProps) {
  const initialSecs = defaultConfig?.durationSeconds ?? 120;
  const [minutes, setMinutes] = useState(Math.floor(initialSecs / 60));
  const [seconds, setSeconds] = useState(initialSecs % 60);
  const [judgeCount, setJudgeCount] = useState<3 | 4>(
    defaultConfig?.judgeCount ?? 4
  );
  const [penaltyMode, setPenaltyMode] = useState<PenaltyMode>(
    defaultConfig?.penaltyMode ?? "judges_with_consensus"
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalSeconds = minutes * 60 + seconds;
  const roundName = match.isThirdPlace
    ? "3.º Puesto"
    : roundLabel(match.roundIndex, bracket.totalRounds);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (totalSeconds < 10 || totalSeconds > 3600) {
      setError("La duración debe estar entre 10 segundos y 60 minutos.");
      return;
    }
    setSubmitting(true);
    try {
      await onConfirm({
        durationSeconds: totalSeconds,
        judgeCount,
        penaltyMode,
      });
    } catch (err) {
      setError(
        typeof err === "string"
          ? err
          : "No se pudo enviar el combate a la Mesa de Control."
      );
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="launch-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/85 p-4 backdrop-blur-xs"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xl overflow-hidden rounded-2xl border-2 border-chong/70 bg-surface shadow-2xl"
      >
        <div className="h-1 w-full chong-hong-bar" aria-hidden="true" />

        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-6 py-4">
          <div>
            <p className="font-display text-xs font-bold tracking-widest text-warning-ink uppercase">
              {bracket.name} · {roundName}
            </p>
            <h2
              id="launch-modal-title"
              className="mt-0.5 font-display text-xl font-extrabold text-ink-primary uppercase"
            >
              Enviar Combate a Mesa de Control
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-muted hover:bg-elevated hover:text-ink-primary cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-hong-bright bg-hong/15 px-3.5 py-2.5 text-xs font-bold text-hong-ink"
            >
              {error}
            </div>
          )}

          {/* Competidores precargados */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border-2 border-chong bg-chong/15 p-3">
              <p className="font-display text-[11px] font-extrabold text-chong-ink uppercase">
                Chong · Azul
              </p>
              <p className="mt-0.5 truncate font-display text-base font-black text-ink-primary">
                {match.blue?.name}
              </p>
              {match.blue?.dojang && (
                <p className="truncate text-[11px] text-ink-muted">
                  {match.blue.dojang}
                </p>
              )}
            </div>

            <div className="rounded-xl border-2 border-hong bg-hong/15 p-3">
              <p className="font-display text-[11px] font-extrabold text-hong-ink uppercase">
                Hong · Rojo
              </p>
              <p className="mt-0.5 truncate font-display text-base font-black text-ink-primary">
                {match.red?.name}
              </p>
              {match.red?.dojang && (
                <p className="truncate text-[11px] text-ink-muted">
                  {match.red.dojang}
                </p>
              )}
            </div>
          </div>

          {/* Duración */}
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-ink-secondary">
              <span className="uppercase">Duración del round</span>
              <span className="font-mono-tabular text-chong-ink">
                {formatSeconds(totalSeconds)}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.seconds}
                  type="button"
                  onClick={() => {
                    setMinutes(Math.floor(p.seconds / 60));
                    setSeconds(p.seconds % 60);
                  }}
                  className={`min-h-9 rounded-lg border font-mono-tabular text-xs font-bold cursor-pointer ${
                    totalSeconds === p.seconds
                      ? "border-chong-bright bg-chong text-white"
                      : "border-border-subtle bg-elevated text-ink-secondary hover:text-ink-primary"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              <input
                type="number"
                min={0}
                max={60}
                value={minutes}
                onChange={(e) =>
                  setMinutes(Math.max(0, Math.min(60, Number(e.target.value) || 0)))
                }
                aria-label="Minutos"
                className="rounded-lg border border-border-strong bg-canvas px-3 py-1.5 font-mono-tabular text-xs font-bold text-ink-primary"
              />
              <input
                type="number"
                min={0}
                max={59}
                value={seconds}
                onChange={(e) =>
                  setSeconds(Math.max(0, Math.min(59, Number(e.target.value) || 0)))
                }
                aria-label="Segundos"
                className="rounded-lg border border-border-strong bg-canvas px-3 py-1.5 font-mono-tabular text-xs font-bold text-ink-primary"
              />
            </div>
          </div>

          {/* Jueces y modalidad de faltas */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ink-secondary uppercase">
                <Users className="h-3.5 w-3.5 text-chong-ink" aria-hidden="true" />
                Jueces
              </p>
              <div className="grid grid-cols-2 gap-2">
                {([3, 4] as const).map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setJudgeCount(cnt)}
                    className={`min-h-10 rounded-xl border font-display text-sm font-extrabold uppercase cursor-pointer ${
                      judgeCount === cnt
                        ? "border-chong-bright bg-chong text-white"
                        : "border-border-subtle bg-elevated text-ink-secondary"
                    }`}
                  >
                    {cnt} jueces
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ink-secondary uppercase">
                <ShieldAlert
                  className="h-3.5 w-3.5 text-warning-ink"
                  aria-hidden="true"
                />
                Faltas
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPenaltyMode("judges_with_consensus")}
                  className={`min-h-10 rounded-xl border px-2 text-xs font-bold cursor-pointer ${
                    penaltyMode === "judges_with_consensus"
                      ? "border-warning bg-warning/20 text-warning-ink"
                      : "border-border-subtle bg-elevated text-ink-secondary"
                  }`}
                >
                  Jueces (6 bot.)
                </button>
                <button
                  type="button"
                  onClick={() => setPenaltyMode("chief_only")}
                  className={`min-h-10 rounded-xl border px-2 text-xs font-bold cursor-pointer ${
                    penaltyMode === "chief_only"
                      ? "border-chong-bright bg-chong/20 text-chong-ink"
                      : "border-border-subtle bg-elevated text-ink-secondary"
                  }`}
                >
                  Solo mesa (2)
                </button>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-ink-muted">
            Al finalizar este combate con un ganador, la llave avanzará
            automáticamente a la siguiente ronda.
          </p>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-border-subtle bg-canvas/80 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-xl border border-border-strong bg-elevated px-4 py-2 text-xs font-bold text-ink-secondary hover:text-ink-primary cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-ready px-5 py-2 text-xs font-extrabold text-canvas uppercase hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            {submitting ? "Abriendo Mesa..." : "Abrir en Mesa de Control"}
          </button>
        </div>
      </form>
    </div>
  );
}
