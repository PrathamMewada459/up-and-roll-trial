import Link from "next/link";
import { Play, Tv } from "lucide-react";
import { requireActor } from "@/server/auth/session";
import { connectDB } from "@/server/db/connect";
import { Event } from "@/server/models/Event";
import { Match } from "@/server/models/Match";
import { Division } from "@/server/models/Division";
import { Registration } from "@/server/models/Registration";
import { FighterProfile } from "@/server/models/FighterProfile";
import { PageHeader } from "@/components/page-header";
import { TimerMatchPicker, type TimerHubMatch } from "@/features/timer/timer-match-picker";

export const instant = false;

export default async function AdminTimerHubPage() {
  await requireActor("ADMIN");
  await connectDB();

  const events = await Event.find().sort({ startDate: -1 }).select("_id name status").limit(5).lean();
  const activeEvent = events[0] ?? null;

  let hubMatches: TimerHubMatch[] = [];

  if (activeEvent) {
    const rawMatches = await Match.find({
      eventId: activeEvent._id,
      competitorARegistrationId: { $ne: null },
      competitorBRegistrationId: { $ne: null },
      status: { $in: ["LIVE", "SCHEDULED", "DELAYED", "COMPLETED"] },
    })
      .sort({ status: 1, mat: 1, round: 1, order: 1 })
      .limit(250)
      .select(
        "_id eventId divisionId mat round order status scoreA scoreB competitorARegistrationId competitorBRegistrationId winnerRegistrationId resultMethod"
      )
      .lean();

    const divisionIds = [...new Set(rawMatches.map((m) => String(m.divisionId)))];
    const regIds = [
      ...new Set(
        rawMatches
          .flatMap((m) => [m.competitorARegistrationId, m.competitorBRegistrationId])
          .filter(Boolean)
          .map(String)
      ),
    ];

    const [divisions, regs] = await Promise.all([
      Division.find({ _id: { $in: divisionIds } }).select("_id name").lean(),
      Registration.find({ _id: { $in: regIds } }).select("_id userId").lean(),
    ]);

    const profiles = await FighterProfile.find({ userId: { $in: regs.map((r) => r.userId) } })
      .select("userId displayName")
      .lean();

    const divById = new Map(divisions.map((d) => [String(d._id), d.name]));
    const nameByUser = new Map(profiles.map((p) => [String(p.userId), p.displayName]));
    const nameByReg = new Map(regs.map((r) => [String(r._id), nameByUser.get(String(r.userId)) ?? "Fighter"]));

    // Prioritize LIVE > SCHEDULED > DELAYED > COMPLETED
    const statusRank: Record<string, number> = { LIVE: 0, SCHEDULED: 1, DELAYED: 2, COMPLETED: 3 };
    rawMatches.sort((a, b) => {
      const sDiff = (statusRank[a.status] ?? 9) - (statusRank[b.status] ?? 9);
      if (sDiff !== 0) return sDiff;
      const matDiff = (a.mat || "99").localeCompare(b.mat || "99", undefined, { numeric: true });
      if (matDiff !== 0) return matDiff;
      if (a.round !== b.round) return a.round - b.round;
      return a.order - b.order;
    });

    hubMatches = rawMatches.map((m) => {
      const aId = String(m.competitorARegistrationId);
      const bId = String(m.competitorBRegistrationId);
      const wId = m.winnerRegistrationId ? String(m.winnerRegistrationId) : null;
      return {
        id: String(m._id),
        eventId: String(m.eventId),
        eventName: activeEvent.name,
        divisionName: divById.get(String(m.divisionId)) ?? "",
        mat: m.mat || "",
        round: m.round,
        order: m.order,
        status: m.status,
        scoreA: m.scoreA ?? 0,
        scoreB: m.scoreB ?? 0,
        competitorAName: nameByReg.get(aId) ?? "Corner Red",
        competitorBName: nameByReg.get(bId) ?? "Corner Blue",
        winnerName: wId ? nameByReg.get(wId) ?? null : null,
        resultMethod: m.resultMethod ?? "",
      };
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live Match Timer & Scoreboard"
        description="Pick your Mat and click any bout to launch the full-screen Red vs Blue TV timer. Scores added on the Judge Panel sync live automatically."
        action={
          <Link
            href="/admin/timer/demo"
            className="inline-flex min-h-11 items-center gap-2 border-2 border-black bg-brand-red px-4 py-2 text-xs font-black uppercase tracking-wider text-white shadow-[4px_4px_0_0_#000] transition-transform hover:-translate-y-0.5"
          >
            <Tv className="size-4" />
            <span>Launch Demo Preview</span>
            <Play className="size-3.5" />
          </Link>
        }
      />

      <TimerMatchPicker matches={hubMatches} />
    </div>
  );
}
