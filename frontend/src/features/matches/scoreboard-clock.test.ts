import { describe, expect, it } from "vitest";
import { clockOfLength, formatClock, parseClock, pauseClock, remainingMs, startClock, tingsForSecond } from "./scoreboard-clock";

describe("scoreboard clock", () => {
  it("counts down, pauses and resumes from the same point", () => {
    const running = startClock(clockOfLength(360), 1_000);
    expect(remainingMs(running, 11_000)).toBe(350_000);
    const paused = pauseClock(running, 11_000);
    expect(remainingMs(paused, 999_000)).toBe(350_000);
    expect(remainingMs(startClock(paused, 50_000), 51_000)).toBe(349_000);
  });

  it("stops at zero and does not restart until reset", () => {
    const done = pauseClock(startClock(clockOfLength(10), 0), 60_000);
    expect(done.leftMs).toBe(0);
    expect(startClock(done, 70_000)).toBe(done);
  });

  it("keeps the length between 10 seconds and 60 minutes", () => {
    expect(clockOfLength(0).lengthSec).toBe(10);
    expect(clockOfLength(99_999).lengthSec).toBe(3600);
  });

  it("tings through the last 30 seconds and doubles for the last 10", () => {
    expect([31, 30, 11, 10, 1, 0].map(tingsForSecond)).toEqual([0, 1, 1, 2, 2, 0]);
  });

  it("falls back to a full clock when saved data is unusable", () => {
    expect(parseClock(null)).toEqual(clockOfLength(360));
    expect(parseClock({ lengthSec: "x" })).toEqual(clockOfLength(360));
    expect(parseClock({ lengthSec: 120, leftMs: 9e9, endsAt: null }).leftMs).toBe(120_000);
  });

  it("formats minutes and seconds", () => {
    expect([360, 65, 9].map(formatClock)).toEqual(["6:00", "1:05", "0:09"]);
  });
});
