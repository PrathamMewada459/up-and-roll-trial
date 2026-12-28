import { describe, expect, it } from "vitest";
import {
  clockOfLength,
  DEFAULT_LENGTH_SEC,
  formatClock,
  MAX_LENGTH_SEC,
  MIN_LENGTH_SEC,
  parseClock,
  parseManualTime,
  pauseClock,
  remainingMs,
  startClock,
  tingsForSecond,
} from "./scoreboard-clock";

describe("scoreboard clock", () => {
  it("clamps match length to valid bounds", () => {
    expect(clockOfLength(0).lengthSec).toBe(MIN_LENGTH_SEC);
    expect(clockOfLength(99999).lengthSec).toBe(MAX_LENGTH_SEC);
    expect(clockOfLength(300).leftMs).toBe(300_000);
  });

  it("validates direct manual minutes and seconds keyboard input", () => {
    expect(parseManualTime("6", "00")).toBe(360);
    expect(parseManualTime("0", "01")).toBe(1);
    expect(parseManualTime("60", "00")).toBe(3600);
    expect(parseManualTime("3", "45")).toBe(225);
    expect(parseManualTime("0", "00")).toBeNull();
    expect(parseManualTime("60", "01")).toBeNull();
    expect(parseManualTime("5", "60")).toBeNull();
    expect(parseManualTime("abc", "00")).toBeNull();
    expect(parseManualTime("-1", "00")).toBeNull();
  });

  it("counts down accurately when started and preserves remaining ms on pause", () => {
    const base = clockOfLength(120);
    const started = startClock(base, 1000);
    expect(remainingMs(started, 26_000)).toBe(95_000);
    const paused = pauseClock(started, 26_000);
    expect(paused.endsAt).toBeNull();
    expect(paused.leftMs).toBe(95_000);
    expect(remainingMs(paused, 999_000)).toBe(95_000);
  });

  it("formats minutes and seconds cleanly", () => {
    expect(formatClock(360)).toBe("6:00");
    expect(formatClock(65)).toBe("1:05");
    expect(formatClock(0)).toBe("0:00");
  });

  it("emits clean milestone cues only at 30s, 10s, and 3-2-1 without repetitive ting spam", () => {
    expect(tingsForSecond(31)).toBe(0);
    expect(tingsForSecond(30)).toBe(1);
    expect(tingsForSecond(29)).toBe(0);
    expect(tingsForSecond(15)).toBe(0);
    expect(tingsForSecond(11)).toBe(0);
    expect(tingsForSecond(10)).toBe(1);
    expect(tingsForSecond(9)).toBe(0);
    expect(tingsForSecond(4)).toBe(0);
    expect(tingsForSecond(3)).toBe(1);
    expect(tingsForSecond(2)).toBe(1);
    expect(tingsForSecond(1)).toBe(1);
    expect(tingsForSecond(0)).toBe(0);
  });

  it("falls back safely on malformed saved clocks", () => {
    expect(parseClock(null).lengthSec).toBe(DEFAULT_LENGTH_SEC);
    expect(parseClock({ lengthSec: "bad" }).lengthSec).toBe(DEFAULT_LENGTH_SEC);
  });
});
