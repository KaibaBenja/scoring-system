import { useState } from "react";
import {
  ArrowLeftRight,
  Award,
  Check,
  Edit3,
  FastForward,
  Lock,
  MoveRight,
  Play,
  Printer,
  Shuffle,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  roundLabel,
  type Bracket,
  type BracketCompetitor,
  type BracketMatch,
  type Gender,
} from "../types/brackets";

interface BracketTreeViewProps {
  bracket: Bracket;
  allBrackets: Bracket[];
  onSwapCompetitors: (compAId: string, compBId: string) => Promise<void>;
  onReshuffle: () => Promise<void>;
  onAddCompetitor: (data: {
    name: string;
    dojang: string;
    age: number | null;
    weightKg: number | null;
    beltRaw: string;
    gender: Gender;
  }) => Promise<void>;
  onRemoveCompetitor: (
    competitorId: string,
    moveToUnassigned: boolean
  ) => Promise<void>;
  onMoveCompetitor: (
    competitorId: string,
    targetBracketId: string | null
  ) => Promise<void>;
  onUpdateSettings: (name: string, hasThirdPlaceMatch: boolean) => Promise<void>;
  onDeleteBracket: (returnToUnassigned: boolean) => Promise<void>;
  onLaunchMatch: (match: BracketMatch) => void;
  onManualAdvance: (
    matchId: string,
    winnerId: string,
    reasonLabel: string
  ) => Promise<void>;
  onPrintBracket: () => void;
}

function findCompetitor(
  bracket: Bracket,
  id: string | null
): BracketCompetitor | null {
  if (!id) return null;
  return bracket.competitors.find((c) => c.id === id) ?? null;
}

function computePodium(bracket: Bracket): {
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
  const first = finalMatch?.winnerId
    ? findCompetitor(bracket, finalMatch.winnerId)
    : null;
  const second =
    finalMatch?.winnerId && finalMatch.blue && finalMatch.red
      ? finalMatch.blue.id === finalMatch.winnerId
        ? finalMatch.red
        : finalMatch.blue
      : null;

  const thirds: BracketCompetitor[] = [];
  if (bracket.hasThirdPlaceMatch && bracket.thirdPlaceMatch?.winnerId) {
    const t = findCompetitor(bracket, bracket.thirdPlaceMatch.winnerId);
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

export function BracketTreeView({
  bracket,
  allBrackets,
  onSwapCompetitors,
  onReshuffle,
  onAddCompetitor,
  onRemoveCompetitor,
  onMoveCompetitor,
  onUpdateSettings,
  onDeleteBracket,
  onLaunchMatch,
  onManualAdvance,
  onPrintBracket,
}: BracketTreeViewProps) {
  const [swapMode, setSwapMode] = useState(false);
  const [swapSource, setSwapSource] = useState<BracketCompetitor | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showManageList, setShowManageList] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(bracket.name);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Campos de agregado rápido
  const [newName, setNewName] = useState("");
  const [newDojang, setNewDojang] = useState("");
  const [newBelt, setNewBelt] = useState("");
  const [newAge, setNewAge] = useState("");
  const [newWeight, setNewWeight] = useState("");

  const otherBrackets = allBrackets.filter((b) => b.id !== bracket.id);
  const podium = computePodium(bracket);

  async function handleSlotClickForSwap(comp: BracketCompetitor | null) {
    if (!swapMode || !comp || bracket.locked) return;
    if (!swapSource) {
      setSwapSource(comp);
      return;
    }
    if (swapSource.id === comp.id) {
      setSwapSource(null);
      return;
    }
    await onSwapCompetitors(swapSource.id, comp.id);
    setSwapSource(null);
    setSwapMode(false);
  }

  async function handleQuickAdd() {
    if (!newName.trim()) return;
    await onAddCompetitor({
      name: newName.trim(),
      dojang: newDojang.trim(),
      age: newAge === "" ? null : Number(newAge),
      weightKg: newWeight === "" ? null : Number(newWeight),
      beltRaw: newBelt.trim(),
      gender:
        bracket.gender === "male"
          ? "male"
          : bracket.gender === "female"
            ? "female"
            : "unspecified",
    });
    setNewName("");
    setNewDojang("");
    setNewBelt("");
    setNewAge("");
    setNewWeight("");
    setShowAddForm(false);
  }

  async function handleSaveTitle() {
    if (!titleDraft.trim()) return;
    await onUpdateSettings(titleDraft.trim(), bracket.hasThirdPlaceMatch);
    setEditingTitle(false);
  }

  return (
    <article className="space-y-4 rounded-2xl border border-border-strong bg-surface p-5 shadow-xl shadow-black/40">
      {/* Encabezado y barra de edición */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle pb-4">
        <div className="min-w-0 flex-1">
          {editingTitle ? (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                className="min-w-[260px] flex-1 rounded-lg border border-chong-bright bg-canvas px-3 py-1.5 font-display text-base font-bold text-ink-primary"
              />
              <button
                type="button"
                onClick={handleSaveTitle}
                className="inline-flex items-center gap-1 rounded-lg bg-ready px-3 py-1.5 text-xs font-extrabold text-canvas cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Guardar
              </button>
              <button
                type="button"
                onClick={() => {
                  setTitleDraft(bracket.name);
                  setEditingTitle(false);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-border-strong bg-elevated px-2.5 py-1.5 text-xs font-bold text-ink-secondary cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <h3 className="font-display text-xl font-extrabold text-ink-primary">
                {bracket.name}
              </h3>
              <button
                type="button"
                title="Editar nombre de la llave"
                onClick={() => {
                  setTitleDraft(bracket.name);
                  setEditingTitle(true);
                }}
                className="rounded-lg p-1 text-ink-muted hover:bg-elevated hover:text-ink-primary cursor-pointer"
              >
                <Edit3 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span>{bracket.categorySummary}</span>
            <span>·</span>
            <span className="font-bold text-chong-ink">
              {bracket.competitors.length}{" "}
              {bracket.competitors.length === 1
                ? "competidor"
                : "competidores"}
            </span>
            <span>·</span>
            <button
              type="button"
              disabled={bracket.locked}
              onClick={() =>
                onUpdateSettings(bracket.name, !bracket.hasThirdPlaceMatch)
              }
              title="Cambiar modalidad de 3.º puesto"
              className="rounded-full border border-border-strong bg-elevated px-2.5 py-0.5 text-[11px] font-bold text-ink-secondary hover:border-chong-bright hover:text-ink-primary disabled:opacity-40 cursor-pointer"
            >
              {bracket.hasThirdPlaceMatch
                ? "Con pelea por 3.º puesto (clic para cambiar)"
                : "2 terceros puestos ITF (clic para cambiar)"}
            </button>
          </div>
        </div>

        {/* Botonera de edición libre e impresión */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onPrintBracket}
            title="Vista de impresión / Guardar como PDF (hoja A4 blanca)"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border-strong bg-elevated px-3 py-1.5 text-xs font-bold text-ink-primary hover:border-chong-bright hover:bg-interactive cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 text-chong-ink" aria-hidden="true" />
            Imprimir / PDF
          </button>

          {bracket.locked && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-ready/50 bg-ready/15 px-3 py-1 text-xs font-bold text-ready-ink">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              En progreso / Finalizada
            </span>
          )}

          {!bracket.locked && bracket.competitors.length >= 2 && (
            <>
              <button
                type="button"
                aria-pressed={swapMode}
                onClick={() => {
                  setSwapMode((v) => !v);
                  setSwapSource(null);
                }}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  swapMode
                    ? "border-warning bg-warning/20 text-warning-ink"
                    : "border-border-strong bg-elevated text-ink-primary hover:bg-interactive"
                }`}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                {swapMode ? "Cancelar intercambio" : "Intercambiar puestos"}
              </button>

              <button
                type="button"
                onClick={onReshuffle}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border-strong bg-elevated px-3 py-1.5 text-xs font-bold text-ink-primary hover:bg-interactive cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5 text-chong-ink" aria-hidden="true" />
                Sortear
              </button>
            </>
          )}

          {!bracket.locked && (
            <>
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-chong-bright/50 bg-chong/15 px-3 py-1.5 text-xs font-bold text-chong-ink hover:bg-chong/25 cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Agregar
              </button>

              <button
                type="button"
                onClick={() => setShowManageList((v) => !v)}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  showManageList
                    ? "border-ready bg-ready/15 text-ready-ink"
                    : "border-border-strong bg-elevated text-ink-secondary hover:text-ink-primary"
                }`}
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Mover / Quitar
              </button>

              <button
                type="button"
                onClick={() => setConfirmDelete((v) => !v)}
                className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-border-subtle bg-canvas px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:border-hong-bright hover:text-hong-ink cursor-pointer"
                title="Eliminar esta llave"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Confirmación de eliminación de llave */}
      {confirmDelete && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hong-bright bg-hong/15 px-4 py-3 text-xs font-semibold text-hong-ink">
          <span>
            ¿Eliminar la llave <strong>{bracket.name}</strong>?
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-ink-primary cursor-pointer"
            >
              Cancelar
            </button>
            {bracket.competitors.length > 0 && (
              <button
                type="button"
                onClick={() => onDeleteBracket(true)}
                className="rounded-lg bg-warning px-3 py-1.5 font-extrabold text-canvas cursor-pointer"
              >
                Eliminar y pasar competidores a Sin asignar
              </button>
            )}
            <button
              type="button"
              onClick={() => onDeleteBracket(false)}
              className="rounded-lg bg-hong px-3 py-1.5 font-extrabold text-white cursor-pointer"
            >
              Eliminar llave definitiva
            </button>
          </div>
        </div>
      )}

      {/* Aviso interactivo de modo intercambio */}
      {swapMode && (
        <div className="rounded-xl border border-warning bg-warning/15 px-4 py-2.5 text-xs font-bold text-warning-ink">
          {swapSource
            ? `Seleccionado: ${swapSource.name}. Ahora hacé clic en el otro competidor de 1.ª ronda con el que querés intercambiarlo.`
            : "Modo intercambio activo: hacé clic sobre el primer competidor en la 1.ª ronda del árbol."}
        </div>
      )}

      {/* Formulario rápido para agregar un inscripto tardío */}
      {showAddForm && !bracket.locked && (
        <div className="rounded-xl border border-chong-bright/40 bg-canvas p-4 space-y-3">
          <p className="font-display text-xs font-bold tracking-wider text-chong-ink uppercase">
            Agregar competidor a esta llave
          </p>
          <div className="grid gap-2.5 sm:grid-cols-5">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nombre completo *"
              className="sm:col-span-2 rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs font-semibold text-ink-primary"
            />
            <input
              type="text"
              value={newDojang}
              onChange={(e) => setNewDojang(e.target.value)}
              placeholder="Escuela / Dojang"
              className="rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs text-ink-primary"
            />
            <input
              type="text"
              value={newBelt}
              onChange={(e) => setNewBelt(e.target.value)}
              placeholder="Cinturón (ej. I Dan)"
              className="rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs text-ink-primary"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="number"
                value={newAge}
                onChange={(e) => setNewAge(e.target.value)}
                placeholder="Edad"
                className="rounded-lg border border-border-strong bg-surface px-2 py-2 text-xs text-ink-primary"
              />
              <input
                type="number"
                step="0.1"
                value={newWeight}
                onChange={(e) => setNewWeight(e.target.value)}
                placeholder="Kg"
                className="rounded-lg border border-border-strong bg-surface px-2 py-2 text-xs text-ink-primary"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs font-bold text-ink-secondary cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={!newName.trim()}
              onClick={handleQuickAdd}
              className="rounded-lg bg-chong px-4 py-1.5 text-xs font-extrabold text-white disabled:opacity-40 cursor-pointer"
            >
              Agregar a la llave
            </button>
          </div>
        </div>
      )}

      {/* Panel de gestión de competidores (mover entre llaves o quitar) */}
      {showManageList && !bracket.locked && (
        <div className="rounded-xl border border-border-strong bg-canvas p-4 space-y-2.5">
          <p className="font-display text-xs font-bold tracking-wider text-ink-secondary uppercase">
            Mover competidores a otra llave o quitar ({bracket.competitors.length})
          </p>
          <div className="space-y-2">
            {bracket.competitors.map((comp) => (
              <div
                key={comp.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-bold text-ink-primary">{comp.name}</span>
                  {comp.dojang && (
                    <span className="ml-2 text-ink-muted">({comp.dojang})</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {otherBrackets.length > 0 && (
                    <select
                      aria-label={`Mover ${comp.name} a otra llave`}
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) {
                          onMoveCompetitor(comp.id, e.target.value);
                          e.target.value = "";
                        }
                      }}
                      className="rounded-lg border border-border-strong bg-canvas px-2.5 py-1 text-[11px] font-semibold text-ink-primary"
                    >
                      <option value="">Mover a otra llave...</option>
                      {otherBrackets.map((ob) => (
                        <option key={ob.id} value={ob.id}>
                          → {ob.name}
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() => onRemoveCompetitor(comp.id, true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-warning/40 bg-warning/10 px-2.5 py-1 text-[11px] font-bold text-warning-ink hover:bg-warning/20 cursor-pointer"
                  >
                    <MoveRight className="h-3 w-3" aria-hidden="true" />
                    A sin asignar
                  </button>

                  <button
                    type="button"
                    onClick={() => onRemoveCompetitor(comp.id, false)}
                    className="inline-flex items-center gap-1 rounded-lg border border-hong/40 bg-hong/10 px-2.5 py-1 text-[11px] font-bold text-hong-ink hover:bg-hong/20 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    Quitar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ÁRBOL VISUAL GRÁFICO DE ELIMINACIÓN */}
      {bracket.competitors.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-strong bg-canvas/70 p-8 text-center text-xs text-ink-muted">
          Esta llave todavía no tiene competidores. Usá el botón{" "}
          <strong>Agregar</strong> o mové competidores desde{" "}
          <strong>Sin asignar</strong>.
        </div>
      ) : bracket.competitors.length === 1 ? (
        <div className="flex items-center justify-between gap-4 rounded-xl border-2 border-warning/50 bg-warning/10 p-5">
          <div className="flex items-center gap-3">
            <Trophy className="h-7 w-7 text-warning-ink" aria-hidden="true" />
            <div>
              <p className="font-display text-xs font-bold tracking-widest text-warning-ink uppercase">
                Categoría con 1 solo competidor
              </p>
              <p className="font-display text-xl font-black text-ink-primary">
                {bracket.competitors[0].name}
              </p>
              {bracket.competitors[0].dojang && (
                <p className="text-xs text-ink-secondary">
                  {bracket.competitors[0].dojang}
                </p>
              )}
            </div>
          </div>
          <span className="rounded-full bg-warning px-3 py-1 text-xs font-extrabold text-canvas uppercase">
            1.º Puesto
          </span>
        </div>
      ) : (
        <div className="overflow-x-auto pb-2">
          <div className="flex min-w-max items-stretch gap-6">
            {Array.from({ length: bracket.totalRounds }, (_, rIdx) => {
              const roundMatches = bracket.matches
                .filter((m) => m.roundIndex === rIdx)
                .sort((a, b) => a.matchIndex - b.matchIndex);
              const isFirstRound = rIdx === 0;
              const isLastRound = rIdx === bracket.totalRounds - 1;

              return (
                <div key={rIdx} className="flex w-64 shrink-0 flex-col">
                  {/* Encabezado de columna / ronda */}
                  <div className="mb-3 rounded-lg border border-border-subtle bg-elevated px-3 py-1.5 text-center">
                    <p className="font-display text-xs font-extrabold tracking-widest text-ink-secondary uppercase">
                      {roundLabel(rIdx, bracket.totalRounds)}
                    </p>
                  </div>

                  {/* Tarjetas distribuidas verticalmente como árbol real */}
                  <div className="flex flex-1 flex-col justify-around gap-4">
                    {roundMatches.map((m) => (
                      <div key={m.id} className="relative flex items-center">
                        <BracketMatchCard
                          match={m}
                          isFirstRound={isFirstRound}
                          swapMode={swapMode}
                          swapSourceId={swapSource?.id ?? null}
                          onSelectForSwap={handleSlotClickForSwap}
                          onLaunchMatch={onLaunchMatch}
                          onManualAdvance={onManualAdvance}
                        />
                        {/* Conector visual hacia la siguiente ronda */}
                        {!isLastRound && (
                          <div
                            className="h-0.5 w-6 shrink-0 bg-border-strong"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            {/* Columna final: 3.º Puesto opcional + Podio Oficial */}
            <div className="flex w-64 shrink-0 flex-col justify-between gap-4 border-l border-border-subtle pl-6">
              {/* Podio */}
              <div className="space-y-2.5 rounded-2xl border border-warning/40 bg-canvas p-4">
                <p className="flex items-center gap-2 font-display text-xs font-extrabold tracking-widest text-warning-ink uppercase">
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                  Podio Oficial
                </p>

                <PodiumRow
                  rank="1.º Oro"
                  accent="border-warning bg-warning/15 text-warning-ink"
                  competitor={podium.first}
                />
                <PodiumRow
                  rank="2.º Plata"
                  accent="border-border-strong bg-elevated text-ink-secondary"
                  competitor={podium.second}
                />

                {bracket.hasThirdPlaceMatch ? (
                  <PodiumRow
                    rank="3.º Bronce"
                    accent="border-alert/50 bg-alert/10 text-alert-ink"
                    competitor={podium.thirds[0] ?? null}
                  />
                ) : (
                  <>
                    <PodiumRow
                      rank="3.º Bronce A"
                      accent="border-alert/50 bg-alert/10 text-alert-ink"
                      competitor={podium.thirds[0] ?? null}
                    />
                    <PodiumRow
                      rank="3.º Bronce B"
                      accent="border-alert/50 bg-alert/10 text-alert-ink"
                      competitor={podium.thirds[1] ?? null}
                    />
                  </>
                )}
              </div>

              {/* Pelea por 3.º puesto si está habilitada */}
              {bracket.hasThirdPlaceMatch && bracket.thirdPlaceMatch && (
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 font-display text-xs font-extrabold tracking-widest text-alert-ink uppercase">
                    <Award className="h-4 w-4" aria-hidden="true" />
                    Pelea por 3.º Puesto
                  </p>
                  <BracketMatchCard
                    match={bracket.thirdPlaceMatch}
                    isFirstRound={false}
                    swapMode={false}
                    swapSourceId={null}
                    onSelectForSwap={handleSlotClickForSwap}
                    onLaunchMatch={onLaunchMatch}
                    onManualAdvance={onManualAdvance}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

interface BracketMatchCardProps {
  match: BracketMatch;
  isFirstRound: boolean;
  swapMode: boolean;
  swapSourceId: string | null;
  onSelectForSwap: (comp: BracketCompetitor | null) => void;
  onLaunchMatch: (match: BracketMatch) => void;
  onManualAdvance: (
    matchId: string,
    winnerId: string,
    reasonLabel: string
  ) => Promise<void>;
}

function BracketMatchCard({
  match,
  isFirstRound,
  swapMode,
  swapSourceId,
  onSelectForSwap,
  onLaunchMatch,
  onManualAdvance,
}: BracketMatchCardProps) {
  const [showWo, setShowWo] = useState(false);
  const [woReason, setWoReason] = useState("W.O.");

  const canPickBlue = isFirstRound && swapMode && Boolean(match.blue);
  const canPickRed = isFirstRound && swapMode && Boolean(match.red);
  const isPlayable =
    match.status === "ready" &&
    !match.isBye &&
    Boolean(match.blue) &&
    Boolean(match.red) &&
    !swapMode;

  const blueWon = match.winnerId !== null && match.blue?.id === match.winnerId;
  const redWon = match.winnerId !== null && match.red?.id === match.winnerId;

  return (
    <div
      className={`w-full overflow-hidden rounded-xl border bg-canvas shadow-md ${
        match.isBye
          ? "border-border-subtle opacity-85"
          : match.status === "ready"
            ? "border-chong-bright/60"
            : match.status === "completed"
              ? "border-ready/60"
              : "border-border-subtle"
      }`}
    >
      {/* Cabecera compacta del cruce */}
      <div className="flex items-center justify-between border-b border-border-subtle bg-elevated/80 px-3 py-1 text-[10px] font-bold uppercase">
        <span className="font-mono-tabular text-ink-muted">
          {match.isThirdPlace ? "3.º Puesto" : `Cruce ${match.matchIndex + 1}`}
        </span>
        <span
          className={
            match.isBye
              ? "text-warning-ink"
              : match.status === "ready"
                ? "text-chong-ink"
                : match.status === "completed"
                  ? "text-ready-ink"
                  : "text-ink-muted"
          }
        >
          {match.isBye
            ? "BYE · Pasa"
            : match.status === "ready"
              ? "Listo"
              : match.status === "completed"
                ? match.scoreSummary || "Finalizado"
                : "Esperando"}
        </span>
      </div>

      {/* Competidor Azul (Chong) */}
      <button
        type="button"
        disabled={!canPickBlue}
        onClick={() => onSelectForSwap(match.blue)}
        className={`flex w-full items-center justify-between gap-2 border-l-4 border-chong px-3 py-2 text-left text-xs transition-colors ${
          swapSourceId && match.blue?.id === swapSourceId
            ? "bg-warning/25 ring-1 ring-inset ring-warning"
            : blueWon
              ? "bg-chong/20"
              : canPickBlue
                ? "hover:bg-chong/15 cursor-pointer"
                : "cursor-default"
        }`}
      >
        <div className="min-w-0">
          <p
            className={`truncate font-bold ${
              match.blue ? "text-ink-primary" : "italic text-ink-muted"
            }`}
          >
            {match.blue
              ? match.blue.name
              : match.isBye
                ? "BYE (Pase libre)"
                : "Por definir"}
          </p>
          {match.blue?.dojang && (
            <p className="truncate text-[10px] text-ink-muted">
              {match.blue.dojang}
            </p>
          )}
        </div>
        {blueWon && (
          <span className="shrink-0 rounded bg-chong px-1.5 py-0.5 text-[10px] font-black text-white">
            ✓
          </span>
        )}
      </button>

      <div className="border-t border-border-subtle" />

      {/* Competidor Rojo (Hong) */}
      <button
        type="button"
        disabled={!canPickRed}
        onClick={() => onSelectForSwap(match.red)}
        className={`flex w-full items-center justify-between gap-2 border-l-4 border-hong px-3 py-2 text-left text-xs transition-colors ${
          swapSourceId && match.red?.id === swapSourceId
            ? "bg-warning/25 ring-1 ring-inset ring-warning"
            : redWon
              ? "bg-hong/20"
              : canPickRed
                ? "hover:bg-hong/15 cursor-pointer"
                : "cursor-default"
        }`}
      >
        <div className="min-w-0">
          <p
            className={`truncate font-bold ${
              match.red ? "text-ink-primary" : "italic text-ink-muted"
            }`}
          >
            {match.red
              ? match.red.name
              : match.isBye
                ? "BYE (Pase libre)"
                : "Por definir"}
          </p>
          {match.red?.dojang && (
            <p className="truncate text-[10px] text-ink-muted">
              {match.red.dojang}
            </p>
          )}
        </div>
        {redWon && (
          <span className="shrink-0 rounded bg-hong px-1.5 py-0.5 text-[10px] font-black text-white">
            ✓
          </span>
        )}
      </button>

      {/* Acciones en vivo sobre cruces listos: Pelear en Mesa o Avance Manual (W.O.) */}
      {isPlayable && (
        <div className="border-t border-border-subtle bg-surface/90 p-2 space-y-1.5">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => onLaunchMatch(match)}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-ready px-2 py-1.5 text-[11px] font-extrabold text-canvas uppercase hover:opacity-90 cursor-pointer"
            >
              <Play className="h-3 w-3" aria-hidden="true" />
              Pelear en Mesa
            </button>
            <button
              type="button"
              onClick={() => setShowWo((v) => !v)}
              title="Avanzar ganador manualmente (W.O. / Lesión / Otra área)"
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-border-strong bg-elevated px-2 py-1.5 text-[11px] font-bold text-ink-secondary hover:text-ink-primary cursor-pointer"
            >
              <FastForward className="h-3 w-3" aria-hidden="true" />
              W.O.
            </button>
          </div>

          {showWo && match.blue && match.red && (
            <div className="space-y-1.5 rounded-lg border border-warning/40 bg-canvas p-2">
              <select
                aria-label="Motivo de avance manual"
                value={woReason}
                onChange={(e) => setWoReason(e.target.value)}
                className="w-full rounded border border-border-strong bg-surface px-2 py-1 text-[10px] font-bold text-ink-primary"
              >
                <option value="W.O.">W.O. (No presentación)</option>
                <option value="Lesión">Lesión / Retiro</option>
                <option value="Otra área">Definido en otra área</option>
              </select>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={async () => {
                    if (!match.blue) return;
                    await onManualAdvance(match.id, match.blue.id, woReason);
                    setShowWo(false);
                  }}
                  className="rounded bg-chong px-1.5 py-1 text-[10px] font-extrabold text-white hover:bg-chong-bright cursor-pointer"
                >
                  Pasa Azul
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!match.red) return;
                    await onManualAdvance(match.id, match.red.id, woReason);
                    setShowWo(false);
                  }}
                  className="rounded bg-hong px-1.5 py-1 text-[10px] font-extrabold text-white hover:bg-hong-bright cursor-pointer"
                >
                  Pasa Rojo
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PodiumRow({
  rank,
  accent,
  competitor,
}: {
  rank: string;
  accent: string;
  competitor: BracketCompetitor | null;
}) {
  return (
    <div className={`rounded-xl border px-3 py-2 text-xs ${accent}`}>
      <p className="font-display text-[10px] font-extrabold tracking-wider uppercase">
        {rank}
      </p>
      <p className="mt-0.5 truncate font-bold text-ink-primary">
        {competitor ? competitor.name : "Por definir"}
      </p>
    </div>
  );
}
