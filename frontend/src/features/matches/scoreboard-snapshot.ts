import "server-only";
import { getMatchScoringState } from "@/server/services/scoringService";
import type { ScoreboardSnapshot, Side } from "./scoreboard-types";

type ScoringState = Awaited<ReturnType<typeof getMatchScoringState>>;

export function toScoreboardSnapshot({ match, timeline }: ScoringState): ScoreboardSnapshot {
  return {
    status: match.status,
    version: match.scoreVersion,
    scoreA: match.scoreA,
    scoreB: match.scoreB,
    entries: timeline
      .filter((e) => (e.type === "POINT" || e.type === "PENALTY") && !e.reversedByEventId && e.side)
      .map((e) => ({ id: e.id, side: e.side as Side, label: e.label, value: e.value })),
    winnerRegistrationId: match.winnerRegistrationId ? String(match.winnerRegistrationId) : null,
    resultMethod: match.resultMethod ?? "",
  };
}

export async function loadScoreboardSnapshot(matchId: string) {
  return toScoreboardSnapshot(await getMatchScoringState(matchId));
}
