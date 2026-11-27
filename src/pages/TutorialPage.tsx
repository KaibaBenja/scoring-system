import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Laptop,
  Monitor,
  RotateCw,
  Settings2,
  ShieldAlert,
  Smartphone,
  Wifi,
} from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";

interface TutorialPageProps {
  onBackHome: () => void;
  onGoSetup: () => void;
}

const STEPS = [
  {
    id: 1,
    shortTitle: "Wi-Fi y QR",
    title: "1. Conectá los celulares de los jueces sin internet",
    subtitle:
      "La computadora de mesa y los celulares solo necesitan estar en la misma red Wi-Fi local (router del salón o zona Wi-Fi de la notebook).",
    bullets: [
      "Funciona 100% sin internet y sin instalar apps: los jueces ingresan desde Chrome (Android) o Safari (iPhone).",
      "La ventana del jefe de mesa muestra un código QR y una dirección local de respaldo.",
      "Cada juez selecciona su número (Juez 1 a 3, o Juez 1 a 4). El tablero de mesa avisa con claridad cuando están todos conectados.",
      "Si un celular se bloquea o pierde señal brevemente, al volver se reconecta al mismo puesto conservando todos sus puntos.",
    ],
  },
  {
    id: 2,
    shortTitle: "Configurar pelea",
    title: "2. Armá los datos del encuentro antes de iniciar",
    subtitle:
      "En pocos segundos configurás el round, los competidores y quién administra las faltas.",
    bullets: [
      "Elegí la duración del round (cada pelea es a 1 solo round; ante empate el jefe de mesa crea un round de desempate desde 0).",
      "Cargá nombre o número del competidor Chong (Azul) y del competidor Hong (Rojo).",
      "Seleccioná modalidad de 3 o 4 jueces según la categoría del torneo.",
      "Definí si los jueces tienen habilitadas las advertencias y puntos menos (con consenso de al menos 2 jueces para advertencias) o si solo las carga el jefe de mesa.",
    ],
  },
  {
    id: 3,
    shortTitle: "Mesa y público",
    title: "3. Controlá la pelea y proyectá al público",
    subtitle:
      "Trabajás con dos ventanas independientes: tu consola de control y la pantalla del público en TV o proyector.",
    bullets: [
      "Iniciás y pausás el reloj desde la mesa. Al llegar a 00:00 suena automáticamente la bocina final.",
      "Cuando el reloj está detenido o en pausa, los celulares se bloquean solos (con botón de destrabe manual en pausa si hace falta).",
      "La pantalla del público prioriza dos tarjetas gigantes (Azul y Rojo) mostrando cuántos jueces dan ganador a cada competidor, más el reloj y el puntaje de cada juez.",
      "Al finalizar muestra al ganador hasta que pulses «Preparar siguiente pelea», cambiando luego al cartel «Preparando siguiente encuentro».",
    ],
  },
  {
    id: 4,
    shortTitle: "Celular del juez",
    title: "4. Así puntúan los jueces en vertical y horizontal",
    subtitle:
      "Botones amplios de alto contraste diseñados para minimizar toques accidentales durante el combate.",
    bullets: [
      "Los botones +1 Azul y +1 Rojo ocupan la mayor parte de la pantalla. Para técnicas de 2 o 3 puntos se pulsa varias veces +1.",
      "No existe botón de deshacer ni corrección manual: el espacio generoso y la jerarquía visual reducen errores.",
      "En modo con faltas habilitadas, los botones secundarios de Advertencia y −1 quedan separados abajo. Cada 3 advertencias confirmadas (consenso de 2+ jueces) se resta 1 punto y el contador vuelve a 0.",
      "Si el jefe de mesa elige «Solo jefe de mesa», los 4 botones de faltas desaparecen del celular y quedan solo los 2 botones grandes de +1.",
    ],
  },
] as const;

export function TutorialPage({ onBackHome, onGoSetup }: TutorialPageProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [previewLandscape, setPreviewLandscape] = useState(false);
  const [previewChiefOnly, setPreviewChiefOnly] = useState(false);

  const currentStep = STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === STEPS.length - 1;

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink-primary arena-grid-bg">
      <div className="h-1 w-full shrink-0 chong-hong-bar" aria-hidden="true" />

      {/* Encabezado */}
      <header className="border-b border-border-subtle bg-surface/95 px-6 py-4 sm:px-8">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border-strong bg-elevated px-3.5 py-2 text-sm font-semibold text-ink-primary transition-colors duration-150 hover:bg-interactive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chong-bright focus-visible:ring-offset-2 focus-visible:ring-offset-surface cursor-pointer"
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
                  Tutorial del Sistema
                </h1>
                <p className="text-xs text-ink-muted">
                  Guía paso a paso para torneos reales de Taekwondo ITF
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoSetup}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-chong px-4 py-2 text-sm font-bold text-white transition-colors duration-150 hover:bg-chong-bright focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chong-bright focus-visible:ring-offset-2 focus-visible:ring-offset-surface cursor-pointer"
          >
            <Settings2
              className="h-4 w-4"
              strokeWidth={1.85}
              aria-hidden="true"
            />
            Configurar Pelea
          </button>
        </div>
      </header>

      {/* Navegación por pasos */}
      <nav
        aria-label="Pasos del tutorial"
        className="border-b border-border-subtle bg-surface/70 px-6 py-3.5 sm:px-8"
      >
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-3 sm:grid-cols-4">
          {STEPS.map((step, idx) => {
            const active = idx === stepIndex;
            const completed = idx < stepIndex;
            return (
              <button
                key={step.id}
                type="button"
                aria-current={active ? "step" : undefined}
                onClick={() => setStepIndex(idx)}
                className={`flex min-h-11 items-center gap-3 rounded-xl border px-3.5 py-2 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chong-bright cursor-pointer ${
                  active
                    ? "border-chong-bright bg-chong/20 text-ink-primary"
                    : completed
                      ? "border-ready/40 bg-ready/10 text-ready-ink hover:bg-ready/15"
                      : "border-border-subtle bg-elevated/70 text-ink-muted hover:border-border-strong hover:text-ink-primary"
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono-tabular text-xs font-bold ${
                    active
                      ? "bg-chong text-white"
                      : completed
                        ? "bg-ready/25 text-ready-ink"
                        : "bg-surface text-ink-muted border border-border-strong"
                  }`}
                >
                  {step.id}
                </span>
                <span className="truncate text-xs font-bold tracking-wide uppercase">
                  {step.shortTitle}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Cuerpo del paso */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-between px-6 py-8 sm:px-8">
        <div className="grid items-start gap-8 lg:grid-cols-12">
          {/* Explicación */}
          <div className="lg:col-span-6">
            <span className="inline-flex items-center rounded-full border border-chong-bright/40 bg-chong/15 px-3 py-1 font-mono-tabular text-xs font-bold text-chong-ink uppercase">
              Paso {currentStep.id} de {STEPS.length}
            </span>

            <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink-primary">
              {currentStep.title}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary">
              {currentStep.subtitle}
            </p>

            <ul className="mt-6 space-y-3">
              {currentStep.bullets.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 rounded-xl border border-border-subtle bg-surface p-4"
                >
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-ready-ink"
                    strokeWidth={1.85}
                    aria-hidden="true"
                  />
                  <span className="text-sm leading-relaxed text-ink-primary">
                    {item}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Ilustración del paso */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-border-strong bg-surface p-6 shadow-xl shadow-black/50">
              {stepIndex === 0 && <Step1Illustration />}
              {stepIndex === 1 && <Step2Illustration />}
              {stepIndex === 2 && <Step3Illustration />}
              {stepIndex === 3 && (
                <Step4InteractiveIllustration
                  landscape={previewLandscape}
                  chiefOnly={previewChiefOnly}
                  onToggleLandscape={() => setPreviewLandscape((v) => !v)}
                  onToggleChiefOnly={() => setPreviewChiefOnly((v) => !v)}
                />
              )}
            </div>
          </div>
        </div>

        {/* Navegación inferior */}
        <footer className="mt-8 flex items-center justify-between border-t border-border-subtle pt-5">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-strong bg-elevated px-4 py-2.5 text-sm font-semibold text-ink-primary transition-colors duration-150 hover:bg-interactive disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chong-bright cursor-pointer"
          >
            <ArrowLeft
              className="h-4 w-4"
              strokeWidth={1.85}
              aria-hidden="true"
            />
            Paso anterior
          </button>

          <p className="font-mono-tabular text-xs font-semibold text-ink-muted">
            {currentStep.id} / {STEPS.length}
          </p>

          {!isLast ? (
            <button
              type="button"
              onClick={() =>
                setStepIndex((i) => Math.min(STEPS.length - 1, i + 1))
              }
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-chong px-5 py-2.5 text-sm font-bold text-white transition-colors duration-150 hover:bg-chong-bright focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chong-bright focus-visible:ring-offset-2 focus-visible:ring-offset-canvas cursor-pointer"
            >
              Siguiente paso
              <ArrowRight
                className="h-4 w-4"
                strokeWidth={1.85}
                aria-hidden="true"
              />
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoSetup}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-ready px-5 py-2.5 text-sm font-bold text-canvas transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ready focus-visible:ring-offset-2 focus-visible:ring-offset-canvas cursor-pointer"
            >
              Listo, ir a Configurar Pelea
              <ArrowRight
                className="h-4 w-4"
                strokeWidth={2}
                aria-hidden="true"
              />
            </button>
          )}
        </footer>
      </main>
    </div>
  );
}

function Step1Illustration() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-xs font-bold tracking-wider text-ink-secondary uppercase">
          Esquema de red local (sin internet)
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-ready/40 bg-ready/15 px-2.5 py-0.5 text-xs font-semibold text-ready-ink">
          <Wifi className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
          Wi-Fi del salón
        </span>
      </div>

      <div className="flex flex-col items-center gap-4 rounded-xl border border-border-subtle bg-canvas p-5">
        <div className="flex w-full items-center justify-between gap-4 rounded-xl border border-chong-bright/40 bg-elevated p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-chong text-white">
              <Laptop
                className="h-5 w-5"
                strokeWidth={1.85}
                aria-hidden="true"
              />
            </div>
            <div>
              <p className="font-display text-sm font-bold tracking-wide text-ink-primary uppercase">
                PC Jefe de Mesa
              </p>
              <p className="font-mono-tabular text-xs text-ink-muted">
                http://192.168.1.10:8080
              </p>
            </div>
          </div>

          <div
            className="grid h-12 w-12 shrink-0 grid-cols-4 gap-0.5 rounded-lg bg-white p-1.5"
            aria-hidden="true"
          >
            {[1, 1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1, 1, 0, 0, 1].map((cell, i) => (
              <span
                key={i}
                className={cell ? "rounded-[1px] bg-canvas" : "bg-white"}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-full border border-warning/35 bg-warning/10 px-3 py-1 text-xs font-bold text-warning-ink">
          <Wifi className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          Mismo router Wi-Fi (sin salida a internet)
        </div>

        <div className="grid w-full grid-cols-4 gap-2.5">
          {[1, 2, 3, 4].map((judge) => (
            <div
              key={judge}
              className="flex flex-col items-center rounded-xl border border-ready/40 bg-ready/10 p-3 text-center"
            >
              <Smartphone
                className="h-5 w-5 text-ready-ink"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              <p className="mt-1.5 font-display text-xs font-bold text-ink-primary uppercase">
                Juez {judge}
              </p>
              <span className="mt-0.5 text-[11px] font-semibold text-ready-ink">
                Listo
              </span>
            </div>
          ))}
        </div>
      </div>

      <p className="text-center text-xs text-ink-muted">
        Cuando los 3 o 4 jueces figuran conectados en verde, la mesa queda lista
        para dar inicio a la pelea.
      </p>
    </div>
  );
}

function Step2Illustration() {
  return (
    <div className="space-y-4">
      <span className="font-display text-xs font-bold tracking-wider text-ink-secondary uppercase">
        Vista previa del menú de armado
      </span>

      <div className="space-y-3 rounded-xl border border-border-subtle bg-canvas p-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border-2 border-chong bg-chong/15 p-3.5">
            <p className="font-display text-xs font-bold tracking-wider text-chong-ink uppercase">
              Chong · Azul
            </p>
            <p className="mt-1 font-display text-base font-bold text-ink-primary">
              #14 · M. González
            </p>
          </div>
          <div className="rounded-xl border-2 border-hong bg-hong/15 p-3.5">
            <p className="font-display text-xs font-bold tracking-wider text-hong-ink uppercase">
              Hong · Rojo
            </p>
            <p className="mt-1 font-display text-base font-bold text-ink-primary">
              #22 · L. Pérez
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-border-subtle bg-elevated p-3.5">
            <p className="text-xs text-ink-muted">Duración (1 round)</p>
            <p className="mt-1 font-mono-tabular text-lg font-bold text-ink-primary">
              02:00
            </p>
          </div>
          <div className="rounded-xl border border-border-subtle bg-elevated p-3.5">
            <p className="text-xs text-ink-muted">Cantidad de jueces</p>
            <div className="mt-1.5 flex gap-2">
              <span className="rounded-lg border border-border-strong bg-surface px-2.5 py-0.5 text-xs font-semibold text-ink-muted">
                3
              </span>
              <span className="rounded-lg bg-chong px-2.5 py-0.5 text-xs font-bold text-white">
                4 jueces
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-warning/40 bg-warning/10 p-3.5">
          <div className="flex items-center gap-2 font-display text-xs font-bold tracking-wide text-warning-ink uppercase">
            <ShieldAlert
              className="h-4 w-4"
              strokeWidth={1.85}
              aria-hidden="true"
            />
            Control de advertencias y puntos menos
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-lg border border-warning bg-surface p-2.5">
              <p className="font-bold text-ink-primary">Jueces habilitados</p>
              <p className="mt-0.5 text-ink-muted">
                Consenso de 2+ jueces por advertencia
              </p>
            </div>
            <div className="rounded-lg border border-border-subtle bg-canvas/80 p-2.5">
              <p className="font-semibold text-ink-secondary">
                Solo jefe de mesa
              </p>
              <p className="mt-0.5 text-ink-muted">
                Oculta botones de falta en celulares
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Step3Illustration() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-xs font-bold tracking-wider text-ink-secondary uppercase">
          Ventana del Público (alto contraste)
        </span>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-chong-ink">
          <Monitor
            className="h-4 w-4"
            strokeWidth={1.85}
            aria-hidden="true"
          />
          Proyector / TV
        </span>
      </div>

      {/* Maqueta fiel con los tokens definitivos de campeonato */}
      <div className="rounded-xl border-2 border-border-strong bg-canvas p-4">
        <div className="mb-3 flex items-center justify-between border-b border-border-subtle pb-3">
          <span className="font-display text-sm font-extrabold tracking-wide text-chong-ink uppercase">
            #14 AZUL
          </span>
          <span className="rounded-lg border border-border-strong bg-surface px-3.5 py-1 font-mono-tabular text-xl font-black tracking-wider text-ink-primary">
            01:24
          </span>
          <span className="font-display text-sm font-extrabold tracking-wide text-hong-ink uppercase">
            #22 ROJO
          </span>
        </div>

        {/* Dos tarjetas gigantes ocupando la mayor parte del tablero */}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col items-center justify-center rounded-xl bg-gradient-to-b from-chong to-chong-deep py-8 text-center shadow-lg">
            <span className="font-display text-xs font-bold tracking-widest text-white/85 uppercase">
              Jueces a favor
            </span>
            <span className="mt-1 font-display text-7xl font-black leading-none text-white tabular-nums">
              3
            </span>
          </div>
          <div className="flex flex-col items-center justify-center rounded-xl bg-gradient-to-b from-hong to-hong-deep py-8 text-center shadow-lg">
            <span className="font-display text-xs font-bold tracking-widest text-white/85 uppercase">
              Jueces a favor
            </span>
            <span className="mt-1 font-display text-7xl font-black leading-none text-white tabular-nums">
              1
            </span>
          </div>
        </div>

        {/* Detalle individual por juez */}
        <div className="mt-3 grid grid-cols-4 gap-2">
          {[
            { j: "J1", b: 7, r: 4 },
            { j: "J2", b: 6, r: 5 },
            { j: "J3", b: 5, r: 6 },
            { j: "J4", b: 8, r: 5 },
          ].map((card) => (
            <div
              key={card.j}
              className="rounded-lg border border-border-subtle bg-surface px-2 py-1.5 text-center"
            >
              <p className="font-mono-tabular text-[11px] font-bold text-ink-muted">
                {card.j}
              </p>
              <p className="font-mono-tabular text-sm font-extrabold">
                <span className="text-chong-ink">{card.b}</span>
                <span className="mx-1 text-border-strong">-</span>
                <span className="text-hong-ink">{card.r}</span>
              </p>
            </div>
          ))}
        </div>
      </div>

      <p className="text-center text-xs text-ink-muted">
        Contraste calibrado para lectura a distancia en salones luminosos y
        proyectores.
      </p>
    </div>
  );
}

interface Step4Props {
  landscape: boolean;
  chiefOnly: boolean;
  onToggleLandscape: () => void;
  onToggleChiefOnly: () => void;
}

function Step4InteractiveIllustration({
  landscape,
  chiefOnly,
  onToggleLandscape,
  onToggleChiefOnly,
}: Step4Props) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-display text-xs font-bold tracking-wider text-ink-secondary uppercase">
          Simulación del celular del juez
        </span>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={landscape}
            onClick={onToggleLandscape}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-strong bg-elevated px-3 py-1.5 text-xs font-semibold text-ink-primary transition-colors duration-150 hover:bg-interactive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chong-bright cursor-pointer"
          >
            <RotateCw
              className="h-3.5 w-3.5 text-chong-ink"
              strokeWidth={1.85}
              aria-hidden="true"
            />
            {landscape ? "Horizontal" : "Vertical"}
          </button>

          <button
            type="button"
            aria-pressed={chiefOnly}
            onClick={onToggleChiefOnly}
            className={`min-h-9 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warning cursor-pointer ${
              chiefOnly
                ? "border-warning bg-warning/20 text-warning-ink"
                : "border-border-strong bg-elevated text-ink-primary hover:bg-interactive"
            }`}
          >
            {chiefOnly ? "Modo: Solo jefe de mesa" : "Modo: Jueces (6 botones)"}
          </button>
        </div>
      </div>

      {/* Marco del celular */}
      <div className="flex justify-center py-2">
        <div
          className={`rounded-[26px] border-2 border-border-strong bg-canvas p-3 shadow-2xl transition-all duration-200 ${
            landscape ? "w-full max-w-md" : "w-64"
          }`}
        >
          <div className="mb-2.5 flex items-center justify-between rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs">
            <span className="font-display font-bold tracking-wider text-ink-primary uppercase">
              JUEZ 1
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-ready-ink">
              <span
                className="h-2 w-2 rounded-full bg-ready"
                aria-hidden="true"
              />
              En pelea
            </span>
          </div>

          {/* Botones prioritarios +1 Chong / +1 Hong */}
          <div className="grid grid-cols-2 gap-3">
            <div
              className={`flex flex-col items-center justify-center rounded-xl bg-gradient-to-b from-chong to-chong-deep text-white shadow-md ${
                chiefOnly
                  ? landscape
                    ? "h-36"
                    : "h-56"
                  : landscape
                    ? "h-24"
                    : "h-40"
              }`}
            >
              <span className="font-display text-xs font-bold tracking-widest text-white/85 uppercase">
                Azul
              </span>
              <span className="font-display text-4xl font-black leading-none">
                +1
              </span>
            </div>

            <div
              className={`flex flex-col items-center justify-center rounded-xl bg-gradient-to-b from-hong to-hong-deep text-white shadow-md ${
                chiefOnly
                  ? landscape
                    ? "h-36"
                    : "h-56"
                  : landscape
                    ? "h-24"
                    : "h-40"
              }`}
            >
              <span className="font-display text-xs font-bold tracking-widest text-white/85 uppercase">
                Rojo
              </span>
              <span className="font-display text-4xl font-black leading-none">
                +1
              </span>
            </div>
          </div>

          {/* Botones secundarios separados para evitar toques accidentales */}
          {!chiefOnly && (
            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border-subtle pt-2.5">
              <div className="grid grid-cols-2 gap-1.5">
                <div className="rounded-lg border border-warning/50 bg-warning/15 py-2 text-center text-[11px] font-bold text-warning-ink">
                  Adv.
                </div>
                <div className="rounded-lg border border-chong-bright/50 bg-chong/20 py-2 text-center text-[11px] font-bold text-chong-ink">
                  −1
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div className="rounded-lg border border-warning/50 bg-warning/15 py-2 text-center text-[11px] font-bold text-warning-ink">
                  Adv.
                </div>
                <div className="rounded-lg border border-hong-bright/50 bg-hong/20 py-2 text-center text-[11px] font-bold text-hong-ink">
                  −1
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <p className="text-center text-xs text-ink-muted">
        Usá los controles superiores para alternar orientación y modo de faltas.
      </p>
    </div>
  );
}
