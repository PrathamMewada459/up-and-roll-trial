import { notFound } from "next/navigation";
import { requireActor } from "@/server/auth/session";
import { NotFoundError, ValidationError } from "@/server/http/errors";
import { getMatchForAdmin } from "@/server/services/matchService";
import { getMatchScoringState, startMatch } from "@/server/services/scoringService";
import { LiveScoreboard } from "@/features/matches/live-scoreboard";
import { toScoreboardSnapshot } from "@/features/matches/scoreboard-snapshot";

/** Session/DB-bound route — allow blocking navigation under Cache Components. */
export const instant = false;

export const metadata = { title: "Scoring Panel" };

export default async function ScoringPanelMatchPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; matchId: string }>;
  searchParams: Promise<{ autostart?: string; division?: string; tab?: string }>;
}) {
  const [{ id, matchId }, { autostart, division, tab }] = await Promise.all([params, searchParams]);
  const actor = await requireActor("ADMIN");

  let match;
  let state;
  try {
    match = await getMatchForAdmin(actor, id, matchId);
    if (autostart === "1" && (match.status === "SCHEDULED" || match.status === "DELAYED")) {
      await startMatch({ kind: "ADMIN", actor }, matchId);
    }
    state = await getMatchScoringState(matchId);
  } catch (err) {
    if (err instanceof NotFoundError || err instanceof ValidationError) notFound();
    throw err;
  }

  if (!match.competitorARegistrationId || !match.competitorBRegistrationId) notFound();

  // Preserve exact category (division) and tab when returning to Matches (fallback to this match's own divisionId).
  const backParams = new URLSearchParams();
  backParams.set("division", division || String(match.divisionId));
  if (tab === "completed" || tab === "upcoming") {
    backParams.set("tab", tab);
  }
  const backHref = `/admin/events/${id}/matches?${backParams.toString()}#match-${matchId}`;

  return (
    <LiveScoreboard
      eventId={id}
      matchId={matchId}
      mat={match.mat ?? ""}
      divisionName={match.divisionName}
      registrationAId={String(match.competitorARegistrationId)}
      registrationBId={String(match.competitorBRegistrationId)}
      nameA={match.competitorAName ?? "Red"}
      nameB={match.competitorBName ?? "Blue"}
      rules={JSON.parse(JSON.stringify(state.rules))}
      rulesReady={state.rulesReady}
      initial={toScoreboardSnapshot(state)}
      backHref={backHref}
    />
  );
}
