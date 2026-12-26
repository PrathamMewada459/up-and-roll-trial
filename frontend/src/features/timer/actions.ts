"use server";

import { revalidatePath } from "next/cache";
import { requireActor } from "@/server/auth/session";
import {
  applyScoreEvent,
  finalizeMatchResult,
  undoScoreEvent,
} from "@/server/services/scoringService";
import { toAppError } from "@/server/http/errors";
import { invalidatePublicTags } from "@/lib/public-tags";

export type TimerActionResult = { ok?: boolean; error?: string };

export async function adminTimerScoreAction(input: {
  matchId: string;
  side: "A" | "B";
  code: string;
  kind: "POINT" | "PENALTY";
  idempotencyKey: string;
  expectedVersion: number;
}): Promise<TimerActionResult> {
  try {
    const actor = await requireActor("ADMIN");
    await applyScoreEvent(
      { kind: "ADMIN", actor },
      {
        matchId: input.matchId,
        type: input.kind,
        side: input.side,
        code: input.code,
        idempotencyKey: input.idempotencyKey,
        expectedVersion: input.expectedVersion,
      }
    );
    invalidatePublicTags(["schedule"]);
    revalidatePath(`/admin/timer/${input.matchId}`);
    revalidatePath("/judge");
    return { ok: true };
  } catch (err) {
    return { error: toAppError(err).message };
  }
}

export async function adminTimerUndoAction(input: {
  matchId: string;
  eventId: string;
  idempotencyKey: string;
  expectedVersion: number;
}): Promise<TimerActionResult> {
  try {
    const actor = await requireActor("ADMIN");
    await undoScoreEvent(
      { kind: "ADMIN", actor },
      {
        matchId: input.matchId,
        eventId: input.eventId,
        idempotencyKey: input.idempotencyKey,
        expectedVersion: input.expectedVersion,
      }
    );
    revalidatePath(`/admin/timer/${input.matchId}`);
    revalidatePath("/judge");
    return { ok: true };
  } catch (err) {
    return { error: toAppError(err).message };
  }
}

export async function adminTimerFinalizeAction(input: {
  matchId: string;
  outcomeCode: string;
  winnerRegistrationId: string | null;
  idempotencyKey: string;
  expectedVersion: number;
}): Promise<TimerActionResult> {
  try {
    const actor = await requireActor("ADMIN");
    const result = await finalizeMatchResult(
      { kind: "ADMIN", actor },
      {
        matchId: input.matchId,
        outcomeCode: input.outcomeCode,
        winnerRegistrationId: input.winnerRegistrationId,
        idempotencyKey: input.idempotencyKey,
        expectedVersion: input.expectedVersion,
      }
    );
    invalidatePublicTags([
      "schedule",
      "rankings",
      "fighters",
      `brackets:${String(result.match.divisionId)}`,
    ]);
    revalidatePath(`/admin/timer/${input.matchId}`);
    revalidatePath("/admin/timer");
    revalidatePath("/judge");
    return { ok: true };
  } catch (err) {
    return { error: toAppError(err).message };
  }
}
