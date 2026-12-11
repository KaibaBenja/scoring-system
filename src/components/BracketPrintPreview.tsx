import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  CheckCircle2,
  FileDown,
  FolderOpen,
  Printer,
  X,
} from "lucide-react";
import {
  roundLabel,
  type Bracket,
  type BracketCompetitor,
  type Tournament,
} from "../types/brackets";

interface BracketPrintPreviewProps {
  tournament: Tournament;
  /** Si se pasa un ID, imprime solo esa llave; si es null, imprime todo el torneo (1 llave por hoja A4). */
  onlyBracketId: string | null;
  onClose: () => void;
}

function resolvePodium(bracket: Bracket): {
  first: BracketCompetitor | null;
  second: BracketCompetitor | null;
  thirds: BracketCompetitor[];
} {
  if (bracket.competitors.length === 1) {
    return { first: bracket.competitors[0], second: null, thirds: [] };
  }
  const finalMatch = bracket.matches.find(
    (m) => m.roundIndex === bracket.totalRounds - 1 && !m.isThirdPlace
  );
  const byId = (id: string | null) =>
    id ? (bracket.competitors.find((c) => c.id === id) ?? null) : null;

  const first = byId(finalMatch?.winnerId ?? null);
  const second =
    finalMatch?.winnerId && finalMatch.blue && finalMatch.red
      ? finalMatch.blue.id === finalMatch.winnerId
        ? finalMatch.red
        : finalMatch.blue
      : null;

  const thirds: BracketCompetitor[] = [];
  if (bracket.hasThirdPlaceMatch && bracket.thirdPlaceMatch?.winnerId) {
    const t = byId(bracket.thirdPlaceMatch.winnerId);
    if (t) thirds.push(t);
  } else if (!bracket.hasThirdPlaceMatch && bracket.totalRounds >= 2) {
    const semis = bracket.matches.filter(
      (m) => m.roundIndex === bracket.totalRounds - 2 && !m.isBye
    );
    for (const s of semis) {
      if (s.winnerId && s.blue && s.red) {
        thirds.push(s.blue.id === s.winnerId ? s.red : s.blue);
      }
    }
  }
  return { first, second, thirds };
}

export function BracketPrintPreview({
  tournament,
  onlyBracketId,
  onClose,
}: BracketPrintPreviewProps) {
  const [exportedPath, setExportedPath] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const brackets = onlyBracketId
    ? tournament.brackets.filter((b) => b.id === onlyBracketId)
    : tournament.brackets;

  async function handleExportHtml() {
    setExportError(null);
    try {
      const path = await invoke<string>("export_printable_brackets_html", {
        tournamentId: tournament.id,
        bracketId: onlyBracketId,
      });
      setExportedPath(path);
    } catch (err) {
      setExportError(
        typeof err === "string"
          ? err
          : "No se pudo exportar el archivo imprimible."
      );
    }
  }

  async function handleReveal() {
    if (!exportedPath) return;
    try {
      await invoke("reveal_file_in_explorer", { filePath: exportedPath });
    } catch {
      // ignorar
    }
  }

  return (
    <div className="print-only-container fixed inset-0 z-50 flex flex-col overflow-y-auto bg-slate-900/95">
      {/* Barra superior de acciones (oculta al imprimir) */}
      <div className="no-print sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-border-strong bg-surface px-6 py-3.5 shadow-lg">
        <div>
          <p className="font-display text-sm font-extrabold tracking-wide text-ink-primary uppercase">
            Vista de Impresión / PDF (A4 Horizontal · Fondo Blanco)
          </p>
          <p className="text-xs text-ink-muted">
            {tournament.name} · {brackets.length}{" "}
            {brackets.length === 1 ? "llave (1 hoja)" : `llaves (${brackets.length} hojas)`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-chong px-4 py-2 text-xs font-extrabold text-white uppercase hover:bg-chong-bright cursor-pointer"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Imprimir / Guardar como PDF
          </button>

          <button
            type="button"
            onClick={handleExportHtml}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-ready/60 bg-ready/15 px-3.5 py-2 text-xs font-bold text-ready-ink hover:bg-ready/25 cursor-pointer"
          >
            <FileDown className="h-4 w-4" aria-hidden="true" />
            Guardar HTML imprimible
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border-strong bg-elevated px-3.5 py-2 text-xs font-bold text-ink-primary hover:bg-interactive cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            Cerrar
          </button>
        </div>
      </div>

      {/* Aviso de archivo HTML exportado */}
      {exportedPath && (
        <div className="no-print mx-auto mt-4 flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 rounded-xl border border-ready/50 bg-ready/15 px-5 py-3 text-xs text-ready-ink">
          <span className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            Archivo listo para llevar o imprimir:{" "}
            <span className="font-mono-tabular text-ink-primary">
              {exportedPath}
            </span>
          </span>
          <button
            type="button"
            onClick={handleReveal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-ready px-3 py-1.5 font-extrabold text-canvas cursor-pointer"
          >
            <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Abrir en Explorador
          </button>
        </div>
      )}

      {exportError && (
        <div className="no-print mx-auto mt-4 w-full max-w-6xl rounded-xl border border-hong-bright bg-hong/15 px-4 py-2.5 text-xs font-bold text-hong-ink">
          {exportError}
        </div>
      )}

      {/* Hojas A4 en fondo blanco */}
      <div className="mx-auto w-full max-w-[1120px] space-y-6 p-6">
        {brackets.map((bracket) => {
          const podium = resolvePodium(bracket);
          return (
            <section
              key={bracket.id}
              className="print-sheet flex min-h-[680px] flex-col justify-between rounded-xl border border-slate-300 bg-white p-7 text-slate-900 shadow-2xl"
            >
              {/* Encabezado oficial de la hoja */}
              <header className="flex items-start justify-between gap-4 border-b-[3px] border-slate-900 pb-3">
                <div>
                  <p className="text-[11px] font-extrabold tracking-[0.16em] text-slate-500 uppercase">
                    {tournament.name} · Taekwondo ITF
                  </p>
                  <h2 className="mt-0.5 font-display text-2xl font-black text-slate-950">
                    {bracket.name}
                  </h2>
                  <p className="text-xs font-medium text-slate-600">
                    {bracket.categorySummary} · {bracket.competitors.length}{" "}
                    competidores ·{" "}
                    {bracket.hasThirdPlaceMatch
                      ? "Con pelea por 3.º puesto"
                      : "Dos terceros puestos (ITF)"}
                  </p>
                </div>

                <div className="rounded-lg border-2 border-[#1D5CE6] px-3 py-1 text-right">
                  <p className="font-display text-xs font-black tracking-wider text-[#1D5CE6] uppercase">
                    ITF Point System
                  </p>
                  <p className="text-[10px] font-semibold text-slate-500">
                    Planilla oficial de llave
                  </p>
                </div>
              </header>

              {/* Árbol de eliminación limpio en blanco y tinta mínima */}
              <div className="my-5 flex flex-1 items-stretch gap-5">
                {bracket.competitors.length <= 1 ? (
                  <div className="flex flex-1 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 p-8 text-center">
                    <div>
                      <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                        Competidor único
                      </p>
                      <p className="mt-1 font-display text-2xl font-black text-slate-900">
                        {bracket.competitors[0]?.name ?? "Sin competidores"}
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    {Array.from({ length: bracket.totalRounds }, (_, rIdx) => {
                      const roundMatches = bracket.matches
                        .filter((m) => m.roundIndex === rIdx)
                        .sort((a, b) => a.matchIndex - b.matchIndex);

                      return (
                        <div
                          key={rIdx}
                          className="flex min-w-0 flex-1 flex-col"
                        >
                          <div className="mb-2.5 rounded-md border border-slate-300 bg-slate-100 py-1 text-center text-[11px] font-extrabold tracking-wider text-slate-700 uppercase">
                            {roundLabel(rIdx, bracket.totalRounds)}
                          </div>

                          <div className="flex flex-1 flex-col justify-around gap-3">
                            {roundMatches.map((m) => {
                              const blueWon =
                                m.winnerId !== null &&
                                m.blue?.id === m.winnerId;
                              const redWon =
                                m.winnerId !== null && m.red?.id === m.winnerId;
                              return (
                                <div
                                  key={m.id}
                                  className="overflow-hidden rounded-lg border-[1.5px] border-slate-700 bg-white"
                                >
                                  <div className="flex items-center justify-between border-b border-slate-300 bg-slate-50 px-2.5 py-0.5 text-[10px] font-bold text-slate-500">
                                    <span>Cruce {m.matchIndex + 1}</span>
                                    <span>
                                      {m.scoreSummary ||
                                        (m.isBye ? "BYE" : "___ - ___")}
                                    </span>
                                  </div>

                                  <div
                                    className={`flex items-center justify-between gap-2 border-b border-slate-200 border-l-4 border-l-[#1D5CE6] px-2.5 py-1.5 text-xs ${
                                      blueWon ? "bg-blue-50 font-extrabold" : ""
                                    }`}
                                  >
                                    <span className="truncate">
                                      <span className="mr-1.5 text-[9px] font-extrabold text-[#1D5CE6]">
                                        AZUL
                                      </span>
                                      {m.blue ? (
                                        <>
                                          {m.blue.name}
                                          {m.blue.dojang ? (
                                            <span className="ml-1 text-[10px] font-normal text-slate-500">
                                              ({m.blue.dojang})
                                            </span>
                                          ) : null}
                                        </>
                                      ) : m.isBye ? (
                                        <em className="text-slate-400">BYE</em>
                                      ) : (
                                        "\u00A0"
                                      )}
                                    </span>
                                    {blueWon && (
                                      <span className="text-[10px] font-black text-[#1D5CE6]">
                                        ✓
                                      </span>
                                    )}
                                  </div>

                                  <div
                                    className={`flex items-center justify-between gap-2 border-l-4 border-l-[#D61F26] px-2.5 py-1.5 text-xs ${
                                      redWon ? "bg-red-50 font-extrabold" : ""
                                    }`}
                                  >
                                    <span className="truncate">
                                      <span className="mr-1.5 text-[9px] font-extrabold text-[#D61F26]">
                                        ROJO
                                      </span>
                                      {m.red ? (
                                        <>
                                          {m.red.name}
                                          {m.red.dojang ? (
                                            <span className="ml-1 text-[10px] font-normal text-slate-500">
                                              ({m.red.dojang})
                                            </span>
                                          ) : null}
                                        </>
                                      ) : m.isBye ? (
                                        <em className="text-slate-400">
                                          BYE (Pase libre)
                                        </em>
                                      ) : (
                                        "\u00A0"
                                      )}
                                    </span>
                                    {redWon && (
                                      <span className="text-[10px] font-black text-[#D61F26]">
                                        ✓
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}

                    {/* Columna de 3.º puesto si está habilitada */}
                    {bracket.hasThirdPlaceMatch && bracket.thirdPlaceMatch && (
                      <div className="flex w-52 shrink-0 flex-col justify-end">
                        <div className="mb-2 rounded-md border border-slate-300 bg-slate-100 py-1 text-center text-[11px] font-extrabold tracking-wider text-slate-700 uppercase">
                          3.º Puesto
                        </div>
                        <div className="overflow-hidden rounded-lg border-[1.5px] border-slate-700 bg-white">
                          <div className="flex items-center justify-between border-b border-slate-300 bg-slate-50 px-2.5 py-0.5 text-[10px] font-bold text-slate-500">
                            <span>Bronce</span>
                            <span>
                              {bracket.thirdPlaceMatch.scoreSummary ||
                                "___ - ___"}
                            </span>
                          </div>
                          <div className="border-b border-slate-200 border-l-4 border-l-[#1D5CE6] px-2.5 py-1.5 text-xs">
                            <span className="mr-1.5 text-[9px] font-extrabold text-[#1D5CE6]">
                              AZUL
                            </span>
                            {bracket.thirdPlaceMatch.blue?.name ?? "\u00A0"}
                          </div>
                          <div className="border-l-4 border-l-[#D61F26] px-2.5 py-1.5 text-xs">
                            <span className="mr-1.5 text-[9px] font-extrabold text-[#D61F26]">
                              ROJO
                            </span>
                            {bracket.thirdPlaceMatch.red?.name ?? "\u00A0"}
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Pie de hoja: Podio + Firmas */}
              <footer className="flex flex-wrap items-end justify-between gap-4 border-t-2 border-slate-300 pt-3 text-xs">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                  <span className="font-display text-xs font-black tracking-wider text-slate-900 uppercase">
                    Podio Oficial:
                  </span>
                  <span>
                    <strong>1.º Oro:</strong>{" "}
                    {podium.first?.name ?? "_____________________"}
                  </span>
                  <span>
                    <strong>2.º Plata:</strong>{" "}
                    {podium.second?.name ?? "_____________________"}
                  </span>
                  {bracket.hasThirdPlaceMatch ? (
                    <span>
                      <strong>3.º Bronce:</strong>{" "}
                      {podium.thirds[0]?.name ?? "_____________________"}
                    </span>
                  ) : (
                    <>
                      <span>
                        <strong>3.º Bronce A:</strong>{" "}
                        {podium.thirds[0]?.name ?? "__________________"}
                      </span>
                      <span>
                        <strong>3.º Bronce B:</strong>{" "}
                        {podium.thirds[1]?.name ?? "__________________"}
                      </span>
                    </>
                  )}
                </div>

                <div className="flex gap-6 text-[11px] font-semibold text-slate-600">
                  <span>Jefe de Mesa: _____________________</span>
                  <span>Árbitro Central: _____________________</span>
                </div>
              </footer>
            </section>
          );
        })}
      </div>
    </div>
  );
}
