import { requireActor } from "@/server/auth/session";
import { fail, ok } from "@/server/http/response";
import { loadTimerScoreboardSnapshot } from "@/features/timer/scoreboard-data";

export async function GET(
  _req: Request,
  context: { params: Promise<{ matchId: string }> }
) {
  try {
    await requireActor("ADMIN");
    const { matchId } = await context.params;
    const snapshot = await loadTimerScoreboardSnapshot(matchId);
    const response = ok(snapshot);
    response.headers.set("Cache-Control", "no-store, max-age=0");
    return response;
  } catch (err) {
    return fail(err);
  }
}
