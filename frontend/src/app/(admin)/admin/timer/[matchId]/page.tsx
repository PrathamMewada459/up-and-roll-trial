import { notFound } from "next/navigation";
import { requireActor } from "@/server/auth/session";
import { NotFoundError, ValidationError } from "@/server/http/errors";
import { loadTimerScoreboardSnapshot } from "@/features/timer/scoreboard-data";
import { buildDemoScoreboardSnapshot } from "@/features/timer/types";
import { LiveTimerBoard } from "@/features/timer/live-timer-board";

export const instant = false;

export default async function AdminMatchTimerPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  await requireActor("ADMIN");
  const { matchId } = await params;

  if (matchId === "demo") {
    return <LiveTimerBoard initialSnapshot={buildDemoScoreboardSnapshot()} isDemo />;
  }

  let snapshot;
  try {
    snapshot = await loadTimerScoreboardSnapshot(matchId);
  } catch (err) {
    if (err instanceof NotFoundError || err instanceof ValidationError) {
      notFound();
    }
    throw err;
  }

  return <LiveTimerBoard initialSnapshot={snapshot} />;
}
