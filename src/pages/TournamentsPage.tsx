import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Filter,
  FolderOpen,
  GitBranch,
  Plus,
  Printer,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import { BracketTreeView } from "../components/BracketTreeView";
import { ManualBracketModal } from "../components/ManualBracketModal";
import { LaunchBracketMatchModal } from "../components/LaunchBracketMatchModal";
import { BracketPrintPreview } from "../components/BracketPrintPreview";
import {
  genderLabel,
  type BeltDefinition,
  type Bracket,
  type BracketCompetitor,
  type BracketMatch,
  type CategoryFilter,
  type FilterTemplate,
  type Gender,
  type GenderFilter,
  type ParsedImportResult,
  type Tournament,
} from "../types/brackets";
import type { MatchConfig, MatchSnapshot, PenaltyMode } from "../types/match";

interface TournamentsPageProps {
  initialTournamentId?: string | null;
  defaultMatchConfig?: MatchConfig | null;
  onBackHome: () => void;
  onLaunchBracketMatch: (snapshot: MatchSnapshot, tournamentId: string) => void;
}

type ActiveTab = "import" | "templates" | "tournaments";

function matchesFilterPreview(
  filter: CategoryFilter,
  comp: BracketCompetitor
): boolean {
  if (filter.gender === "male" && comp.gender !== "male") return false;
  if (filter.gender === "female" && comp.gender !== "female") return false;
  if (filter.minAge !== null && (comp.age === null || comp.age < filter.minAge)) {
    return false;
  }
  if (filter.maxAge !== null && (comp.age === null || comp.age > filter.maxAge)) {
    return false;
  }
  if (
    filter.minWeightKg !== null &&
    (comp.weightKg === null || comp.weightKg + 0.0001 < filter.minWeightKg)
  ) {
    return false;
  }
  if (
    filter.maxWeightKg !== null &&
    (comp.weightKg === null || comp.weightKg > filter.maxWeightKg + 0.0001)
  ) {
    return false;
  }
  if (
    filter.allowedBelts.length > 0 &&
    (!comp.beltCode || !filter.allowedBelts.includes(comp.beltCode))
  ) {
    return false;
  }
  return true;
}

function emptyFilter(): CategoryFilter {
  return {
    id: `f-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: "",
    gender: "any",
    minAge: null,
    maxAge: null,
    minWeightKg: null,
    maxWeightKg: null,
    allowedBelts: [],
    hasThirdPlaceMatch: false,
  };
}

export function TournamentsPage({
  initialTournamentId,
  defaultMatchConfig,
  onBackHome,
  onLaunchBracketMatch,
}: TournamentsPageProps) {
  const [tab, setTab] = useState<ActiveTab>(
    initialTournamentId ? "tournaments" : "import"
  );
  const [belts, setBelts] = useState<BeltDefinition[]>([]);
  const [templates, setTemplates] = useState<FilterTemplate[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);

  // Estado de Importación Excel / CSV
  const [tournamentName, setTournamentName] = useState("Torneo ITF 2026");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [parsedImport, setParsedImport] = useState<ParsedImportResult | null>(
    null
  );
  const [sampleCsvPath, setSampleCsvPath] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [generating, setGenerating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Estado de Editor de Plantillas
  const [editingTemplate, setEditingTemplate] = useState<FilterTemplate | null>(
    null
  );
  const [savingTemplate, setSavingTemplate] = useState(false);

  // Estado de Torneos Guardados y Creación Manual
  const [activeTournamentId, setActiveTournamentId] = useState<string | null>(
    initialTournamentId ?? null
  );
  const [newManualTournName, setNewManualTournName] = useState("");
  const [showNewManualTourn, setShowNewManualTourn] = useState(false);
  const [showManualBracketModal, setShowManualBracketModal] = useState(false);
  const [launchTarget, setLaunchTarget] = useState<{
    bracket: Bracket;
    match: BracketMatch;
  } | null>(null);
  const [printTarget, setPrintTarget] = useState<{
    onlyBracketId: string | null;
  } | null>(null);

  // Mensajes
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let unlisten: (() => void) | undefined;

    Promise.all([
      invoke<BeltDefinition[]>("get_belt_catalog"),
      invoke<FilterTemplate[]>("list_filter_templates"),
      invoke<Tournament[]>("list_tournaments"),
    ])
      .then(([beltList, tplList, tournList]) => {
        setBelts(beltList);
        setTemplates(tplList);
        setTournaments(tournList);
        if (tplList.length > 0) {
          setSelectedTemplateId(tplList[0].id);
          setEditingTemplate(structuredClone(tplList[0]));
        }
        if (tournList.length > 0) {
          const preferred =
            initialTournamentId &&
            tournList.some((t) => t.id === initialTournamentId)
              ? initialTournamentId
              : tournList[0].id;
          setActiveTournamentId(preferred);
        }
      })
      .catch((err) =>
        setError(
          typeof err === "string"
            ? err
            : "No se pudieron cargar los datos de Torneos y Llaves."
        )
      );

    listen<Tournament>("tournament_updated", (event) => {
      const updated = event.payload;
      setTournaments((prev) =>
        prev.map((t) => (t.id === updated.id ? updated : t))
      );
    })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      if (unlisten) unlisten();
    };
  }, [initialTournamentId]);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) ?? templates[0] ?? null,
    [templates, selectedTemplateId]
  );

  const activeTournament = useMemo(
    () =>
      tournaments.find((t) => t.id === activeTournamentId) ??
      tournaments[0] ??
      null,
    [tournaments, activeTournamentId]
  );

  // Previsualización de agrupación antes de generar
  const importPreviewCounts = useMemo(() => {
    if (!parsedImport || !selectedTemplate) return null;
    const counts = selectedTemplate.filters.map(() => 0);
    let unassigned = 0;

    for (const comp of parsedImport.competitors) {
      const idx = selectedTemplate.filters.findIndex((f) =>
        matchesFilterPreview(f, comp)
      );
      if (idx >= 0) counts[idx]++;
      else unassigned++;
    }
    return { counts, unassigned };
  }, [parsedImport, selectedTemplate]);

  function beltLabel(code: string | null, raw: string): string {
    if (!code) return raw || "Sin especificar";
    return belts.find((b) => b.code === code)?.label ?? raw;
  }

  async function handleFileSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotice(null);
    setImporting(true);

    try {
      const buffer = await file.arrayBuffer();
      const bytes = Array.from(new Uint8Array(buffer));
      const result = await invoke<ParsedImportResult>(
        "parse_competitors_file",
        {
          fileName: file.name,
          bytes,
        }
      );
      setParsedImport(result);
      setNotice(
        `Archivo '${result.fileName}' cargado: ${result.competitors.length} competidores leídos.`
      );
    } catch (err) {
      setError(
        typeof err === "string"
          ? err
          : "No se pudo leer el archivo seleccionado."
      );
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleExportSampleCsv() {
    setError(null);
    try {
      const path = await invoke<string>("export_sample_competitors_csv");
      setSampleCsvPath(path);
      setNotice(
        "Planilla modelo generada con 15 competidores de ejemplo lista para importar o editar en Excel."
      );
    } catch (err) {
      setError(
        typeof err === "string"
          ? err
          : "No se pudo crear la planilla modelo."
      );
    }
  }

  async function handleRevealPath(filePath: string) {
    try {
      await invoke("reveal_file_in_explorer", { filePath });
    } catch {
      // ignorar
    }
  }

  async function handleGenerateTournament() {
    setError(null);
    setNotice(null);

    if (!tournamentName.trim()) {
      setError("Ingresá un nombre para el torneo.");
      return;
    }
    if (!parsedImport || parsedImport.competitors.length === 0) {
      setError("Primero cargá un archivo Excel (.xlsx) o .csv con competidores.");
      return;
    }
    if (!selectedTemplate || selectedTemplate.filters.length === 0) {
      setError("Elegí una plantilla que tenga al menos un filtro de categoría.");
      return;
    }

    setGenerating(true);
    try {
      const created = await invoke<Tournament>(
        "generate_tournament_from_excel",
        {
          tournamentName: tournamentName.trim(),
          competitors: parsedImport.competitors,
          filters: selectedTemplate.filters,
        }
      );
      const updatedList = await invoke<Tournament[]>("list_tournaments");
      setTournaments(updatedList);
      setActiveTournamentId(created.id);
      setTab("tournaments");
      setNotice(
        `Torneo '${created.name}' generado: ${created.brackets.length} llaves creadas y ${created.unassignedCompetitors.length} sin asignar.`
      );
    } catch (err) {
      setError(
        typeof err === "string"
          ? err
          : "No se pudieron generar las llaves del torneo."
      );
    } finally {
      setGenerating(false);
    }
  }

  // Operaciones de plantillas
  function handleStartNewTemplate() {
    const fresh: FilterTemplate = {
      id: `tpl-${Date.now()}`,
      name: "Nueva Plantilla de Categorías",
      description: "",
      filters: [emptyFilter()],
      updatedAtMs: Date.now(),
    };
    setEditingTemplate(fresh);
    setNotice(null);
    setError(null);
  }

  function updateEditingFilter(
    index: number,
    patch: Partial<CategoryFilter>
  ) {
    if (!editingTemplate) return;
    const nextFilters = editingTemplate.filters.map((f, i) =>
      i === index ? { ...f, ...patch } : f
    );
    setEditingTemplate({ ...editingTemplate, filters: nextFilters });
  }

  function toggleBeltInFilter(index: number, beltCode: string) {
    if (!editingTemplate) return;
    const cur = editingTemplate.filters[index].allowedBelts;
    const next = cur.includes(beltCode)
      ? cur.filter((c) => c !== beltCode)
      : [...cur, beltCode];
    updateEditingFilter(index, { allowedBelts: next });
  }

  async function handleSaveTemplate() {
    if (!editingTemplate) return;
    setError(null);
    setNotice(null);

    if (!editingTemplate.name.trim()) {
      setError("Ingresá un nombre para la plantilla.");
      return;
    }
    const cleanedFilters = editingTemplate.filters.map((f, idx) => ({
      ...f,
      name: f.name.trim() || `Categoría ${idx + 1}`,
    }));
    if (cleanedFilters.length === 0) {
      setError("Agregá al menos un filtro de categoría en la plantilla.");
      return;
    }

    setSavingTemplate(true);
    try {
      const updated = await invoke<FilterTemplate[]>("save_filter_template", {
        template: {
          ...editingTemplate,
          name: editingTemplate.name.trim(),
          filters: cleanedFilters,
        },
      });
      setTemplates(updated);
      setSelectedTemplateId(editingTemplate.id);
      const savedRef = updated.find((t) => t.id === editingTemplate.id);
      if (savedRef) setEditingTemplate(structuredClone(savedRef));
      setNotice("Plantilla de filtros guardada correctamente en disco.");
    } catch (err) {
      setError(
        typeof err === "string"
          ? err
          : "No se pudo guardar la plantilla."
      );
    } finally {
      setSavingTemplate(false);
    }
  }

  async function handleDeleteTemplate(id: string) {
    setError(null);
    try {
      const updated = await invoke<FilterTemplate[]>("delete_filter_template", {
        id,
      });
      setTemplates(updated);
      if (editingTemplate?.id === id) {
        setEditingTemplate(updated[0] ? structuredClone(updated[0]) : null);
      }
      if (selectedTemplateId === id) {
        setSelectedTemplateId(updated[0]?.id ?? "");
      }
      setNotice("Plantilla eliminada.");
    } catch (err) {
      setError(
        typeof err === "string" ? err : "No se pudo eliminar la plantilla."
      );
    }
  }

  async function handleDeleteTournament(id: string) {
    setError(null);
    try {
      const updated = await invoke<Tournament[]>("delete_tournament", { id });
      setTournaments(updated);
      if (activeTournamentId === id) {
        setActiveTournamentId(updated[0]?.id ?? null);
      }
      setNotice("Torneo eliminado del registro local.");
    } catch (err) {
      setError(
        typeof err === "string" ? err : "No se pudo eliminar el torneo."
      );
    }
  }

  function replaceTournamentInList(updated: Tournament) {
    setTournaments((prev) => {
      const exists = prev.some((t) => t.id === updated.id);
      if (exists) {
        return prev.map((t) => (t.id === updated.id ? updated : t));
      }
      return [updated, ...prev];
    });
    setActiveTournamentId(updated.id);
  }

  async function handleCreateManualTournament() {
    if (!newManualTournName.trim()) {
      setError("Ingresá un nombre para el nuevo torneo.");
      return;
    }
    setError(null);
    try {
      const created = await invoke<Tournament>("create_manual_tournament", {
        name: newManualTournName.trim(),
      });
      replaceTournamentInList(created);
      setNewManualTournName("");
      setShowNewManualTourn(false);
      setNotice(`Torneo '${created.name}' creado. Ya podés agregar llaves manuales.`);
    } catch (err) {
      setError(typeof err === "string" ? err : "No se pudo crear el torneo.");
    }
  }

  async function handleCreateManualBracket(payload: {
    filter: CategoryFilter;
    competitors: BracketCompetitor[];
    shuffle: boolean;
  }) {
    if (!activeTournament) return;
    setError(null);
    const updated = await invoke<Tournament>("create_manual_bracket", {
      tournamentId: activeTournament.id,
      filter: payload.filter,
      competitors: payload.competitors,
      shuffle: payload.shuffle,
    });
    replaceTournamentInList(updated);
    setNotice(`Llave '${payload.filter.name}' creada y guardada.`);
  }

  async function runBracketMutation(
    command: string,
    args: Record<string, unknown>,
    successMsg: string
  ) {
    setError(null);
    try {
      const updated = await invoke<Tournament>(command, args);
      replaceTournamentInList(updated);
      setNotice(successMsg);
    } catch (err) {
      setError(
        typeof err === "string" ? err : "No se pudo actualizar la llave."
      );
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink-primary arena-grid-bg">
      <div className="h-1 w-full shrink-0 chong-hong-bar" aria-hidden="true" />

      {/* Encabezado */}
      <header className="border-b border-border-subtle bg-surface/95 px-6 py-4 sm:px-8">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border-strong bg-elevated px-3.5 py-2 text-sm font-semibold text-ink-primary hover:bg-interactive cursor-pointer"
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
                  Torneos y Llaves
                </h1>
                <p className="text-xs text-ink-muted">
                  Excel/CSV, armado manual, árbol interactivo, Mesa en vivo e
                  impresión A4 / PDF
                </p>
              </div>
            </div>
          </div>

          {/* Navegación por pestañas */}
          <nav
            aria-label="Secciones de Torneos y Llaves"
            className="flex flex-wrap gap-2"
          >
            <button
              type="button"
              onClick={() => setTab("import")}
              className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold uppercase cursor-pointer ${
                tab === "import"
                  ? "border-chong-bright bg-chong text-white"
                  : "border-border-strong bg-elevated text-ink-secondary hover:text-ink-primary"
              }`}
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              1. Importar Excel / CSV
            </button>

            <button
              type="button"
              onClick={() => setTab("templates")}
              className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold uppercase cursor-pointer ${
                tab === "templates"
                  ? "border-warning bg-warning/20 text-warning-ink"
                  : "border-border-strong bg-elevated text-ink-secondary hover:text-ink-primary"
              }`}
            >
              <Filter className="h-4 w-4" aria-hidden="true" />
              2. Plantillas de Filtros ({templates.length})
            </button>

            <button
              type="button"
              onClick={() => setTab("tournaments")}
              className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold uppercase cursor-pointer ${
                tab === "tournaments"
                  ? "border-ready bg-ready/20 text-ready-ink"
                  : "border-border-strong bg-elevated text-ink-secondary hover:text-ink-primary"
              }`}
            >
              <GitBranch className="h-4 w-4" aria-hidden="true" />
              3. Torneos Guardados ({tournaments.length})
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-6 py-6 sm:px-8">
        {/* Alertas y avisos */}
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

        {notice && (
          <div
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ready/50 bg-ready/10 px-4 py-3 text-sm font-semibold text-ready-ink"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2
                className="h-4 w-4 shrink-0"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              {notice}
            </span>
            {sampleCsvPath && (
              <button
                type="button"
                onClick={() => handleRevealPath(sampleCsvPath)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-ready px-3 py-1.5 text-xs font-extrabold text-canvas cursor-pointer"
              >
                <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Ver planilla en Explorador
              </button>
            )}
          </div>
        )}

        {/* ==================== TAB 1: IMPORTAR EXCEL / CSV ==================== */}
        {tab === "import" && (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Columna izquierda: Archivo + Plantilla */}
            <div className="space-y-5 lg:col-span-5">
              {/* Nombre del torneo y carga de archivo */}
              <section className="rounded-2xl border border-border-strong bg-surface p-5 space-y-4">
                <h2 className="font-display text-sm font-extrabold tracking-widest text-ink-secondary uppercase">
                  A. Datos y archivo de competidores
                </h2>

                <div>
                  <label
                    htmlFor="tournament-name"
                    className="block text-xs font-bold text-ink-muted uppercase"
                  >
                    Nombre del torneo
                  </label>
                  <input
                    id="tournament-name"
                    type="text"
                    value={tournamentName}
                    onChange={(e) => setTournamentName(e.target.value)}
                    placeholder="Ej: Torneo Apertura ITF 2026"
                    className="mt-1.5 w-full rounded-xl border border-border-strong bg-canvas px-4 py-2.5 text-sm font-semibold text-ink-primary focus:border-chong-bright focus:outline-none focus:ring-2 focus:ring-chong-bright"
                  />
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.ods,.csv"
                  onChange={handleFileSelected}
                  className="hidden"
                />

                <div className="rounded-xl border-2 border-dashed border-border-strong bg-canvas/80 p-5 text-center">
                  <FileSpreadsheet
                    className="mx-auto h-9 w-9 text-chong-ink"
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                  <p className="mt-2 text-sm font-bold text-ink-primary">
                    {parsedImport
                      ? parsedImport.fileName
                      : "Subí tu planilla Excel (.xlsx) o .csv"}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Columnas reconocidas: Nombre, Edad, Peso, Cinturón, Sexo y
                    Escuela/Dojang
                  </p>

                  <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      disabled={importing}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-chong px-4 py-2 text-xs font-extrabold text-white uppercase hover:bg-chong-bright disabled:opacity-50 cursor-pointer"
                    >
                      <Upload className="h-4 w-4" aria-hidden="true" />
                      {importing
                        ? "Leyendo archivo..."
                        : parsedImport
                          ? "Cambiar archivo"
                          : "Elegir Excel / CSV"}
                    </button>

                    <button
                      type="button"
                      onClick={handleExportSampleCsv}
                      className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border-strong bg-elevated px-3.5 py-2 text-xs font-bold text-ink-primary hover:bg-interactive cursor-pointer"
                    >
                      <Download className="h-4 w-4 text-ready-ink" aria-hidden="true" />
                      Planilla modelo (.csv)
                    </button>
                  </div>
                </div>

                {parsedImport && parsedImport.detectedColumns.length > 0 && (
                  <div className="rounded-xl border border-border-subtle bg-elevated/70 p-3 text-xs">
                    <p className="font-bold text-ink-secondary">
                      Columnas detectadas automáticamente:
                    </p>
                    <p className="mt-1 font-mono-tabular text-ink-muted">
                      {parsedImport.detectedColumns.join(" · ")}
                    </p>
                  </div>
                )}

                {parsedImport && parsedImport.warnings.length > 0 && (
                  <div className="rounded-xl border border-warning/50 bg-warning/10 p-3 text-xs text-warning-ink">
                    <p className="font-bold">
                      Avisos al leer ({parsedImport.warnings.length}):
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4">
                      {parsedImport.warnings.slice(0, 6).map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>

              {/* Selección de plantilla de filtros y botón generar */}
              <section className="rounded-2xl border border-border-strong bg-surface p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-sm font-extrabold tracking-widest text-ink-secondary uppercase">
                    B. Plantilla de filtros de llaves
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab("templates")}
                    className="text-xs font-bold text-warning-ink hover:underline cursor-pointer"
                  >
                    Editar filtros
                  </button>
                </div>

                <select
                  aria-label="Seleccionar plantilla de filtros"
                  value={selectedTemplate?.id ?? ""}
                  onChange={(e) => setSelectedTemplateId(e.target.value)}
                  className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2.5 text-sm font-semibold text-ink-primary"
                >
                  {templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name} ({tpl.filters.length} categorías)
                    </option>
                  ))}
                </select>

                {selectedTemplate && (
                  <div className="space-y-2">
                    {selectedTemplate.filters.map((f, idx) => {
                      const matched = importPreviewCounts?.counts[idx] ?? null;
                      return (
                        <div
                          key={f.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-elevated/80 px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-bold text-ink-primary">
                              {f.name}
                            </p>
                            <p className="text-[11px] text-ink-muted">
                              {genderLabel(f.gender)} ·{" "}
                              {f.minAge ?? 0}–{f.maxAge ?? "∞"} años ·{" "}
                              {f.minWeightKg ?? 0}–{f.maxWeightKg ?? "∞"} kg ·{" "}
                              {f.hasThirdPlaceMatch
                                ? "Con 3.º puesto"
                                : "2 terceros (ITF)"}
                            </p>
                          </div>
                          {matched !== null && (
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono-tabular text-xs font-bold ${
                                matched > 0
                                  ? "bg-ready/15 text-ready-ink"
                                  : "bg-surface text-ink-muted"
                              }`}
                            >
                              {matched} comp.
                            </span>
                          )}
                        </div>
                      );
                    })}

                    {importPreviewCounts && importPreviewCounts.unassigned > 0 && (
                      <div className="flex items-center justify-between rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-2 text-xs font-bold text-warning-ink">
                        <span>Sin coincidencia (quedarán en sin asignar)</span>
                        <span className="font-mono-tabular">
                          {importPreviewCounts.unassigned} comp.
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={
                    generating ||
                    !parsedImport ||
                    !selectedTemplate ||
                    selectedTemplate.filters.length === 0
                  }
                  onClick={handleGenerateTournament}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-ready px-5 py-3 font-display text-base font-black tracking-wide text-canvas uppercase hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                  {generating
                    ? "Generando llaves..."
                    : "Generar Llaves Automáticamente"}
                </button>
              </section>
            </div>

            {/* Columna derecha: Tabla de competidores importados */}
            <section className="rounded-2xl border border-border-strong bg-surface p-5 lg:col-span-7">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-sm font-extrabold tracking-widest text-ink-secondary uppercase">
                  <Users className="h-4 w-4 text-chong-ink" aria-hidden="true" />
                  Competidores leídos del archivo (
                  {parsedImport?.competitors.length ?? 0})
                </h2>
              </div>

              {!parsedImport ? (
                <div className="flex min-h-80 flex-col items-center justify-center rounded-xl border border-border-subtle bg-canvas/70 px-6 text-center">
                  <FileSpreadsheet
                    className="h-10 w-10 text-ink-muted"
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  <p className="mt-3 font-display text-lg font-bold text-ink-primary">
                    Aún no cargaste ninguna planilla
                  </p>
                  <p className="mt-1 max-w-md text-xs leading-relaxed text-ink-muted">
                    Elegí un archivo <strong>.xlsx</strong> o <strong>.csv</strong>{" "}
                    a la izquierda, o tocá <strong>Planilla modelo (.csv)</strong>{" "}
                    para generar un archivo de prueba con 15 competidores.
                  </p>
                </div>
              ) : (
                <div className="max-h-[540px] overflow-auto rounded-xl border border-border-subtle">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-elevated text-[11px] font-bold tracking-wider text-ink-muted uppercase">
                      <tr>
                        <th className="px-3.5 py-2.5">Competidor</th>
                        <th className="px-3 py-2.5">Edad</th>
                        <th className="px-3 py-2.5">Peso</th>
                        <th className="px-3 py-2.5">Cinturón</th>
                        <th className="px-3 py-2.5">Sexo</th>
                        <th className="px-3 py-2.5">Escuela / Dojang</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle bg-canvas/70">
                      {parsedImport.competitors.map((c) => (
                        <tr key={c.id} className="hover:bg-surface/80">
                          <td className="px-3.5 py-2.5 font-bold text-ink-primary">
                            {c.name}
                          </td>
                          <td className="px-3 py-2.5 font-mono-tabular text-ink-secondary">
                            {c.age ?? "—"}
                          </td>
                          <td className="px-3 py-2.5 font-mono-tabular text-ink-secondary">
                            {c.weightKg !== null ? `${c.weightKg} kg` : "—"}
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-bold ${
                                c.beltCode?.startsWith("dan_")
                                  ? "border border-warning/50 bg-warning/15 text-warning-ink"
                                  : c.beltCode
                                    ? "border border-chong-bright/40 bg-chong/15 text-chong-ink"
                                    : "border border-hong-bright/50 bg-hong/15 text-hong-ink"
                              }`}
                            >
                              {beltLabel(c.beltCode, c.beltRaw)}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-ink-secondary">
                            {genderLabel(c.gender)}
                          </td>
                          <td className="px-3 py-2.5 text-ink-muted">
                            {c.dojang || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* ==================== TAB 2: PLANTILLAS DE FILTROS ==================== */}
        {tab === "templates" && (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Lista de plantillas guardadas */}
            <aside className="space-y-3 rounded-2xl border border-border-strong bg-surface p-4 lg:col-span-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-extrabold tracking-widest text-ink-secondary uppercase">
                  Plantillas guardadas
                </h2>
                <button
                  type="button"
                  onClick={handleStartNewTemplate}
                  className="inline-flex items-center gap-1 rounded-lg bg-chong px-2.5 py-1.5 text-xs font-bold text-white hover:bg-chong-bright cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Nueva
                </button>
              </div>

              <div className="space-y-2">
                {templates.map((tpl) => {
                  const selected = editingTemplate?.id === tpl.id;
                  return (
                    <div
                      key={tpl.id}
                      className={`rounded-xl border p-3 ${
                        selected
                          ? "border-warning bg-warning/10"
                          : "border-border-subtle bg-elevated/70"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setEditingTemplate(structuredClone(tpl))}
                        className="w-full text-left cursor-pointer"
                      >
                        <p className="font-display text-sm font-bold text-ink-primary">
                          {tpl.name}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {tpl.filters.length} categorías configuradas
                        </p>
                      </button>

                      {templates.length > 1 && (
                        <div className="mt-2 flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleDeleteTemplate(tpl.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-muted hover:text-hong-ink cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            Eliminar
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </aside>

            {/* Editor de plantilla */}
            <section className="space-y-5 rounded-2xl border border-border-strong bg-surface p-5 lg:col-span-8">
              {!editingTemplate ? (
                <p className="text-sm text-ink-muted">
                  Seleccioná una plantilla o creá una nueva.
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
                    <div className="min-w-0 flex-1 space-y-2">
                      <input
                        type="text"
                        value={editingTemplate.name}
                        onChange={(e) =>
                          setEditingTemplate({
                            ...editingTemplate,
                            name: e.target.value,
                          })
                        }
                        placeholder="Nombre de la plantilla"
                        className="w-full rounded-xl border border-border-strong bg-canvas px-3.5 py-2 font-display text-lg font-extrabold text-ink-primary"
                      />
                      <input
                        type="text"
                        value={editingTemplate.description}
                        onChange={(e) =>
                          setEditingTemplate({
                            ...editingTemplate,
                            description: e.target.value,
                          })
                        }
                        placeholder="Descripción breve (opcional)"
                        className="w-full rounded-xl border border-border-subtle bg-canvas px-3.5 py-1.5 text-xs text-ink-secondary"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={savingTemplate}
                      onClick={handleSaveTemplate}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-ready px-4 py-2 text-xs font-extrabold text-canvas uppercase hover:opacity-90 cursor-pointer"
                    >
                      <Save className="h-4 w-4" aria-hidden="true" />
                      {savingTemplate ? "Guardando..." : "Guardar plantilla"}
                    </button>
                  </div>

                  {/* Lista de filtros dentro de la plantilla */}
                  <div className="space-y-4">
                    {editingTemplate.filters.map((filter, idx) => (
                      <div
                        key={filter.id}
                        className="space-y-3 rounded-xl border border-border-strong bg-canvas/80 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <input
                            type="text"
                            value={filter.name}
                            onChange={(e) =>
                              updateEditingFilter(idx, { name: e.target.value })
                            }
                            placeholder="Ej: Cinturones Negros Adultos B (21+) hasta 75 kg"
                            className="min-w-[240px] flex-1 rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm font-bold text-ink-primary"
                          />

                          <button
                            type="button"
                            onClick={() =>
                              setEditingTemplate({
                                ...editingTemplate,
                                filters: editingTemplate.filters.filter(
                                  (_, i) => i !== idx
                                ),
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2.5 py-2 text-xs font-semibold text-ink-muted hover:border-hong-bright hover:text-hong-ink cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Quitar
                          </button>
                        </div>

                        {/* Sexo, edades, pesos */}
                        <div className="grid gap-3 sm:grid-cols-5">
                          <div>
                            <label className="block text-[11px] font-bold text-ink-muted">
                              Sexo
                            </label>
                            <select
                              value={filter.gender}
                              onChange={(e) =>
                                updateEditingFilter(idx, {
                                  gender: e.target.value as GenderFilter,
                                })
                              }
                              className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-2.5 py-2 text-xs font-semibold text-ink-primary"
                            >
                              <option value="any">Cualquiera</option>
                              <option value="male">Masculino</option>
                              <option value="female">Femenino</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-ink-muted">
                              Edad mín.
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={filter.minAge ?? ""}
                              onChange={(e) =>
                                updateEditingFilter(idx, {
                                  minAge:
                                    e.target.value === ""
                                      ? null
                                      : Number(e.target.value),
                                })
                              }
                              placeholder="Sin mín."
                              className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-2.5 py-2 font-mono-tabular text-xs font-bold text-ink-primary"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-ink-muted">
                              Edad máx.
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={filter.maxAge ?? ""}
                              onChange={(e) =>
                                updateEditingFilter(idx, {
                                  maxAge:
                                    e.target.value === ""
                                      ? null
                                      : Number(e.target.value),
                                })
                              }
                              placeholder="En adelante"
                              className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-2.5 py-2 font-mono-tabular text-xs font-bold text-ink-primary"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-ink-muted">
                              Peso mín. (kg)
                            </label>
                            <input
                              type="number"
                              step="0.1"
                              min={0}
                              value={filter.minWeightKg ?? ""}
                              onChange={(e) =>
                                updateEditingFilter(idx, {
                                  minWeightKg:
                                    e.target.value === ""
                                      ? null
                                      : Number(e.target.value),
                                })
                              }
                              placeholder="Sin mín."
                              className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-2.5 py-2 font-mono-tabular text-xs font-bold text-ink-primary"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-ink-muted">
                              Peso máx. (kg)
                            </label>
                            <input
                              type="number"
                              step="0.1"
                              min={0}
                              value={filter.maxWeightKg ?? ""}
                              onChange={(e) =>
                                updateEditingFilter(idx, {
                                  maxWeightKg:
                                    e.target.value === ""
                                      ? null
                                      : Number(e.target.value),
                                })
                              }
                              placeholder="Sin máx."
                              className="mt-1 w-full rounded-lg border border-border-strong bg-surface px-2.5 py-2 font-mono-tabular text-xs font-bold text-ink-primary"
                            />
                          </div>
                        </div>

                        {/* Selector de cinturones permitidos */}
                        <div>
                          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-ink-muted uppercase">
                              Cinturones permitidos (vacío = todos)
                            </span>
                            <div className="flex flex-wrap gap-1.5 text-[11px]">
                              <button
                                type="button"
                                onClick={() =>
                                  updateEditingFilter(idx, { allowedBelts: [] })
                                }
                                className="rounded bg-elevated px-2 py-0.5 font-semibold text-ink-secondary hover:text-ink-primary cursor-pointer"
                              >
                                Todos
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateEditingFilter(idx, {
                                    allowedBelts: belts
                                      .filter((b) => b.group === "gup")
                                      .map((b) => b.code),
                                  })
                                }
                                className="rounded bg-elevated px-2 py-0.5 font-semibold text-chong-ink cursor-pointer"
                              >
                                Solo Gups
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateEditingFilter(idx, {
                                    allowedBelts: belts
                                      .filter((b) => b.group === "dan")
                                      .map((b) => b.code),
                                  })
                                }
                                className="rounded bg-elevated px-2 py-0.5 font-semibold text-warning-ink cursor-pointer"
                              >
                                Solo Negros (Dan)
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {belts.map((b) => {
                              const active = filter.allowedBelts.includes(b.code);
                              return (
                                <button
                                  key={b.code}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => toggleBeltInFilter(idx, b.code)}
                                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                                    active
                                      ? b.group === "dan"
                                        ? "border-warning bg-warning/20 text-warning-ink"
                                        : "border-chong-bright bg-chong/25 text-ink-primary"
                                      : "border-border-subtle bg-surface text-ink-muted hover:text-ink-primary"
                                  }`}
                                >
                                  {b.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Tercer puesto */}
                        <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-secondary cursor-pointer">
                          <input
                            type="checkbox"
                            checked={filter.hasThirdPlaceMatch}
                            onChange={(e) =>
                              updateEditingFilter(idx, {
                                hasThirdPlaceMatch: e.target.checked,
                              })
                            }
                            className="h-4 w-4 accent-blue-500"
                          />
                          Habilitar pelea por 3.º puesto (si no se marca, se
                          otorgan dos terceros puestos estándar ITF)
                        </label>
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={() =>
                        setEditingTemplate({
                          ...editingTemplate,
                          filters: [...editingTemplate.filters, emptyFilter()],
                        })
                      }
                      className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-dashed border-chong-bright bg-chong/10 px-4 py-2 text-xs font-bold text-chong-ink hover:bg-chong/20 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Agregar filtro de categoría
                    </button>
                  </div>
                </>
              )}
            </section>
          </div>
        )}

        {/* ==================== TAB 3: TORNEOS Y LLAVES ==================== */}
        {tab === "tournaments" && (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Lista de torneos + creador de torneo manual */}
            <aside className="space-y-3 rounded-2xl border border-border-strong bg-surface p-4 lg:col-span-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-extrabold tracking-widest text-ink-secondary uppercase">
                  Torneos ({tournaments.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setShowNewManualTourn((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg bg-chong px-2.5 py-1.5 text-xs font-bold text-white hover:bg-chong-bright cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Manual
                </button>
              </div>

              {showNewManualTourn && (
                <div className="space-y-2 rounded-xl border border-chong-bright/50 bg-canvas p-3">
                  <input
                    type="text"
                    value={newManualTournName}
                    onChange={(e) => setNewManualTournName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleCreateManualTournament();
                      }
                    }}
                    placeholder="Nombre del torneo..."
                    className="w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs font-semibold text-ink-primary"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowNewManualTourn(false)}
                      className="rounded-lg border border-border-strong bg-elevated px-2.5 py-1 text-[11px] font-bold text-ink-secondary cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleCreateManualTournament}
                      className="rounded-lg bg-ready px-3 py-1 text-[11px] font-extrabold text-canvas cursor-pointer"
                    >
                      Crear
                    </button>
                  </div>
                </div>
              )}

              {tournaments.length === 0 ? (
                <p className="rounded-xl border border-border-subtle bg-canvas p-4 text-xs text-ink-muted">
                  Todavía no hay torneos. Importá un Excel/CSV en la pestaña 1 o
                  creá un torneo manual arriba con <strong>+ Manual</strong>.
                </p>
              ) : (
                <div className="space-y-2">
                  {tournaments.map((t) => {
                    const selected = activeTournament?.id === t.id;
                    return (
                      <div
                        key={t.id}
                        className={`rounded-xl border p-3.5 ${
                          selected
                            ? "border-ready bg-ready/10"
                            : "border-border-subtle bg-elevated/70"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveTournamentId(t.id)}
                          className="w-full text-left cursor-pointer"
                        >
                          <p className="font-display text-sm font-extrabold text-ink-primary">
                            {t.name}
                          </p>
                          <p className="mt-1 text-xs text-ink-muted">
                            {t.brackets.length} llaves ·{" "}
                            {t.unassignedCompetitors.length} sin asignar
                          </p>
                        </button>
                        <div className="mt-2 flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleDeleteTournament(t.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-muted hover:text-hong-ink cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            Eliminar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </aside>

            {/* Árbol visual gráfico y edición de llaves del torneo seleccionado */}
            <section className="space-y-5 lg:col-span-9">
              {!activeTournament ? (
                <div className="rounded-2xl border border-border-subtle bg-surface p-10 text-center text-sm text-ink-muted">
                  Seleccioná un torneo a la izquierda, importá un Excel o creá
                  un torneo manual para comenzar.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-strong bg-surface p-5">
                    <div>
                      <h2 className="font-display text-2xl font-black text-ink-primary uppercase">
                        {activeTournament.name}
                      </h2>
                      <p className="mt-1 text-xs text-ink-secondary">
                        {activeTournament.brackets.length} llaves ·{" "}
                        {activeTournament.unassignedCompetitors.length}{" "}
                        competidores sin asignar · Todos los cambios se guardan
                        automáticamente en disco.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {activeTournament.brackets.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setPrintTarget({ onlyBracketId: null })}
                          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-strong bg-elevated px-4 py-2 text-xs font-extrabold text-ink-primary uppercase hover:border-chong-bright hover:bg-interactive cursor-pointer"
                        >
                          <Printer
                            className="h-4 w-4 text-chong-ink"
                            aria-hidden="true"
                          />
                          Imprimir / PDF todo el torneo
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setShowManualBracketModal(true)}
                        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-chong px-4 py-2 text-xs font-extrabold text-white uppercase hover:bg-chong-bright cursor-pointer"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Nueva llave manual
                      </button>
                    </div>
                  </div>

                  {activeTournament.brackets.length === 0 && (
                    <div className="rounded-2xl border border-dashed border-border-strong bg-surface/80 p-10 text-center">
                      <p className="font-display text-lg font-bold text-ink-primary">
                        Este torneo todavía no tiene llaves
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        Tocá <strong>+ Nueva llave manual</strong> para cargar
                        competidores uno por uno y armar la llave.
                      </p>
                    </div>
                  )}

                  {/* Árboles visuales interactivos */}
                  {activeTournament.brackets.map((bracket) => (
                    <BracketTreeView
                      key={bracket.id}
                      bracket={bracket}
                      allBrackets={activeTournament.brackets}
                      onSwapCompetitors={(compAId, compBId) =>
                        runBracketMutation(
                          "swap_bracket_competitors",
                          {
                            tournamentId: activeTournament.id,
                            bracketId: bracket.id,
                            compAId,
                            compBId,
                          },
                          "Puestos intercambiados y BYEs recalculados."
                        )
                      }
                      onReshuffle={() =>
                        runBracketMutation(
                          "reshuffle_bracket",
                          {
                            tournamentId: activeTournament.id,
                            bracketId: bracket.id,
                          },
                          `Llave '${bracket.name}' re-sorteada separando Dojangs en 1.ª ronda.`
                        )
                      }
                      onAddCompetitor={(data: {
                        name: string;
                        dojang: string;
                        age: number | null;
                        weightKg: number | null;
                        beltRaw: string;
                        gender: Gender;
                      }) =>
                        runBracketMutation(
                          "add_competitor_to_bracket",
                          {
                            tournamentId: activeTournament.id,
                            bracketId: bracket.id,
                            name: data.name,
                            dojang: data.dojang,
                            age: data.age,
                            weightKg: data.weightKg,
                            beltRaw: data.beltRaw,
                            gender: data.gender,
                          },
                          `${data.name} agregado a '${bracket.name}'.`
                        )
                      }
                      onRemoveCompetitor={(competitorId, moveToUnassigned) =>
                        runBracketMutation(
                          "remove_competitor_from_bracket",
                          {
                            tournamentId: activeTournament.id,
                            bracketId: bracket.id,
                            competitorId,
                            moveToUnassigned,
                          },
                          moveToUnassigned
                            ? "Competidor enviado a Sin asignar."
                            : "Competidor eliminado de la llave."
                        )
                      }
                      onMoveCompetitor={(competitorId, targetBracketId) =>
                        runBracketMutation(
                          "move_competitor_between_brackets",
                          {
                            tournamentId: activeTournament.id,
                            competitorId,
                            sourceBracketId: bracket.id,
                            targetBracketId,
                          },
                          "Competidor movido a la nueva llave."
                        )
                      }
                      onUpdateSettings={(name, hasThirdPlaceMatch) =>
                        runBracketMutation(
                          "update_bracket_settings",
                          {
                            tournamentId: activeTournament.id,
                            bracketId: bracket.id,
                            name,
                            hasThirdPlaceMatch,
                          },
                          "Configuración de llave actualizada."
                        )
                      }
                      onDeleteBracket={(returnToUnassigned) =>
                        runBracketMutation(
                          "delete_bracket",
                          {
                            tournamentId: activeTournament.id,
                            bracketId: bracket.id,
                            returnToUnassigned,
                          },
                          "Llave eliminada."
                        )
                      }
                      onLaunchMatch={(match) =>
                        setLaunchTarget({ bracket, match })
                      }
                      onManualAdvance={(matchId, winnerId, reasonLabel) =>
                        runBracketMutation(
                          "advance_bracket_match_manually",
                          {
                            tournamentId: activeTournament.id,
                            bracketId: bracket.id,
                            matchId,
                            winnerId,
                            reasonLabel,
                          },
                          `Ganador avanzado manualmente (${reasonLabel}).`
                        )
                      }
                      onPrintBracket={() =>
                        setPrintTarget({ onlyBracketId: bracket.id })
                      }
                    />
                  ))}

                  {/* Competidores sin asignar con asignación directa en 1 clic */}
                  {activeTournament.unassignedCompetitors.length > 0 && (
                    <section className="rounded-2xl border-2 border-warning/50 bg-warning/10 p-5">
                      <h3 className="font-display text-sm font-extrabold tracking-wider text-warning-ink uppercase">
                        Competidores sin asignar (
                        {activeTournament.unassignedCompetitors.length})
                      </h3>
                      <p className="mt-1 text-xs text-ink-secondary">
                        Podés asignar cada competidor directamente a una llave
                        existente o crear una nueva llave manual.
                      </p>
                      <div className="mt-3 space-y-2">
                        {activeTournament.unassignedCompetitors.map((c) => (
                          <div
                            key={c.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface px-4 py-2.5 text-xs"
                          >
                            <div>
                              <p className="font-bold text-ink-primary">
                                {c.name}
                              </p>
                              <p className="text-ink-muted">
                                {c.age ?? "?"} años ·{" "}
                                {c.weightKg !== null
                                  ? `${c.weightKg} kg`
                                  : "? kg"}{" "}
                                · {beltLabel(c.beltCode, c.beltRaw)} ·{" "}
                                {genderLabel(c.gender)}
                                {c.dojang ? ` · ${c.dojang}` : ""}
                              </p>
                            </div>

                            {activeTournament.brackets.some((b) => !b.locked) && (
                              <select
                                aria-label={`Asignar ${c.name} a una llave`}
                                defaultValue=""
                                onChange={(e) => {
                                  if (e.target.value) {
                                    runBracketMutation(
                                      "move_competitor_between_brackets",
                                      {
                                        tournamentId: activeTournament.id,
                                        competitorId: c.id,
                                        sourceBracketId: null,
                                        targetBracketId: e.target.value,
                                      },
                                      `${c.name} asignado a la llave seleccionada.`
                                    );
                                    e.target.value = "";
                                  }
                                }}
                                className="rounded-lg border border-chong-bright/60 bg-canvas px-3 py-1.5 text-xs font-bold text-ink-primary"
                              >
                                <option value="">Asignar a llave...</option>
                                {activeTournament.brackets
                                  .filter((b) => !b.locked)
                                  .map((b) => (
                                    <option key={b.id} value={b.id}>
                                      → {b.name}
                                    </option>
                                  ))}
                              </select>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </>
              )}
            </section>
          </div>
        )}
      </main>

      {showManualBracketModal && activeTournament && (
        <ManualBracketModal
          belts={belts}
          onClose={() => setShowManualBracketModal(false)}
          onCreate={handleCreateManualBracket}
        />
      )}

      {launchTarget && activeTournament && (
        <LaunchBracketMatchModal
          bracket={launchTarget.bracket}
          match={launchTarget.match}
          defaultConfig={defaultMatchConfig}
          onClose={() => setLaunchTarget(null)}
          onConfirm={async (settings: {
            durationSeconds: number;
            judgeCount: 3 | 4;
            penaltyMode: PenaltyMode;
          }) => {
            const snapshot = await invoke<MatchSnapshot>(
              "launch_bracket_match",
              {
                tournamentId: activeTournament.id,
                bracketId: launchTarget.bracket.id,
                matchId: launchTarget.match.id,
                durationSeconds: settings.durationSeconds,
                judgeCount: settings.judgeCount,
                penaltyMode: settings.penaltyMode,
              }
            );
            setLaunchTarget(null);
            onLaunchBracketMatch(snapshot, activeTournament.id);
          }}
        />
      )}
      {printTarget && activeTournament && (
        <BracketPrintPreview
          tournament={activeTournament}
          onlyBracketId={printTarget.onlyBracketId}
          onClose={() => setPrintTarget(null)}
        />
      )}
    </div>
  );
}
