import { useState, type FormEvent } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import { PublicWindowButton } from "../components/PublicWindowButton";
import {
  formatSeconds,
  type MatchConfig,
  type MatchSnapshot,
  type PenaltyMode,
} from "../types/match";

interface SetupPageProps {
  initialConfig?: MatchConfig | null;
  onBackHome: () => void;
  onGoTutorial: () => void;
  onMatchCreated: (snapshot: MatchSnapshot) => void;
}

const DURATION_PRESETS = [
  { label: "1:00", seconds: 60 },
  { label: "1:30", seconds: 90 },
  { label: "2:00", seconds: 120 },
  { label: "3:00", seconds: 180 },
];

export function SetupPage({
  initialConfig,
  onBackHome,
  onGoTutorial,
  onMatchCreated,
}: SetupPageProps) {
  const defaultDuration = initialConfig?.durationSeconds ?? 120;
  const [blueCompetitor, setBlueCompetitor] = useState(
    initialConfig?.blueCompetitor ?? ""
  );
  const [redCompetitor, setRedCompetitor] = useState(
    initialConfig?.redCompetitor ?? ""
  );
  const [minutes, setMinutes] = useState(Math.floor(defaultDuration / 60));
  const [seconds, setSeconds] = useState(defaultDuration % 60);
  const [judgeCount, setJudgeCount] = useState<3 | 4>(
    initialConfig?.judgeCount ?? 4
  );
  const [penaltyMode, setPenaltyMode] = useState<PenaltyMode>(
    initialConfig?.penaltyMode ?? "judges_with_consensus"
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const totalSeconds = minutes * 60 + seconds;

  function applyPreset(presetSeconds: number) {
    setMinutes(Math.floor(presetSeconds / 60));
    setSeconds(presetSeconds % 60);
    setErrorMessage(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMessage(null);

    const blue = blueCompetitor.trim();
    const red = redCompetitor.trim();

    if (!blue) {
      setErrorMessage("Ingresá el nombre o número del competidor Azul.");
      return;
    }
    if (!red) {
      setErrorMessage("Ingresá el nombre o número del competidor Rojo.");
      return;
    }
    if (totalSeconds < 10 || totalSeconds > 3600) {
      setErrorMessage(
        "La duración de la pelea debe estar entre 10 segundos y 60 minutos."
      );
      return;
    }

    const config: MatchConfig = {
      blueCompetitor: blue,
      redCompetitor: red,
      durationSeconds: totalSeconds,
      judgeCount,
      penaltyMode,
    };

    setSubmitting(true);
    try {
      const snapshot = await invoke<MatchSnapshot>("create_match", { config });
      onMatchCreated(snapshot);
    } catch (err) {
      setErrorMessage(
        typeof err === "string"
          ? err
          : "No se pudo crear la pelea. Verificá que la app esté abierta en Tauri."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink-primary arena-grid-bg">
      <div className="h-1 w-full shrink-0 chong-hong-bar" aria-hidden="true" />

      {/* Encabezado */}
      <header className="border-b border-border-subtle bg-surface/95 px-6 py-4 sm:px-8">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border-strong bg-elevated px-3.5 py-2 text-sm font-semibold text-ink-primary transition-colors duration-150 hover:bg-interactive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chong-bright cursor-pointer"
            >
              <ArrowLeft
                className="h-4 w-4"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              Inicio
            </button>

            <div className="flex items-center gap-3">
              <BrandLogo size="sm" />
              <div>
                <h1 className="font-display text-base font-bold tracking-wide text-ink-primary uppercase">
                  Configurar Pelea
                </h1>
                <p className="text-xs text-ink-muted">
                  Armado de encuentro · Taekwondo ITF (1 round)
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <PublicWindowButton compact />
            <button
              type="button"
              onClick={onGoTutorial}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border-strong bg-elevated px-3.5 py-2 text-sm font-semibold text-ink-primary transition-colors duration-150 hover:bg-interactive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warning cursor-pointer"
            >
              <BookOpen
                className="h-4 w-4 text-warning-ink"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              Tutorial
            </button>
          </div>
        </div>
      </header>

      {/* Formulario principal */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-6 py-8 sm:px-8">
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          {/* Error inline */}
          {errorMessage && (
            <div
              role="alert"
              className="flex items-center gap-3 rounded-xl border border-hong-bright bg-hong/15 px-4 py-3 text-sm font-semibold text-hong-ink"
            >
              <AlertCircle
                className="h-5 w-5 shrink-0"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Bloque 1: Competidores Azul vs Rojo */}
          <section
            aria-labelledby="competitors-heading"
            className="rounded-2xl border border-border-strong bg-surface p-6"
          >
            <h2
              id="competitors-heading"
              className="font-display text-sm font-bold tracking-widest text-ink-secondary uppercase"
            >
              01 · Competidores
            </h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {/* Azul (Chong) */}
              <div className="rounded-xl border-2 border-chong bg-chong/10 p-4">
                <label
                  htmlFor="blue-competitor"
                  className="flex items-center justify-between font-display text-xs font-extrabold tracking-wider text-chong-ink uppercase"
                >
                  <span>Competidor Azul (Chong)</span>
                  <span className="h-2.5 w-2.5 rounded-sm bg-chong" aria-hidden="true" />
                </label>
                <input
                  id="blue-competitor"
                  type="text"
                  value={blueCompetitor}
                  onChange={(e) => {
                    setBlueCompetitor(e.target.value);
                    setErrorMessage(null);
                  }}
                  placeholder="Ej: #14 · M. González"
                  maxLength={60}
                  className="mt-2.5 w-full rounded-xl border border-border-strong bg-canvas px-4 py-3 text-base font-semibold text-ink-primary placeholder:text-ink-muted focus:border-chong-bright focus:outline-none focus:ring-2 focus:ring-chong-bright"
                />
              </div>

              {/* Rojo (Hong) */}
              <div className="rounded-xl border-2 border-hong bg-hong/10 p-4">
                <label
                  htmlFor="red-competitor"
                  className="flex items-center justify-between font-display text-xs font-extrabold tracking-wider text-hong-ink uppercase"
                >
                  <span>Competidor Rojo (Hong)</span>
                  <span className="h-2.5 w-2.5 rounded-sm bg-hong" aria-hidden="true" />
                </label>
                <input
                  id="red-competitor"
                  type="text"
                  value={redCompetitor}
                  onChange={(e) => {
                    setRedCompetitor(e.target.value);
                    setErrorMessage(null);
                  }}
                  placeholder="Ej: #22 · L. Pérez"
                  maxLength={60}
                  className="mt-2.5 w-full rounded-xl border border-border-strong bg-canvas px-4 py-3 text-base font-semibold text-ink-primary placeholder:text-ink-muted focus:border-hong-bright focus:outline-none focus:ring-2 focus:ring-hong-bright"
                />
              </div>
            </div>
          </section>

          {/* Bloque 2: Tiempo y Cantidad de Jueces */}
          <div className="grid gap-6 md:grid-cols-2">
            {/* Tiempo de pelea */}
            <section
              aria-labelledby="duration-heading"
              className="rounded-2xl border border-border-strong bg-surface p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="duration-heading"
                  className="flex items-center gap-2 font-display text-sm font-bold tracking-widest text-ink-secondary uppercase"
                >
                  <Clock
                    className="h-4 w-4 text-chong-ink"
                    strokeWidth={1.85}
                    aria-hidden="true"
                  />
                  02 · Tiempo de pelea
                </h2>
                <span className="rounded-lg border border-border-strong bg-canvas px-2.5 py-1 font-mono-tabular text-sm font-bold text-ink-primary">
                  {formatSeconds(totalSeconds)}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-4 gap-2">
                {DURATION_PRESETS.map((preset) => {
                  const selected = totalSeconds === preset.seconds;
                  return (
                    <button
                      key={preset.seconds}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => applyPreset(preset.seconds)}
                      className={`min-h-11 rounded-xl border font-mono-tabular text-sm font-bold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chong-bright cursor-pointer ${
                        selected
                          ? "border-chong-bright bg-chong text-white"
                          : "border-border-subtle bg-elevated text-ink-secondary hover:border-border-strong hover:text-ink-primary"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="round-minutes"
                    className="block text-xs font-semibold text-ink-muted"
                  >
                    Minutos
                  </label>
                  <input
                    id="round-minutes"
                    type="number"
                    min={0}
                    max={60}
                    value={minutes}
                    onChange={(e) => {
                      const val = Math.max(
                        0,
                        Math.min(60, Number(e.target.value) || 0)
                      );
                      setMinutes(val);
                      setErrorMessage(null);
                    }}
                    className="mt-1.5 w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 font-mono-tabular text-base font-bold text-ink-primary focus:border-chong-bright focus:outline-none focus:ring-2 focus:ring-chong-bright"
                  />
                </div>
                <div>
                  <label
                    htmlFor="round-seconds"
                    className="block text-xs font-semibold text-ink-muted"
                  >
                    Segundos
                  </label>
                  <input
                    id="round-seconds"
                    type="number"
                    min={0}
                    max={59}
                    value={seconds}
                    onChange={(e) => {
                      const val = Math.max(
                        0,
                        Math.min(59, Number(e.target.value) || 0)
                      );
                      setSeconds(val);
                      setErrorMessage(null);
                    }}
                    className="mt-1.5 w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 font-mono-tabular text-base font-bold text-ink-primary focus:border-chong-bright focus:outline-none focus:ring-2 focus:ring-chong-bright"
                  />
                </div>
              </div>
            </section>

            {/* Cantidad de jueces */}
            <section
              aria-labelledby="judges-heading"
              className="rounded-2xl border border-border-strong bg-surface p-6"
            >
              <h2
                id="judges-heading"
                className="flex items-center gap-2 font-display text-sm font-bold tracking-widest text-ink-secondary uppercase"
              >
                <Users
                  className="h-4 w-4 text-hong-ink"
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
                03 · Cantidad de jueces
              </h2>
              <p className="mt-1.5 text-xs text-ink-muted">
                Cada juez lleva su tarjeta individual. Gana quien obtenga
                mayoría de tarjetas.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3">
                {([3, 4] as const).map((count) => {
                  const selected = judgeCount === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setJudgeCount(count)}
                      className={`flex flex-col items-center justify-center rounded-xl border-2 px-4 py-5 text-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chong-bright cursor-pointer ${
                        selected
                          ? "border-chong-bright bg-chong/20 text-ink-primary"
                          : "border-border-subtle bg-elevated text-ink-secondary hover:border-border-strong"
                      }`}
                    >
                      <span className="font-display text-4xl font-black tabular-nums text-ink-primary">
                        {count}
                      </span>
                      <span className="mt-1 font-display text-xs font-bold tracking-wider uppercase">
                        Jueces en silla
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Bloque 3: Modalidad de advertencias y puntos menos */}
          <section
            aria-labelledby="penalty-mode-heading"
            className="rounded-2xl border border-border-strong bg-surface p-6"
          >
            <h2
              id="penalty-mode-heading"
              className="flex items-center gap-2 font-display text-sm font-bold tracking-widest text-ink-secondary uppercase"
            >
              <ShieldAlert
                className="h-4 w-4 text-warning-ink"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              04 · Control de advertencias y puntos menos
            </h2>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <button
                type="button"
                aria-pressed={penaltyMode === "judges_with_consensus"}
                onClick={() => setPenaltyMode("judges_with_consensus")}
                className={`flex flex-col items-start rounded-xl border-2 p-5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warning cursor-pointer ${
                  penaltyMode === "judges_with_consensus"
                    ? "border-warning bg-warning/15"
                    : "border-border-subtle bg-elevated hover:border-border-strong"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="font-display text-base font-bold tracking-wide text-ink-primary uppercase">
                    Jueces habilitados (6 botones)
                  </span>
                  <span className="rounded-full border border-warning/40 bg-surface px-2.5 py-0.5 font-mono-tabular text-[11px] font-bold text-warning-ink">
                    Consenso 2+ / 3s
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                  Los jueces pueden marcar advertencias y −1 desde el celular.
                  Cada falta requiere coincidencia de <strong>al menos 2 jueces en 3 segundos</strong>.
                  El jefe de mesa también puede aplicar faltas de forma directa.
                </p>
              </button>

              <button
                type="button"
                aria-pressed={penaltyMode === "chief_only"}
                onClick={() => setPenaltyMode("chief_only")}
                className={`flex flex-col items-start rounded-xl border-2 p-5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chong-bright cursor-pointer ${
                  penaltyMode === "chief_only"
                    ? "border-chong-bright bg-chong/20"
                    : "border-border-subtle bg-elevated hover:border-border-strong"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="font-display text-base font-bold tracking-wide text-ink-primary uppercase">
                    Solo jefe de mesa (2 botones)
                  </span>
                  <span className="rounded-full border border-chong-bright/40 bg-surface px-2.5 py-0.5 font-mono-tabular text-[11px] font-bold text-chong-ink">
                    Oculta faltas en móvil
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                  En los celulares de los jueces desaparecen los botones de
                  advertencia y −1 (solo ven <strong>+1 Azul</strong> y{" "}
                  <strong>+1 Rojo</strong>). Únicamente el jefe de mesa aplica
                  advertencias y puntos menos para todos los jueces.
                </p>
              </button>
            </div>
          </section>

          {/* Barra inferior de confirmación */}
          <div className="flex flex-col items-stretch justify-between gap-4 rounded-2xl border border-border-subtle bg-surface px-6 py-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3 text-xs text-ink-secondary">
              <ShieldCheck
                className="h-5 w-5 shrink-0 text-ready-ink"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              <span>
                Regla activa: <strong>3 advertencias = −1 punto global</strong>{" "}
                y reinicio a 0.
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-chong px-6 py-3 font-display text-base font-extrabold tracking-wide text-white uppercase transition-colors duration-150 hover:bg-chong-bright disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chong-bright focus-visible:ring-offset-2 focus-visible:ring-offset-surface cursor-pointer"
            >
              {submitting ? "Creando pelea..." : "Confirmar y abrir Mesa de Control"}
              <ArrowRight
                className="h-5 w-5"
                strokeWidth={2}
                aria-hidden="true"
              />
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
