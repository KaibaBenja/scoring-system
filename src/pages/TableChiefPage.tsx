import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flag,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Smartphone,
  Trophy,
  Unlock,
  Volume2,
} from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import { JudgeConnectionPanel } from "../components/JudgeConnectionPanel";
import { PublicWindowButton } from "../components/PublicWindowButton";
import { playEndOfRoundHorn, primeAudio } from "../utils/sound";
import {
  formatSeconds,
  type ActionOutcome,
  type ActionResponse,
  type ActiveBracketLink,
  type Competitor,
  type Decision,
  type EndReason,
  type JudgeActionKind,
  type JudgeConnectionSlot,
  type LiveStatePayload,
  type MatchSnapshot,
  type PenaltyKind,
} from "../types/match";

interface TableChiefPageProps {
  initialSnapshot: MatchSnapshot;
  onPrepareNextMatch: () => void;
  onReturnToBracket?: (tournamentId: string) => void;
  onBackHome: () => void;
}

const STATUS_LABELS: Record<MatchSnapshot["status"], string> = {
  ready: "Lista para iniciar",
  running: "En combate",
  paused: "En pausa",
  finished: "Finalizada",
};

const END_REASON_LABELS: Record<EndReason, string> = {
  time_expired: "Tiempo cumplido",
  disqualification: "Descalificación (DQ)",
  knockout: "KO",
  abandonment: "Abandono / Lesión",
};

function describeDecision(
  decision: Decision,
  blueName: string,
  redName: string
): string {
  if (decision === "blue") return `Ganador: ${blueName} (Azul)`;
  if (decision === "red") return `Ganador: ${redName} (Rojo)`;
  return "Empate general";
}

function describeOutcome(
  outcome: ActionOutcome,
  contextLabel: string
): string {
  switch (outcome) {
    case "point_added":
      return `Punto registrado: ${contextLabel}.`;
    case "consensus_pending":
      return `${contextLabel} — esperando 2.º juez dentro de 3 segundos.`;
    case "consensus_confirmed":
      return `Consenso confirmado (2+ jueces): ${contextLabel} aplicada oficialmente.`;
    case "consensus_absorbed":
      return `${contextLabel} — toque absorbido en la misma ventana (sin duplicar).`;
    case "chief_penalty_applied":
      return `Falta directa de mesa aplicada a todos los jueces: ${contextLabel}.`;
    case "ignored":
      return `${contextLabel} ignorada (celulares bloqueados o modo Solo jefe de mesa).`;
  }
}

export function TableChiefPage({
  initialSnapshot,
  onPrepareNextMatch,
  onReturnToBracket,
  onBackHome,
}: TableChiefPageProps) {
  const [snapshot, setSnapshot] = useState<MatchSnapshot>(initialSnapshot);
  const [bracketLink, setBracketLink] = useState<ActiveBracketLink | null>(null);
  const [judgesConn, setJudgesConn] = useState<JudgeConnectionSlot[]>([]);
  const [allJudgesConnected, setAllJudgesConnected] = useState(false);
  const [disconnectedDuringMatch, setDisconnectedDuringMatch] = useState<
    number[]
  >([]);

  const [showEarlyClose, setShowEarlyClose] = useState(false);
  const [showLocalSimulator, setShowLocalSimulator] = useState(false);
  const [confirmStartWithoutAll, setConfirmStartWithoutAll] = useState(false);
  const [confirmLeaveActive, setConfirmLeaveActive] = useState<
    "setup" | "home" | null
  >(null);

  const [feedback, setFeedback] = useState<string>(
    "Verificá la conexión de los jueces y presioná Iniciar Pelea."
  );
  const [error, setError] = useState<string | null>(null);
  const [tiebreakerSeconds, setTiebreakerSeconds] = useState(60);
  const [manualReason, setManualReason] =
    useState<Exclude<EndReason, "time_expired">>("disqualification");

  const chiefOnly = snapshot.config.penaltyMode === "chief_only";
  const isActiveMatch =
    snapshot.status === "running" || snapshot.status === "paused";
  const penaltiesEnabledForChief = isActiveMatch;
  const connectedCount = judgesConn.filter(
    (j) => j.judgeId <= snapshot.config.judgeCount && j.connected
  ).length;

  // Escuchar eventos en tiempo real desde Rust (estado + bocina final)
  useEffect(() => {
    let unlistenState: (() => void) | undefined;
    let unlistenHorn: (() => void) | undefined;

    function applyLivePayload(payload: LiveStatePayload) {
      if (payload.matchState) {
        setSnapshot(payload.matchState);
      }
      setBracketLink(payload.activeBracketLink ?? null);
      setJudgesConn(payload.judges);
      setAllJudgesConnected(payload.allJudgesConnected);
      setDisconnectedDuringMatch(payload.disconnectedDuringMatch);
    }

    invoke<LiveStatePayload>("get_live_state")
      .then(applyLivePayload)
      .catch(() => {});

    listen<LiveStatePayload>("state_updated", (event) => {
      applyLivePayload(event.payload);
    })
      .then((fn) => {
        unlistenState = fn;
      })
      .catch(() => {});

    listen("match_horn", () => {
      playEndOfRoundHorn();
      setFeedback("¡Tiempo cumplido! Bocina final emitida.");
    })
      .then((fn) => {
        unlistenHorn = fn;
      })
      .catch(() => {});

    return () => {
      if (unlistenState) unlistenState();
      if (unlistenHorn) unlistenHorn();
    };
  }, []);

  const runStateCommand = useCallback(
    async (
      command: string,
      args?: Record<string, unknown>,
      message?: string
    ) => {
      setError(null);
      try {
        const updated = await invoke<MatchSnapshot>(command, args);
        setSnapshot(updated);
        if (message) setFeedback(message);
      } catch (err) {
        setError(typeof err === "string" ? err : "Error al ejecutar comando.");
      }
    },
    []
  );

  const handleStartOrResume = useCallback(
    async (force = false) => {
      primeAudio();
      if (snapshot.status === "ready" && !allJudgesConnected && !force) {
        setConfirmStartWithoutAll(true);
        return;
      }
      setConfirmStartWithoutAll(false);
      await runStateCommand(
        "start_or_resume_match",
        undefined,
        snapshot.status === "ready"
          ? "Combate iniciado. Reloj corriendo y celulares habilitados."
          : "Combate reanudado. Reloj corriendo y celulares habilitados."
      );
    },
    [allJudgesConnected, runStateCommand, snapshot.status]
  );

  const handlePause = useCallback(async () => {
    await runStateCommand(
      "pause_match",
      undefined,
      "Reloj en pausa. Celulares bloqueados automáticamente."
    );
  }, [runStateCommand]);

  // Atajo de teclado: barra espaciadora para Iniciar / Pausar / Reanudar
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.code !== "Space") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || tag === "BUTTON") {
        return;
      }
      if (snapshot.status === "running") {
        e.preventDefault();
        handlePause();
      } else if (
        snapshot.status === "paused" ||
        (snapshot.status === "ready" && allJudgesConnected)
      ) {
        e.preventDefault();
        handleStartOrResume();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [allJudgesConnected, handlePause, handleStartOrResume, snapshot.status]);

  async function handleChiefPenalty(competitor: Competitor, kind: PenaltyKind) {
    setError(null);
    const side = competitor === "blue" ? "Azul" : "Rojo";
    const label =
      kind === "warning" ? `Advertencia ${side}` : `Punto menos (−1) ${side}`;
    try {
      const res = await invoke<ActionResponse>("apply_chief_penalty", {
        competitor,
        kind,
      });
      setSnapshot(res.snapshot);
      setFeedback(describeOutcome(res.outcome, label));
    } catch (err) {
      setError(
        typeof err === "string"
          ? err
          : "Solo podés aplicar faltas con la pelea en curso o en pausa."
      );
    }
  }

  async function handleSimulatedJudgeTap(
    judgeId: number,
    competitor: Competitor,
    action: JudgeActionKind
  ) {
    setError(null);
    const side = competitor === "blue" ? "Azul" : "Rojo";
    const actionLabel =
      action === "point"
        ? "+1 punto"
        : action === "warning"
          ? "Advertencia"
          : "Punto menos (−1)";
    try {
      const res = await invoke<ActionResponse>("apply_judge_action", {
        judgeId,
        competitor,
        action,
      });
      setSnapshot(res.snapshot);
      setFeedback(
        describeOutcome(res.outcome, `Juez ${judgeId} · ${actionLabel} ${side}`)
      );
    } catch (err) {
      setError(typeof err === "string" ? err : "Error al registrar toque.");
    }
  }

  async function triggerPrepareNextMatch() {
    try {
      await invoke("prepare_next_match");
    } catch {
      // continuar aunque no esté abierta la ventana pública
    }
    if (bracketLink && onReturnToBracket) {
      onReturnToBracket(bracketLink.tournamentId);
    } else {
      onPrepareNextMatch();
    }
  }

  function requestNavigation(target: "setup" | "home") {
    if (isActiveMatch) {
      setConfirmLeaveActive(target);
      return;
    }
    if (target === "setup") triggerPrepareNextMatch();
    else onBackHome();
  }

  // Color dinámico del reloj según tiempo restante
  const clockColorClass =
    snapshot.status === "finished"
      ? "text-ink-muted"
      : snapshot.remainingSeconds <= 5
        ? "text-hong-bright"
        : snapshot.remainingSeconds <= 15
          ? "text-warning-ink"
          : "text-ink-primary";

  const hasBluePendingWarn =
    snapshot.pendingConsensus.blueWarningJudges.length > 0;
  const hasBluePendingMinus =
    snapshot.pendingConsensus.blueMinusJudges.length > 0;
  const hasRedPendingWarn =
    snapshot.pendingConsensus.redWarningJudges.length > 0;
  const hasRedPendingMinus =
    snapshot.pendingConsensus.redMinusJudges.length > 0;

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink-primary arena-grid-bg">
      <div className="h-1 w-full shrink-0 chong-hong-bar" aria-hidden="true" />

      {/* Cabecera de la mesa de control */}
      <header className="border-b border-border-subtle bg-surface/95 px-6 py-3.5 sm:px-8">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => requestNavigation("setup")}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border-strong bg-elevated px-3.5 py-2 text-sm font-semibold text-ink-primary hover:bg-interactive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chong-bright cursor-pointer"
            >
              <ArrowLeft
                className="h-4 w-4"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              {bracketLink ? "Volver a la llave" : "Nueva pelea"}
            </button>

            <BrandLogo size="sm" />
            <div>
              <h1 className="font-display text-base font-extrabold tracking-wide text-ink-primary uppercase">
                {snapshot.config.categoryLabel
                  ? snapshot.config.categoryLabel
                  : "Mesa de Control · Jefe de Mesa"}
              </h1>
              <p className="text-xs text-ink-muted">
                {bracketLink ? `${bracketLink.tournamentName} · ` : ""}
                {snapshot.config.judgeCount} jueces ·{" "}
                {chiefOnly
                  ? "Modo: Solo jefe de mesa aplica faltas"
                  : "Modo: Jueces habilitados (consenso 2+ en 3s)"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <PublicWindowButton compact />

            <button
              type="button"
              onClick={() => {
                playEndOfRoundHorn();
                setFeedback("Prueba de bocina emitida.");
              }}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border-strong bg-elevated px-3.5 py-2 text-xs font-bold text-ink-primary hover:bg-interactive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warning cursor-pointer"
            >
              <Volume2
                className="h-4 w-4 text-warning-ink"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              Probar bocina
            </button>

            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold uppercase ${
                snapshot.status === "running"
                  ? "border-ready/50 bg-ready/15 text-ready-ink"
                  : snapshot.status === "paused"
                    ? "border-warning/50 bg-warning/15 text-warning-ink"
                    : snapshot.status === "finished"
                      ? "border-hong-bright/50 bg-hong/15 text-hong-ink"
                      : "border-border-strong bg-elevated text-ink-secondary"
              }`}
            >
              {STATUS_LABELS[snapshot.status]}
            </span>

            <button
              type="button"
              onClick={() => requestNavigation("home")}
              className="inline-flex min-h-10 items-center rounded-xl border border-border-subtle bg-canvas px-3.5 py-2 text-xs font-semibold text-ink-secondary hover:border-border-strong hover:text-ink-primary cursor-pointer"
            >
              Inicio
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-6 py-5 sm:px-8">
        {/* Confirmación segura si el jefe de mesa intenta salir con pelea activa */}
        {confirmLeaveActive && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-warning bg-warning/15 px-4 py-3 text-sm font-semibold text-warning-ink"
          >
            <span>
              Hay una pelea en curso o en pausa. ¿Querés salir y descartar este
              encuentro?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmLeaveActive(null)}
                className="rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs font-bold text-ink-primary cursor-pointer"
              >
                Seguir en la pelea
              </button>
              <button
                type="button"
                onClick={() => {
                  const dest = confirmLeaveActive;
                  setConfirmLeaveActive(null);
                  if (dest === "setup") triggerPrepareNextMatch();
                  else onBackHome();
                }}
                className="rounded-lg bg-hong px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                Sí, salir
              </button>
            </div>
          </div>
        )}

        {/* Panel QR + estado en vivo de conexión de jueces */}
        <JudgeConnectionPanel
          judgeCount={snapshot.config.judgeCount}
          judges={judgesConn}
          allJudgesConnected={allJudgesConnected}
          disconnectedDuringMatch={disconnectedDuringMatch}
        />

        {/* Errores */}
        {error && (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-xl border border-hong-bright bg-hong/15 px-4 py-3 text-sm font-semibold text-hong-ink"
          >
            <AlertTriangle
              className="h-4 w-4 shrink-0"
              strokeWidth={1.85}
              aria-hidden="true"
            />
            {error}
          </div>
        )}

        {/* CENTRO DE COMANDO EN VIVO: AZUL | RELOJ Y CONTROL | ROJO */}
        <section
          aria-label="Tablero de control en vivo"
          className="grid items-stretch gap-5 lg:grid-cols-12"
        >
          {/* IZQUIERDA: CHONG (AZUL) */}
          <div className="flex flex-col justify-between rounded-2xl border-2 border-chong bg-surface p-5 shadow-xl shadow-black/40 lg:col-span-4">
            <div>
              <div className="rounded-xl bg-gradient-to-b from-chong to-chong-deep p-4 text-white">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-xs font-bold tracking-widest text-white/80 uppercase">
                      Chong · Azul
                    </p>
                    <p className="mt-0.5 truncate font-display text-2xl font-extrabold">
                      {snapshot.config.blueCompetitor}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-display text-[11px] font-bold tracking-widest text-white/80 uppercase">
                      Jueces
                    </p>
                    <p className="font-display text-6xl font-black leading-none tabular-nums">
                      {snapshot.blueVotes}
                    </p>
                  </div>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/20 pt-2.5 text-xs font-bold">
                  <div className="flex items-center gap-2">
                    <span>Adv.:</span>
                    <WarningPips count={snapshot.penalties.blueWarnings} />
                    <span className="font-mono-tabular">
                      {snapshot.penalties.blueWarnings}/3
                    </span>
                  </div>
                  <span className="rounded-md bg-canvas/35 px-2 py-0.5 font-mono-tabular">
                    Puntos menos: −{snapshot.penalties.blueMinusPoints}
                  </span>
                </div>
              </div>

              {/* Consenso pendiente en vivo para Azul */}
              {(hasBluePendingWarn || hasBluePendingMinus) && (
                <div className="mt-3 rounded-xl border border-warning/50 bg-warning/15 px-3 py-2 text-xs font-bold text-warning-ink">
                  {hasBluePendingWarn && (
                    <p>
                      Consenso Adv. Azul pendiente (J
                      {snapshot.pendingConsensus.blueWarningJudges.join(", J")}{" "}
                      — 1/2)
                    </p>
                  )}
                  {hasBluePendingMinus && (
                    <p>
                      Consenso −1 Azul pendiente (J
                      {snapshot.pendingConsensus.blueMinusJudges.join(", J")} —
                      1/2)
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Faltas directas de mesa para Azul */}
            <div className="mt-4 border-t border-border-subtle pt-4">
              <p className="mb-2 flex items-center gap-1.5 font-display text-[11px] font-bold tracking-wider text-ink-muted uppercase">
                <ShieldAlert
                  className="h-3.5 w-3.5 text-warning-ink"
                  aria-hidden="true"
                />
                Faltas directas de mesa · Azul
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={!penaltiesEnabledForChief}
                  onClick={() => handleChiefPenalty("blue", "warning")}
                  className="min-h-12 rounded-xl border border-warning/60 bg-warning/15 px-3 py-2 text-xs font-extrabold text-warning-ink hover:bg-warning/25 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  + Advertencia
                </button>
                <button
                  type="button"
                  disabled={!penaltiesEnabledForChief}
                  onClick={() => handleChiefPenalty("blue", "minus_point")}
                  className="min-h-12 rounded-xl bg-chong px-3 py-2 text-xs font-extrabold text-white hover:bg-chong-bright disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  Punto menos (−1)
                </button>
              </div>
            </div>
          </div>

          {/* CENTRO: RELOJ OFICIAL Y CONTROLES PRINCIPALES */}
          <div className="flex flex-col justify-between rounded-2xl border-2 border-border-strong bg-surface p-5 shadow-xl shadow-black/40 lg:col-span-4">
            <div className="text-center">
              <div className="flex items-center justify-center gap-2">
                <span className="rounded-full border border-border-strong bg-elevated px-3 py-1 font-display text-xs font-bold tracking-widest text-ink-secondary uppercase">
                  {snapshot.isTiebreaker
                    ? `Desempate · Round ${snapshot.roundNumber}`
                    : `Round ${snapshot.roundNumber}`}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    snapshot.judgesCanScore
                      ? "bg-ready/15 text-ready-ink"
                      : "bg-elevated text-ink-muted"
                  }`}
                >
                  {snapshot.judgesCanScore ? (
                    <>
                      <Unlock className="h-3 w-3" aria-hidden="true" />
                      Celulares activos
                    </>
                  ) : (
                    <>
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      Bloqueados
                    </>
                  )}
                </span>
              </div>

              {/* Reloj gigante */}
              <div className="my-4 rounded-2xl border border-border-strong bg-canvas py-5 shadow-inner">
                <p
                  className={`font-mono-tabular text-7xl font-black tracking-wider leading-none ${clockColorClass}`}
                >
                  {formatSeconds(snapshot.remainingSeconds)}
                </p>
                <p className="mt-2 text-xs font-semibold text-ink-muted">
                  Empates en tarjetas: {snapshot.drawVotes} · Atajo: Espacio
                </p>
              </div>

              {/* Indicador de disponibilidad antes de iniciar */}
              {snapshot.status === "ready" && (
                <div
                  className={`mb-3 rounded-xl border px-3 py-2 text-xs font-bold ${
                    allJudgesConnected
                      ? "border-ready/50 bg-ready/15 text-ready-ink"
                      : "border-warning/40 bg-warning/10 text-warning-ink"
                  }`}
                >
                  {allJudgesConnected
                    ? `Todos los jueces conectados (${connectedCount}/${snapshot.config.judgeCount}) · Listo para iniciar`
                    : `Conectados ${connectedCount}/${snapshot.config.judgeCount} jueces · Esperando conexión`}
                </div>
              )}

              {/* Confirmación si inicia sin todos los jueces conectados */}
              {confirmStartWithoutAll && snapshot.status === "ready" && (
                <div className="mb-3 rounded-xl border border-warning bg-warning/15 p-3 text-left text-xs text-warning-ink">
                  <p className="font-bold">
                    Faltan {snapshot.config.judgeCount - connectedCount} jueces
                    por conectar. ¿Querés iniciar la pelea igualmente?
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleStartOrResume(true)}
                      className="flex-1 rounded-lg bg-warning py-1.5 font-extrabold text-canvas cursor-pointer"
                    >
                      Iniciar de todos modos
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmStartWithoutAll(false)}
                      className="flex-1 rounded-lg border border-border-strong bg-surface py-1.5 font-bold text-ink-primary cursor-pointer"
                    >
                      Esperar
                    </button>
                  </div>
                </div>
              )}

              {/* Botón maestro Iniciar / Pausar / Reanudar */}
              <div className="space-y-2.5">
                {snapshot.status === "ready" && (
                  <button
                    type="button"
                    onClick={() => handleStartOrResume(false)}
                    className="inline-flex min-h-14 w-full items-center justify-center gap-2.5 rounded-xl bg-ready px-5 py-3 font-display text-xl font-black tracking-wide text-canvas uppercase transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ready cursor-pointer"
                  >
                    <Play className="h-6 w-6" aria-hidden="true" />
                    Iniciar Pelea
                  </button>
                )}

                {snapshot.status === "running" && (
                  <button
                    type="button"
                    onClick={handlePause}
                    className="inline-flex min-h-14 w-full items-center justify-center gap-2.5 rounded-xl bg-warning px-5 py-3 font-display text-xl font-black tracking-wide text-canvas uppercase transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warning cursor-pointer"
                  >
                    <Pause className="h-6 w-6" aria-hidden="true" />
                    Pausar Reloj
                  </button>
                )}

                {snapshot.status === "paused" && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleStartOrResume(true)}
                      className="inline-flex min-h-14 w-full items-center justify-center gap-2.5 rounded-xl bg-ready px-5 py-3 font-display text-xl font-black tracking-wide text-canvas uppercase transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ready cursor-pointer"
                    >
                      <Play className="h-6 w-6" aria-hidden="true" />
                      Reanudar Combate
                    </button>

                    <button
                      type="button"
                      aria-pressed={snapshot.judgesUnlockedInPause}
                      onClick={() =>
                        runStateCommand(
                          "set_pause_unlock",
                          { unlocked: !snapshot.judgesUnlockedInPause },
                          !snapshot.judgesUnlockedInPause
                            ? "Celulares destrabados manualmente en pausa."
                            : "Celulares bloqueados nuevamente en pausa."
                        )
                      }
                      className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-extrabold uppercase cursor-pointer ${
                        snapshot.judgesUnlockedInPause
                          ? "border-ready bg-ready/15 text-ready-ink"
                          : "border-border-strong bg-elevated text-ink-primary hover:bg-interactive"
                      }`}
                    >
                      {snapshot.judgesUnlockedInPause ? (
                        <Unlock className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Lock className="h-4 w-4" aria-hidden="true" />
                      )}
                      {snapshot.judgesUnlockedInPause
                        ? "Bloquear celulares en pausa"
                        : "Destrabar celulares en pausa"}
                    </button>
                  </>
                )}

                {snapshot.status === "finished" && (
                  <button
                    type="button"
                    onClick={triggerPrepareNextMatch}
                    className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-chong px-5 py-3 font-display text-lg font-black tracking-wide text-white uppercase hover:bg-chong-bright cursor-pointer"
                  >
                    {bracketLink
                      ? "Volver a la Llave (siguiente cruce)"
                      : "Preparar siguiente pelea"}
                  </button>
                )}
              </div>
            </div>

            {/* Cierre anticipado (protegido bajo despliegue para evitar toques accidentales) */}
            {snapshot.status !== "finished" && (
              <div className="mt-4 border-t border-border-subtle pt-3">
                <button
                  type="button"
                  onClick={() => setShowEarlyClose((v) => !v)}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs font-bold text-ink-muted hover:text-ink-primary cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5 uppercase">
                    <Flag className="h-3.5 w-3.5 text-hong-ink" aria-hidden="true" />
                    Cierre anticipado (DQ / KO / Abandono)
                  </span>
                  {showEarlyClose ? (
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>

                {showEarlyClose && (
                  <div className="mt-2.5 space-y-2.5 rounded-xl border border-border-strong bg-canvas p-3">
                    <select
                      aria-label="Motivo de cierre anticipado"
                      value={manualReason}
                      onChange={(e) =>
                        setManualReason(
                          e.target.value as Exclude<EndReason, "time_expired">
                        )
                      }
                      className="w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs font-semibold text-ink-primary"
                    >
                      <option value="disqualification">
                        Descalificación (DQ)
                      </option>
                      <option value="knockout">KO</option>
                      <option value="abandonment">Abandono / Lesión</option>
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowEarlyClose(false);
                          runStateCommand(
                            "close_match_manually",
                            { winner: "blue", reason: manualReason },
                            "Cierre manual: victoria para competidor Azul."
                          );
                        }}
                        className="min-h-10 rounded-lg bg-chong text-xs font-extrabold text-white hover:bg-chong-bright cursor-pointer"
                      >
                        Gana Azul
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowEarlyClose(false);
                          runStateCommand(
                            "close_match_manually",
                            { winner: "red", reason: manualReason },
                            "Cierre manual: victoria para competidor Rojo."
                          );
                        }}
                        className="min-h-10 rounded-lg bg-hong text-xs font-extrabold text-white hover:bg-hong-bright cursor-pointer"
                      >
                        Gana Rojo
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* DERECHA: HONG (ROJO) */}
          <div className="flex flex-col justify-between rounded-2xl border-2 border-hong bg-surface p-5 shadow-xl shadow-black/40 lg:col-span-4">
            <div>
              <div className="rounded-xl bg-gradient-to-b from-hong to-hong-deep p-4 text-white">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-xs font-bold tracking-widest text-white/80 uppercase">
                      Hong · Rojo
                    </p>
                    <p className="mt-0.5 truncate font-display text-2xl font-extrabold">
                      {snapshot.config.redCompetitor}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-display text-[11px] font-bold tracking-widest text-white/80 uppercase">
                      Jueces
                    </p>
                    <p className="font-display text-6xl font-black leading-none tabular-nums">
                      {snapshot.redVotes}
                    </p>
                  </div>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/20 pt-2.5 text-xs font-bold">
                  <div className="flex items-center gap-2">
                    <span>Adv.:</span>
                    <WarningPips count={snapshot.penalties.redWarnings} />
                    <span className="font-mono-tabular">
                      {snapshot.penalties.redWarnings}/3
                    </span>
                  </div>
                  <span className="rounded-md bg-canvas/35 px-2 py-0.5 font-mono-tabular">
                    Puntos menos: −{snapshot.penalties.redMinusPoints}
                  </span>
                </div>
              </div>

              {/* Consenso pendiente en vivo para Rojo */}
              {(hasRedPendingWarn || hasRedPendingMinus) && (
                <div className="mt-3 rounded-xl border border-warning/50 bg-warning/15 px-3 py-2 text-xs font-bold text-warning-ink">
                  {hasRedPendingWarn && (
                    <p>
                      Consenso Adv. Rojo pendiente (J
                      {snapshot.pendingConsensus.redWarningJudges.join(", J")} —
                      1/2)
                    </p>
                  )}
                  {hasRedPendingMinus && (
                    <p>
                      Consenso −1 Rojo pendiente (J
                      {snapshot.pendingConsensus.redMinusJudges.join(", J")} —
                      1/2)
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Faltas directas de mesa para Rojo */}
            <div className="mt-4 border-t border-border-subtle pt-4">
              <p className="mb-2 flex items-center gap-1.5 font-display text-[11px] font-bold tracking-wider text-ink-muted uppercase">
                <ShieldAlert
                  className="h-3.5 w-3.5 text-warning-ink"
                  aria-hidden="true"
                />
                Faltas directas de mesa · Rojo
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={!penaltiesEnabledForChief}
                  onClick={() => handleChiefPenalty("red", "warning")}
                  className="min-h-12 rounded-xl border border-warning/60 bg-warning/15 px-3 py-2 text-xs font-extrabold text-warning-ink hover:bg-warning/25 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  + Advertencia
                </button>
                <button
                  type="button"
                  disabled={!penaltiesEnabledForChief}
                  onClick={() => handleChiefPenalty("red", "minus_point")}
                  className="min-h-12 rounded-xl bg-hong px-3 py-2 text-xs font-extrabold text-white hover:bg-hong-bright disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  Punto menos (−1)
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Cartel de Resultado Final y Desempate */}
        {snapshot.status === "finished" && snapshot.finalWinner && (
          <section className="rounded-2xl border-2 border-warning bg-surface p-5 shadow-xl shadow-black/40">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl bg-warning/20 text-warning-ink">
                  <Trophy
                    className="h-7 w-7"
                    strokeWidth={1.85}
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <p className="font-display text-xs font-bold tracking-widest text-warning-ink uppercase">
                    Resultado Final · Round {snapshot.roundNumber} ·{" "}
                    {snapshot.endReason
                      ? END_REASON_LABELS[snapshot.endReason]
                      : ""}
                  </p>
                  <p className="font-display text-3xl font-extrabold text-ink-primary">
                    {describeDecision(
                      snapshot.finalWinner,
                      snapshot.config.blueCompetitor,
                      snapshot.config.redCompetitor
                    )}
                  </p>
                  <p className="mt-0.5 font-mono-tabular text-xs text-ink-secondary">
                    Tarjetas: Azul {snapshot.blueVotes} · Rojo{" "}
                    {snapshot.redVotes} · Empates {snapshot.drawVotes}
                  </p>
                  {bracketLink?.advanced && (
                    <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-ready/50 bg-ready/15 px-3 py-0.5 text-xs font-bold text-ready-ink">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Ganador avanzado automáticamente en «
                      {bracketLink.bracketName}»
                    </p>
                  )}
                </div>
              </div>

              {snapshot.canCreateTiebreaker && (
                <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-warning/50 bg-warning/10 p-3">
                  <span className="text-xs font-bold text-warning-ink">
                    Desempate:
                  </span>
                  {[30, 60].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setTiebreakerSeconds(sec)}
                      className={`rounded-lg px-2.5 py-1 font-mono-tabular text-xs font-bold cursor-pointer ${
                        tiebreakerSeconds === sec
                          ? "bg-warning text-canvas"
                          : "border border-border-strong bg-surface text-ink-secondary"
                      }`}
                    >
                      {formatSeconds(sec)}
                    </button>
                  ))}
                  <input
                    aria-label="Segundos personalizados para desempate"
                    type="number"
                    min={10}
                    max={600}
                    value={tiebreakerSeconds}
                    onChange={(e) =>
                      setTiebreakerSeconds(
                        Math.max(10, Number(e.target.value) || 60)
                      )
                    }
                    className="w-18 rounded-lg border border-border-strong bg-canvas px-2 py-1 font-mono-tabular text-xs font-bold text-ink-primary"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      runStateCommand(
                        "create_tiebreaker_round",
                        { durationSeconds: tiebreakerSeconds },
                        `Round de desempate creado (${formatSeconds(tiebreakerSeconds)}) desde 0 a 0.`
                      )
                    }
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-warning px-4 py-2 text-xs font-extrabold text-canvas uppercase hover:opacity-90 cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Crear Desempate
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Línea de estado / último evento */}
        <div
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-elevated/80 px-4 py-2.5 text-xs font-semibold text-ink-secondary"
        >
          <span className="flex items-center gap-2 text-ink-primary">
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-ready-ink"
              strokeWidth={1.85}
              aria-hidden="true"
            />
            {feedback}
          </span>
          <button
            type="button"
            aria-pressed={showLocalSimulator}
            onClick={() => setShowLocalSimulator((v) => !v)}
            className="rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-[11px] font-bold text-ink-muted hover:text-ink-primary cursor-pointer"
          >
            {showLocalSimulator
              ? "Ocultar simulador de prueba en PC"
              : "Mostrar simulador de prueba en PC"}
          </button>
        </div>

        {/* Tarjetas individuales en vivo de cada juez */}
        <section aria-label="Tarjetas individuales de jueces">
          <div
            className={`grid gap-4 ${
              snapshot.config.judgeCount === 4
                ? "md:grid-cols-2 xl:grid-cols-4"
                : "md:grid-cols-3"
            }`}
          >
            {snapshot.judges.map((card) => {
              const conn = judgesConn.find((j) => j.judgeId === card.judgeId);
              const isOnline = Boolean(conn?.connected);
              const dropped = disconnectedDuringMatch.includes(card.judgeId);

              return (
                <div
                  key={card.judgeId}
                  className={`flex flex-col justify-between rounded-2xl border bg-surface p-4 ${
                    dropped
                      ? "border-alert"
                      : isOnline
                        ? "border-ready/50"
                        : "border-border-strong"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between border-b border-border-subtle pb-2.5">
                      <div className="flex items-center gap-2">
                        <Smartphone
                          className={`h-4 w-4 ${
                            dropped
                              ? "text-alert-ink"
                              : isOnline
                                ? "text-ready-ink"
                                : "text-ink-muted"
                          }`}
                          strokeWidth={1.85}
                          aria-hidden="true"
                        />
                        <span className="font-display text-sm font-extrabold tracking-wide text-ink-primary uppercase">
                          Juez {card.judgeId}
                        </span>
                      </div>

                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                          card.winner === "blue"
                            ? "bg-chong text-white"
                            : card.winner === "red"
                              ? "bg-hong text-white"
                              : "bg-elevated text-ink-secondary"
                        }`}
                      >
                        {card.winner === "blue"
                          ? "Azul"
                          : card.winner === "red"
                            ? "Rojo"
                            : "Empate"}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                      <div className="rounded-xl border border-chong/40 bg-chong/10 py-2">
                        <p className="text-[11px] font-bold text-chong-ink uppercase">
                          Azul
                        </p>
                        <p className="font-display text-3xl font-black tabular-nums text-ink-primary">
                          {card.blueNet}
                        </p>
                        <p className="font-mono-tabular text-[11px] text-ink-muted">
                          +{card.bluePoints} pts
                        </p>
                      </div>
                      <div className="rounded-xl border border-hong/40 bg-hong/10 py-2">
                        <p className="text-[11px] font-bold text-hong-ink uppercase">
                          Rojo
                        </p>
                        <p className="font-display text-3xl font-black tabular-nums text-ink-primary">
                          {card.redNet}
                        </p>
                        <p className="font-mono-tabular text-[11px] text-ink-muted">
                          +{card.redPoints} pts
                        </p>
                      </div>
                    </div>
                  </div>

                  {showLocalSimulator && (
                    <div className="mt-3 space-y-2 border-t border-border-subtle pt-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={!snapshot.judgesCanScore}
                          onClick={() =>
                            handleSimulatedJudgeTap(
                              card.judgeId,
                              "blue",
                              "point"
                            )
                          }
                          className="min-h-10 rounded-xl bg-chong font-display text-sm font-black text-white hover:bg-chong-bright disabled:opacity-40 cursor-pointer"
                        >
                          +1 Azul
                        </button>
                        <button
                          type="button"
                          disabled={!snapshot.judgesCanScore}
                          onClick={() =>
                            handleSimulatedJudgeTap(
                              card.judgeId,
                              "red",
                              "point"
                            )
                          }
                          className="min-h-10 rounded-xl bg-hong font-display text-sm font-black text-white hover:bg-hong-bright disabled:opacity-40 cursor-pointer"
                        >
                          +1 Rojo
                        </button>
                      </div>

                      {!chiefOnly && (
                        <div className="grid grid-cols-2 gap-2">
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              disabled={!snapshot.judgesCanScore}
                              onClick={() =>
                                handleSimulatedJudgeTap(
                                  card.judgeId,
                                  "blue",
                                  "warning"
                                )
                              }
                              className="min-h-8 rounded-lg border border-warning/50 bg-warning/15 text-[11px] font-bold text-warning-ink disabled:opacity-40 cursor-pointer"
                            >
                              Adv.
                            </button>
                            <button
                              type="button"
                              disabled={!snapshot.judgesCanScore}
                              onClick={() =>
                                handleSimulatedJudgeTap(
                                  card.judgeId,
                                  "blue",
                                  "minus_point"
                                )
                              }
                              className="min-h-8 rounded-lg border border-chong-bright/50 bg-chong/20 text-[11px] font-bold text-chong-ink disabled:opacity-40 cursor-pointer"
                            >
                              −1
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              disabled={!snapshot.judgesCanScore}
                              onClick={() =>
                                handleSimulatedJudgeTap(
                                  card.judgeId,
                                  "red",
                                  "warning"
                                )
                              }
                              className="min-h-8 rounded-lg border border-warning/50 bg-warning/15 text-[11px] font-bold text-warning-ink disabled:opacity-40 cursor-pointer"
                            >
                              Adv.
                            </button>
                            <button
                              type="button"
                              disabled={!snapshot.judgesCanScore}
                              onClick={() =>
                                handleSimulatedJudgeTap(
                                  card.judgeId,
                                  "red",
                                  "minus_point"
                                )
                              }
                              className="min-h-8 rounded-lg border border-hong-bright/50 bg-hong/20 text-[11px] font-bold text-hong-ink disabled:opacity-40 cursor-pointer"
                            >
                              −1
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Rounds previos (si hubo desempate) */}
        {snapshot.previousRounds.length > 0 && (
          <section className="rounded-2xl border border-border-subtle bg-surface p-4">
            <h2 className="font-display text-xs font-bold tracking-widest text-ink-secondary uppercase">
              Rounds anteriores de esta pelea
            </h2>
            <div className="mt-2.5 flex flex-wrap gap-2.5">
              {snapshot.previousRounds.map((r) => (
                <div
                  key={r.roundNumber}
                  className="rounded-xl border border-border-subtle bg-elevated px-3.5 py-2 text-xs"
                >
                  <span className="font-bold text-ink-primary">
                    Round {r.roundNumber} ({formatSeconds(r.durationSeconds)})
                  </span>{" "}
                  ·{" "}
                  <span className="font-mono-tabular text-ink-secondary">
                    Azul {r.blueVotes} - Rojo {r.redVotes} (Empates{" "}
                    {r.drawVotes})
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function WarningPips({ count }: { count: number }) {
  return (
    <span className="inline-flex items-center gap-1" aria-hidden="true">
      {[1, 2, 3].map((pip) => (
        <span
          key={pip}
          className={`h-2.5 w-2.5 rounded-full border ${
            pip <= count
              ? "border-warning bg-warning"
              : "border-white/40 bg-transparent"
          }`}
        />
      ))}
    </span>
  );
}
