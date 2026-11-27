import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  QrCode,
  RefreshCw,
  Smartphone,
  Wifi,
  WifiOff,
} from "lucide-react";
import type { JudgeConnectionSlot, NetworkInfo } from "../types/match";

interface JudgeConnectionPanelProps {
  judgeCount: 3 | 4;
  judges: JudgeConnectionSlot[];
  allJudgesConnected: boolean;
  disconnectedDuringMatch: number[];
}

export function JudgeConnectionPanel({
  judgeCount,
  judges,
  allJudgesConnected,
  disconnectedDuringMatch,
}: JudgeConnectionPanelProps) {
  const [network, setNetwork] = useState<NetworkInfo | null>(null);
  const [copied, setCopied] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    invoke<NetworkInfo>("get_network_info")
      .then(setNetwork)
      .catch(() => {});
  }, []);

  const connectedCount = judges.filter(
    (j) => j.judgeId <= judgeCount && j.connected
  ).length;

  async function handleRefresh() {
    setRefreshing(true);
    try {
      const updated = await invoke<NetworkInfo>("refresh_network_info");
      setNetwork(updated);
    } finally {
      setRefreshing(false);
    }
  }

  async function handleChangeIp(ip: string) {
    try {
      const updated = await invoke<NetworkInfo>("set_active_ip", { ip });
      setNetwork(updated);
    } catch {
      // ignorar si la IP dejó de existir
    }
  }

  async function handleCopyUrl() {
    if (!network?.url) return;
    try {
      await navigator.clipboard.writeText(network.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // fallback silencioso si el portapapeles no está disponible
    }
  }

  return (
    <section
      aria-labelledby="wifi-connection-heading"
      className="rounded-2xl border border-border-strong bg-surface shadow-xl shadow-black/40"
    >
      {/* Cabecera siempre visible con estado global de conexión */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
              disconnectedDuringMatch.length > 0
                ? "border-alert bg-alert/15 text-alert-ink"
                : allJudgesConnected
                  ? "border-ready/50 bg-ready/15 text-ready-ink"
                  : "border-chong-bright/40 bg-chong/15 text-chong-ink"
            }`}
          >
            {disconnectedDuringMatch.length > 0 ? (
              <WifiOff
                className="h-5 w-5"
                strokeWidth={1.85}
                aria-hidden="true"
              />
            ) : (
              <QrCode
                className="h-5 w-5"
                strokeWidth={1.85}
                aria-hidden="true"
              />
            )}
          </div>

          <div>
            <h2
              id="wifi-connection-heading"
              className="font-display text-sm font-extrabold tracking-wider text-ink-primary uppercase"
            >
              Conexión de Jueces por Wi-Fi Local ({connectedCount}/{judgeCount})
            </h2>
            <p className="text-xs text-ink-muted">
              {allJudgesConnected
                ? "Todos los celulares conectados. Listo para iniciar el encuentro."
                : `Escaneá el QR desde ${judgeCount} celulares en la misma red Wi-Fi (sin internet).`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Píldoras compactas visibles incluso cuando el QR está oculto */}
          {collapsed && (
            <div className="flex items-center gap-1.5">
              {Array.from({ length: judgeCount }, (_, idx) => {
                const id = idx + 1;
                const slot = judges.find((j) => j.judgeId === id);
                const ok = Boolean(slot?.connected);
                const dropped = disconnectedDuringMatch.includes(id);
                return (
                  <span
                    key={id}
                    className={`rounded-md border px-2 py-0.5 font-mono-tabular text-[11px] font-bold ${
                      dropped
                        ? "border-alert bg-alert/20 text-alert-ink"
                        : ok
                          ? "border-ready/50 bg-ready/15 text-ready-ink"
                          : "border-border-subtle bg-canvas text-ink-muted"
                    }`}
                  >
                    J{id}
                  </span>
                );
              })}
            </div>
          )}

          {allJudgesConnected ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-ready/50 bg-ready/15 px-3 py-1 text-xs font-bold text-ready-ink">
              <CheckCircle2
                className="h-4 w-4"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              Todos conectados
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/15 px-3 py-1 text-xs font-bold text-warning-ink">
              <Wifi
                className="h-4 w-4"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              Faltan {judgeCount - connectedCount}
            </span>
          )}

          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border-strong bg-elevated px-3 py-1.5 text-xs font-semibold text-ink-secondary hover:bg-interactive hover:text-ink-primary cursor-pointer"
          >
            {collapsed ? "Mostrar QR" : "Ocultar QR"}
            {collapsed ? (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Alerta crítica si algún juez se desconecta en medio de la pelea */}
      {disconnectedDuringMatch.length > 0 && (
        <div
          role="alert"
          className="mx-5 mb-3 flex items-center gap-3 rounded-xl border-2 border-alert bg-alert/15 px-4 py-3 text-sm font-bold text-alert-ink"
        >
          <AlertTriangle
            className="h-5 w-5 shrink-0"
            strokeWidth={2}
            aria-hidden="true"
          />
          <span>
            ¡Atención! Se desconectó{" "}
            {disconnectedDuringMatch.map((id) => `Juez ${id}`).join(", ")} en
            plena pelea. Sus puntos están guardados; al volver a la pestaña se
            reconecta automáticamente.
          </span>
        </div>
      )}

      {/* Cuerpo expandido: QR + URL + tarjetas de estado de cada juez */}
      {!collapsed && (
        <div className="grid gap-5 border-t border-border-subtle p-5 lg:grid-cols-12">
          {/* Columna QR */}
          <div className="flex flex-col items-center justify-center rounded-xl border border-border-subtle bg-canvas p-4 lg:col-span-4">
            {network?.qrSvg ? (
              <div
                className="w-44 max-w-full overflow-hidden rounded-xl bg-white p-2 shadow-lg [&>svg]:h-auto [&>svg]:w-full"
                dangerouslySetInnerHTML={{ __html: network.qrSvg }}
                aria-label={`Código QR para abrir ${network.url}`}
              />
            ) : (
              <div className="flex h-44 w-44 items-center justify-center rounded-xl border border-border-strong bg-elevated text-xs text-ink-muted">
                Generando QR...
              </div>
            )}
            <p className="mt-2.5 text-center text-[11px] font-semibold text-ink-muted">
              Apuntá la cámara del celular (Android o iPhone)
            </p>
          </div>

          {/* Columna enlace + puestos */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-8">
            {/* Enlace de respaldo y selector de red */}
            <div className="rounded-xl border border-border-subtle bg-elevated p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-xs font-bold tracking-wider text-ink-secondary uppercase">
                  Dirección local de respaldo
                </p>
                <div className="flex items-center gap-2">
                  {network && network.availableIps.length > 1 && (
                    <select
                      aria-label="Seleccionar red local IP"
                      value={network.activeIp}
                      onChange={(e) => handleChangeIp(e.target.value)}
                      className="rounded-lg border border-border-strong bg-canvas px-2.5 py-1 font-mono-tabular text-xs font-semibold text-ink-primary"
                    >
                      {network.availableIps.map((ip) => (
                        <option key={ip} value={ip}>
                          IP: {ip}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={handleRefresh}
                    disabled={refreshing}
                    title="Actualizar dirección de red Wi-Fi"
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-xs font-semibold text-ink-secondary hover:text-ink-primary cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                      strokeWidth={1.85}
                      aria-hidden="true"
                    />
                    Actualizar IP
                  </button>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-strong bg-canvas px-4 py-2.5">
                <span className="font-mono-tabular text-lg font-extrabold text-chong-ink sm:text-xl">
                  {network?.url ?? "Iniciando servidor local..."}
                </span>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-strong bg-elevated px-3 py-1.5 text-xs font-bold text-ink-primary hover:bg-interactive cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check
                        className="h-3.5 w-3.5 text-ready-ink"
                        aria-hidden="true"
                      />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copiar enlace
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Estado individual de los 3 o 4 jueces */}
            <div
              className={`grid gap-2.5 ${
                judgeCount === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"
              }`}
            >
              {Array.from({ length: judgeCount }, (_, idx) => {
                const id = idx + 1;
                const slot = judges.find((j) => j.judgeId === id);
                const isConnected = Boolean(slot?.connected);
                const dropped = disconnectedDuringMatch.includes(id);

                return (
                  <div
                    key={id}
                    className={`flex flex-col items-center justify-center rounded-xl border-2 px-3 py-3 text-center ${
                      dropped
                        ? "border-alert bg-alert/15"
                        : isConnected
                          ? "border-ready/60 bg-ready/10"
                          : "border-border-subtle bg-canvas"
                    }`}
                  >
                    <Smartphone
                      className={`h-5 w-5 ${
                        dropped
                          ? "text-alert-ink"
                          : isConnected
                            ? "text-ready-ink"
                            : "text-ink-muted"
                      }`}
                      strokeWidth={1.85}
                      aria-hidden="true"
                    />
                    <p className="mt-1.5 font-display text-sm font-extrabold tracking-wide text-ink-primary uppercase">
                      Juez {id}
                    </p>
                    <span
                      className={`mt-0.5 text-[11px] font-bold ${
                        dropped
                          ? "text-alert-ink"
                          : isConnected
                            ? "text-ready-ink"
                            : "text-ink-muted"
                      }`}
                    >
                      {dropped
                        ? "Desconectado"
                        : isConnected
                          ? "Conectado"
                          : "Esperando..."}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
