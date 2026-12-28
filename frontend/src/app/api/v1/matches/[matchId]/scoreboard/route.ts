import { requireActor } from "@/server/auth/session";
import { fail, ok } from "@/server/http/response";
import { loadScoreboardSnapshot } from "@/features/matches/scoreboard-snapshot";

export async function GET(
  _req: Request,
  context: { params: Promise<{ matchId: string }> }
) {
  try {
    await requireActor("ADMIN");
    const { matchId } = await context.params;
    const snapshot = await loadScoreboardSnapshot(matchId);
    const res = ok(snapshot);
    res.headers.set("Cache-Control", "no-store, max-age=0");
    return res;
  } catch (err) {
    return fail(err);
  }
}
