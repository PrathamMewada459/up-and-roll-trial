import "server-only";
import { getMatchScoringState } from "@/server/services/scoringService";
import type { ScoreboardSnapshot, Side } from "./scoreboard-types";

type ScoringState = Awaited<ReturnType<typeof getMatchScoringState>>;

export function toScoreboardSnapshot({ match, timer, timeline }: ScoringState): ScoreboardSnapshot {
  return {
    status: match.status,
    version: match.scoreVersion ?? 0,
    timerVersion: timer.version,
    scoreA: match.scoreA ?? 0,
    scoreB: match.scoreB ?? 0,
    penaltiesA: match.penaltiesA ?? 0,
    penaltiesB: match.penaltiesB ?? 0,
    entries: timeline
      .filter((e) => (e.type === "POINT" || e.type === "PENALTY") && !e.reversedByEventId && e.side)
      .map((e) => ({
        id: e.id,
        side: e.side as Side,
        type: e.type as "POINT" | "PENALTY",
        label: e.label,
        value: e.value,
      })),
    history: timeline.map((e) => ({
      id: e.id,
      sequence: e.sequence,
      type: e.type,
      side: e.side === "A" || e.side === "B" ? e.side : null,
      label: e.label,
      value: e.value,
      previousScoreA: e.previousScoreA ?? null,
      previousScoreB: e.previousScoreB ?? null,
      updatedScoreA: e.updatedScoreA ?? null,
      updatedScoreB: e.updatedScoreB ?? null,
      actorKind: e.actorKind,
      actorId: e.actorId,
      createdAt: e.createdAt ? new Date(e.createdAt).toISOString() : null,
      reversedByEventId: e.reversedByEventId,
    })),
    timer,
    winnerRegistrationId: match.winnerRegistrationId ? String(match.winnerRegistrationId) : null,
    resultMethod: match.resultMethod ?? "",
    startedAt: match.startedAt ? new Date(match.startedAt).toISOString() : null,
    finalizedAt: match.finalizedAt ? new Date(match.finalizedAt).toISOString() : null,
  };
}

export async function loadScoreboardSnapshot(matchId: string): Promise<ScoreboardSnapshot> {
  return toScoreboardSnapshot(await getMatchScoringState(matchId));
}
