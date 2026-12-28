import type { ScoringRulesConfig } from "@/server/services/tournamentRules";

export type Side = "A" | "B";

export type ScoreEntry = {
  id: string;
  side: Side;
  type: "POINT" | "PENALTY";
  label: string;
  value: number;
};

export type ScoreHistoryItem = {
  id: string;
  sequence: number;
  type: string;
  side: Side | null;
  label: string;
  value: number;
  previousScoreA: number | null;
  previousScoreB: number | null;
  updatedScoreA: number | null;
  updatedScoreB: number | null;
  actorKind: string;
  actorId: string;
  createdAt: string | null;
  reversedByEventId: string | null;
};

export type ScoreboardTimer = {
  lengthSec: number;
  leftMs: number;
  endsAt: number | null;
  version: number;
  serverNow: number;
};

export type ScoreboardSnapshot = {
  status: string;
  version: number;
  timerVersion: number;
  scoreA: number;
  scoreB: number;
  penaltiesA: number;
  penaltiesB: number;
  /** Points that still count, oldest first. */
  entries: ScoreEntry[];
  /** Full persistent chronological activity history (start/stop, timer, points, undo, submission, finalization). */
  history: ScoreHistoryItem[];
  timer: ScoreboardTimer;
  winnerRegistrationId: string | null;
  resultMethod: string;
  startedAt: string | null;
  finalizedAt: string | null;
};

export type ScoreboardResult = { snapshot?: ScoreboardSnapshot; error?: string };

export type ScoreboardProps = {
  eventId: string;
  matchId: string;
  mat: string;
  divisionName: string;
  registrationAId: string;
  registrationBId: string;
  nameA: string;
  nameB: string;
  rules: ScoringRulesConfig;
  rulesReady: boolean;
  initial: ScoreboardSnapshot;
  backHref?: string;
};
