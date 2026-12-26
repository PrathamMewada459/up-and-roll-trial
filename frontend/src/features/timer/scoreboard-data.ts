import "server-only";
import { connectDB } from "@/server/db/connect";
import { getMatchScoringState } from "@/server/services/scoringService";
import { Match } from "@/server/models/Match";
import { Division } from "@/server/models/Division";
import { Registration } from "@/server/models/Registration";
import { FighterProfile } from "@/server/models/FighterProfile";
import type { TimerFighterInfo, TimerScoreboardSnapshot } from "./types";

function toFighterInfo(
  registrationId: string | null,
  profile: {
    displayName?: string;
    academy?: string;
    gym?: string;
    beltRank?: string;
    weightDivision?: string;
  } | null,
  fallbackName: string
): TimerFighterInfo {
  return {
    registrationId,
    displayName: profile?.displayName?.trim() || fallbackName,
    academy: profile?.academy?.trim() || profile?.gym?.trim() || "Independent",
    beltRank: profile?.beltRank?.trim() || "",
    weightDivision: profile?.weightDivision?.trim() || "",
  };
}

export async function loadTimerScoreboardSnapshot(matchId: string): Promise<TimerScoreboardSnapshot> {
  const state = await getMatchScoringState(matchId);
  const match = state.match;

  await connectDB();

  const regIds = [match.competitorARegistrationId, match.competitorBRegistrationId]
    .filter(Boolean)
    .map(String);

  const [division, regs, nextCandidates] = await Promise.all([
    Division.findById(match.divisionId).select("name").lean(),
    Registration.find({ _id: { $in: regIds } }).select("userId").lean(),
    Match.find({
      eventId: match.eventId,
      _id: { $ne: match._id },
      ...(match.mat ? { mat: match.mat } : {}),
      status: { $in: ["LIVE", "SCHEDULED", "DELAYED"] },
      competitorARegistrationId: { $ne: null },
      competitorBRegistrationId: { $ne: null },
    })
      .sort({ round: 1, order: 1 })
      .limit(1)
      .select("_id competitorARegistrationId competitorBRegistrationId")
      .lean(),
  ]);

  const nextMatch = nextCandidates[0] ?? null;
  const nextRegIds = nextMatch
    ? [nextMatch.competitorARegistrationId, nextMatch.competitorBRegistrationId].filter(Boolean).map(String)
    : [];

  const allRegs =
    nextRegIds.length > 0
      ? [...regs, ...(await Registration.find({ _id: { $in: nextRegIds } }).select("userId").lean())]
      : regs;

  const profiles = await FighterProfile.find({ userId: { $in: allRegs.map((r) => r.userId) } })
    .select("userId displayName academy gym beltRank weightDivision")
    .lean();

  const profileByUser = new Map(profiles.map((p) => [String(p.userId), p]));
  const profileByReg = new Map(allRegs.map((r) => [String(r._id), profileByUser.get(String(r.userId)) ?? null]));

  const regAId = match.competitorARegistrationId ? String(match.competitorARegistrationId) : null;
  const regBId = match.competitorBRegistrationId ? String(match.competitorBRegistrationId) : null;

  let nextMatchLabel: string | null = null;
  if (nextMatch) {
    const nextA = profileByReg.get(String(nextMatch.competitorARegistrationId))?.displayName?.trim() || "Red";
    const nextB = profileByReg.get(String(nextMatch.competitorBRegistrationId))?.displayName?.trim() || "Blue";
    nextMatchLabel = `${nextA} vs ${nextB}`;
  }

  return {
    matchId: String(match._id),
    eventId: String(match.eventId),
    eventName: state.event?.name ?? "Up 'n Roll",
    divisionName: division?.name ?? "",
    mat: match.mat || "",
    round: match.round,
    order: match.order,
    status: match.status,
    scoreA: match.scoreA ?? 0,
    scoreB: match.scoreB ?? 0,
    penaltiesA: match.penaltiesA ?? 0,
    penaltiesB: match.penaltiesB ?? 0,
    scoreVersion: match.scoreVersion ?? 0,
    winnerRegistrationId: match.winnerRegistrationId ? String(match.winnerRegistrationId) : null,
    resultMethod: match.resultMethod ?? "",
    finalizedAt: match.finalizedAt ? new Date(match.finalizedAt).toISOString() : null,
    fighterA: toFighterInfo(regAId, regAId ? profileByReg.get(regAId) ?? null : null, "Corner Red"),
    fighterB: toFighterInfo(regBId, regBId ? profileByReg.get(regBId) ?? null : null, "Corner Blue"),
    rules: state.rules,
    rulesReady: state.rulesReady,
    timeline: state.timeline.map((e) => ({
      id: e.id,
      type: e.type,
      side: e.side === "A" || e.side === "B" ? e.side : "",
      value: e.value,
      label: e.label,
      sequence: e.sequence,
      createdAt: e.createdAt ? new Date(e.createdAt).toISOString() : null,
      reversedByEventId: e.reversedByEventId,
    })),
    nextMatchId: nextMatch ? String(nextMatch._id) : null,
    nextMatchLabel,
  };
}
