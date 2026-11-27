import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FolderOpen,
  History,
  Search,
  Trash2,
  Trophy,
} from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import {
  formatSeconds,
  type Decision,
  type EndReason,
  type ExportResult,
  type MatchHistoryRecord,
} from "../types/match";

interface HistoryPageProps {
  onBackHome: () => void;
  onGoSetup: () => void;
}

const END_REASON_LABELS: Record<EndReason, string> = {
  time_expired: "Tiempo cumplido",
  disqualification: "Descalificación (DQ)",
  knockout: "KO",
  abandonment: "Abandono / Lesión",
};

function formatDateTime(epochMs: number): string {
  try {
    return new Date(epochMs).toLocaleString("es-AR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function winnerLabel(rec: MatchHistoryRecord): string {
  if (rec.finalWinner === "blue") return `Azul · ${rec.blueCompetitor}`;
  if (rec.finalWinner === "red") return `Rojo · ${rec.redCompetitor}`;
  return "Empate";
}

function winnerBadgeClass(decision: Decision): string {
  if (decision === "blue") return "bg-chong text-white";
  if (decision === "red") return "bg-hong text-white";
  return "border border-warning/50 bg-warning/15 text-warning-ink";
}

export function HistoryPage({ onBackHome, onGoSetup }: HistoryPageProps) {
  const [records, setRecords] = useState<MatchHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [exportInfo, setExportInfo] = useState<ExportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    invoke<MatchHistoryRecord[]>("get_history")
      .then((list) => setRecords(list))
      .catch((err) =>
        setError(
          typeof err === "string"
            ? err
            : "No se pudo cargar el historial local."
        )
      )
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.blueCompetitor.toLowerCase().includes(q) ||
        r.redCompetitor.toLowerCase().includes(q)
    );
  }, [records, search]);

  const stats = useMemo(() => {
    let blueWins = 0;
    let redWins = 0;
    let tiebreakers = 0;
    for (const r of records) {
      if (r.finalWinner === "blue") blueWins++;
      if (r.finalWinner === "red") redWins++;
      if (r.hadTiebreaker) tiebreakers++;
    }
    return { total: records.length, blueWins, redWins, tiebreakers };
  }, [records]);

  async function handleExportCsv() {
    setError(null);
    setExportInfo(null);
    try {
      const result = await invoke<ExportResult>("export_history_csv");
      setExportInfo(result);
    } catch (err) {
      setError(
        typeof err === "string" ? err : "No se pudo exportar el archivo CSV."
      );
    }
  }

  async function handleRevealExport() {
    if (!exportInfo?.filePath) return;
    try {
      await invoke("reveal_file_in_explorer", {
        filePath: exportInfo.filePath,
      });
    } catch (err) {
      setError(
        typeof err === "string" ? err : "No se pudo abrir la carpeta destino."
      );
    }
  }

  async function handleDeleteOne(id: string) {
    setError(null);
    try {
      const updated = await invoke<MatchHistoryRecord[]>(
        "delete_history_record",
        { id }
      );
      setRecords(updated);
      setConfirmDeleteId(null);
    } catch (err) {
      setError(
        typeof err === "string" ? err : "No se pudo eliminar el registro."
      );
    }
  }

  async function handleClearAll() {
    setError(null);
    try {
      const updated = await invoke<MatchHistoryRecord[]>("clear_history");
      setRecords(updated);
      setConfirmClearAll(false);
      setExportInfo(null);
    } catch (err) {
      setError(
        typeof err === "string" ? err : "No se pudo limpiar el historial."
      );
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink-primary arena-grid-bg">
      <div className="h-1 w-full shrink-0 chong-hong-bar" aria-hidden="true" />

      {/* Encabezado */}
      <header className="border-b border-border-subtle bg-surface/95 px-6 py-4 sm:px-8">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border-strong bg-elevated px-3.5 py-2 text-sm font-semibold text-ink-primary hover:bg-interactive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chong-bright cursor-pointer"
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
                <h1 className="font-display text-base font-extrabold tracking-wide text-ink-primary uppercase">
                  Historial de Peleas
                </h1>
                <p className="text-xs text-ink-muted">
                  Registro local guardado automáticamente al cerrar cada
                  encuentro
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={records.length === 0}
              onClick={handleExportCsv}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-ready px-4 py-2 text-xs font-extrabold text-canvas uppercase hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ready cursor-pointer"
            >
              <Download className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Exportar para Excel (.csv)
            </button>

            {records.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border-strong bg-elevated px-3.5 py-2 text-xs font-semibold text-ink-secondary hover:border-hong-bright hover:text-hong-ink cursor-pointer"
              >
                <Trash2
                  className="h-4 w-4"
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
                Limpiar todo
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-6 py-7 sm:px-8">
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

        {/* Confirmación de exportación CSV */}
        {exportInfo && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-ready/60 bg-ready/10 px-5 py-4 text-sm text-ready-ink">
            <div className="flex items-start gap-3">
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0"
                strokeWidth={2}
                aria-hidden="true"
              />
              <div>
                <p className="font-bold text-ink-primary">
                  Exportación lista ({exportInfo.recordCount} peleas)
                </p>
                <p className="mt-0.5 font-mono-tabular text-xs text-ready-ink break-all">
                  {exportInfo.filePath}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRevealExport}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-ready px-4 py-2 text-xs font-extrabold text-canvas hover:opacity-90 cursor-pointer"
            >
              <FolderOpen className="h-4 w-4" aria-hidden="true" />
              Abrir en Explorador
            </button>
          </div>
        )}

        {/* Confirmación para limpiar todo */}
        {confirmClearAll && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-hong bg-hong/15 px-5 py-3.5 text-sm font-semibold text-hong-ink"
          >
            <span>
              ¿Seguro que querés borrar todas las peleas guardadas? Esta acción
              no se puede deshacer.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="rounded-lg border border-border-strong bg-surface px-3.5 py-1.5 text-xs font-bold text-ink-primary cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="rounded-lg bg-hong px-3.5 py-1.5 text-xs font-extrabold text-white cursor-pointer"
              >
                Sí, borrar historial
              </button>
            </div>
          </div>
        )}

        {/* Resumen KPI */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-border-subtle bg-surface p-4">
            <p className="text-xs font-semibold text-ink-muted uppercase">
              Peleas registradas
            </p>
            <p className="mt-1 font-display text-3xl font-black tabular-nums text-ink-primary">
              {stats.total}
            </p>
          </div>
          <div className="rounded-2xl border border-chong/40 bg-chong/10 p-4">
            <p className="text-xs font-semibold text-chong-ink uppercase">
              Victorias Azul
            </p>
            <p className="mt-1 font-display text-3xl font-black tabular-nums text-ink-primary">
              {stats.blueWins}
            </p>
          </div>
          <div className="rounded-2xl border border-hong/40 bg-hong/10 p-4">
            <p className="text-xs font-semibold text-hong-ink uppercase">
              Victorias Rojo
            </p>
            <p className="mt-1 font-display text-3xl font-black tabular-nums text-ink-primary">
              {stats.redWins}
            </p>
          </div>
          <div className="rounded-2xl border border-warning/40 bg-warning/10 p-4">
            <p className="text-xs font-semibold text-warning-ink uppercase">
              Con desempate
            </p>
            <p className="mt-1 font-display text-3xl font-black tabular-nums text-ink-primary">
              {stats.tiebreakers}
            </p>
          </div>
        </section>

        {/* Buscador */}
        {records.length > 0 && (
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre o número de competidor..."
              className="w-full rounded-xl border border-border-strong bg-surface py-3 pl-11 pr-4 text-sm text-ink-primary placeholder:text-ink-muted focus:border-chong-bright focus:outline-none focus:ring-2 focus:ring-chong-bright"
            />
          </div>
        )}

        {/* Listado de peleas */}
        {loading ? (
          <div className="rounded-2xl border border-border-subtle bg-surface p-10 text-center text-sm text-ink-muted">
            Cargando historial...
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-border-subtle bg-surface px-6 py-14 text-center">
            <History
              className="h-10 w-10 text-ink-muted"
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <p className="mt-4 font-display text-xl font-bold text-ink-primary">
              {records.length === 0
                ? "Todavía no hay peleas finalizadas"
                : "No se encontraron peleas con ese filtro"}
            </p>
            <p className="mt-1.5 max-w-md text-sm text-ink-muted">
              {records.length === 0
                ? "Cada pelea que termine por tiempo o cierre anticipado se guarda automáticamente acá con el detalle de cada juez."
                : "Probá con otro nombre o número de competidor."}
            </p>
            {records.length === 0 && (
              <button
                type="button"
                onClick={onGoSetup}
                className="mt-5 rounded-xl bg-chong px-5 py-2.5 text-sm font-bold text-white hover:bg-chong-bright cursor-pointer"
              >
                Configurar primera pelea
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((rec) => {
              const isOpen = expandedId === rec.id;
              return (
                <article
                  key={rec.id}
                  className="overflow-hidden rounded-2xl border border-border-strong bg-surface"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setExpandedId(isOpen ? null : rec.id)}
                    className="flex w-full flex-wrap items-center justify-between gap-4 px-5 py-4 text-left hover:bg-elevated/60 cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                        <span className="font-mono-tabular">
                          {formatDateTime(rec.finishedAtMs)}
                        </span>
                        <span>·</span>
                        <span>{rec.judgeCount} jueces</span>
                        <span>·</span>
                        <span>{END_REASON_LABELS[rec.endReason]}</span>
                        {rec.hadTiebreaker && (
                          <span className="rounded-full border border-warning/50 bg-warning/15 px-2 py-0.5 text-[11px] font-bold text-warning-ink">
                            Desempate ({rec.totalRounds} rounds)
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-2 font-display text-lg font-extrabold">
                        <span className="text-chong-ink">
                          {rec.blueCompetitor}
                        </span>
                        <span className="text-xs font-bold text-ink-muted uppercase">
                          vs
                        </span>
                        <span className="text-hong-ink">
                          {rec.redCompetitor}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="rounded-lg border border-border-subtle bg-canvas px-3 py-1 font-mono-tabular text-sm font-black">
                        <span className="text-chong-ink">{rec.blueVotes}</span>
                        <span className="mx-1.5 text-ink-muted">-</span>
                        <span className="text-hong-ink">{rec.redVotes}</span>
                      </span>

                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold uppercase ${winnerBadgeClass(rec.finalWinner)}`}
                      >
                        <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                        {winnerLabel(rec)}
                      </span>

                      {isOpen ? (
                        <ChevronUp
                          className="h-5 w-5 text-ink-muted"
                          aria-hidden="true"
                        />
                      ) : (
                        <ChevronDown
                          className="h-5 w-5 text-ink-muted"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="space-y-4 border-t border-border-subtle bg-canvas/60 px-5 py-4">
                      {/* Faltas globales y modalidad */}
                      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-secondary">
                        <span>
                          Modalidad:{" "}
                          <strong className="text-ink-primary">
                            {rec.penaltyMode === "chief_only"
                              ? "Solo jefe de mesa"
                              : "Jueces habilitados (consenso 2+)"}
                          </strong>
                        </span>
                        <div className="flex flex-wrap gap-4 font-mono-tabular">
                          <span className="text-chong-ink">
                            Azul: {rec.finalPenalties.blueWarnings} adv. / −
                            {rec.finalPenalties.blueMinusPoints} pts
                          </span>
                          <span className="text-hong-ink">
                            Rojo: {rec.finalPenalties.redWarnings} adv. / −
                            {rec.finalPenalties.redMinusPoints} pts
                          </span>
                        </div>
                      </div>

                      {/* Tarjetas individuales del round final */}
                      <div>
                        <p className="mb-2 font-display text-xs font-bold tracking-wider text-ink-muted uppercase">
                          Tarjetas del Round {rec.totalRounds}
                          {rec.hadTiebreaker ? " (Desempate)" : ""}
                        </p>
                        <div
                          className={`grid gap-2.5 ${
                            rec.judgeCount === 4
                              ? "grid-cols-2 sm:grid-cols-4"
                              : "grid-cols-3"
                          }`}
                        >
                          {rec.finalJudges.map((j) => (
                            <div
                              key={j.judgeId}
                              className="rounded-xl border border-border-subtle bg-surface px-3 py-2.5 text-center"
                            >
                              <p className="text-xs font-bold text-ink-muted">
                                Juez {j.judgeId}
                              </p>
                              <p className="mt-0.5 font-mono-tabular text-lg font-black">
                                <span className="text-chong-ink">
                                  {j.blueNet}
                                </span>
                                <span className="mx-1.5 text-border-strong">
                                  -
                                </span>
                                <span className="text-hong-ink">
                                  {j.redNet}
                                </span>
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Rounds anteriores si hubo desempate */}
                      {rec.previousRounds.length > 0 && (
                        <div>
                          <p className="mb-1.5 font-display text-xs font-bold tracking-wider text-ink-muted uppercase">
                            Rounds previos empatados
                          </p>
                          <div className="space-y-1.5">
                            {rec.previousRounds.map((pr) => (
                              <div
                                key={pr.roundNumber}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs"
                              >
                                <span className="font-bold text-ink-primary">
                                  Round {pr.roundNumber} (
                                  {formatSeconds(pr.durationSeconds)})
                                </span>
                                <span className="font-mono-tabular text-ink-secondary">
                                  Tarjetas: Azul {pr.blueVotes} - Rojo{" "}
                                  {pr.redVotes} (Empates {pr.drawVotes})
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Eliminar registro puntual */}
                      <div className="flex justify-end border-t border-border-subtle pt-3">
                        {confirmDeleteId === rec.id ? (
                          <div className="flex items-center gap-2 text-xs">
                            <span className="text-hong-ink font-semibold">
                              ¿Eliminar esta pelea?
                            </span>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-border-strong bg-surface px-2.5 py-1 font-bold text-ink-primary cursor-pointer"
                            >
                              No
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteOne(rec.id)}
                              className="rounded-lg bg-hong px-2.5 py-1 font-bold text-white cursor-pointer"
                            >
                              Eliminar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rec.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted hover:border-hong-bright hover:text-hong-ink cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Eliminar registro
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
