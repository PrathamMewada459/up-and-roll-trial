import { notFound } from "next/navigation";
import { requireActor } from "@/server/auth/session";
import { NotFoundError, ValidationError } from "@/server/http/errors";
import { getMatchForAdmin } from "@/server/services/matchService";
import { getMatchScoringState } from "@/server/services/scoringService";
import { PageBackLink } from "@/components/layout/page-back-link";
import { LiveScoreboard } from "@/features/matches/live-scoreboard";
import { toScoreboardSnapshot } from "@/features/matches/scoreboard-snapshot";

/** Session/DB-bound route: allow blocking navigation under Cache Components. */
export const instant = false;

export const metadata = { title: "Live scoreboard" };

export default async function LiveMatchPage({ params }: { params: Promise<{ id: string; matchId: string }> }) {
  const { id, matchId } = await params;
  const actor = await requireActor("ADMIN");
  let match, state;
  try {
    match = await getMatchForAdmin(actor, id, matchId);
    state = await getMatchScoringState(matchId);
  } catch (err) {
    if (err instanceof NotFoundError || err instanceof ValidationError) notFound();
    throw err;
  }
  if (!match.competitorARegistrationId || !match.competitorBRegistrationId) notFound();

  return (
    <div>
      <PageBackLink href={`/admin/events/${id}/matches`} label="Back to matches" />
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
      />
    </div>
  );
}
