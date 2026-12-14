import { notFound } from "next/navigation";
import { requireActor } from "@/server/auth/session";
import { NotFoundError } from "@/server/http/errors";
import { getEventForAdmin, listDivisionsForEvent } from "@/server/services/eventService";
import { listEligibleParticipants, getBracketForDivision } from "@/server/services/bracketService";
import { ParticipantOrderForm } from "@/features/brackets/participant-order-form";
import { PublishBracketButton } from "@/features/brackets/publish-bracket-button";
import { ApproveByesButton } from "@/features/brackets/approve-byes-button";
import { BracketView } from "@/features/brackets/bracket-view";
import { Badge } from "@/components/ui/badge";
import { PageBackLink } from "@/components/layout/page-back-link";
import Link from "next/link";

/** Session/DB-bound route — allow blocking navigation under Cache Components. */
export const instant = false;

export default async function AdminBracketsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireActor("ADMIN");
  let event;
  try {
    event = await getEventForAdmin(actor, id);
  } catch (err) {
    if (err instanceof NotFoundError) notFound();
    throw err;
  }
  const divisions = await listDivisionsForEvent(id);

  return (
    <div className="mx-auto max-w-4xl space-y-10 px-0 sm:px-6">
      <PageBackLink href={`/admin/events/${id}`} label="Back to event" />
      <h1 className="text-display text-2xl font-semibold break-words">
        Brackets — <Link href={`/admin/events/${id}`} className="underline">{event.name}</Link>
      </h1>

      {divisions.length === 0 && <p className="text-sm text-muted-foreground">No divisions yet — create one first.</p>}

      {await Promise.all(
        divisions.map(async (d) => {
          const divisionId = String(d._id);
          const [participants, existing] = await Promise.all([
            listEligibleParticipants(actor, divisionId),
            getBracketForDivision(actor, divisionId),
          ]);

          const participantNameById = new Map(participants.map((p) => [p.registrationId, p.displayName]));
          const format =
            (existing?.bracket.format ?? d.tournamentFormat ?? "SINGLE_ELIMINATION") as
              | "SINGLE_ELIMINATION"
              | "ROUND_ROBIN";
          const byePolicy =
            (existing?.bracket.byePolicy ?? "TOP_SEED") as
              | "TOP_SEED"
              | "ORGANISER_REVIEW"
              | "BALANCED_SPREAD";
          const byeAssignments = existing?.bracket.byeAssignments ?? [];
          const seedingSummary = existing?.bracket.seedingSummary;

          return (
            <div key={divisionId} className="manga-panel p-8">
              <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-display text-xl font-semibold">{d.name}</h2>
                  {participants.length > 0 && participants.length < 4 ? (
                    <p className="mt-1 text-xs font-medium text-brand-red">
                      Under 4 athletes ({participants.length}) — not eligible for medals, ranking points, or ₹5,000 prize unless organiser-merged.
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline">
                    {format === "ROUND_ROBIN" ? "Round Robin" : "Single Elimination"}
                  </Badge>
                  {existing && (
                    <Badge variant="outline">
                      {existing.bracket.status} · v{existing.bracket.version}
                    </Badge>
                  )}
                </div>
              </div>

              <ParticipantOrderForm
                eventId={id}
                divisionId={divisionId}
                participants={participants}
                defaultFormat={format}
                defaultByePolicy={byePolicy}
              />

              {existing && (
                <div className="mt-6 space-y-4">
                  {seedingSummary ? (
                    <div className="border-2 border-black/20 bg-neutral-50 p-3 text-xs">
                      <p className="font-semibold uppercase tracking-wider">
                        Seeding summary · {seedingSummary.mode} · {seedingSummary.teammateSeparations} teammate separation
                        {seedingSummary.teammateSeparations === 1 ? "" : "s"}
                      </p>
                      {seedingSummary.unavoidableSameGymMatchups &&
                      seedingSummary.unavoidableSameGymMatchups.length > 0 ? (
                        <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-muted-foreground">
                          {seedingSummary.unavoidableSameGymMatchups.map(
                            (item: { gym: string; reason: string }, idx: number) => (
                              <li key={idx}>
                                Unavoidable same-gym matchup ({item.gym}): {item.reason}
                              </li>
                            )
                          )}
                        </ul>
                      ) : (
                        <p className="mt-1 text-muted-foreground">No unavoidable same-gym Round 1 matchups.</p>
                      )}
                    </div>
                  ) : null}

                  {byeAssignments.length > 0 ? (
                    <div className="border-2 border-black/20 bg-amber-50/60 p-3 text-xs">
                      <p className="font-semibold uppercase tracking-wider">
                        BYE Allocation ({byeAssignments.length}) · Policy: {byePolicy.replace("_", " ")}
                      </p>
                      <ul className="mt-1.5 space-y-1 text-muted-foreground">
                        {byeAssignments.map((b, idx) => (
                          <li key={idx}>
                            Round {b.round + 1}, Slot {b.order + 1}:{" "}
                            <span className="font-medium text-foreground">
                              {participantNameById.get(String(b.recipientRegistrationId)) ?? String(b.recipientRegistrationId)}
                            </span>{" "}
                            — {b.reason}
                          </li>
                        ))}
                      </ul>
                      <ApproveByesButton
                        eventId={id}
                        bracketId={String(existing.bracket._id)}
                        byePolicy={byePolicy}
                        approvedAt={existing.bracket.byeApprovedAt}
                      />
                    </div>
                  ) : null}

                  <BracketView
                    matches={existing.matches}
                    roundsCount={existing.bracket.roundsCount}
                    format={format}
                  />
                  {existing.bracket.status === "DRAFT" && (
                    <PublishBracketButton eventId={id} bracketId={String(existing.bracket._id)} />
                  )}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
