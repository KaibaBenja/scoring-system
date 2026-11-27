import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Maximize2, Minimize2, Monitor } from "lucide-react";
import type { PublicWindowStatus } from "../types/match";

interface PublicWindowButtonProps {
  compact?: boolean;
}

export function PublicWindowButton({ compact = false }: PublicWindowButtonProps) {
  const [status, setStatus] = useState<PublicWindowStatus>({
    isOpen: false,
    isFullscreen: false,
    hasSecondaryMonitor: false,
  });

  useEffect(() => {
    let unlisten: (() => void) | undefined;

    invoke<PublicWindowStatus>("get_public_window_status")
      .then(setStatus)
      .catch(() => {});

    listen<PublicWindowStatus>("public_window_status", (event) => {
      setStatus(event.payload);
    })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  async function handleOpen() {
    try {
      const updated = await invoke<PublicWindowStatus>("open_public_window");
      setStatus(updated);
    } catch {
      // ignorar fuera de Tauri
    }
  }

  async function handleToggleFullscreen() {
    try {
      const updated = await invoke<PublicWindowStatus>(
        "toggle_public_fullscreen"
      );
      setStatus(updated);
    } catch {
      // ignorar si fue cerrada
    }
  }

  return (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={handleOpen}
        title={
          status.hasSecondaryMonitor
            ? "Abre la pantalla del público en pantalla completa en el monitor secundario"
            : "Abre la ventana independiente del público"
        }
        className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chong-bright cursor-pointer ${
          status.isOpen
            ? "border-ready/50 bg-ready/15 text-ready-ink hover:bg-ready/25"
            : "border-border-strong bg-elevated text-ink-primary hover:bg-interactive"
        }`}
      >
        <Monitor className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
        <span>
          {status.isOpen
            ? compact
              ? "Público activo"
              : "Pantalla Público: Abierta"
            : compact
              ? "Pantalla Público"
              : "Abrir Pantalla Público"}
        </span>
      </button>

      {status.isOpen && (
        <button
          type="button"
          onClick={handleToggleFullscreen}
          title={
            status.isFullscreen
              ? "Salir de pantalla completa en ventana del público"
              : "Poner ventana del público en pantalla completa"
          }
          aria-label={
            status.isFullscreen
              ? "Salir de pantalla completa en ventana del público"
              : "Poner ventana del público en pantalla completa"
          }
          className="inline-flex min-h-10 items-center justify-center rounded-xl border border-border-strong bg-elevated px-2.5 py-2 text-ink-secondary hover:bg-interactive hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chong-bright cursor-pointer"
        >
          {status.isFullscreen ? (
            <Minimize2 className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          ) : (
            <Maximize2 className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          )}
        </button>
      )}
    </div>
  );
}
