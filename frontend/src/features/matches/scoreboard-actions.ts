"use server";

import { revalidatePath } from "next/cache";
import { invalidatePublicTags } from "@/lib/public-tags";
import { requireActor } from "@/server/auth/session";
import { toAppError } from "@/server/http/errors";
import { applyScoreEvent, finalizeMatchResult, startMatch, undoScoreEvent } from "@/server/services/scoringService";
import { loadScoreboardSnapshot } from "./scoreboard-snapshot";
import type { ScoreboardResult, Side } from "./scoreboard-types";

type Versioned = { matchId: string; idempotencyKey: string; expectedVersion: number };

/** Runs a change and always answers with the saved state, so the board can correct itself after a conflict. */
async function withSnapshot(matchId: string, change: () => Promise<unknown>): Promise<ScoreboardResult> {
  let error: string | undefined;
  try {
    await change();
  } catch (err) {
    error = toAppError(err).message;
  }
  try {
    return { snapshot: await loadScoreboardSnapshot(matchId), error };
  } catch (err) {
    return { error: error ?? toAppError(err).message };
  }
}

export async function loadScoreboardAction(matchId: string): Promise<ScoreboardResult> {
  await requireActor("ADMIN");
  return withSnapshot(matchId, async () => {});
}

export async function startMatchAction(eventId: string, matchId: string): Promise<ScoreboardResult> {
  const actor = await requireActor("ADMIN");
  return withSnapshot(matchId, async () => {
    await startMatch(actor, matchId);
    invalidatePublicTags(["schedule"]);
    revalidatePath(`/admin/events/${eventId}/matches`);
  });
}

export async function scoreAction(
  input: Versioned & { type: "POINT" | "PENALTY"; side: Side; code: string }
): Promise<ScoreboardResult> {
  const actor = await requireActor("ADMIN");
  return withSnapshot(input.matchId, async () => {
    await applyScoreEvent({ kind: "ADMIN", actor }, input);
    invalidatePublicTags(["schedule"]);
  });
}

export async function undoScoreAction(input: Versioned & { eventId: string }): Promise<ScoreboardResult> {
  const actor = await requireActor("ADMIN");
  return withSnapshot(input.matchId, async () => {
    await undoScoreEvent({ kind: "ADMIN", actor }, input);
    invalidatePublicTags(["schedule"]);
  });
}

export async function finishMatchAction(
  eventId: string,
  input: Versioned & { outcomeCode: string; winnerRegistrationId: string | null }
): Promise<ScoreboardResult> {
  const actor = await requireActor("ADMIN");
  return withSnapshot(input.matchId, async () => {
    const { match } = await finalizeMatchResult({ kind: "ADMIN", actor }, input);
    invalidatePublicTags(["schedule", "rankings", "fighters", `brackets:${String(match.divisionId)}`]);
    revalidatePath(`/admin/events/${eventId}/matches`);
    revalidatePath("/grappler/matches");
  });
}
