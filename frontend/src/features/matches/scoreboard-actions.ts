"use server";

import { revalidatePath } from "next/cache";
import { invalidatePublicTags } from "@/lib/public-tags";
import { requireActor } from "@/server/auth/session";
import { toAppError } from "@/server/http/errors";
import {
  applyScoreEvent,
  finalizeMatchResult,
  startMatch,
  stopMatch,
  undoScoreEvent,
  updateMatchTimer,
  type TimerMutationInput,
} from "@/server/services/scoringService";
import { loadScoreboardSnapshot } from "./scoreboard-snapshot";
import type { ScoreboardResult, Side } from "./scoreboard-types";

type Versioned = { matchId: string; idempotencyKey: string; expectedVersion: number };

/** Runs a change and always answers with the saved state so the panel stays authoritative after any conflict. */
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
  try {
    await requireActor("ADMIN");
  } catch (err) {
    return { error: toAppError(err).message };
  }
  return withSnapshot(matchId, async () => {});
}

export async function startMatchAction(eventId: string, matchId: string): Promise<ScoreboardResult> {
  try {
    const actor = await requireActor("ADMIN");
    return withSnapshot(matchId, async () => {
      await startMatch({ kind: "ADMIN", actor }, matchId);
      invalidatePublicTags(["schedule"]);
      revalidatePath(`/admin/events/${eventId}/matches`);
    });
  } catch (err) {
    return { error: toAppError(err).message };
  }
}

export async function stopMatchAction(eventId: string, matchId: string): Promise<ScoreboardResult> {
  try {
    const actor = await requireActor("ADMIN");
    return withSnapshot(matchId, async () => {
      await stopMatch({ kind: "ADMIN", actor }, matchId);
      invalidatePublicTags(["schedule"]);
      revalidatePath(`/admin/events/${eventId}/matches`);
    });
  } catch (err) {
    return { error: toAppError(err).message };
  }
}

export async function updateTimerAction(input: TimerMutationInput): Promise<ScoreboardResult> {
  try {
    const actor = await requireActor("ADMIN");
    return withSnapshot(input.matchId, async () => {
      await updateMatchTimer({ kind: "ADMIN", actor }, input);
    });
  } catch (err) {
    return { error: toAppError(err).message };
  }
}

export async function scoreAction(
  input: Versioned & { type: "POINT"; side: Side; code: string }
): Promise<ScoreboardResult> {
  try {
    const actor = await requireActor("ADMIN");
    return withSnapshot(input.matchId, async () => {
      await applyScoreEvent({ kind: "ADMIN", actor }, input);
      invalidatePublicTags(["schedule"]);
    });
  } catch (err) {
    return { error: toAppError(err).message };
  }
}

export async function undoScoreAction(input: Versioned & { eventId: string }): Promise<ScoreboardResult> {
  try {
    const actor = await requireActor("ADMIN");
    return withSnapshot(input.matchId, async () => {
      await undoScoreEvent({ kind: "ADMIN", actor }, input);
      invalidatePublicTags(["schedule"]);
    });
  } catch (err) {
    return { error: toAppError(err).message };
  }
}

export async function finishMatchAction(
  eventId: string,
  input: Versioned & { outcomeCode: string; winnerRegistrationId: string | null }
): Promise<ScoreboardResult> {
  try {
    const actor = await requireActor("ADMIN");
    return withSnapshot(input.matchId, async () => {
      const { match } = await finalizeMatchResult({ kind: "ADMIN", actor }, input);
      invalidatePublicTags(["schedule", "rankings", "fighters", `brackets:${String(match.divisionId)}`]);
      revalidatePath(`/admin/events/${eventId}/matches`);
      revalidatePath("/grappler/matches");
    });
  } catch (err) {
    return { error: toAppError(err).message };
  }
}
