"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Crown,
  Flag,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Undo2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  adminTimerFinalizeAction,
  adminTimerScoreAction,
  adminTimerUndoAction,
} from "./actions";
import {
  DEFAULT_DEMO_MOVES,
  type TimerMoveOption,
  type TimerScoreboardSnapshot,
  type TimerTimelineEntry,
} from "./types";

type LiveTimerBoardProps = {
  initialSnapshot: TimerScoreboardSnapshot;
  isDemo?: boolean;
};

type BubbleSpec = {
  id: number;
  side: "left" | "right";
  offsetPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  swayPx: number;
};

/** Deterministic fast-rising bubbles on both left and right edges (18 per side = 36 total). */
const CELEBRATION_BUBBLES: BubbleSpec[] = Array.from({ length: 36 }, (_, idx) => {
  const side: "left" | "right" = idx % 2 === 0 ? "left" : "right";
  const lane = Math.floor(idx / 2); // 0..17
  const offsetPct = 2 + ((lane * 11) % 34); // clustered along left & right flanks (2%..36%)
  const sizePx = 18 + ((idx * 17) % 44); // 18px..61px
  const durationSec = 1.9 + ((idx * 7) % 15) * 0.14; // fast: 1.9s .. 3.86s
  const delaySec = -(((idx * 13) % 24) * 0.16); // staggered immediately on screen
  const swayPx = (idx % 2 === 0 ? 1 : -1) * (10 + ((idx * 9) % 22));
  return { id: idx, side, offsetPct, sizePx, durationSec, delaySec, swayPx };
});

const DURATION_PRESETS = [
  { label: "5:00", seconds: 300 },
  { label: "6:00", seconds: 360 },
  { label: "7:00", seconds: 420 },
] as const;

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function moveTotalsForSide(
  timeline: TimerTimelineEntry[],
  side: "A" | "B",
  moves: TimerMoveOption[]
): Map<string, { count: number; totalPoints: number }> {
  const map = new Map<string, { count: number; totalPoints: number }>();
  for (const m of moves) {
    map.set(m.code, { count: 0, totalPoints: 0 });
  }
  for (const ev of timeline) {
    if (ev.reversedByEventId || ev.type !== "POINT" || ev.side !== side) continue;
    const matched = moves.find(
      (m) => m.label.toLowerCase() === ev.label.toLowerCase() || m.code.toLowerCase() === ev.label.toLowerCase()
    );
    if (!matched) continue;
    const prev = map.get(matched.code) ?? { count: 0, totalPoints: 0 };
    map.set(matched.code, {
      count: prev.count + 1,
      totalPoints: prev.totalPoints + ev.value,
    });
  }
  return map;
}

function recentPointsForSide(timeline: TimerTimelineEntry[], side: "A" | "B"): TimerTimelineEntry[] {
  return timeline
    .filter((ev) => !ev.reversedByEventId && ev.side === side && (ev.type === "POINT" || ev.type === "PENALTY"))
    .slice(-5);
}

export function LiveTimerBoard({ initialSnapshot, isDemo = false }: LiveTimerBoardProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [snapshot, setSnapshot] = useState<TimerScoreboardSnapshot>(initialSnapshot);
  const [durationSeconds, setDurationSeconds] = useState<number>(360); // 6:00 default
  const [remainingSeconds, setRemainingSeconds] = useState<number>(360);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [syncOk, setSyncOk] = useState<boolean>(true);
  const [surrenderConfirmSide, setSurrenderConfirmSide] = useState<"A" | "B" | null>(null);
  const [dismissedWinnerModal, setDismissedWinnerModal] = useState<boolean>(false);

  const versionRef = useRef(snapshot.scoreVersion);
  useEffect(() => {
    versionRef.current = snapshot.scoreVersion;
  }, [snapshot.scoreVersion]);

  const isCompleted = snapshot.status === "COMPLETED";

  const moves: TimerMoveOption[] = useMemo(() => {
    if (snapshot.rules.points.length > 0) return snapshot.rules.points;
    return DEFAULT_DEMO_MOVES;
  }, [snapshot.rules.points]);

  // Countdown tick while running (auto-stops when match completes or clock hits 0).
  useEffect(() => {
    if (!isRunning || isCompleted) return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, isCompleted]);

  // Live poll backend every 1.5s so Judge Panel points & submissions appear immediately on TV!
  const refreshFromServer = useCallback(async () => {
    if (isDemo) return;
    try {
      const res = await fetch(`/api/v1/admin/matches/${snapshot.matchId}/scoreboard`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setSyncOk(false);
        return;
      }
      const json = (await res.json()) as { success?: boolean; data?: TimerScoreboardSnapshot };
      if (json.success && json.data) {
        setSnapshot((prev) => {
          // If match just transitioned to COMPLETED from Judge Panel, ensure celebration pops up and clock pauses.
          if (prev.status !== "COMPLETED" && json.data!.status === "COMPLETED") {
            setIsRunning(false);
            setDismissedWinnerModal(false);
          }
          return json.data!;
        });
        setSyncOk(true);
      }
    } catch {
      setSyncOk(false);
    }
  }, [isDemo, snapshot.matchId]);

  useEffect(() => {
    if (isDemo) return;
    const id = window.setInterval(() => {
      void refreshFromServer();
    }, 1500);
    return () => window.clearInterval(id);
  }, [isDemo, refreshFromServer]);

  // Track browser fullscreen state.
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if browser blocks fullscreen.
    }
  };

  const applyPreset = (secs: number) => {
    setIsRunning(false);
    setDurationSeconds(secs);
    setRemainingSeconds(secs);
  };

  const nudgeClock = (deltaSec: number) => {
    setRemainingSeconds((prev) => Math.max(0, Math.min(3600, prev + deltaSec)));
  };

  // Add points either locally (Demo) or via real Admin scoring service (Live).
  const handleAddMovePoint = async (side: "A" | "B", move: TimerMoveOption) => {
    if (busy || isCompleted) return;
    setError(null);

    if (isDemo) {
      setSnapshot((prev) => {
        const nextSeq = prev.timeline.length + 1;
        const entry: TimerTimelineEntry = {
          id: `demo-${nextSeq}`,
          type: "POINT",
          side,
          value: move.points,
          label: move.label,
          sequence: nextSeq,
          createdAt: new Date().toISOString(),
          reversedByEventId: null,
        };
        return {
          ...prev,
          scoreA: side === "A" ? prev.scoreA + move.points : prev.scoreA,
          scoreB: side === "B" ? prev.scoreB + move.points : prev.scoreB,
          scoreVersion: prev.scoreVersion + 1,
          timeline: [...prev.timeline, entry],
        };
      });
      return;
    }

    setBusy(true);
    try {
      const res = await adminTimerScoreAction({
        matchId: snapshot.matchId,
        side,
        code: move.code,
        kind: "POINT",
        idempotencyKey: crypto.randomUUID(),
        expectedVersion: versionRef.current,
      });
      if (res.error) setError(res.error);
      else await refreshFromServer();
    } finally {
      setBusy(false);
    }
  };

  const handleUndo = async () => {
    const lastReversible = [...snapshot.timeline]
      .reverse()
      .find((e) => !e.reversedByEventId && e.type !== "UNDO" && e.type !== "FINALIZE");
    if (!lastReversible || busy || isCompleted) return;
    setError(null);

    if (isDemo) {
      setSnapshot((prev) => {
        const undoId = `undo-${prev.timeline.length + 1}`;
        return {
          ...prev,
          scoreA: lastReversible.side === "A" ? Math.max(0, prev.scoreA - lastReversible.value) : prev.scoreA,
          scoreB: lastReversible.side === "B" ? Math.max(0, prev.scoreB - lastReversible.value) : prev.scoreB,
          timeline: prev.timeline.map((ev) =>
            ev.id === lastReversible.id ? { ...ev, reversedByEventId: undoId } : ev
          ),
        };
      });
      return;
    }

    setBusy(true);
    try {
      const res = await adminTimerUndoAction({
        matchId: snapshot.matchId,
        eventId: lastReversible.id,
        idempotencyKey: crypto.randomUUID(),
        expectedVersion: versionRef.current,
      });
      if (res.error) setError(res.error);
      else await refreshFromServer();
    } finally {
      setBusy(false);
    }
  };

  /**
   * When `surrenderingSide` taps out / surrenders, the OPPOSITE side wins by Submission / Surrender!
   */
  const handleConfirmSurrender = async (surrenderingSide: "A" | "B") => {
    const winnerSide: "A" | "B" = surrenderingSide === "A" ? "B" : "A";
    const winnerRegId = winnerSide === "A" ? snapshot.fighterA.registrationId : snapshot.fighterB.registrationId;
    setSurrenderConfirmSide(null);
    setError(null);
    setIsRunning(false);

    if (isDemo) {
      setDismissedWinnerModal(false);
      setSnapshot((prev) => ({
        ...prev,
        status: "COMPLETED",
        winnerRegistrationId: winnerRegId,
        resultMethod: "Submission / Surrender",
        finalizedAt: new Date().toISOString(),
      }));
      return;
    }

    // Prefer SUBMISSION or WITHDRAWAL code configured on the event
    const subOutcome =
      snapshot.rules.outcomes.find((o) => o.code === "SUBMISSION") ??
      snapshot.rules.outcomes.find((o) => o.code === "WITHDRAWAL") ??
      snapshot.rules.outcomes[0];
    if (!subOutcome) {
      setError("No submission/surrender outcome is configured for this event.");
      return;
    }

    setBusy(true);
    try {
      const res = await adminTimerFinalizeAction({
        matchId: snapshot.matchId,
        outcomeCode: subOutcome.code,
        winnerRegistrationId: winnerRegId,
        idempotencyKey: crypto.randomUUID(),
        expectedVersion: versionRef.current,
      });
      if (res.error) {
        setError(res.error);
      } else {
        setDismissedWinnerModal(false);
        await refreshFromServer();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEndByPoints = async () => {
    if (busy || isCompleted) return;
    if (snapshot.scoreA === snapshot.scoreB) {
      setError("Scores are currently tied — award a winning point or use Surrender / Judge Panel decision.");
      return;
    }
    const winnerRegId =
      snapshot.scoreA > snapshot.scoreB
        ? snapshot.fighterA.registrationId
        : snapshot.fighterB.registrationId;
    setError(null);
    setIsRunning(false);

    if (isDemo) {
      setDismissedWinnerModal(false);
      setSnapshot((prev) => ({
        ...prev,
        status: "COMPLETED",
        winnerRegistrationId: winnerRegId,
        resultMethod: "Points",
        finalizedAt: new Date().toISOString(),
      }));
      return;
    }

    const ptsOutcome = snapshot.rules.outcomes.find((o) => o.code === "POINTS");
    if (!ptsOutcome) {
      setError("Points outcome is not configured on this event.");
      return;
    }

    setBusy(true);
    try {
      const res = await adminTimerFinalizeAction({
        matchId: snapshot.matchId,
        outcomeCode: ptsOutcome.code,
        winnerRegistrationId: winnerRegId,
        idempotencyKey: crypto.randomUUID(),
        expectedVersion: versionRef.current,
      });
      if (res.error) {
        setError(res.error);
      } else {
        setDismissedWinnerModal(false);
        await refreshFromServer();
      }
    } finally {
      setBusy(false);
    }
  };

  const resetDemo = () => {
    setIsRunning(false);
    setRemainingSeconds(durationSeconds);
    setDismissedWinnerModal(false);
    setSurrenderConfirmSide(null);
    setError(null);
    setSnapshot(initialSnapshot);
  };

  const redMoves = useMemo(() => moveTotalsForSide(snapshot.timeline, "A", moves), [snapshot.timeline, moves]);
  const blueMoves = useMemo(() => moveTotalsForSide(snapshot.timeline, "B", moves), [snapshot.timeline, moves]);
  const redRecent = useMemo(() => recentPointsForSide(snapshot.timeline, "A"), [snapshot.timeline]);
  const blueRecent = useMemo(() => recentPointsForSide(snapshot.timeline, "B"), [snapshot.timeline]);

  const winnerSide: "A" | "B" | null =
    snapshot.winnerRegistrationId && snapshot.winnerRegistrationId === snapshot.fighterA.registrationId
      ? "A"
      : snapshot.winnerRegistrationId && snapshot.winnerRegistrationId === snapshot.fighterB.registrationId
        ? "B"
        : null;
  const winnerName =
    winnerSide === "A"
      ? snapshot.fighterA.displayName
      : winnerSide === "B"
        ? snapshot.fighterB.displayName
        : null;
  const winnerAcademy =
    winnerSide === "A"
      ? snapshot.fighterA.academy
      : winnerSide === "B"
        ? snapshot.fighterB.academy
        : "";

  const isFinalThreeMinutes = remainingSeconds > 0 && remainingSeconds <= 180;
  const isTimeUp = remainingSeconds === 0 && !isCompleted;
  const showWinnerOverlay = isCompleted && Boolean(winnerSide) && !dismissedWinnerModal;
  const hasReversibleEvent = snapshot.timeline.some(
    (e) => !e.reversedByEventId && e.type !== "UNDO" && e.type !== "FINALIZE"
  );

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-[#0c0d10] text-white selection:bg-brand-red selection:text-white"
    >
      {/* TOP BAR: Event/Mat Info | Giant Timer + Controls | Sync & Fullscreen */}
      <header className="shrink-0 border-b-[3px] border-white/15 bg-black px-3 py-2.5 sm:px-5 sm:py-3">
        <div className="mx-auto grid max-w-[1600px] grid-cols-1 items-center gap-3 lg:grid-cols-[1fr_auto_1fr]">
          {/* Left: Back + Mat & Division */}
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/timer"
              className="inline-flex h-9 items-center gap-1.5 border-2 border-white/30 bg-zinc-900 px-3 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:border-white hover:bg-zinc-800"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>Matches</span>
            </Link>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="border border-brand-red bg-brand-red px-2 py-0.5 text-[11px] font-black uppercase tracking-[0.18em] text-white">
                  {snapshot.mat ? `MAT ${snapshot.mat}` : "MAT TBD"}
                </span>
                {isDemo && (
                  <span className="border border-amber-400 bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-amber-300">
                    DEMO PREVIEW
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-xs text-white/70">
                {snapshot.divisionName || snapshot.eventName}
              </p>
            </div>
          </div>

          {/* Center: TIMER Header + Giant Digital Clock + Controls */}
          <div className="flex flex-col items-center">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-black uppercase tracking-[0.28em] text-white/60">
                TIMER
              </span>
              {isFinalThreeMinutes && !isCompleted && (
                <span className="animate-pulse rounded bg-amber-500 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-black">
                  Final 3 Min · Points Active
                </span>
              )}
              {isTimeUp && (
                <span className="animate-pulse rounded bg-brand-red px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                  Time Up
                </span>
              )}
              {isCompleted && (
                <span className="rounded bg-emerald-500 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-black">
                  Finalized
                </span>
              )}
            </div>

            <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
              {/* Giant Countdown Clock */}
              <div
                className={cn(
                  "border-[3px] px-5 py-1 text-display text-5xl font-black tracking-wider tabular-nums sm:text-6xl lg:text-7xl",
                  isTimeUp
                    ? "border-brand-red bg-brand-red/20 text-brand-red"
                    : isFinalThreeMinutes
                      ? "border-amber-400 bg-amber-500/15 text-amber-300"
                      : isRunning
                        ? "border-emerald-400 bg-emerald-500/10 text-white"
                        : "border-white/40 bg-zinc-950 text-white"
                )}
                aria-live="off"
              >
                {formatClock(remainingSeconds)}
              </div>

              {/* Start / Pause + Reset */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isCompleted || remainingSeconds === 0}
                    onClick={() => setIsRunning((r) => !r)}
                    className={cn(
                      "inline-flex h-10 cursor-pointer items-center gap-1.5 border-2 px-4 text-xs font-black uppercase tracking-wider transition-transform active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40",
                      isRunning
                        ? "border-amber-400 bg-amber-400 text-black hover:bg-amber-300"
                        : "border-emerald-400 bg-emerald-500 text-black hover:bg-emerald-400"
                    )}
                  >
                    {isRunning ? <Pause className="size-4" /> : <Play className="size-4" />}
                    <span>{isRunning ? "Pause" : "Start"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsRunning(false);
                      setRemainingSeconds(durationSeconds);
                    }}
                    title="Reset timer"
                    className="inline-flex h-10 cursor-pointer items-center gap-1 border-2 border-white/30 bg-zinc-900 px-3 text-xs font-bold uppercase tracking-wider text-white hover:border-white hover:bg-zinc-800"
                  >
                    <RotateCcw className="size-3.5" />
                    <span className="hidden sm:inline">Reset</span>
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  {DURATION_PRESETS.map((p) => (
                    <button
                      key={p.seconds}
                      type="button"
                      onClick={() => applyPreset(p.seconds)}
                      className={cn(
                        "h-6 cursor-pointer border px-2 text-[10px] font-bold tabular-nums",
                        durationSeconds === p.seconds
                          ? "border-white bg-white/20 text-white"
                          : "border-white/20 bg-zinc-900 text-white/60 hover:text-white"
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => nudgeClock(-10)}
                    className="h-6 cursor-pointer border border-white/20 bg-zinc-900 px-1.5 text-[10px] font-bold text-white/70 hover:text-white"
                  >
                    -10s
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeClock(10)}
                    className="h-6 cursor-pointer border border-white/20 bg-zinc-900 px-1.5 text-[10px] font-bold text-white/70 hover:text-white"
                  >
                    +10s
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Live Sync Status + Undo + End Points + Fullscreen */}
          <div className="flex flex-wrap items-center justify-start gap-2 lg:justify-end">
            {!isDemo && (
              <span
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 border px-2.5 text-[11px] font-bold uppercase tracking-wider",
                  syncOk
                    ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                    : "border-amber-500/50 bg-amber-500/15 text-amber-300"
                )}
              >
                <span
                  className={cn(
                    "size-2 rounded-full",
                    syncOk ? "live-pulse bg-emerald-400" : "bg-amber-400"
                  )}
                />
                {syncOk ? "Live Judge Sync" : "Reconnecting…"}
              </span>
            )}

            {hasReversibleEvent && !isCompleted && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleUndo()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 border-2 border-white/30 bg-zinc-900 px-3 text-xs font-bold uppercase tracking-wider text-white hover:border-white hover:bg-zinc-800 disabled:opacity-40"
              >
                <Undo2 className="size-3.5" />
                <span>Undo</span>
              </button>
            )}

            {!isCompleted && (
              <button
                type="button"
                disabled={busy || snapshot.scoreA === snapshot.scoreB}
                onClick={() => void handleEndByPoints()}
                title={snapshot.scoreA === snapshot.scoreB ? "Scores are tied" : "Finalize winner by highest points"}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 border-2 border-amber-400 bg-amber-400/20 px-3 text-xs font-black uppercase tracking-wider text-amber-200 hover:bg-amber-400 hover:text-black disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Trophy className="size-3.5" />
                <span>End by Points</span>
              </button>
            )}

            {isCompleted && winnerSide && dismissedWinnerModal && (
              <button
                type="button"
                onClick={() => setDismissedWinnerModal(false)}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 border-2 border-amber-400 bg-amber-400 px-3 text-xs font-black uppercase tracking-wider text-black"
              >
                <Crown className="size-3.5" />
                <span>Show Winner</span>
              </button>
            )}

            {isDemo && (
              <button
                type="button"
                onClick={resetDemo}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 border-2 border-white/30 bg-zinc-900 px-3 text-xs font-bold uppercase tracking-wider text-white hover:border-white"
              >
                <RotateCcw className="size-3.5" />
                <span>Reset Demo</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 border-2 border-white/30 bg-zinc-900 px-3 text-xs font-bold uppercase tracking-wider text-white hover:border-white hover:bg-zinc-800"
              title="Toggle Fullscreen HDMI TV view"
            >
              {isFullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
              <span className="hidden sm:inline">{isFullscreen ? "Exit TV" : "TV Fullscreen"}</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mx-auto mt-2 flex max-w-3xl items-center justify-between gap-2 border border-brand-red bg-brand-red/20 px-3 py-1.5 text-xs font-medium text-red-200">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} aria-label="Dismiss error">
              <X className="size-3.5" />
            </button>
          </div>
        )}
      </header>

      {/* MAIN ARENA: Symmetric 4-column layout matching the hand-drawn sketch */}
      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col justify-center p-3 sm:p-5 lg:p-6">
        <div className="grid flex-1 grid-cols-1 items-stretch gap-4 lg:grid-cols-[220px_1fr_1fr_220px] xl:grid-cols-[250px_1fr_1fr_250px]">
          {/* COLUMN 1: RED CORNER MOVE SCORE BOXES ("scores inside this") */}
          <aside className="order-2 flex flex-col justify-center gap-2 lg:order-1">
            <p className="text-center text-[10px] font-black uppercase tracking-[0.22em] text-red-400">
              Red Points
            </p>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
              {moves.map((move) => {
                const stat = redMoves.get(move.code) ?? { count: 0, totalPoints: 0 };
                return (
                  <button
                    key={`red-${move.code}`}
                    type="button"
                    disabled={busy || isCompleted}
                    onClick={() => void handleAddMovePoint("A", move)}
                    className={cn(
                      "group flex cursor-pointer items-center justify-between gap-2 border-2 px-3 py-2.5 text-left transition-all active:scale-[0.98] disabled:cursor-default disabled:opacity-80",
                      stat.totalPoints > 0
                        ? "border-red-500 bg-red-950/75 text-white shadow-[3px_3px_0_0_#c8102e]"
                        : "border-white/25 bg-zinc-900/90 text-white/90 hover:border-red-500 hover:bg-red-950/40"
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold uppercase tracking-wider sm:text-sm">
                        {move.label}
                      </p>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-red-300/80">
                        +{move.points} pts{stat.count > 0 ? ` · ×${stat.count}` : ""}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center border-2 text-display text-xl font-black tabular-nums",
                        stat.totalPoints > 0
                          ? "border-white bg-brand-red text-white"
                          : "border-white/30 bg-black text-white/75 group-hover:border-red-400"
                      )}
                    >
                      {stat.totalPoints > 0 ? stat.totalPoints : move.points}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* COLUMN 2: RED CORNER MAIN SCORE CARD */}
          <section className="order-1 flex flex-col justify-between border-[3px] border-red-500/80 bg-gradient-to-b from-[#2a070d] to-[#120407] p-4 shadow-[8px_8px_0_0_#c8102e] sm:p-6 lg:order-2">
            {/* Fighter Name + Recent Point Chips (matching small boxes above Red) */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="border-2 border-red-400 bg-brand-red px-2.5 py-0.5 text-[11px] font-black uppercase tracking-[0.2em] text-white">
                  RED CORNER
                </span>
                <div className="flex min-h-7 flex-wrap items-center gap-1.5">
                  {redRecent.length === 0 ? (
                    <span className="text-[11px] font-medium text-white/35">No marks yet</span>
                  ) : (
                    redRecent.map((ev) => (
                      <span
                        key={ev.id}
                        title={ev.label}
                        className="inline-flex h-7 min-w-7 items-center justify-center border-2 border-red-300 bg-black px-1.5 font-mono text-xs font-black text-white"
                      >
                        {ev.value > 0 ? `+${ev.value}` : ev.value}
                      </span>
                    ))
                  )}
                </div>
              </div>

              <h1 className="text-display mt-3 truncate text-3xl font-black uppercase tracking-wide text-white sm:text-4xl xl:text-5xl">
                {snapshot.fighterA.displayName}
              </h1>
              <p className="mt-0.5 truncate text-xs font-semibold uppercase tracking-widest text-red-200/75 sm:text-sm">
                {snapshot.fighterA.academy}
              </p>
            </div>

            {/* HUGE RED SCORE BOX */}
            <div className="my-4 flex flex-1 flex-col items-center justify-center border-[4px] border-black bg-[#c8102e] px-4 py-6 shadow-[8px_8px_0_0_#000] sm:my-6 sm:py-10">
              <span className="text-xs font-black uppercase tracking-[0.28em] text-white/80">
                RED SCORE
              </span>
              <div
                className="text-display mt-1 text-[6.5rem] font-black leading-none text-white tabular-nums [text-shadow:5px_5px_0_rgba(0,0,0,0.45)] sm:text-[8.5rem] xl:text-[10.5rem]"
                aria-live="polite"
              >
                {snapshot.scoreA}
              </div>
              <div className="mt-3 flex items-center gap-3 text-xs font-bold uppercase tracking-widest text-white/90">
                <span className="border border-black/40 bg-black/30 px-2.5 py-0.5">
                  Penalties: {snapshot.penaltiesA}
                </span>
              </div>
            </div>

            {/* Bottom: TOTAL Bar + SURRENDER Button */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="flex items-center justify-between border-2 border-white/25 bg-black/80 px-4 py-3">
                <span className="text-xs font-black uppercase tracking-[0.2em] text-red-300">
                  Total
                </span>
                <span className="text-display text-3xl font-black tabular-nums text-white">
                  {snapshot.scoreA}
                </span>
              </div>

              <button
                type="button"
                disabled={busy || isCompleted}
                onClick={() => setSurrenderConfirmSide("A")}
                className="inline-flex cursor-pointer items-center justify-center gap-2 border-2 border-red-400 bg-zinc-950 px-4 py-3 text-xs font-black uppercase tracking-[0.18em] text-red-300 transition-colors hover:bg-brand-red hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Flag className="size-4" aria-hidden="true" />
                <span>Surrender</span>
              </button>
            </div>
          </section>

          {/* COLUMN 3: BLUE CORNER MAIN SCORE CARD */}
          <section className="order-3 flex flex-col justify-between border-[3px] border-blue-500/80 bg-gradient-to-b from-[#07152e] to-[#040a17] p-4 shadow-[8px_8px_0_0_#1d4ed8] sm:p-6 lg:order-3">
            {/* Fighter Name + Recent Point Chips */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-h-7 flex-wrap items-center gap-1.5">
                  {blueRecent.length === 0 ? (
                    <span className="text-[11px] font-medium text-white/35">No marks yet</span>
                  ) : (
                    blueRecent.map((ev) => (
                      <span
                        key={ev.id}
                        title={ev.label}
                        className="inline-flex h-7 min-w-7 items-center justify-center border-2 border-blue-300 bg-black px-1.5 font-mono text-xs font-black text-white"
                      >
                        {ev.value > 0 ? `+${ev.value}` : ev.value}
                      </span>
                    ))
                  )}
                </div>
                <span className="border-2 border-blue-400 bg-[#1d4ed8] px-2.5 py-0.5 text-[11px] font-black uppercase tracking-[0.2em] text-white">
                  BLUE CORNER
                </span>
              </div>

              <h1 className="text-display mt-3 truncate text-right text-3xl font-black uppercase tracking-wide text-white sm:text-4xl xl:text-5xl">
                {snapshot.fighterB.displayName}
              </h1>
              <p className="mt-0.5 truncate text-right text-xs font-semibold uppercase tracking-widest text-blue-200/75 sm:text-sm">
                {snapshot.fighterB.academy}
              </p>
            </div>

            {/* HUGE BLUE SCORE BOX */}
            <div className="my-4 flex flex-1 flex-col items-center justify-center border-[4px] border-black bg-[#1d4ed8] px-4 py-6 shadow-[8px_8px_0_0_#000] sm:my-6 sm:py-10">
              <span className="text-xs font-black uppercase tracking-[0.28em] text-white/80">
                BLUE SCORE
              </span>
              <div
                className="text-display mt-1 text-[6.5rem] font-black leading-none text-white tabular-nums [text-shadow:5px_5px_0_rgba(0,0,0,0.45)] sm:text-[8.5rem] xl:text-[10.5rem]"
                aria-live="polite"
              >
                {snapshot.scoreB}
              </div>
              <div className="mt-3 flex items-center gap-3 text-xs font-bold uppercase tracking-widest text-white/90">
                <span className="border border-black/40 bg-black/30 px-2.5 py-0.5">
                  Penalties: {snapshot.penaltiesB}
                </span>
              </div>
            </div>

            {/* Bottom: TOTAL Bar + SURRENDER Button */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="flex items-center justify-between border-2 border-white/25 bg-black/80 px-4 py-3">
                <span className="text-xs font-black uppercase tracking-[0.2em] text-blue-300">
                  Total
                </span>
                <span className="text-display text-3xl font-black tabular-nums text-white">
                  {snapshot.scoreB}
                </span>
              </div>

              <button
                type="button"
                disabled={busy || isCompleted}
                onClick={() => setSurrenderConfirmSide("B")}
                className="inline-flex cursor-pointer items-center justify-center gap-2 border-2 border-blue-400 bg-zinc-950 px-4 py-3 text-xs font-black uppercase tracking-[0.18em] text-blue-300 transition-colors hover:bg-[#1d4ed8] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Flag className="size-4" aria-hidden="true" />
                <span>Surrender</span>
              </button>
            </div>
          </section>

          {/* COLUMN 4: BLUE CORNER MOVE SCORE BOXES ("scores inside this") */}
          <aside className="order-4 flex flex-col justify-center gap-2">
            <p className="text-center text-[10px] font-black uppercase tracking-[0.22em] text-blue-400">
              Blue Points
            </p>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
              {moves.map((move) => {
                const stat = blueMoves.get(move.code) ?? { count: 0, totalPoints: 0 };
                return (
                  <button
                    key={`blue-${move.code}`}
                    type="button"
                    disabled={busy || isCompleted}
                    onClick={() => void handleAddMovePoint("B", move)}
                    className={cn(
                      "group flex cursor-pointer items-center justify-between gap-2 border-2 px-3 py-2.5 text-left transition-all active:scale-[0.98] disabled:cursor-default disabled:opacity-80",
                      stat.totalPoints > 0
                        ? "border-blue-500 bg-blue-950/75 text-white shadow-[3px_3px_0_0_#1d4ed8]"
                        : "border-white/25 bg-zinc-900/90 text-white/90 hover:border-blue-500 hover:bg-blue-950/40"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center border-2 text-display text-xl font-black tabular-nums",
                        stat.totalPoints > 0
                          ? "border-white bg-[#1d4ed8] text-white"
                          : "border-white/30 bg-black text-white/75 group-hover:border-blue-400"
                      )}
                    >
                      {stat.totalPoints > 0 ? stat.totalPoints : move.points}
                    </span>
                    <div className="min-w-0 flex-1 text-right">
                      <p className="truncate text-xs font-extrabold uppercase tracking-wider sm:text-sm">
                        {move.label}
                      </p>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-300/80">
                        {stat.count > 0 ? `×${stat.count} · ` : ""}+{move.points} pts
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>

        {/* Bottom strip: Next bout preview on the same mat */}
        {snapshot.nextMatchId && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-2 border-white/15 bg-black/80 px-4 py-2.5 text-xs">
            <span className="text-white/70">
              <strong className="uppercase tracking-wider text-white">Up next on Mat {snapshot.mat || "—"}:</strong>{" "}
              {snapshot.nextMatchLabel}
            </span>
            <Link
              href={`/admin/timer/${snapshot.nextMatchId}`}
              className="inline-flex items-center gap-1.5 border border-white/40 bg-zinc-900 px-3 py-1 font-bold uppercase tracking-wider text-white hover:border-white hover:bg-zinc-800"
            >
              <span>Load Next Bout</span>
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        )}
      </main>

      {/* SURRENDER CONFIRMATION MODAL */}
      {surrenderConfirmSide && !isCompleted && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm surrender"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md border-[3px] border-white bg-zinc-950 p-6 text-white shadow-[10px_10px_0_0_#c8102e]">
            <p className="text-xs font-black uppercase tracking-[0.22em] text-amber-400">
              Confirm Surrender / Tap-Out
            </p>
            <h2 className="text-display mt-2 text-2xl font-bold uppercase">
              {surrenderConfirmSide === "A"
                ? `${snapshot.fighterA.displayName} (Red) surrenders?`
                : `${snapshot.fighterB.displayName} (Blue) surrenders?`}
            </h2>
            <p className="mt-2 text-sm text-white/75">
              This will stop the bout and declare{" "}
              <strong className={surrenderConfirmSide === "A" ? "text-blue-400" : "text-red-400"}>
                {surrenderConfirmSide === "A"
                  ? `${snapshot.fighterB.displayName} (Blue Corner)`
                  : `${snapshot.fighterA.displayName} (Red Corner)`}
              </strong>{" "}
              the official winner.
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setSurrenderConfirmSide(null)}
                className="cursor-pointer border-2 border-white/30 bg-zinc-900 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white hover:border-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmSurrender(surrenderConfirmSide)}
                className={cn(
                  "cursor-pointer border-2 px-5 py-2 text-xs font-black uppercase tracking-wider text-white",
                  surrenderConfirmSide === "A"
                    ? "border-blue-300 bg-[#1d4ed8] hover:bg-blue-600"
                    : "border-red-300 bg-brand-red hover:bg-red-600"
                )}
              >
                Confirm Winner
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WINNER CELEBRATION OVERLAY: Crown + Fighter Name + Fast Floating Red/Blue Bubbles on Both Sides */}
      {showWinnerOverlay && winnerSide && winnerName && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Official match winner"
          className={cn(
            "fixed inset-0 z-[80] flex items-center justify-center overflow-hidden p-6 backdrop-blur-md",
            winnerSide === "A"
              ? "bg-gradient-to-b from-[#3d040e]/95 via-black/92 to-[#2a0309]/95"
              : "bg-gradient-to-b from-[#061a44]/95 via-black/92 to-[#04112e]/95"
          )}
        >
          {/* Fast floating colored bubbles from BOTH left & right sides */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {CELEBRATION_BUBBLES.map((b) => (
              <span
                key={b.id}
                className={cn(
                  "winner-bubble absolute bottom-0 rounded-full border-2",
                  winnerSide === "A"
                    ? "border-red-200/70 bg-gradient-to-tr from-[#c8102e] via-[#ef4444] to-[#fca5a5] shadow-[0_0_24px_rgba(239,68,68,0.85)]"
                    : "border-blue-200/70 bg-gradient-to-tr from-[#1d4ed8] via-[#3b82f6] to-[#93c5fd] shadow-[0_0_24px_rgba(59,130,246,0.85)]"
                )}
                style={{
                  ...(b.side === "left" ? { left: `${b.offsetPct}%` } : { right: `${b.offsetPct}%` }),
                  width: `${b.sizePx}px`,
                  height: `${b.sizePx}px`,
                  animationDuration: `${b.durationSec}s`,
                  animationDelay: `${b.delaySec}s`,
                  ["--bubble-sway" as string]: `${b.swayPx}px`,
                }}
              />
            ))}
          </div>

          {/* Center Winner Card with Crown */}
          <div
            className={cn(
              "relative z-10 flex w-full max-w-2xl flex-col items-center border-[4px] bg-black/90 px-8 py-10 text-center sm:px-12 sm:py-12",
              winnerSide === "A"
                ? "border-red-400 shadow-[0_0_80px_rgba(200,16,46,0.75),12px_12px_0_0_#c8102e]"
                : "border-blue-400 shadow-[0_0_80px_rgba(29,78,216,0.75),12px_12px_0_0_#1d4ed8]"
            )}
          >
            {/* Golden Crown */}
            <div className="winner-crown mb-4 flex size-24 items-center justify-center rounded-full border-[3px] border-amber-300 bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 text-black shadow-[0_0_40px_rgba(251,191,36,0.8)]">
              <Crown className="size-14 stroke-[2.2]" aria-hidden="true" />
            </div>

            <span
              className={cn(
                "border-2 px-4 py-1 text-xs font-black uppercase tracking-[0.32em] text-white",
                winnerSide === "A"
                  ? "border-red-300 bg-brand-red"
                  : "border-blue-300 bg-[#1d4ed8]"
              )}
            >
              {winnerSide === "A" ? "RED CORNER WINNER" : "BLUE CORNER WINNER"}
            </span>

            <h2 className="text-display mt-5 text-5xl font-black uppercase leading-none tracking-wide text-white [text-shadow:4px_4px_0_rgba(0,0,0,0.8)] sm:text-6xl md:text-7xl">
              {winnerName}
            </h2>

            {winnerAcademy ? (
              <p className="mt-2 text-sm font-bold uppercase tracking-[0.2em] text-white/70 sm:text-base">
                {winnerAcademy}
              </p>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <span className="border-2 border-amber-300/70 bg-amber-400/15 px-4 py-1.5 text-sm font-black uppercase tracking-widest text-amber-200">
                {snapshot.resultMethod || "OFFICIAL VICTORY"}
              </span>
              <span className="border-2 border-white/25 bg-zinc-900 px-4 py-1.5 text-sm font-black uppercase tracking-widest tabular-nums text-white">
                RED {snapshot.scoreA} — {snapshot.scoreB} BLUE
              </span>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setDismissedWinnerModal(true)}
                className="cursor-pointer border-2 border-white/40 bg-zinc-900 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white hover:border-white hover:bg-zinc-800"
              >
                Inspect Scorecard
              </button>
              {isDemo && (
                <button
                  type="button"
                  onClick={resetDemo}
                  className="cursor-pointer border-2 border-amber-400 bg-amber-400 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-black hover:bg-amber-300"
                >
                  Replay Demo Bout
                </button>
              )}
              {snapshot.nextMatchId && (
                <Link
                  href={`/admin/timer/${snapshot.nextMatchId}`}
                  className={cn(
                    "inline-flex items-center gap-1.5 border-2 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white",
                    winnerSide === "A"
                      ? "border-red-300 bg-brand-red hover:bg-red-600"
                      : "border-blue-300 bg-[#1d4ed8] hover:bg-blue-600"
                  )}
                >
                  <span>Next Match on Mat {snapshot.mat || "—"}</span>
                  <ArrowRight className="size-4" />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
