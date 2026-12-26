import type { ScoringRulesConfig } from "@/server/services/tournamentRules";

export type Side = "A" | "B";

export type ScoreEntry = { id: string; side: Side; label: string; value: number };

export type ScoreboardSnapshot = {
  status: string;
  version: number;
  scoreA: number;
  scoreB: number;
  /** Points and penalties that still count, oldest first. */
  entries: ScoreEntry[];
  winnerRegistrationId: string | null;
  resultMethod: string;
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
};
