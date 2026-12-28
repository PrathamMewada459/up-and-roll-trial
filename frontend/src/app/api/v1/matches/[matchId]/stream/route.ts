import { requireActor } from "@/server/auth/session";
import { fail } from "@/server/http/response";
import { subscribeToMatch } from "@/server/realtime/matchBus";
import { loadScoreboardSnapshot } from "@/features/matches/scoreboard-snapshot";
import { connectDB } from "@/server/db/connect";
import { Match } from "@/server/models/Match";

/**
 * Match-scoped Server-Sent Events (SSE) stream for Admin Scoring Panel synchronization.
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ matchId: string }> }
) {
  let matchId: string;
  let initialSnapshot;
  try {
    await requireActor("ADMIN");
    matchId = (await context.params).matchId;
    initialSnapshot = await loadScoreboardSnapshot(matchId);
  } catch (err) {
    return fail(err);
  }

  const encoder = new TextEncoder();
  let lastKey = `${initialSnapshot.status}:${initialSnapshot.version}:${initialSnapshot.timerVersion}`;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;

      const sendEvent = (eventName: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          closed = true;
        }
      };

      const pushLatest = async (force = false) => {
        if (closed) return;
        try {
          if (!force) {
            await connectDB();
            const meta = await Match.findById(matchId).select("status scoreVersion timerVersion").lean();
            if (!meta) return;
            const nextKey = `${meta.status}:${meta.scoreVersion ?? 0}:${meta.timerVersion ?? 0}`;
            if (nextKey === lastKey) return;
          }
          const snap = await loadScoreboardSnapshot(matchId);
          lastKey = `${snap.status}:${snap.version}:${snap.timerVersion}`;
          sendEvent("snapshot", snap);
        } catch {
          // Transient DB hiccup; next tick or client reconnect will resync.
        }
      };

      sendEvent("snapshot", initialSnapshot);

      const unsubscribe = subscribeToMatch(matchId, () => {
        void pushLatest(true);
      });

      const pollId = setInterval(() => {
        void pushLatest(false);
      }, 1000);

      const pingId = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`: ping ${Date.now()}\n\n`));
        } catch {
          closed = true;
        }
      }, 20_000);

      const cleanup = () => {
        if (closed) return;
        closed = true;
        unsubscribe();
        clearInterval(pollId);
        clearInterval(pingId);
        try {
          controller.close();
        } catch {
          // Already closed
        }
      };

      req.signal.addEventListener("abort", cleanup);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
