export type Clock = { lengthSec: number; leftMs: number; endsAt: number | null };

export const MIN_LENGTH_SEC = 1;
export const MAX_LENGTH_SEC = 3600;
export const DEFAULT_LENGTH_SEC = 360;

/** Parses manual minutes & seconds strings into validated total seconds (1..3600), or null if invalid. */
export function parseManualTime(minutesText: string, secondsText: string): number | null {
  const mTrim = minutesText.trim();
  const sTrim = secondsText.trim();
  if (!/^\d+$/.test(mTrim) || !/^\d+$/.test(sTrim)) return null;
  const mins = Number(mTrim);
  const secs = Number(sTrim);
  if (!Number.isInteger(mins) || !Number.isInteger(secs) || mins < 0 || mins > 60 || secs < 0 || secs > 59) {
    return null;
  }
  const total = mins * 60 + secs;
  if (total < MIN_LENGTH_SEC || total > MAX_LENGTH_SEC) return null;
  return total;
}

export const currentTime = () => Date.now();

export function clockOfLength(seconds: number): Clock {
  const lengthSec = Math.min(MAX_LENGTH_SEC, Math.max(MIN_LENGTH_SEC, Math.round(seconds)));
  return { lengthSec, leftMs: lengthSec * 1000, endsAt: null };
}

export function remainingMs(clock: Clock, now: number): number {
  if (clock.endsAt === null) return clock.leftMs;
  return Math.min(clock.lengthSec * 1000, Math.max(0, clock.endsAt - now));
}

export function startClock(clock: Clock, now: number): Clock {
  if (clock.endsAt !== null || clock.leftMs === 0) return clock;
  return { ...clock, endsAt: now + clock.leftMs };
}

export function pauseClock(clock: Clock, now: number): Clock {
  return { ...clock, leftMs: remainingMs(clock, now), endsAt: null };
}

export function formatClock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Clean restrained milestone cues: 30s warning, 10s warning, and final 3-2-1 countdown only (no repetitive ting spam). */
export function tingsForSecond(second: number): 0 | 1 | 2 {
  if (second === 30 || second === 10 || second === 3 || second === 2 || second === 1) return 1;
  return 0;
}

/** Restores a saved clock, ignoring anything malformed. */
export function parseClock(value: unknown): Clock {
  const c = value as Partial<Clock> | null | undefined;
  if (!c || !Number.isFinite(c.lengthSec) || !Number.isFinite(c.leftMs)) return clockOfLength(DEFAULT_LENGTH_SEC);
  const { lengthSec } = clockOfLength(c.lengthSec!);
  return {
    lengthSec,
    leftMs: Math.min(lengthSec * 1000, Math.max(0, c.leftMs!)),
    endsAt: Number.isFinite(c.endsAt) ? c.endsAt! : null,
  };
}
