import {
  BookOpen,
  ChevronRight,
  GitBranch,
  History,
  Monitor,
  Settings2,
  ShieldCheck,
  Smartphone,
  WifiOff,
} from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import { PublicWindowButton } from "../components/PublicWindowButton";

interface HomePageProps {
  appVersion: string;
  historyCount: number;
  tournamentCount: number;
  onGoSetup: () => void;
  onGoTournaments: () => void;
  onGoTutorial: () => void;
  onGoHistory: () => void;
}

export function HomePage({
  appVersion,
  historyCount,
  tournamentCount,
  onGoSetup,
  onGoTournaments,
  onGoTutorial,
  onGoHistory,
}: HomePageProps) {
  return (
    <div className="relative flex min-h-screen flex-col bg-canvas text-ink-primary arena-grid-bg">
      {/* Barra identitaria superior Chong (Azul) / Hong (Rojo) */}
      <div className="h-1 w-full shrink-0 chong-hong-bar" aria-hidden="true" />

      {/* Cabecera de consola */}
      <header className="border-b border-border-subtle bg-surface/95 px-6 py-4 sm:px-8">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <BrandLogo size="sm" />
            <div>
              <p className="font-display text-base font-bold tracking-wide text-ink-primary uppercase">
                ITF Point System
              </p>
              <p className="text-xs text-ink-muted">
                Consola de Jefe de Mesa · Taekwondo ITF
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <PublicWindowButton />
            <span className="inline-flex items-center gap-2 rounded-full border border-ready/35 bg-ready/10 px-3.5 py-1.5 text-xs font-semibold text-ready-ink">
              <WifiOff className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
              100% Offline · Red Wi-Fi local
            </span>
            <span className="rounded-full border border-border-strong bg-elevated px-3 py-1.5 font-mono-tabular text-xs font-semibold text-ink-secondary">
              v{appVersion}
            </span>
          </div>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-10 sm:px-8">
        {/* Bloque de identidad de torneo */}
        <section className="mb-10 flex flex-col items-center text-center">
          <BrandLogo size="lg" className="mb-5" />

          <div className="mb-3 inline-flex items-center gap-2.5 rounded-full border border-border-strong bg-surface px-4 py-1 text-xs font-bold tracking-widest text-ink-secondary uppercase">
            <span
              className="h-2.5 w-2.5 rounded-full bg-chong-bright"
              aria-hidden="true"
            />
            Puntuación Electrónica de Combate
            <span
              className="h-2.5 w-2.5 rounded-full bg-hong-bright"
              aria-hidden="true"
            />
          </div>

          <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink-primary uppercase sm:text-5xl">
            ITF Point System
          </h1>

          <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink-secondary">
            Controlá competencias reales de Taekwondo ITF desde la mesa central,
            con 3 o 4 jueces puntuando desde sus celulares y tablero oficial de
            alto contraste para el público.
          </p>
        </section>

        {/* Tarjetas principales de navegación */}
        <section
          aria-label="Acciones principales"
          className="grid gap-6 md:grid-cols-2"
        >
          {/* 01 · Configurar Pelea (CTA Principal) */}
          <button
            type="button"
            onClick={onGoSetup}
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-chong/70 bg-surface p-7 text-left transition-colors duration-150 hover:border-chong-bright hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chong-bright focus-visible:ring-offset-2 focus-visible:ring-offset-canvas cursor-pointer"
          >
            {/* Acento superior dividido Chong / Hong */}
            <div
              className="absolute inset-x-0 top-0 h-1 chong-hong-bar"
              aria-hidden="true"
            />

            <div className="flex items-start justify-between gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-chong text-white shadow-md">
                <Settings2
                  className="h-6 w-6"
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
              </div>
              <span className="rounded-full border border-chong-bright/40 bg-chong/20 px-3 py-1 font-mono-tabular text-xs font-bold tracking-wider text-chong-ink uppercase">
                01 · Armado
              </span>
            </div>

            <div className="mt-7">
              <h2 className="flex items-center justify-between gap-2 font-display text-2xl font-extrabold tracking-wide text-ink-primary uppercase">
                <span>Configurar Pelea</span>
                <ChevronRight
                  className="h-6 w-6 shrink-0 text-chong-ink transition-transform duration-150 group-hover:translate-x-1"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Elegí el tiempo de pelea, cargá competidor Azul y Rojo, definí
                3 o 4 jueces y seleccioná la modalidad de advertencias y puntos
                menos.
              </p>
            </div>

            <div className="mt-6 flex items-center gap-3 border-t border-border-subtle pt-4 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-chong-ink">
                <span className="h-2 w-2 rounded-sm bg-chong" aria-hidden="true" />
                Chong (Azul)
              </span>
              <span className="text-border-strong" aria-hidden="true">
                vs
              </span>
              <span className="inline-flex items-center gap-1.5 text-hong-ink">
                <span className="h-2 w-2 rounded-sm bg-hong" aria-hidden="true" />
                Hong (Rojo)
              </span>
            </div>
          </button>

          {/* 02 · Tutorial del Sistema */}
          <button
            type="button"
            onClick={onGoTutorial}
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-border-strong bg-surface p-7 text-left transition-colors duration-150 hover:border-warning hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warning focus-visible:ring-offset-2 focus-visible:ring-offset-canvas cursor-pointer"
          >
            <div
              className="absolute inset-x-0 top-0 h-1 bg-warning"
              aria-hidden="true"
            />

            <div className="flex items-start justify-between gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-warning/15 text-warning-ink border border-warning/40">
                <BookOpen
                  className="h-6 w-6"
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
              </div>
              <span className="rounded-full border border-warning/40 bg-warning/15 px-3 py-1 font-mono-tabular text-xs font-bold tracking-wider text-warning-ink uppercase">
                02 · Guía en 4 pasos
              </span>
            </div>

            <div className="mt-7">
              <h2 className="flex items-center justify-between gap-2 font-display text-2xl font-extrabold tracking-wide text-ink-primary uppercase">
                <span>Tutorial del Sistema</span>
                <ChevronRight
                  className="h-6 w-6 shrink-0 text-warning-ink transition-transform duration-150 group-hover:translate-x-1"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Guía visual paso a paso para conectar los celulares por QR,
                manejar el reloj y las faltas, proyectar al público y operar la
                vista móvil.
              </p>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-border-subtle pt-4 text-xs font-semibold text-ink-muted">
              <span>Incluye simulador interactivo de celular</span>
              <span className="text-warning-ink">Ver ahora</span>
            </div>
          </button>
        </section>

        {/* 03 · Torneos y Llaves + 04 · Historial */}
        <section
          className="mt-5 grid gap-4 md:grid-cols-2"
          aria-label="Torneos, llaves e historial"
        >
          <button
            type="button"
            onClick={onGoTournaments}
            className="group flex w-full items-center justify-between gap-4 rounded-xl border-2 border-hong/50 bg-surface px-5 py-4 text-left transition-colors duration-150 hover:border-hong-bright hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hong-bright cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-hong/40 bg-hong/15 text-hong-ink">
                <GitBranch
                  className="h-5 w-5"
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
              </div>
              <div>
                <p className="font-display text-sm font-extrabold tracking-wide text-ink-primary uppercase">
                  03 · Torneos y Llaves
                </p>
                <p className="text-xs text-ink-muted">
                  Importá Excel/CSV con filtros reutilizables o armá llaves de
                  eliminación.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="rounded-full border border-hong-bright/40 bg-hong/15 px-2.5 py-1 font-mono-tabular text-xs font-bold text-hong-ink">
                {tournamentCount}
              </span>
              <ChevronRight
                className="h-5 w-5 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-hong-ink"
                aria-hidden="true"
              />
            </div>
          </button>

          <button
            type="button"
            onClick={onGoHistory}
            className="group flex w-full items-center justify-between gap-4 rounded-xl border border-border-strong bg-surface px-5 py-4 text-left transition-colors duration-150 hover:border-ready/60 hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ready cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-ready/35 bg-ready/15 text-ready-ink">
                <History
                  className="h-5 w-5"
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
              </div>
              <div>
                <p className="font-display text-sm font-extrabold tracking-wide text-ink-primary uppercase">
                  04 · Historial y Exportación
                </p>
                <p className="text-xs text-ink-muted">
                  Resultados guardados, tarjetas por juez y exportación a Excel
                  (.csv).
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="rounded-full border border-ready/40 bg-ready/15 px-2.5 py-1 font-mono-tabular text-xs font-bold text-ready-ink">
                {historyCount}
              </span>
              <ChevronRight
                className="h-5 w-5 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ready-ink"
                aria-hidden="true"
              />
            </div>
          </button>
        </section>

        {/* Franja inferior de especificaciones del torneo */}
        <section
          aria-label="Resumen de capacidades"
          className="mt-8 grid gap-4 border-t border-border-subtle pt-6 sm:grid-cols-3"
        >
          <div className="flex items-start gap-3 rounded-xl border border-border-subtle bg-surface p-4">
            <Smartphone
              className="mt-0.5 h-5 w-5 shrink-0 text-chong-ink"
              strokeWidth={1.85}
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-bold tracking-wide text-ink-primary uppercase">
                3 o 4 Jueces por Wi-Fi
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                Android y iPhone desde el navegador, en vertical y horizontal,
                con reconexión automática.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-border-subtle bg-surface p-4">
            <Monitor
              className="mt-0.5 h-5 w-5 shrink-0 text-hong-ink"
              strokeWidth={1.85}
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-bold tracking-wide text-ink-primary uppercase">
                Tablero para Público
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                Ventana aparte en pantalla completa con tarjetas gigantes Azul y
                Rojo legibles a distancia.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-border-subtle bg-surface p-4">
            <ShieldCheck
              className="mt-0.5 h-5 w-5 shrink-0 text-warning-ink"
              strokeWidth={1.85}
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-bold tracking-wide text-ink-primary uppercase">
                Reglas ITF Exactas
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                Consenso de advertencias (2+ jueces), 3 adv. = −1 punto con
                reinicio y round de desempate.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
