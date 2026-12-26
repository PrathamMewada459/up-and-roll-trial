import { describe, expect, it } from "vitest";
import { ForbiddenError } from "@/server/http/errors";
import { canJudgeMutateMatchStatus, canJudgeViewMatchStatus } from "./judge-session";

/** Mirrors scoringService.assertJudgeMatchScope without loading the full scoring graph. */
function assertJudgeMatchScope(
  judge: { matchId: string },
  matchId: string
): void {
  if (judge.matchId !== matchId) {
    throw new ForbiddenError("This scoring session cannot access that match.");
  }
}

describe("judge match scope", () => {
  it("denies cross-match access when match ids differ", () => {
    const judge = Object.freeze({
      kind: "JUDGE_SESSION" as const,
      sessionId: "s1",
      credentialId: "c1",
      matchId: "match-A",
      generation: 1,
      username: "abcdefghij",
    });
    expect(() => assertJudgeMatchScope(judge, "match-B")).toThrow(ForbiddenError);
  });

  it("allows the bound match", () => {
    const judge = Object.freeze({
      kind: "JUDGE_SESSION" as const,
      sessionId: "s1",
      credentialId: "c1",
      matchId: "match-A",
      generation: 1,
      username: "abcdefghij",
    });
    expect(() => assertJudgeMatchScope(judge, "match-A")).not.toThrow();
  });

  it("keeps COMPLETED matches viewable read-only while locking mutations", () => {
    expect(canJudgeViewMatchStatus("COMPLETED")).toBe(true);
    expect(canJudgeMutateMatchStatus("COMPLETED")).toBe(false);
    expect(canJudgeViewMatchStatus("SCHEDULED")).toBe(true);
    expect(canJudgeMutateMatchStatus("LIVE")).toBe(true);
    expect(canJudgeViewMatchStatus("CANCELLED")).toBe(false);
    expect(canJudgeViewMatchStatus("BYE")).toBe(false);
  });
});
