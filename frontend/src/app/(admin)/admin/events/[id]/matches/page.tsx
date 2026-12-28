import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActor } from "@/server/auth/session";
import { NotFoundError } from "@/server/http/errors";
import { getEventForAdmin, listDivisionsForEvent, listEventsForAdmin } from "@/server/services/eventService";
import { listMatchesForEvent } from "@/server/services/matchService";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { MatchResultDialog } from "@/features/matches/match-result-dialog";
import { ScheduleMatchDialog } from "@/features/matches/schedule-match-dialog";
import { PageBackLink } from "@/components/layout/page-back-link";

/** Session/DB-bound route — allow blocking navigation under Cache Components. */
export const instant = false;

const UPCOMING_STATUSES = new Set(["PENDING", "SCHEDULED", "LIVE", "DELAYED"]);
const STARTABLE_STATUSES = new Set(["SCHEDULED", "DELAYED"]);
const RECORDABLE_STATUSES = new Set(["SCHEDULED", "LIVE", "DELAYED"]);
const COMPLETED_STATUSES = new Set(["COMPLETED", "BYE"]);

type EnrichedMatch = Awaited<ReturnType<typeof listMatchesForEvent>>[number];

function sortMatchesWithinRound(list: EnrichedMatch[]) {
  return [...list].sort((a, b) => {
    // LIVE matches always rise to the top of their round
    const liveDiff = (a.status === "LIVE" ? 0 : 1) - (b.status === "LIVE" ? 0 : 1);
    if (liveDiff !== 0) return liveDiff;
    // Scheduled matches sort chronologically so prioritized ("Now") matches move to the front
    const timeA = a.scheduledAt ? new Date(a.scheduledAt).getTime() : Number.MAX_SAFE_INTEGER;
    const timeB = b.scheduledAt ? new Date(b.scheduledAt).getTime() : Number.MAX_SAFE_INTEGER;
    if (timeA !== timeB) return timeA - timeB;
    return a.order - b.order;
  });
}

function groupByDivisionAndRound(matches: EnrichedMatch[]) {
  const byDivision = new Map<string, Map<number, EnrichedMatch[]>>();
  for (const m of matches) {
    if (!byDivision.has(m.divisionName)) byDivision.set(m.divisionName, new Map());
    const byRound = byDivision.get(m.divisionName)!;
    if (!byRound.has(m.round)) byRound.set(m.round, []);
    byRound.get(m.round)!.push(m);
  }
  return byDivision;
}

function formatScheduleLabel(scheduledAt: Date | string | null | undefined, mat: string) {
  const parts: string[] = [];
  if (mat) parts.push(`Mat ${mat}`);
  if (scheduledAt) {
    parts.push(
      new Date(scheduledAt).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    );
  }
  return parts.length > 0 ? parts.join(" · ") : "Unscheduled";
}

function MatchActions({
  eventId,
  match: m,
  divisionParam,
  tabParam,
}: {
  eventId: string;
  match: EnrichedMatch;
  divisionParam: string;
  tabParam: string;
}) {
  const hasCompetitors = Boolean(m.competitorARegistrationId && m.competitorBRegistrationId);
  if (!hasCompetitors) {
    return <span className="text-xs text-muted-foreground">Awaiting competitors</span>;
  }

  const qs = new URLSearchParams();
  if (divisionParam) qs.set("division", divisionParam);
  if (tabParam) qs.set("tab", tabParam);
  const suffix = qs.toString();
  const baseHref = `/admin/events/${eventId}/matches/${String(m._id)}/live`;
  const scoringHref = suffix ? `${baseHref}?${suffix}` : baseHref;
  const startHref = suffix ? `${baseHref}?autostart=1&${suffix}` : `${baseHref}?autostart=1`;

  return (
    <div className="flex flex-wrap items-center gap-2 lg:justify-end">
      {STARTABLE_STATUSES.has(m.status) && (
        <Button
          asChild
          size="sm"
          className="h-9 border-2 border-black bg-black px-3.5 text-xs font-semibold text-white hover:bg-neutral-800"
        >
          <Link href={startHref}>Start Match</Link>
        </Button>
      )}

      <Button
        asChild
        size="sm"
        variant="outline"
        className={
          m.status === "LIVE"
            ? "h-9 border-2 border-black bg-black px-3.5 text-xs font-semibold text-white hover:bg-neutral-800"
            : "h-9 border-2 border-black bg-white px-3 text-xs font-semibold text-black hover:bg-neutral-100"
        }
      >
        <Link href={scoringHref}>
          {m.status === "COMPLETED" ? "View Scoring Panel" : "Open Scoring Panel"}
        </Link>
      </Button>

      {m.status !== "COMPLETED" && (
        <ScheduleMatchDialog
          eventId={eventId}
          matchId={String(m._id)}
          currentScheduledAt={m.scheduledAt}
          currentMat={m.mat}
        />
      )}

      {RECORDABLE_STATUSES.has(m.status) ? (
        <MatchResultDialog
          eventId={eventId}
          matchId={String(m._id)}
          competitorAId={String(m.competitorARegistrationId)}
          competitorAName={m.competitorAName ?? "Competitor A"}
          competitorBId={String(m.competitorBRegistrationId)}
          competitorBName={m.competitorBName ?? "Competitor B"}
          scoreA={m.scoreA ?? 0}
          scoreB={m.scoreB ?? 0}
          divisionName={m.divisionName}
          mat={m.mat}
          round={m.round}
          mode="record"
        />
      ) : m.status === "COMPLETED" ? (
        <MatchResultDialog
          eventId={eventId}
          matchId={String(m._id)}
          competitorAId={String(m.competitorARegistrationId)}
          competitorAName={m.competitorAName ?? "Competitor A"}
          competitorBId={String(m.competitorBRegistrationId)}
          competitorBName={m.competitorBName ?? "Competitor B"}
          scoreA={m.scoreA ?? 0}
          scoreB={m.scoreB ?? 0}
          divisionName={m.divisionName}
          mat={m.mat}
          round={m.round}
          mode="correct"
          currentWinnerId={String(m.winnerRegistrationId)}
          currentMethod={m.resultMethod}
        />
      ) : null}
    </div>
  );
}

function MatchLineup({
  eventId,
  matches,
  divisionParam,
  tabParam,
}: {
  eventId: string;
  matches: EnrichedMatch[];
  divisionParam: string;
  tabParam: string;
}) {
  const grouped = groupByDivisionAndRound(matches);

  if (matches.length === 0) {
    return (
      <div className="border-2 border-black bg-white p-8 text-center text-sm text-muted-foreground shadow-[4px_4px_0_0_#000]">
        No matches in this view.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {[...grouped.entries()].map(([divisionName, byRound]) => (
        <section key={divisionName} className="space-y-5">
          <div className="flex items-center justify-between border-b-2 border-black pb-2">
            <h2 className="text-display text-xl font-bold uppercase tracking-wide">{divisionName}</h2>
          </div>

          {[...byRound.entries()]
            .sort((a, b) => a[0] - b[0])
            .map(([round, roundMatches]) => {
              const ordered = sortMatchesWithinRound(roundMatches);
              return (
                <div key={round} className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
                    Round {round + 1} · {ordered.length} {ordered.length === 1 ? "match" : "matches"}
                  </h3>

                  <div className="space-y-3">
                    {ordered.map((m) => {
                      const isLive = m.status === "LIVE";
                      const isCompleted = m.status === "COMPLETED";
                      const scoreA = m.scoreA ?? 0;
                      const scoreB = m.scoreB ?? 0;
                      const winnerIsA = isCompleted && m.winnerRegistrationId && String(m.winnerRegistrationId) === String(m.competitorARegistrationId);
                      const winnerIsB = isCompleted && m.winnerRegistrationId && String(m.winnerRegistrationId) === String(m.competitorBRegistrationId);

                      return (
                        <article
                          key={String(m._id)}
                          id={`match-${String(m._id)}`}
                          className="grid grid-cols-1 items-center gap-4 border-2 border-black bg-white p-4 shadow-[4px_4px_0_0_#000] lg:grid-cols-[1fr_auto] lg:px-5"
                        >
                          {/* Left: Clean Matchup, Score & Schedule Metadata */}
                          <div className="min-w-0 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge
                                variant={isLive ? "default" : "outline"}
                                className={
                                  isLive
                                    ? "border border-black bg-brand-red text-white"
                                    : isCompleted
                                      ? "border border-black bg-black text-white"
                                      : "border border-black bg-[#faf8f5] text-black"
                                }
                              >
                                {m.status}
                              </Badge>
                              <span className="text-xs font-semibold text-muted-foreground">
                                Bout #{m.order + 1}
                              </span>
                              <span className="text-xs text-muted-foreground">·</span>
                              <span className="text-xs font-medium text-neutral-700">
                                {formatScheduleLabel(m.scheduledAt, m.mat)}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                              <span className="inline-flex items-center gap-1.5">
                                <span className="size-2.5 shrink-0 rounded-full bg-brand-red" aria-hidden="true" />
                                <span
                                  className={`text-display text-lg font-bold uppercase ${
                                    isCompleted && winnerIsB ? "text-neutral-400" : "text-black"
                                  }`}
                                >
                                  {m.competitorAName ?? "TBD"}
                                </span>
                              </span>

                              <span className="rounded border border-black/25 bg-[#faf8f5] px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-neutral-800">
                                {isLive || isCompleted ? `${scoreA} – ${scoreB}` : "VS"}
                              </span>

                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  className={`text-display text-lg font-bold uppercase ${
                                    isCompleted && winnerIsA ? "text-neutral-400" : "text-black"
                                  }`}
                                >
                                  {m.competitorBName ?? "TBD"}
                                </span>
                                <span className="size-2.5 shrink-0 rounded-full bg-blue-700" aria-hidden="true" />
                              </span>
                            </div>

                            {m.winnerName && (
                              <p className="text-xs font-semibold text-emerald-800">
                                Winner: {m.winnerName} · {m.resultMethod || "Official"}
                              </p>
                            )}
                          </div>

                          {/* Right: Cleanly Aligned Action Bar */}
                          <div className="border-t border-black/10 pt-3 lg:border-t-0 lg:pt-0">
                            <MatchActions
                              eventId={eventId}
                              match={m}
                              divisionParam={divisionParam}
                              tabParam={tabParam}
                            />
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              );
            })}
        </section>
      ))}
    </div>
  );
}

export default async function AdminMatchesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ division?: string; tab?: string }>;
}) {
  const [{ id }, { division: selectedDivisionParam, tab: selectedTabParam }] = await Promise.all([
    params,
    searchParams,
  ]);
  const actor = await requireActor("ADMIN");
  let event;
  try {
    event = await getEventForAdmin(actor, id);
  } catch (err) {
    if (err instanceof NotFoundError) notFound();
    throw err;
  }

  const [allEvents, divisions, allMatches] = await Promise.all([
    listEventsForAdmin(actor),
    listDivisionsForEvent(id),
    listMatchesForEvent(actor, id),
  ]);

  const countByDivision = new Map<string, number>();
  for (const m of allMatches) {
    const key = String(m.divisionId);
    countByDivision.set(key, (countByDivision.get(key) ?? 0) + 1);
  }
  const divisionsWithMatches = divisions.filter((d) => (countByDivision.get(String(d._id)) ?? 0) > 0);
  const activeDivision =
    divisionsWithMatches.find((d) => String(d._id) === selectedDivisionParam) ??
    divisionsWithMatches[0] ??
    null;
  const activeDivisionId = activeDivision ? String(activeDivision._id) : "";
  const activeTab = selectedTabParam === "completed" ? "completed" : "upcoming";

  const matches = activeDivision
    ? allMatches.filter((m) => String(m.divisionId) === activeDivisionId)
    : allMatches;

  const upcoming = matches.filter((m) => UPCOMING_STATUSES.has(m.status));
  const completed = matches.filter((m) => COMPLETED_STATUSES.has(m.status));
  const displayed = activeTab === "completed" ? completed : upcoming;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-1 sm:px-4">
      <PageBackLink href={`/admin/events/${id}`} label="Back to event" />
      <PageHeader
        title={`Scoring Panel — ${event.name}`}
        description="Select a category and match to start, schedule, score, or record its official result."
      />

      {allEvents.length > 1 ? (
        <nav aria-label="Switch event" className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Event:</span>
          {allEvents.map((ev) => {
            const evId = String(ev._id);
            const active = evId === id;
            return (
              <Link
                key={evId}
                href={`/admin/events/${evId}/matches`}
                aria-current={active ? "page" : undefined}
                className={`border-2 border-black px-3 py-1 text-xs font-semibold uppercase tracking-wider shadow-[2px_2px_0_0_#000] transition-colors ${
                  active ? "bg-black text-white" : "bg-white text-black hover:bg-neutral-100"
                }`}
              >
                {ev.name}
              </Link>
            );
          })}
        </nav>
      ) : null}

      {divisionsWithMatches.length > 1 ? (
        <nav aria-label="Filter matches by category" className="flex flex-wrap gap-2">
          {divisionsWithMatches.map((d) => {
            const divId = String(d._id);
            const active = divId === activeDivisionId;
            const count = countByDivision.get(divId) ?? 0;
            return (
              <Link
                key={divId}
                href={`/admin/events/${id}/matches?division=${divId}&tab=${activeTab}`}
                scroll={false}
                aria-current={active ? "page" : undefined}
                className={`border-2 border-black px-3 py-1.5 text-xs font-semibold uppercase tracking-wider shadow-[2px_2px_0_0_#000] transition-colors ${
                  active ? "bg-brand-red text-white" : "bg-white text-black hover:bg-neutral-100"
                }`}
              >
                {d.name} ({count})
              </Link>
            );
          })}
        </nav>
      ) : null}

      {/* URL-synced Status Tabs so returning from Scoring Panel & browser Back restore exact tab & category */}
      <div className="grid grid-cols-2 gap-2 border-2 border-black bg-white p-1.5 shadow-[4px_4px_0_0_#000]" role="tablist">
        <Link
          href={`/admin/events/${id}/matches?${new URLSearchParams({
            ...(activeDivisionId ? { division: activeDivisionId } : {}),
            tab: "upcoming",
          }).toString()}`}
          scroll={false}
          role="tab"
          aria-selected={activeTab === "upcoming"}
          className={`py-2 text-center text-xs font-bold uppercase tracking-wider transition-colors ${
            activeTab === "upcoming"
              ? "bg-black text-white"
              : "bg-transparent text-black hover:bg-neutral-100"
          }`}
        >
          Upcoming &amp; Live ({upcoming.length})
        </Link>
        <Link
          href={`/admin/events/${id}/matches?${new URLSearchParams({
            ...(activeDivisionId ? { division: activeDivisionId } : {}),
            tab: "completed",
          }).toString()}`}
          scroll={false}
          role="tab"
          aria-selected={activeTab === "completed"}
          className={`py-2 text-center text-xs font-bold uppercase tracking-wider transition-colors ${
            activeTab === "completed"
              ? "bg-black text-white"
              : "bg-transparent text-black hover:bg-neutral-100"
          }`}
        >
          Completed ({completed.length})
        </Link>
      </div>

      <MatchLineup
        eventId={id}
        matches={displayed}
        divisionParam={activeDivisionId}
        tabParam={activeTab}
      />
    </div>
  );
}
