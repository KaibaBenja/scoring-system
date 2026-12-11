import { useState, type FormEvent } from "react";
import { Plus, Shuffle, Trash2, Users, X } from "lucide-react";
import type {
  BeltDefinition,
  BracketCompetitor,
  CategoryFilter,
  Gender,
  GenderFilter,
} from "../types/brackets";

interface ManualBracketModalProps {
  belts: BeltDefinition[];
  onClose: () => void;
  onCreate: (payload: {
    filter: CategoryFilter;
    competitors: BracketCompetitor[];
    shuffle: boolean;
  }) => Promise<void>;
}

export function ManualBracketModal({
  belts,
  onClose,
  onCreate,
}: ManualBracketModalProps) {
  const [name, setName] = useState("");
  const [gender, setGender] = useState<GenderFilter>("any");
  const [minAge, setMinAge] = useState("");
  const [maxAge, setMaxAge] = useState("");
  const [minWeight, setMinWeight] = useState("");
  const [maxWeight, setMaxWeight] = useState("");
  const [allowedBelts, setAllowedBelts] = useState<string[]>([]);
  const [hasThirdPlaceMatch, setHasThirdPlaceMatch] = useState(false);
  const [shuffle, setShuffle] = useState(true);

  const [competitors, setCompetitors] = useState<BracketCompetitor[]>([]);
  const [compName, setCompName] = useState("");
  const [compDojang, setCompDojang] = useState("");
  const [compBelt, setCompBelt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function toggleBelt(code: string) {
    setAllowedBelts((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  function addCompetitorRow() {
    const trimmed = compName.trim();
    if (!trimmed) return;
    const defaultGender: Gender =
      gender === "male"
        ? "male"
        : gender === "female"
          ? "female"
          : "unspecified";

    setCompetitors((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}-${prev.length + 1}`,
        name: trimmed,
        age: null,
        weightKg: null,
        beltRaw: compBelt.trim(),
        beltCode: null,
        gender: defaultGender,
        dojang: compDojang.trim(),
      },
    ]);
    setCompName("");
    setCompDojang("");
    setCompBelt("");
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError(
        "Ingresá el título de la llave (ej: Llave de cinturones negros adultos B (21+), hasta 75 kg)."
      );
      return;
    }

    setSubmitting(true);
    try {
      const filter: CategoryFilter = {
        id: `f-manual-${Date.now()}`,
        name: name.trim(),
        gender,
        minAge: minAge === "" ? null : Number(minAge),
        maxAge: maxAge === "" ? null : Number(maxAge),
        minWeightKg: minWeight === "" ? null : Number(minWeight),
        maxWeightKg: maxWeight === "" ? null : Number(maxWeight),
        allowedBelts,
        hasThirdPlaceMatch,
      };
      await onCreate({ filter, competitors, shuffle });
      onClose();
    } catch (err) {
      setError(
        typeof err === "string" ? err : "No se pudo crear la llave manual."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-bracket-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/85 p-4 backdrop-blur-xs"
    >
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-2 border-border-strong bg-surface shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border-subtle px-6 py-4">
          <div>
            <h2
              id="manual-bracket-title"
              className="font-display text-lg font-extrabold tracking-wide text-ink-primary uppercase"
            >
              Crear Llave Manual
            </h2>
            <p className="text-xs text-ink-muted">
              Configurá los datos de la categoría y cargá los competidores uno
              por uno.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-ink-muted hover:bg-elevated hover:text-ink-primary cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-hong-bright bg-hong/15 px-4 py-2.5 text-xs font-bold text-hong-ink"
            >
              {error}
            </div>
          )}

          {/* Nombre de la llave */}
          <div>
            <label
              htmlFor="manual-name"
              className="block text-xs font-bold text-ink-secondary uppercase"
            >
              Nombre / Título de la llave *
            </label>
            <input
              id="manual-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Llave de cinturones negros adultos B (21 en adelante), hasta 75 kg"
              className="mt-1.5 w-full rounded-xl border border-border-strong bg-canvas px-4 py-2.5 text-sm font-semibold text-ink-primary focus:border-chong-bright focus:outline-none focus:ring-2 focus:ring-chong-bright"
            />
          </div>

          {/* Metadatos opcionales */}
          <div className="grid gap-3 sm:grid-cols-5">
            <div>
              <label className="block text-[11px] font-bold text-ink-muted">
                Sexo
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as GenderFilter)}
                className="mt-1 w-full rounded-lg border border-border-strong bg-canvas px-2.5 py-2 text-xs font-semibold text-ink-primary"
              >
                <option value="any">Mixto / Abierto</option>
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
                value={minAge}
                onChange={(e) => setMinAge(e.target.value)}
                placeholder="Ej. 21"
                className="mt-1 w-full rounded-lg border border-border-strong bg-canvas px-2.5 py-2 font-mono-tabular text-xs font-bold text-ink-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-ink-muted">
                Edad máx.
              </label>
              <input
                type="number"
                value={maxAge}
                onChange={(e) => setMaxAge(e.target.value)}
                placeholder="En adelante"
                className="mt-1 w-full rounded-lg border border-border-strong bg-canvas px-2.5 py-2 font-mono-tabular text-xs font-bold text-ink-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-ink-muted">
                Peso mín. (kg)
              </label>
              <input
                type="number"
                step="0.1"
                value={minWeight}
                onChange={(e) => setMinWeight(e.target.value)}
                placeholder="Opcional"
                className="mt-1 w-full rounded-lg border border-border-strong bg-canvas px-2.5 py-2 font-mono-tabular text-xs font-bold text-ink-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-ink-muted">
                Peso máx. (kg)
              </label>
              <input
                type="number"
                step="0.1"
                value={maxWeight}
                onChange={(e) => setMaxWeight(e.target.value)}
                placeholder="Ej. 75"
                className="mt-1 w-full rounded-lg border border-border-strong bg-canvas px-2.5 py-2 font-mono-tabular text-xs font-bold text-ink-primary"
              />
            </div>
          </div>

          {/* Cinturones */}
          <div>
            <p className="mb-1.5 text-[11px] font-bold text-ink-muted uppercase">
              Cinturones de la categoría (opcional)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {belts.map((b) => {
                const active = allowedBelts.includes(b.code);
                return (
                  <button
                    key={b.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleBelt(b.code)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      active
                        ? b.group === "dan"
                          ? "border-warning bg-warning/20 text-warning-ink"
                          : "border-chong-bright bg-chong/25 text-ink-primary"
                        : "border-border-subtle bg-canvas text-ink-muted hover:text-ink-primary"
                    }`}
                  >
                    {b.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Carga de competidores uno por uno */}
          <div className="rounded-xl border border-border-strong bg-canvas p-4 space-y-3">
            <p className="flex items-center gap-2 font-display text-xs font-extrabold tracking-wider text-chong-ink uppercase">
              <Users className="h-4 w-4" aria-hidden="true" />
              Competidores ({competitors.length})
            </p>

            <div className="grid gap-2 sm:grid-cols-12">
              <input
                type="text"
                value={compName}
                onChange={(e) => setCompName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCompetitorRow();
                  }
                }}
                placeholder="Nombre del competidor (Enter para agregar)"
                className="sm:col-span-5 rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs font-semibold text-ink-primary"
              />
              <input
                type="text"
                value={compDojang}
                onChange={(e) => setCompDojang(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCompetitorRow();
                  }
                }}
                placeholder="Escuela / Dojang (opcional)"
                className="sm:col-span-4 rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs text-ink-primary"
              />
              <button
                type="button"
                disabled={!compName.trim()}
                onClick={addCompetitorRow}
                className="sm:col-span-3 inline-flex items-center justify-center gap-1 rounded-lg bg-chong px-3 py-2 text-xs font-extrabold text-white hover:bg-chong-bright disabled:opacity-40 cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Agregar
              </button>
            </div>

            {competitors.length > 0 && (
              <ul className="max-h-44 space-y-1.5 overflow-y-auto pt-1">
                {competitors.map((c, i) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs"
                  >
                    <span>
                      <span className="mr-2 font-mono-tabular text-ink-muted">
                        #{i + 1}
                      </span>
                      <strong className="text-ink-primary">{c.name}</strong>
                      {c.dojang && (
                        <span className="ml-2 text-ink-muted">({c.dojang})</span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCompetitors((prev) =>
                          prev.filter((item) => item.id !== c.id)
                        )
                      }
                      className="text-ink-muted hover:text-hong-ink cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Opciones de sorteo y 3.º puesto */}
          <div className="flex flex-wrap gap-5">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={shuffle}
                onChange={(e) => setShuffle(e.target.checked)}
                className="h-4 w-4 accent-blue-500"
              />
              <Shuffle className="h-3.5 w-3.5 text-chong-ink" aria-hidden="true" />
              Sortear cruces automáticamente (evitando cruces del mismo Dojang)
            </label>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={hasThirdPlaceMatch}
                onChange={(e) => setHasThirdPlaceMatch(e.target.checked)}
                className="h-4 w-4 accent-blue-500"
              />
              Habilitar pelea por 3.º puesto
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-border-subtle bg-canvas/80 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-xl border border-border-strong bg-elevated px-4 py-2 text-xs font-bold text-ink-secondary hover:text-ink-primary cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-10 rounded-xl bg-ready px-5 py-2 text-xs font-extrabold text-canvas uppercase hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? "Creando llave..." : "Crear llave"}
          </button>
        </div>
      </form>
    </div>
  );
}
