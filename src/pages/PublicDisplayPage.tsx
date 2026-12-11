import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Maximize2, Trophy } from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import {
  formatSeconds,
  type EndReason,
  type LiveStatePayload,
  type MatchSnapshot,
  type PublicDisplayMode,
} from "../types/match";

const END_REASON_BADGE: Record<EndReason, string> = {
  time_expired: "POR DECISIÓN DE JUECES",
  disqualification: "POR DESCALIFICACIÓN (DQ)",
  knockout: "POR KO",
  abandonment: "POR ABANDONO / LESIÓN",
};

export function PublicDisplayPage() {
  const [match, setMatch] = useState<MatchSnapshot | null>(null);
  const [displayMode, setDisplayMode] = useState<PublicDisplayMode>("preparing");

  useEffect(() => {
    let unlisten: (() => void) | undefined;

    function applyPayload(payload: LiveStatePayload) {
      setMatch(payload.matchState);
      setDisplayMode(payload.publicDisplayMode);
    }

    invoke<LiveStatePayload>("get_live_state")
      .then(applyPayload)
      .catch(() => {});

    listen<LiveStatePayload>("state_updated", (event) => {
      applyPayload(event.payload);
    })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "F11") {
        e.preventDefault();
        invoke("toggle_public_fullscreen").catch(() => {});
      }
    }
    window.addEventListener("keydown", onKeyDown);

    return () => {
      if (unlisten) unlisten();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  function handleToggleFullscreen() {
    invoke("toggle_public_fullscreen").catch(() => {});
  }

  // Modo espera / preparando siguiente encuentro
  if (displayMode === "preparing" || !match) {
    return (
      <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-canvas text-ink-primary arena-grid-bg select-none">
        <div className="h-2 w-full shrink-0 chong-hong-bar" aria-hidden="true" />

        {/* Botón discreto de pantalla completa (solo visible al pasar el mouse) */}
        <button
          type="button"
          onClick={handleToggleFullscreen}
          title="Alternar pantalla completa (F11)"
          className="absolute right-5 top-6 inline-flex items-center gap-1.5 rounded-xl border border-border-strong bg-surface/90 px-3 py-2 text-xs font-semibold text-ink-secondary opacity-0 transition-opacity hover:opacity-100 focus:opacity-100 cursor-pointer"
        >
          <Maximize2 className="h-4 w-4" aria-hidden="true" />
          Pantalla completa (F11)
        </button>

        <main className="flex flex-1 flex-col items-center justify-center px-8 text-center">
          <BrandLogo size="lg" className="mb-8 scale-125" />

          <p className="font-display text-lg font-bold tracking-[0.25em] text-ink-secondary uppercase sm:text-2xl">
            ITF Point System · Taekwondo ITF
          </p>

          <h1
            className="mt-5 max-w-5xl font-display font-black tracking-wide text-ink-primary uppercase leading-tight"
            style={{ fontSize: "clamp(2.5rem, 6.2vw, 5.75rem)" }}
          >
            Preparando siguiente encuentro
          </h1>

          <div className="mt-8 inline-flex items-center gap-3 rounded-full border border-border-strong bg-surface px-6 py-2.5">
            <span
              className="h-3 w-3 rounded-full bg-chong-bright"
              aria-hidden="true"
            />
            <span className="font-display text-sm font-bold tracking-widest text-ink-secondary uppercase sm:text-base">
              Competencia oficial por puntos
            </span>
            <span
              className="h-3 w-3 rounded-full bg-hong-bright"
              aria-hidden="true"
            />
          </div>
        </main>

        <div className="h-2 w-full shrink-0 chong-hong-bar" aria-hidden="true" />
      </div>
    );
  }

  const isFinished = match.status === "finished";
  const blueWon = isFinished && match.finalWinner === "blue";
  const redWon = isFinished && match.finalWinner === "red";
  const isDrawFinal = isFinished && match.finalWinner === "draw";

  const clockColor = isFinished
    ? "text-ink-muted"
    : match.remainingSeconds <= 5
      ? "text-hong-bright"
      : match.remainingSeconds <= 15
        ? "text-warning-ink"
        : "text-ink-primary";

  const statusText =
    match.status === "running"
      ? "EN COMBATE"
      : match.status === "paused"
        ? "PAUSA"
        : match.status === "finished"
          ? "FINALIZADA"
          : "LISTA";

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-canvas text-ink-primary select-none">
      <div className="h-1.5 w-full shrink-0 chong-hong-bar" aria-hidden="true" />

      {/* Banda de categoría / llave si la pelea proviene de un torneo */}
      {match.config.categoryLabel && (
        <div className="shrink-0 border-b border-border-subtle bg-elevated px-6 py-1.5 text-center">
          <p className="truncate font-display text-sm font-extrabold tracking-[0.16em] text-warning-ink uppercase sm:text-base">
            {match.config.categoryLabel}
          </p>
        </div>
      )}

      {/* Botón discreto de pantalla completa en esquina */}
      <button
        type="button"
        onClick={handleToggleFullscreen}
        title="Alternar pantalla completa (F11)"
        className="absolute right-3 top-3 z-20 inline-flex items-center gap-1 rounded-lg border border-border-strong bg-surface/90 px-2.5 py-1.5 text-[11px] font-bold text-ink-secondary opacity-0 transition-opacity hover:opacity-100 focus:opacity-100 cursor-pointer"
      >
        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
        F11
      </button>

      {/* 1) CABECERA: Nombres, Faltas y Reloj Central */}
      <header className="grid shrink-0 grid-cols-12 items-center gap-3 border-b border-border-subtle bg-surface px-5 py-3 sm:px-8">
        {/* Competidor Azul */}
        <div className="col-span-4 min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="h-3.5 w-3.5 shrink-0 rounded-sm bg-chong"
              aria-hidden="true"
            />
            <span className="font-display text-xs font-extrabold tracking-widest text-chong-ink uppercase sm:text-sm">
              Chong · Azul
            </span>
          </div>
          <p
            className="mt-0.5 truncate font-display font-black text-ink-primary"
            style={{ fontSize: "clamp(1.35rem, 2.8vw, 2.6rem)" }}
          >
            {match.config.blueCompetitor}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs font-bold sm:text-sm">
            <span className="inline-flex items-center gap-1.5 text-warning-ink">
              Adv.:
              <PublicWarningPips count={match.penalties.blueWarnings} />
            </span>
            <span className="rounded-md border border-chong-bright/40 bg-chong/15 px-2 py-0.5 font-mono-tabular text-chong-ink">
              −{match.penalties.blueMinusPoints}
            </span>
          </div>
        </div>

        {/* Reloj Central */}
        <div className="col-span-4 flex flex-col items-center justify-center text-center">
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-border-strong bg-elevated px-3 py-0.5 font-display text-xs font-extrabold tracking-widest text-ink-secondary uppercase sm:text-sm">
              {match.isTiebreaker
                ? `DESEMPATE · R${match.roundNumber}`
                : `ROUND ${match.roundNumber}`}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 font-display text-xs font-extrabold tracking-wider uppercase ${
                match.status === "running"
                  ? "bg-ready/20 text-ready-ink"
                  : match.status === "paused"
                    ? "bg-warning/20 text-warning-ink"
                    : "bg-elevated text-ink-muted"
              }`}
            >
              {statusText}
            </span>
          </div>

          <p
            className={`mt-1 font-mono-tabular font-black leading-none tracking-wider ${clockColor}`}
            style={{ fontSize: "clamp(2.75rem, 6.2vw, 5.5rem)" }}
          >
            {formatSeconds(match.remainingSeconds)}
          </p>
        </div>

        {/* Competidor Rojo */}
        <div className="col-span-4 min-w-0 text-right">
          <div className="flex items-center justify-end gap-2">
            <span className="font-display text-xs font-extrabold tracking-widest text-hong-ink uppercase sm:text-sm">
              Hong · Rojo
            </span>
            <span
              className="h-3.5 w-3.5 shrink-0 rounded-sm bg-hong"
              aria-hidden="true"
            />
          </div>
          <p
            className="mt-0.5 truncate font-display font-black text-ink-primary"
            style={{ fontSize: "clamp(1.35rem, 2.8vw, 2.6rem)" }}
          >
            {match.config.redCompetitor}
          </p>
          <div className="mt-1 flex flex-wrap items-center justify-end gap-3 text-xs font-bold sm:text-sm">
            <span className="rounded-md border border-hong-bright/40 bg-hong/15 px-2 py-0.5 font-mono-tabular text-hong-ink">
              −{match.penalties.redMinusPoints}
            </span>
            <span className="inline-flex items-center gap-1.5 text-warning-ink">
              Adv.:
              <PublicWarningPips count={match.penalties.redWarnings} />
            </span>
          </div>
        </div>
      </header>

      {/* 2) PROTAGONISTA PRINCIPAL (~66% de pantalla): DOS TARJETAS GIGANTES AZUL Y ROJO */}
      <main className="relative grid min-h-0 flex-1 grid-cols-2 gap-4 p-4 sm:gap-6 sm:p-6">
        {/* Tarjeta Gigante AZUL */}
        <section
          aria-label="Jueces a favor de Azul"
          className={`relative flex flex-col items-center justify-center overflow-hidden rounded-3xl bg-gradient-to-b from-chong to-chong-deep text-white shadow-2xl transition-opacity duration-200 ${
            blueWon
              ? "ring-6 ring-warning"
              : redWon
                ? "opacity-45"
                : "border-2 border-chong-bright/70"
          }`}
        >
          {blueWon && (
            <div className="absolute inset-x-0 top-0 flex items-center justify-center gap-2.5 bg-warning py-2.5 text-canvas shadow-lg">
              <Trophy className="h-6 w-6" strokeWidth={2.2} aria-hidden="true" />
              <span className="font-display text-xl font-black tracking-widest uppercase sm:text-2xl">
                GANADOR{" "}
                {match.endReason ? `· ${END_REASON_BADGE[match.endReason]}` : ""}
              </span>
            </div>
          )}

          <p className="font-display text-base font-extrabold tracking-[0.22em] text-white/85 uppercase sm:text-2xl">
            Jueces a favor
          </p>

          <p
            className="font-display font-black leading-none text-white tabular-nums drop-shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
            style={{ fontSize: "clamp(7.5rem, 29vh, 22rem)" }}
          >
            {match.blueVotes}
          </p>
        </section>

        {/* Tarjeta Gigante ROJA */}
        <section
          aria-label="Jueces a favor de Rojo"
          className={`relative flex flex-col items-center justify-center overflow-hidden rounded-3xl bg-gradient-to-b from-hong to-hong-deep text-white shadow-2xl transition-opacity duration-200 ${
            redWon
              ? "ring-6 ring-warning"
              : blueWon
                ? "opacity-45"
                : "border-2 border-hong-bright/70"
          }`}
        >
          {redWon && (
            <div className="absolute inset-x-0 top-0 flex items-center justify-center gap-2.5 bg-warning py-2.5 text-canvas shadow-lg">
              <Trophy className="h-6 w-6" strokeWidth={2.2} aria-hidden="true" />
              <span className="font-display text-xl font-black tracking-widest uppercase sm:text-2xl">
                GANADOR{" "}
                {match.endReason ? `· ${END_REASON_BADGE[match.endReason]}` : ""}
              </span>
            </div>
          )}

          <p className="font-display text-base font-extrabold tracking-[0.22em] text-white/85 uppercase sm:text-2xl">
            Jueces a favor
          </p>

          <p
            className="font-display font-black leading-none text-white tabular-nums drop-shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
            style={{ fontSize: "clamp(7.5rem, 29vh, 22rem)" }}
          >
            {match.redVotes}
          </p>
        </section>

        {/* Cartel centrado de EMPATE si terminó igualado */}
        {isDrawFinal && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
            <div className="rounded-2xl border-4 border-warning bg-canvas/95 px-8 py-5 text-center shadow-2xl">
              <p className="font-display text-3xl font-black tracking-widest text-warning-ink uppercase sm:text-5xl">
                EMPATE
              </p>
              <p className="mt-1 font-display text-sm font-bold tracking-wider text-ink-secondary uppercase sm:text-lg">
                Esperando definición / round de desempate
              </p>
            </div>
          </div>
        )}
      </main>

      {/* 3) FRANJA INFERIOR: VALOR INDIVIDUAL DE CADA JUEZ */}
      <footer className="shrink-0 border-t border-border-subtle bg-surface px-4 py-3 sm:px-6">
        <div
          className={`grid gap-3 sm:gap-4 ${
            match.config.judgeCount === 4 ? "grid-cols-4" : "grid-cols-3"
          }`}
        >
          {match.judges.map((card) => {
            const topAccent =
              card.winner === "blue"
                ? "bg-chong"
                : card.winner === "red"
                  ? "bg-hong"
                  : "bg-border-strong";

            return (
              <div
                key={card.judgeId}
                className="relative overflow-hidden rounded-2xl border border-border-strong bg-elevated px-4 py-2.5 text-center"
              >
                <div
                  className={`absolute inset-x-0 top-0 h-1.5 ${topAccent}`}
                  aria-hidden="true"
                />

                <p className="mt-0.5 font-display text-xs font-extrabold tracking-widest text-ink-muted uppercase sm:text-sm">
                  Juez {card.judgeId}
                </p>

                <p
                  className="mt-0.5 font-mono-tabular font-black leading-tight"
                  style={{ fontSize: "clamp(1.6rem, 3.2vw, 2.75rem)" }}
                >
                  <span className="text-chong-ink">{card.blueNet}</span>
                  <span className="mx-2 text-border-strong">-</span>
                  <span className="text-hong-ink">{card.redNet}</span>
                </p>
              </div>
            );
          })}
        </div>
      </footer>
    </div>
  );
}

function PublicWarningPips({ count }: { count: number }) {
  return (
    <span className="inline-flex items-center gap-1" aria-hidden="true">
      {[1, 2, 3].map((pip) => (
        <span
          key={pip}
          className={`h-3 w-3 rounded-full border-2 ${
            pip <= count
              ? "border-warning bg-warning"
              : "border-border-strong bg-transparent"
          }`}
        />
      ))}
    </span>
  );
}
