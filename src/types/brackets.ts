export type Gender = "male" | "female" | "unspecified";

export type GenderFilter = "any" | "male" | "female";

export interface BeltDefinition {
  code: string;
  label: string;
  group: "gup" | "dan";
}

export interface BracketCompetitor {
  id: string;
  name: string;
  age: number | null;
  weightKg: number | null;
  beltRaw: string;
  beltCode: string | null;
  gender: Gender;
  dojang: string;
}

export interface CategoryFilter {
  id: string;
  name: string;
  gender: GenderFilter;
  minAge: number | null;
  maxAge: number | null;
  minWeightKg: number | null;
  maxWeightKg: number | null;
  allowedBelts: string[];
  hasThirdPlaceMatch: boolean;
}

export interface FilterTemplate {
  id: string;
  name: string;
  description: string;
  filters: CategoryFilter[];
  updatedAtMs: number;
}

export type BracketMatchStatus = "pending" | "ready" | "completed";

export interface BracketMatch {
  id: string;
  roundIndex: number;
  matchIndex: number;
  blue: BracketCompetitor | null;
  red: BracketCompetitor | null;
  winnerId: string | null;
  isBye: boolean;
  isManualAdvance: boolean;
  isThirdPlace: boolean;
  status: BracketMatchStatus;
  scoreSummary: string | null;
}

export interface Bracket {
  id: string;
  name: string;
  categorySummary: string;
  gender: GenderFilter;
  minAge: number | null;
  maxAge: number | null;
  minWeightKg: number | null;
  maxWeightKg: number | null;
  allowedBelts: string[];
  hasThirdPlaceMatch: boolean;
  competitors: BracketCompetitor[];
  totalRounds: number;
  matches: BracketMatch[];
  thirdPlaceMatch: BracketMatch | null;
  championId: string | null;
  locked: boolean;
}

export interface Tournament {
  id: string;
  name: string;
  createdAtMs: number;
  updatedAtMs: number;
  brackets: Bracket[];
  unassignedCompetitors: BracketCompetitor[];
}

export interface ParsedImportResult {
  fileName: string;
  competitors: BracketCompetitor[];
  warnings: string[];
  detectedColumns: string[];
}

export function genderLabel(gender: Gender | GenderFilter): string {
  switch (gender) {
    case "male":
      return "Masculino";
    case "female":
      return "Femenino";
    case "any":
      return "Mixto / Cualquiera";
    default:
      return "Sin especificar";
  }
}

export function roundLabel(roundIndex: number, totalRounds: number): string {
  const remaining = totalRounds - roundIndex;
  if (remaining === 1) return "Final";
  if (remaining === 2) return "Semifinales";
  if (remaining === 3) return "Cuartos de Final";
  if (remaining === 4) return "Octavos de Final";
  return `Ronda ${roundIndex + 1}`;
}
