export type Competitor = "blue" | "red";

export type PenaltyMode = "judges_with_consensus" | "chief_only";

export type JudgeActionKind = "point" | "warning" | "minus_point";

export type PenaltyKind = "warning" | "minus_point";

export type MatchStatus = "ready" | "running" | "paused" | "finished";

export type Decision = "blue" | "red" | "draw";

export type EndReason =
  | "time_expired"
  | "disqualification"
  | "knockout"
  | "abandonment";

export type ActionOutcome =
  | "point_added"
  | "consensus_pending"
  | "consensus_confirmed"
  | "consensus_absorbed"
  | "chief_penalty_applied"
  | "ignored";

export interface MatchConfig {
  blueCompetitor: string;
  redCompetitor: string;
  durationSeconds: number;
  judgeCount: 3 | 4;
  penaltyMode: PenaltyMode;
  categoryLabel?: string | null;
}

export interface JudgeCard {
  judgeId: number;
  bluePoints: number;
  redPoints: number;
  blueNet: number;
  redNet: number;
  winner: Decision;
}

export interface OfficialPenalties {
  blueWarnings: number;
  redWarnings: number;
  blueMinusPoints: number;
  redMinusPoints: number;
  blueTotalWarnings: number;
  redTotalWarnings: number;
}

export interface PendingConsensusInfo {
  blueWarningJudges: number[];
  redWarningJudges: number[];
  blueMinusJudges: number[];
  redMinusJudges: number[];
}

export interface RoundSummary {
  roundNumber: number;
  isTiebreaker: boolean;
  durationSeconds: number;
  judges: JudgeCard[];
  penalties: OfficialPenalties;
  blueVotes: number;
  redVotes: number;
  drawVotes: number;
  winner: Decision;
  endReason: EndReason;
}

export interface MatchSnapshot {
  config: MatchConfig;
  roundNumber: number;
  isTiebreaker: boolean;
  status: MatchStatus;
  remainingSeconds: number;
  judgesUnlockedInPause: boolean;
  judgesCanScore: boolean;
  judges: JudgeCard[];
  penalties: OfficialPenalties;
  pendingConsensus: PendingConsensusInfo;
  blueVotes: number;
  redVotes: number;
  drawVotes: number;
  currentLeader: Decision;
  finalWinner: Decision | null;
  endReason: EndReason | null;
  canCreateTiebreaker: boolean;
  previousRounds: RoundSummary[];
}

export interface ActionResponse {
  outcome: ActionOutcome;
  snapshot: MatchSnapshot;
}

export interface JudgeConnectionSlot {
  judgeId: number;
  connected: boolean;
  everConnected: boolean;
  clientId: string | null;
  lastSeenMs: number;
}

export interface NetworkInfo {
  port: number;
  activeIp: string;
  availableIps: string[];
  url: string;
  qrSvg: string;
}

export type PublicDisplayMode = "preparing" | "match";

export interface PublicWindowStatus {
  isOpen: boolean;
  isFullscreen: boolean;
  hasSecondaryMonitor: boolean;
}

export interface ActiveBracketLink {
  tournamentId: string;
  bracketId: string;
  bracketMatchId: string;
  tournamentName: string;
  bracketName: string;
  roundLabel: string;
  blueCompetitorId: string;
  redCompetitorId: string;
  advanced: boolean;
}

export interface LiveStatePayload {
  matchState: MatchSnapshot | null;
  judges: JudgeConnectionSlot[];
  allJudgesConnected: boolean;
  disconnectedDuringMatch: number[];
  publicDisplayMode: PublicDisplayMode;
  activeBracketLink: ActiveBracketLink | null;
}

export interface MatchHistoryRecord {
  id: string;
  finishedAtMs: number;
  blueCompetitor: string;
  redCompetitor: string;
  judgeCount: 3 | 4;
  penaltyMode: PenaltyMode;
  totalRounds: number;
  hadTiebreaker: boolean;
  finalWinner: Decision;
  endReason: EndReason;
  blueVotes: number;
  redVotes: number;
  drawVotes: number;
  finalPenalties: OfficialPenalties;
  finalJudges: JudgeCard[];
  previousRounds: RoundSummary[];
}

export interface ExportResult {
  filePath: string;
  recordCount: number;
}

export function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
