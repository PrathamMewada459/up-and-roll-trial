import type { ScoringRulesConfig } from "@/server/services/tournamentRules";

export type TimerMoveOption = {
  code: string;
  label: string;
  points: number;
};

export type TimerTimelineEntry = {
  id: string;
  type: string;
  side: "A" | "B" | "";
  value: number;
  label: string;
  sequence: number;
  createdAt: string | null;
  reversedByEventId: string | null;
};

export type TimerFighterInfo = {
  registrationId: string | null;
  displayName: string;
  academy: string;
  beltRank: string;
  weightDivision: string;
};

export type TimerScoreboardSnapshot = {
  matchId: string;
  eventId: string;
  eventName: string;
  divisionName: string;
  mat: string;
  round: number;
  order: number;
  status: string;
  scoreA: number;
  scoreB: number;
  penaltiesA: number;
  penaltiesB: number;
  scoreVersion: number;
  winnerRegistrationId: string | null;
  resultMethod: string;
  finalizedAt: string | null;
  fighterA: TimerFighterInfo;
  fighterB: TimerFighterInfo;
  rules: ScoringRulesConfig;
  rulesReady: boolean;
  timeline: TimerTimelineEntry[];
  nextMatchId: string | null;
  nextMatchLabel: string | null;
};

export const DEFAULT_DEMO_MOVES: TimerMoveOption[] = [
  { code: "TAKEDOWN", label: "Takedown", points: 2 },
  { code: "KNEE_ON_BELLY", label: "Knee on Belly", points: 2 },
  { code: "SWEEP", label: "Sweep", points: 2 },
  { code: "GUARD_PASS", label: "Guard Pass", points: 3 },
  { code: "MOUNT", label: "Mount", points: 4 },
  { code: "BACK_TAKE", label: "Back Take", points: 4 },
];

export const DEFAULT_DEMO_RULES: ScoringRulesConfig = {
  configured: true,
  winByHighestScore: true,
  allowTies: false,
  points: DEFAULT_DEMO_MOVES,
  penalties: [
    { code: "STALLING", label: "Stalling", pointsAgainst: 1 },
    { code: "FOUL", label: "Foul", pointsAgainst: 1 },
  ],
  outcomes: [
    { code: "SUBMISSION", label: "Submission", requiresExplicitWinner: true },
    { code: "WITHDRAWAL", label: "Opponent Withdrawal", requiresExplicitWinner: true },
    { code: "POINTS", label: "Points", requiresExplicitWinner: false },
    { code: "REFEREE_DECISION", label: "Referee Decision", requiresExplicitWinner: true },
  ],
};

export function buildDemoScoreboardSnapshot(): TimerScoreboardSnapshot {
  return {
    matchId: "demo",
    eventId: "demo",
    eventName: "Up 'n Roll Live Timer Preview",
    divisionName: "Demo Bout · No-Gi Open",
    mat: "1",
    round: 0,
    order: 0,
    status: "LIVE",
    scoreA: 0,
    scoreB: 0,
    penaltiesA: 0,
    penaltiesB: 0,
    scoreVersion: 1,
    winnerRegistrationId: null,
    resultMethod: "",
    finalizedAt: null,
    fighterA: {
      registrationId: "demo-red",
      displayName: "Suketu Bhuva",
      academy: "Up 'n Roll HQ",
      beltRank: "INTERMEDIATE",
      weightDivision: "65-75 kg",
    },
    fighterB: {
      registrationId: "demo-blue",
      displayName: "Deep Goradiya",
      academy: "Team Grappling",
      beltRank: "INTERMEDIATE",
      weightDivision: "65-75 kg",
    },
    rules: DEFAULT_DEMO_RULES,
    rulesReady: true,
    timeline: [],
    nextMatchId: null,
    nextMatchLabel: null,
  };
}
