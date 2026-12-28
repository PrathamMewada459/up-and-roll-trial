"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Crown, Maximize2, Minimize2, Pause, Play, RotateCcw, Square, Undo2, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import {
  finishMatchAction,
  scoreAction,
  startMatchAction,
  stopMatchAction,
  undoScoreAction,
  updateTimerAction,
} from "./scoreboard-actions";
import {
  formatClock,
  parseManualTime,
  remainingMs,
  tingsForSecond,
  type Clock,
} from "./scoreboard-clock";
import * as fx from "./scoreboard-effects";
import type { ScoreboardProps, ScoreboardResult, ScoreboardSnapshot, Side } from "./scoreboard-types";

const SUBMISSION_ARM_TIMEOUT_MS = 4000;
const SCORE_TOAST_DURATION_MS = 2600;
const MAX_SCORE_TOASTS = 3;

/** Primary Red & Blue competitor colors preserved; scoring action buttons use toned-down accents. */
const CORNER = {
  A: {
    title: "Red",
    panel: "bg-brand-red",
    text: "text-brand-red",
    toastBg: "border-black bg-brand-red text-white shadow-[4px_4px_0_0_#000]",
    actionBtn:
      "border-rose-800/55 bg-[#faf8f5] text-neutral-900 hover:border-rose-800 hover:bg-rose-50",
    actionPts: "text-rose-800",
    subIdle: "border-black bg-rose-800 text-white hover:bg-rose-900",
    subArmed: "border-black bg-amber-400 text-black ring-2 ring-rose-700",
  },
  B: {
    title: "Blue",
    panel: "bg-blue-700",
    text: "text-blue-700",
    toastBg: "border-black bg-blue-700 text-white shadow-[4px_4px_0_0_#000]",
    actionBtn:
      "border-blue-800/55 bg-[#faf8f5] text-neutral-900 hover:border-blue-800 hover:bg-blue-50",
    actionPts: "text-blue-800",
    subIdle: "border-black bg-blue-800 text-white hover:bg-blue-900",
    subArmed: "border-black bg-amber-400 text-black ring-2 ring-blue-700",
  },
} as const;

type BubbleSpec = {
  id: number;
  side: "left" | "right";
  sizePx: number;
  startY: number;
  midX: number;
  midY: number;
  endX: number;
  durationSec: number;
  delaySec: number;
};

/** 64 energetic glossy bubbles & particles gushing from BOTH left and right ends across the surrounding screen. */
const WINNER_BUBBLES: BubbleSpec[] = Array.from({ length: 64 }, (_, idx) => {
  const side: "left" | "right" = idx % 2 === 0 ? "left" : "right";
  const seq = Math.floor(idx / 2); // 0..31 per side
  const sizePx = 14 + ((idx * 23) % 76); // rich mix of 14px particles to 89px glossy bubbles
  const startY = 38 + ((seq * 17) % 64); // gushes from mid-lower to bottom flanks (38vh..101vh)
  const midX = 8 + ((seq * 13) % 34); // sweeps 8vw..41vw inward from each edge
  const midY = 12 + ((seq * 19) % 44); // arches upward cleanly
  const endX = midX + 6 + ((seq * 7) % 18); // continues outward & upward
  const durationSec = 2.0 + ((idx * 11) % 16) * 0.17; // energetic 2.0s..4.55s
  const delaySec = -(((idx * 13) % 28) * 0.16); // full continuous stream immediately visible
  return { id: idx, side, sizePx, startY, midX, midY, endX, durationSec, delaySec };
});

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");
const total = (n: number) => (n < 0 ? `−${Math.abs(n)}` : String(n));

type Pending = { key: string; side: Side; value: number; label: string };
type Finish = { code: string; label: string; side: Side | null; askWinner: boolean };
type ScoreToast = { id: string; side: Side; label: string; points: number };

function toClock(snap: ScoreboardSnapshot): Clock {
  return {
    lengthSec: snap.timer.lengthSec,
    leftMs: snap.timer.leftMs,
    endsAt: snap.timer.endsAt,
  };
}

export function LiveScoreboard(props: ScoreboardProps) {
  const { eventId, matchId, rules } = props;

  const [snapshot, setSnapshot] = useState<ScoreboardSnapshot>(props.initial);
  const [clockOffsetMs, setClockOffsetMs] = useState<number>(0);
  const [now, setNow] = useState<number>(() => props.initial.timer.serverNow);
  const [pending, setPending] = useState<Pending[]>([]);
  const [working, setWorking] = useState(false);
  const [timerWorking, setTimerWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [finish, setFinish] = useState<Finish | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [streamConnected, setStreamConnected] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Immediate scoring notification stack (lives inside rootRef so it works in Fullscreen too!)
  const [scoreToasts, setScoreToasts] = useState<ScoreToast[]>([]);
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  // Direct manual keyboard/mouse timer editing state
  const [editingTimer, setEditingTimer] = useState(false);
  const [editMinutes, setEditMinutes] = useState(() =>
    String(Math.floor(Math.ceil(props.initial.timer.leftMs / 1000) / 60))
  );
  const [editSeconds, setEditSeconds] = useState(() =>
    String(Math.ceil(props.initial.timer.leftMs / 1000) % 60).padStart(2, "0")
  );
  const [timerInputError, setTimerInputError] = useState<string | null>(null);

  // Double-click Submission confirmation state (NEVER blocked by ordinary point saves)
  const [armedSubSide, setArmedSubSide] = useState<Side | null>(null);
  const armedSubTimerRef = useRef<number | null>(null);
  const subSubmittingRef = useRef(false);

  // Full-screen Winner Announcement overlay (when reopening a completed match, show scorecard directly unless newly completed or user clicks Show Winner)
  const [winnerDismissed, setWinnerDismissed] = useState(() => props.initial.status === "COMPLETED");

  const rootRef = useRef<HTMLDivElement>(null);
  const clockRef = useRef<HTMLDivElement>(null);
  const minInputRef = useRef<HTMLInputElement>(null);
  const panelRefs = useRef<Record<Side, HTMLDivElement | null>>({ A: null, B: null });
  const versionRef = useRef(props.initial.version);
  const timerVersionRef = useRef(props.initial.timerVersion);
  const prevSnapRef = useRef<ScoreboardSnapshot>(props.initial);
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const queuedRef = useRef(0);

  const clock = useMemo(() => toClock(snapshot), [snapshot]);
  const live = snapshot.status === "LIVE";
  const completed = snapshot.status === "COMPLETED";
  const canStart = snapshot.status === "SCHEDULED" || snapshot.status === "DELAYED";
  const adjustedNow = now + clockOffsetMs;
  const secondsLeft = Math.ceil(remainingMs(clock, adjustedNow) / 1000);
  const running = clock.endsAt !== null && !completed;
  const timeUp = secondsLeft === 0;

  const displayName = useCallback(
    (side: Side) => (side === "A" ? props.nameA : props.nameB).trim() || CORNER[side].title,
    [props.nameA, props.nameB]
  );

  const pushScoreToast = useCallback((side: Side, label: string, points: number) => {
    const id = crypto.randomUUID();
    setScoreToasts((prev) => [...prev.slice(-(MAX_SCORE_TOASTS - 1)), { id, side, label, points }]);
    const timer = window.setTimeout(() => {
      setScoreToasts((prev) => prev.filter((t) => t.id !== id));
      toastTimersRef.current.delete(id);
    }, SCORE_TOAST_DURATION_MS);
    toastTimersRef.current.set(id, timer);
  }, []);

  const clearArmedSubmission = useCallback(() => {
    if (armedSubTimerRef.current !== null) {
      window.clearTimeout(armedSubTimerRef.current);
      armedSubTimerRef.current = null;
    }
    setArmedSubSide(null);
  }, []);

  useEffect(() => {
    const timersMap = toastTimersRef.current;
    return () => {
      if (armedSubTimerRef.current !== null) {
        window.clearTimeout(armedSubTimerRef.current);
      }
      for (const timer of timersMap.values()) {
        window.clearTimeout(timer);
      }
      timersMap.clear();
    };
  }, []);

  const acceptSnapshot = useCallback((incoming: ScoreboardSnapshot) => {
    if (incoming.version < versionRef.current && incoming.timerVersion < timerVersionRef.current) {
      return;
    }
    const wasCompleted = prevSnapRef.current.status === "COMPLETED";
    if (incoming.version >= versionRef.current) versionRef.current = incoming.version;
    if (incoming.timerVersion >= timerVersionRef.current) timerVersionRef.current = incoming.timerVersion;
    prevSnapRef.current = incoming;
    setClockOffsetMs(incoming.timer.serverNow - Date.now());
    setNow(Date.now());
    setSnapshot(incoming);
    if (!wasCompleted && incoming.status === "COMPLETED") {
      setWinnerDismissed(false);
    }
  }, []);

  const acceptResult = useCallback(
    (result: ScoreboardResult) => {
      if (result.snapshot) acceptSnapshot(result.snapshot);
    },
    [acceptSnapshot]
  );

  /** Sequential save queue so rapid clicks always chain onto the latest confirmed scoreVersion. */
  const enqueue = useCallback(
    (change: () => Promise<ScoreboardResult>, rejected?: string) => {
      queuedRef.current += 1;
      const job = queueRef.current.then(async () => {
        let result: ScoreboardResult;
        try {
          result = await change();
        } catch {
          result = { error: "Couldn't reach the server. Check the score before continuing." };
        }
        acceptResult(result);
        if (result.error) setError(result.snapshot && rejected ? rejected : result.error);
        queuedRef.current -= 1;
        return result;
      });
      queueRef.current = job;
      return job;
    },
    [acceptResult]
  );

  // Real-time SSE sync so multiple open admin screens stay synchronized automatically.
  useEffect(() => {
    let es: EventSource | null = null;
    let disposed = false;

    const resyncNow = async () => {
      if (disposed || queuedRef.current > 0) return;
      try {
        const res = await fetch(`/api/v1/matches/${matchId}/scoreboard`, { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as { success?: boolean; data?: ScoreboardSnapshot };
        if (json.success && json.data) acceptSnapshot(json.data);
      } catch {
        // Retry on next reconnect.
      }
    };

    es = new EventSource(`/api/v1/matches/${matchId}/stream`);
    es.addEventListener("open", () => setStreamConnected(true));
    es.addEventListener("snapshot", (ev) => {
      setStreamConnected(true);
      if (queuedRef.current > 0) return;
      try {
        const parsed = JSON.parse((ev as MessageEvent<string>).data) as ScoreboardSnapshot;
        acceptSnapshot(parsed);
      } catch {
        // Ignore malformed event.
      }
    });
    es.addEventListener("error", () => setStreamConnected(false));

    const onVisible = () => {
      if (!document.hidden) void resyncNow();
    };
    window.addEventListener("online", onVisible);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      disposed = true;
      es?.close();
      window.removeEventListener("online", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [matchId, acceptSnapshot]);

  // 100ms countdown loop with 30s/10s ting chimes & time-up horn.
  useEffect(() => {
    if (!running) return;
    let lastSecond: number | null = null;
    const id = window.setInterval(() => {
      const at = Date.now();
      const second = Math.ceil(remainingMs(clock, at + clockOffsetMs) / 1000);
      setNow(at);
      if (second === 0) {
        window.clearInterval(id);
        fx.timeUpFx(rootRef.current);
        return;
      }
      if (lastSecond !== null && second !== lastSecond) {
        const tings = tingsForSecond(second);
        if (tings) fx.tingFx(clockRef.current, tings);
      }
      lastSecond = second;
    }, 100);
    return () => window.clearInterval(id);
  }, [clock, clockOffsetMs, running]);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && rootRef.current) {
        await rootRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial.
    }
  };

  // Start / Stop Match controls
  const handleStartMatch = async () => {
    setError(null);
    setWorking(true);
    fx.unlockSound();
    const result = await enqueue(() => startMatchAction(eventId, matchId));
    setWorking(false);
    if (!result.error) fx.fightFx(rootRef.current);
  };

  const handleStopMatch = async () => {
    if (!live || completed) return;
    clearArmedSubmission();
    setError(null);
    setWorking(true);
    fx.clockFx(false);
    await enqueue(() => stopMatchAction(eventId, matchId));
    setWorking(false);
  };

  // Timer controls (Start/Pause, Reset, Direct Manual MM:SS edit)
  const mutateTimer = async (
    payload: { action: "START" } | { action: "PAUSE" } | { action: "RESET" } | { action: "SET_TIME"; totalSeconds: number }
  ) => {
    if (completed || timerWorking) return;
    setError(null);
    setTimerWorking(true);
    if (payload.action === "START") fx.clockFx(true);
    if (payload.action === "PAUSE") fx.clockFx(false);
    await enqueue(() => updateTimerAction({ matchId, ...payload }));
    setTimerWorking(false);
  };

  const openManualTimerEdit = () => {
    if (completed || running) return;
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    setEditMinutes(String(mins));
    setEditSeconds(String(secs).padStart(2, "0"));
    setTimerInputError(null);
    setEditingTimer(true);
    window.setTimeout(() => minInputRef.current?.select(), 0);
  };

  const commitManualTimer = async () => {
    const parsed = parseManualTime(editMinutes, editSeconds);
    if (parsed === null) {
      setTimerInputError("Enter valid minutes (0–60) and seconds (00–59), between 0:01 and 60:00.");
      return;
    }
    setTimerInputError(null);
    setEditingTimer(false);
    await mutateTimer({ action: "SET_TIME", totalSeconds: parsed });
  };

  // Scoring action (immediate visual toast + sound + sequential backend save; NEVER locks Submission)
  const handleScorePoint = async (side: Side, code: string, label: string, value: number) => {
    if (completed || !live) return;
    clearArmedSubmission();
    const key = crypto.randomUUID();
    setPending((p) => [...p, { key, side, value, label }]);
    pushScoreToast(side, label, value);
    fx.pointFx(rootRef.current, panelRefs.current[side], side, label, value);
    await enqueue(
      () => scoreAction({ matchId, type: "POINT", side, code, idempotencyKey: key, expectedVersion: versionRef.current }),
      `${label} for ${CORNER[side].title} wasn't saved. Check the score before tapping again.`
    );
    setPending((p) => p.filter((e) => e.key !== key));
  };

  // Undo Last Action
  const lastReversibleEntry = snapshot.entries.at(-1);
  const handleUndo = async () => {
    if (!lastReversibleEntry || completed) return;
    clearArmedSubmission();
    setError(null);
    setWorking(true);
    fx.undoFx();
    await enqueue(() =>
      undoScoreAction({
        matchId,
        eventId: lastReversibleEntry.id,
        idempotencyKey: crypto.randomUUID(),
        expectedVersion: versionRef.current,
      })
    );
    setWorking(false);
  };

  // Finalize helper
  const confirmFinish = async (outcome: Finish, side: Side | null) => {
    setError(null);
    setWorking(true);
    const winnerRegistrationId = side ? (side === "A" ? props.registrationAId : props.registrationBId) : null;
    const result = await enqueue(() =>
      finishMatchAction(eventId, {
        matchId,
        outcomeCode: outcome.code,
        winnerRegistrationId,
        idempotencyKey: crypto.randomUUID(),
        expectedVersion: versionRef.current,
      })
    );
    setWorking(false);
    setFinish(null);
    if (!result.error) {
      setWinnerDismissed(false);
      fx.winnerFx(
        rootRef.current,
        side,
        outcome.code === "SUBMISSION" ? "Submission!" : side ? `${CORNER[side].title} wins!` : "Match over"
      );
    }
  };

  // Double-click Submission protection: 1st click arms immediately (even while a point save is in flight),
  // 2nd click confirms and chains safely after any queued point save without blocking normal play!
  const submissionOutcome = rules.outcomes.find((o) => o.code === "SUBMISSION");
  const handleSubmissionClick = async (side: Side) => {
    if (!submissionOutcome || completed || !live || working || subSubmittingRef.current) return;

    if (armedSubSide !== side) {
      clearArmedSubmission();
      setArmedSubSide(side);
      armedSubTimerRef.current = window.setTimeout(() => {
        setArmedSubSide(null);
        armedSubTimerRef.current = null;
      }, SUBMISSION_ARM_TIMEOUT_MS);
      return;
    }

    clearArmedSubmission();
    subSubmittingRef.current = true;
    try {
      await confirmFinish(
        { code: submissionOutcome.code, label: submissionOutcome.label, side, askWinner: false },
        side
      );
    } finally {
      subSubmittingRef.current = false;
    }
  };

  const askFinish = (next: Finish) => {
    if (completed) return;
    clearArmedSubmission();
    if (running) void mutateTimer({ action: "PAUSE" });
    setFinish(next);
  };

  const scores: Record<Side, number> = { A: snapshot.scoreA, B: snapshot.scoreB };
  for (const p of pending) scores[p.side] += p.value;
  const leader: Side | null = scores.A > scores.B ? "A" : scores.B > scores.A ? "B" : null;
  const winner: Side | null =
    snapshot.winnerRegistrationId === props.registrationAId
      ? "A"
      : snapshot.winnerRegistrationId === props.registrationBId
        ? "B"
        : null;
  const showWinnerOverlay = completed && Boolean(winner) && !winnerDismissed;

  const errorBox = error && (
    <div
      role="alert"
      className="fixed inset-x-3 bottom-3 z-[95] mx-auto flex max-w-xl items-center justify-between gap-3 border-2 border-black bg-[#faf8f5] px-4 py-3 text-left text-sm font-semibold text-brand-red shadow-[4px_4px_0_0_#000]"
    >
      <span>{error}</span>
      <button
        type="button"
        className="min-h-9 shrink-0 rounded-md border-2 border-black bg-neutral-100 px-3 text-black hover:bg-neutral-200"
        onClick={() => setError(null)}
      >
        Dismiss
      </button>
    </div>
  );

  if (!props.rulesReady && !completed) {
    return (
      <div className="mx-auto mt-6 max-w-lg border-2 border-black bg-white p-6 text-center shadow-[8px_8px_0_0_#000]">
        <h1 className="text-display text-2xl font-semibold">Scoring rules needed</h1>
        <p className="mt-2 text-sm text-muted-foreground">Configure event scoring rules before opening the Scoring Panel.</p>
        <Button asChild className="mt-4">
          <Link href={`/admin/events/${eventId}/scoring-rules`}>Configure scoring rules</Link>
        </Button>
      </div>
    );
  }

  const utilityBtn =
    "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border-2 border-black bg-[#faf8f5] px-3 text-xs font-bold uppercase tracking-wider text-black hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div
      ref={rootRef}
      className={cn(
        "relative border-2 border-black bg-[#fbfaf8] bg-[radial-gradient(#000_1px,transparent_1.15px)] bg-[length:12px_12px] p-3 sm:p-5",
        isFullscreen ? "flex h-dvh flex-col overflow-y-auto" : "mt-3 space-y-5"
      )}
      onPointerDown={(e) => {
        const button = (e.target as Element).closest("button");
        if (!button || button.disabled) return;
        fx.unlockSound();
        fx.tapFx(button);
      }}
    >
      {errorBox}

      {/* IMMEDIATE SCORING NOTIFICATION STACK (inside rootRef so it works identically in Fullscreen!) */}
      {scoreToasts.length > 0 && (
        <div
          aria-live="polite"
          aria-label="Recent scoring notifications"
          className="pointer-events-none fixed left-1/2 top-4 z-[85] flex w-[min(92vw,26rem)] -translate-x-1/2 flex-col items-center gap-2"
        >
          {scoreToasts.map((t) => (
            <div
              key={t.id}
              className={cn(
                "score-toast-enter flex w-full items-center justify-between gap-3 rounded-lg border-[3px] px-4 py-2.5",
                CORNER[t.side].toastBg
              )}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="rounded bg-black/25 px-2 py-0.5 text-[11px] font-black uppercase tracking-widest text-white">
                  {CORNER[t.side].title}
                </span>
                <span className="text-display truncate text-lg font-bold uppercase tracking-wide">
                  {t.label}
                </span>
              </div>
              <span className="text-display shrink-0 rounded bg-white px-2.5 py-0.5 text-xl font-black tabular-nums text-black">
                +{t.points}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Top Utility Bar: Back (preserves category & tab) | Match & LIVE Indicator | Start/Stop Match, Sound, Fullscreen */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black/15 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          {props.backHref && !isFullscreen && (
            <Link href={props.backHref} className={utilityBtn}>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>Matches</span>
            </Link>
          )}
          <span className="rounded border-2 border-black bg-[#faf8f5] px-2.5 py-1 text-xs font-bold uppercase tracking-wider">
            {[props.divisionName, props.mat ? `Mat ${props.mat}` : ""].filter(Boolean).join(" · ")}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded border-2 border-black px-2.5 py-1 text-xs font-bold uppercase tracking-wider",
              live ? "bg-brand-red text-white" : completed ? "bg-black text-white" : "bg-[#faf8f5] text-black"
            )}
          >
            <span
              className={cn(
                "size-2 rounded-full",
                live && streamConnected ? "live-pulse bg-white" : completed ? "bg-emerald-400" : "bg-neutral-500"
              )}
            />
            {live ? "LIVE" : completed ? "COMPLETED" : "STOPPED"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!completed && canStart && (
            <button
              type="button"
              disabled={working}
              onClick={() => void handleStartMatch()}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border-2 border-black bg-black px-3.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-neutral-800 disabled:opacity-40"
            >
              <Play className="size-3.5" aria-hidden="true" />
              <span>Start Match</span>
            </button>
          )}
          {!completed && live && (
            <button
              type="button"
              disabled={working}
              onClick={() => void handleStopMatch()}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border-2 border-black bg-neutral-900 px-3.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-neutral-700 disabled:opacity-40"
            >
              <Square className="size-3.5" aria-hidden="true" />
              <span>Stop Match</span>
            </button>
          )}
          {completed && winner && winnerDismissed && (
            <button
              type="button"
              onClick={() => setWinnerDismissed(false)}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border-2 border-black bg-amber-400 px-3 text-xs font-bold uppercase tracking-wider text-black hover:bg-amber-300"
            >
              <Crown className="size-3.5" aria-hidden="true" />
              <span>Show Winner</span>
            </button>
          )}
          <button
            type="button"
            aria-pressed={soundOn}
            className={utilityBtn}
            onClick={() => {
              fx.setMuted(soundOn);
              setSoundOn(!soundOn);
            }}
          >
            {soundOn ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
            <span>{soundOn ? "Sound on" : "Sound off"}</span>
          </button>
          <button type="button" className={utilityBtn} onClick={() => void toggleFullscreen()}>
            {isFullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
            <span>{isFullscreen ? "Exit" : "Fullscreen"}</span>
          </button>
        </div>
      </header>

      {/* TIMER SECTION: Clock + Direct Manual MM:SS Keyboard/Mouse Editing + Start/Pause/Reset + Undo */}
      <section className="flex flex-col items-center gap-3 border-b-[3px] border-black pb-4 pt-1" aria-label="Match timer">
        <h1 className="text-display bg-[#faf8f5] px-3 py-0.5 text-base font-semibold uppercase tracking-[0.2em]">
          Timer
        </h1>

        {editingTimer && !running && !completed ? (
          <form
            className="flex flex-col items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void commitManualTimer();
            }}
          >
            <div className="flex items-center gap-1.5 rounded-xl border-[3px] border-black bg-white px-4 py-2 shadow-[4px_4px_0_0_#000]">
              <input
                ref={minInputRef}
                type="text"
                inputMode="numeric"
                aria-label="Timer minutes"
                maxLength={2}
                value={editMinutes}
                onChange={(e) => setEditMinutes(e.target.value.replace(/\D/g, "").slice(0, 2))}
                className="text-display w-20 rounded border-2 border-neutral-400 bg-[#faf8f5] py-1 text-center text-5xl font-bold tabular-nums outline-none focus:border-black sm:w-24 sm:text-6xl"
              />
              <span className="text-display text-5xl font-bold sm:text-6xl">:</span>
              <input
                type="text"
                inputMode="numeric"
                aria-label="Timer seconds"
                maxLength={2}
                value={editSeconds}
                onChange={(e) => setEditSeconds(e.target.value.replace(/\D/g, "").slice(0, 2))}
                className="text-display w-20 rounded border-2 border-neutral-400 bg-[#faf8f5] py-1 text-center text-5xl font-bold tabular-nums outline-none focus:border-black sm:w-24 sm:text-6xl"
              />
            </div>
            {timerInputError && <p className="text-xs font-semibold text-brand-red">{timerInputError}</p>}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={timerWorking}
                className="inline-flex min-h-9 cursor-pointer items-center rounded-md border-2 border-black bg-black px-4 text-xs font-bold uppercase tracking-wider text-white hover:bg-neutral-800"
              >
                Set Time
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingTimer(false);
                  setTimerInputError(null);
                }}
                className={utilityBtn}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div
            ref={clockRef}
            role="timer"
            onClick={openManualTimerEdit}
            title={!running && !completed ? "Click to edit timer minutes and seconds" : undefined}
            className={cn(
              "text-display rounded-xl border-[3px] border-black bg-white px-6 py-1.5 text-7xl font-bold leading-none tabular-nums shadow-[4px_4px_0_0_#000] sm:text-8xl",
              secondsLeft <= 30 && "text-brand-red",
              !running && !completed && "cursor-pointer transition-transform hover:-translate-y-0.5"
            )}
          >
            {formatClock(secondsLeft)}
          </div>
        )}

        {!completed && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={timeUp || timerWorking}
              onClick={() => void mutateTimer({ action: running ? "PAUSE" : "START" })}
              className="inline-flex min-h-10 min-w-32 cursor-pointer items-center justify-center gap-1.5 rounded-md border-2 border-black bg-black px-4 text-xs font-bold uppercase tracking-wider text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {running ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
              <span>{running ? "Pause Timer" : clock.leftMs < clock.lengthSec * 1000 ? "Resume Timer" : "Start Timer"}</span>
            </button>
            <button
              type="button"
              disabled={running || timerWorking}
              onClick={openManualTimerEdit}
              className={utilityBtn}
            >
              Edit Time
            </button>
            <button
              type="button"
              disabled={running || timerWorking}
              onClick={() => void mutateTimer({ action: "RESET" })}
              className={utilityBtn}
            >
              <RotateCcw className="size-3.5" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              disabled={!lastReversibleEntry || working}
              onClick={() => void handleUndo()}
              className={utilityBtn}
            >
              <Undo2 className="size-3.5" />
              <span>Undo Last Action</span>
            </button>
          </div>
        )}
      </section>

      {/* Status / Result Strip */}
      {(completed || timeUp || !live) && (
        <div
          role="status"
          className="text-display rounded-lg border-2 border-black bg-black px-4 py-3 text-center text-lg uppercase tracking-wide text-white sm:text-xl"
        >
          {completed
            ? winner
              ? `${displayName(winner)} (${CORNER[winner].title}) wins · ${snapshot.resultMethod} (${total(scores.A)} – ${total(scores.B)})`
              : `Match over · ${snapshot.resultMethod}`
            : timeUp
              ? leader
                ? `Time · ${displayName(leader)} leads ${total(scores[leader])} to ${total(scores[leader === "A" ? "B" : "A"])}`
                : "Time · Scores are level"
              : "Match is paused — click Start Match to begin live scoring"}
        </div>
      )}

      {/* RED vs BLUE COMPETITOR SCOREBOARDS + TONED-DOWN SCORING CONTROLS */}
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:gap-6">
        {(["A", "B"] as const).map((side) => {
          const corner = CORNER[side];
          const entries = [...snapshot.entries, ...pending.map((p) => ({ ...p, id: p.key }))].filter(
            (e) => e.side === side
          );
          const latest = entries.at(-1) ?? null;
          const previous = entries.length >= 2 ? entries.at(-2) ?? null : null;
          const isWinner = completed && winner === side;
          const isLoser = completed && Boolean(winner) && winner !== side;
          const isArmed = armedSubSide === side;

          return (
            <section
              key={side}
              aria-label={`${corner.title} corner`}
              className={cn(
                "flex min-w-0 flex-col gap-3 lg:flex-row lg:items-start lg:gap-4",
                side === "B" && "lg:flex-row-reverse"
              )}
            >
              {/* Toned-down Scoring Controls Column (Points + Double-Click Submission; Penalties removed) */}
              {!completed && (
                <div className="order-2 flex shrink-0 flex-col gap-2 lg:order-none lg:w-44">
                  {rules.points.map((p) => (
                    <button
                      key={p.code}
                      type="button"
                      disabled={!live || working}
                      onClick={() => void handleScorePoint(side, p.code, p.label, p.points)}
                      className={cn(
                        "flex min-h-12 cursor-pointer items-center justify-between gap-1 rounded-lg border-2 px-3 py-1 text-left text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                        corner.actionBtn
                      )}
                    >
                      <span>{p.label}</span>
                      <span className={cn("text-display text-xl font-bold", corner.actionPts)}>+{p.points}</span>
                    </button>
                  ))}

                  {submissionOutcome && (
                    <button
                      type="button"
                      disabled={!live || working}
                      onClick={() => void handleSubmissionClick(side)}
                      className={cn(
                        "text-display mt-1 min-h-14 cursor-pointer rounded-lg border-[3px] px-2 text-base font-bold uppercase tracking-wide shadow-[3px_3px_0_0_#000] transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                        isArmed ? corner.subArmed : corner.subIdle
                      )}
                    >
                      {isArmed ? "Click again to confirm" : submissionOutcome.label}
                    </button>
                  )}
                </div>
              )}

              {/* Competitor Primary Red / Blue Scoreboard (Winner Highlighted / Loser Muted ONLY when Completed) */}
              <div className={cn("flex min-w-0 flex-1 flex-col gap-3 transition-opacity", isLoser && "opacity-70")}>
                <div
                  className={cn(
                    "text-display flex w-full min-w-0 items-center justify-center gap-2 truncate rounded-lg border-2 px-2 py-1.5 text-center text-base font-bold uppercase sm:text-2xl",
                    isWinner
                      ? "border-solid border-black bg-amber-100 text-black shadow-[3px_3px_0_0_#000]"
                      : isLoser
                        ? "border-dashed border-neutral-400 bg-neutral-100 text-neutral-500"
                        : "border-dashed border-neutral-500 bg-white text-black"
                  )}
                >
                  {isWinner && <Crown className="size-5 shrink-0 text-amber-600" aria-hidden="true" />}
                  <span className="truncate">{displayName(side)}</span>
                </div>

                <div
                  ref={(el) => {
                    panelRefs.current[side] = el;
                  }}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1.5 rounded-xl border-[3px] p-3 text-center shadow-[4px_4px_0_0_#000] sm:min-h-56 sm:p-5 lg:min-h-72 lg:shadow-[6px_6px_0_0_#000]",
                    isLoser
                      ? "border-neutral-500 bg-neutral-400 text-neutral-100 shadow-[3px_3px_0_0_#737373]"
                      : cn("border-black text-white", corner.panel),
                    isWinner && "ring-4 ring-amber-400"
                  )}
                >
                  <p className="flex items-center gap-1.5 text-display text-base uppercase tracking-[0.18em] sm:text-xl">
                    <span>{corner.title}</span>
                    {isWinner && (
                      <span className="rounded border border-black bg-amber-400 px-2 py-0.5 text-xs font-black tracking-widest text-black">
                        WINNER
                      </span>
                    )}
                  </p>

                  {/* ONLY LATEST 2 SCORING EVENTS inside prominent Red/Blue scoreboard */}
                  <p className="text-display text-6xl font-bold leading-none tabular-nums sm:text-8xl">
                    {signed(latest?.value ?? 0)}
                  </p>
                  <p className="line-clamp-1 text-sm font-bold sm:text-base">
                    {latest ? `Latest: ${latest.label}` : "No score yet"}
                  </p>

                  {previous && (
                    <div
                      className={cn(
                        "mt-2 rounded-md border px-3 py-1 text-xs font-semibold sm:text-sm",
                        isLoser
                          ? "border-neutral-300/60 bg-neutral-500/40 text-neutral-100"
                          : "border-white/30 bg-black/25 text-white/95"
                      )}
                    >
                      Previous: {previous.label} {signed(previous.value)}
                    </div>
                  )}
                </div>

                <div
                  className={cn(
                    "flex flex-col items-center rounded-xl border-[3px] px-4 py-2",
                    isLoser
                      ? "border-neutral-400 bg-neutral-100 shadow-[3px_3px_0_0_#a3a3a3]"
                      : "border-black bg-white shadow-[4px_4px_0_0_#000]"
                  )}
                >
                  <span
                    className={cn(
                      "text-xs font-bold uppercase tracking-[0.2em]",
                      isLoser ? "text-neutral-500" : "text-black"
                    )}
                  >
                    Total
                  </span>
                  <span
                    data-testid={`total-${side}`}
                    className={cn(
                      "text-display text-6xl font-bold leading-tight tabular-nums sm:text-7xl",
                      isLoser ? "text-neutral-500" : corner.text
                    )}
                  >
                    {total(scores[side])}
                  </span>
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {/* Record Result Outcomes (Points, Referee Stoppage, Withdrawal, DQ, Referee Decision) */}
      {!completed && (
        <section className="space-y-2.5 border-t-[3px] border-black pt-4" aria-label="Record match result">
          <h2 className="text-display inline-block bg-[#faf8f5] px-2 py-0.5 text-base font-semibold uppercase tracking-wider">
            Record Result
          </h2>
          <div className="flex flex-wrap gap-2">
            {rules.outcomes
              .filter((o) => o.code !== "SUBMISSION")
              .map((o) => {
                const byPoints = o.code === "POINTS";
                const blocked = byPoints && (!rules.winByHighestScore || (!leader && !rules.allowTies));
                return (
                  <button
                    key={o.code}
                    type="button"
                    disabled={working || blocked}
                    onClick={() =>
                      askFinish({
                        code: o.code,
                        label: o.label,
                        side: byPoints ? leader : null,
                        askWinner: !byPoints && o.requiresExplicitWinner,
                      })
                    }
                    className={utilityBtn}
                  >
                    {o.label}
                  </button>
                );
              })}
          </div>
        </section>
      )}

      {/* Persistent Ordered Match Activity History (complete full history preserved!) */}
      <section className="border-t-[3px] border-black pt-4" aria-label="Match activity history">
        <div className="rounded-lg border-2 border-black bg-white p-4 shadow-[4px_4px_0_0_#000]">
          <h2 className="text-display text-base font-semibold uppercase tracking-wider">
            Activity History ({snapshot.history.length})
          </h2>
          <ul className="mt-2 max-h-60 divide-y divide-black/10 overflow-y-auto text-xs sm:text-sm">
            {snapshot.history.length === 0 && (
              <li className="py-2 text-muted-foreground">No match activity recorded yet.</li>
            )}
            {[...snapshot.history].reverse().map((ev) => {
              const subject =
                ev.side === "A"
                  ? `${displayName("A")} (Red)`
                  : ev.side === "B"
                    ? `${displayName("B")} (Blue)`
                    : "Match";
              const scoreTransition =
                ev.previousScoreA !== null &&
                ev.updatedScoreA !== null &&
                (ev.previousScoreA !== ev.updatedScoreA || ev.previousScoreB !== ev.updatedScoreB)
                  ? `${ev.previousScoreA}–${ev.previousScoreB} → ${ev.updatedScoreA}–${ev.updatedScoreB}`
                  : "";
              const ts = ev.createdAt
                ? new Date(ev.createdAt).toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })
                : "";
              return (
                <li
                  key={ev.id}
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-2 py-2",
                    ev.reversedByEventId && "text-muted-foreground line-through"
                  )}
                >
                  <span>
                    <span className="font-mono text-muted-foreground">#{ev.sequence}</span>{" "}
                    <strong>{subject}</strong> · {ev.label}
                    {ev.type === "POINT" || ev.type === "UNDO" ? (
                      <span className="ml-1.5 rounded border border-black bg-[#f7f4ef] px-1.5 py-0.5 font-mono text-xs font-bold">
                        {signed(ev.value)}
                      </span>
                    ) : null}
                    {scoreTransition && (
                      <span className="ml-2 font-mono text-xs text-muted-foreground">{scoreTransition}</span>
                    )}
                    {ev.reversedByEventId && <span className="ml-1.5 text-xs uppercase">(undone)</span>}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">{ts}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Refined Result Confirmation Dialog with Prominent Red vs Blue Final Scores */}
      <FinishDialog
        finish={finish}
        working={working}
        names={{ A: displayName("A"), B: displayName("B") }}
        scores={scores}
        onCancel={() => setFinish(null)}
        onConfirm={confirmFinish}
      />

      {/* FULL-SCREEN WINNER ANNOUNCEMENT: Energetic Glossy Red/Blue Bubbles Gushing From BOTH Sides */}
      {showWinnerOverlay && winner && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Winner announcement"
          className={cn(
            "fixed inset-0 z-[80] flex items-center justify-center overflow-hidden p-6 backdrop-blur-sm",
            winner === "A"
              ? "bg-gradient-to-b from-rose-950/85 via-[#18070a]/90 to-rose-950/90"
              : "bg-gradient-to-b from-blue-950/85 via-[#070f21]/90 to-blue-950/90"
          )}
        >
          {/* 64 Energetic glossy bubbles & particles gushing from BOTH left and right ends */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {WINNER_BUBBLES.map((b) => (
              <span
                key={b.id}
                className={cn(
                  "winner-gloss-bubble",
                  b.side === "left" ? "winner-gloss-bubble-left" : "winner-gloss-bubble-right",
                  winner === "A" ? "winner-gloss-bubble-red" : "winner-gloss-bubble-blue"
                )}
                style={{
                  width: `${b.sizePx}px`,
                  height: `${b.sizePx}px`,
                  animationDuration: `${b.durationSec}s`,
                  animationDelay: `${b.delaySec}s`,
                  ["--start-y" as string]: `${b.startY}vh`,
                  ["--mid-x" as string]: `${b.midX}vw`,
                  ["--mid-y" as string]: `${b.midY}vh`,
                  ["--end-x" as string]: `${b.endX}vw`,
                }}
              />
            ))}
          </div>

          {/* Focal-point Central Winner Card (clean UPnROLL brutalist aesthetic, always crisp & readable) */}
          <div
            className={cn(
              "relative z-20 flex w-full max-w-xl flex-col items-center rounded-xl border-[4px] border-black bg-white px-8 py-10 text-center sm:px-12",
              winner === "A"
                ? "shadow-[0_0_60px_rgba(200,16,46,0.55),12px_12px_0_0_#c8102e]"
                : "shadow-[0_0_60px_rgba(29,78,216,0.55),12px_12px_0_0_#1d4ed8]"
            )}
          >
            <div className="winner-crown-badge mb-4 flex size-20 items-center justify-center rounded-full border-[3px] border-black bg-amber-400 text-black shadow-[4px_4px_0_0_#000]">
              <Crown className="size-11 stroke-[2.2]" aria-hidden="true" />
            </div>

            <p className="text-display text-sm font-bold uppercase tracking-[0.34em] text-neutral-600">
              WINNER
            </p>

            <h2 className="text-display mt-2 text-4xl font-bold uppercase leading-tight tracking-wide text-black sm:text-6xl">
              {displayName(winner)}
            </h2>

            <span
              className={cn(
                "mt-4 inline-block rounded border-2 border-black px-4 py-1 text-xs font-bold uppercase tracking-[0.22em] text-white shadow-[3px_3px_0_0_#000]",
                winner === "A" ? "bg-brand-red" : "bg-blue-700"
              )}
            >
              {winner === "A" ? "Red Corner" : "Blue Corner"}
            </span>

            <p className="mt-4 text-sm font-bold uppercase tracking-wider text-neutral-800">
              {snapshot.resultMethod || "Official Result"} · Final Score {total(scores.A)} – {total(scores.B)}
            </p>

            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button type="button" onClick={() => setWinnerDismissed(true)} className={utilityBtn}>
                Inspect Scorecard
              </button>
              {props.backHref && (
                <Link
                  href={props.backHref}
                  className="inline-flex min-h-9 items-center rounded-md border-2 border-black bg-black px-4 text-xs font-bold uppercase tracking-wider text-white hover:bg-neutral-800"
                >
                  Back to Matches
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FinishDialog({
  finish,
  working,
  names,
  scores,
  onCancel,
  onConfirm,
}: {
  finish: Finish | null;
  working: boolean;
  names: Record<Side, string>;
  scores: Record<Side, number>;
  onCancel: () => void;
  onConfirm: (finish: Finish, side: Side | null) => void;
}) {
  return (
    <Dialog open={finish !== null} onOpenChange={(open) => !open && !working && onCancel()}>
      <DialogContent className="max-w-lg border-2 border-black bg-white shadow-[8px_8px_0_0_#000]">
        {finish && (
          <>
            <DialogHeader>
              <DialogTitle className="text-display text-2xl font-bold uppercase tracking-wide">
                {finish.side
                  ? `${names[finish.side]} wins by ${finish.label}?`
                  : finish.askWinner
                    ? `${finish.label} — Select Winner`
                    : finish.code === "POINTS"
                      ? "Record a Draw?"
                      : `End Match · ${finish.label}`}
              </DialogTitle>
              <DialogDescription>
                Finalizes the match, records the official winner, and updates bracket &amp; rankings.
              </DialogDescription>
            </DialogHeader>

            {/* Prominent Final Red vs Blue Score Summary */}
            <div className="grid grid-cols-2 gap-3 py-2">
              <div
                className={cn(
                  "flex flex-col items-center rounded-lg border-2 p-3 text-center",
                  finish.side === "A" ? "border-brand-red bg-rose-50 ring-2 ring-brand-red" : "border-black/25 bg-[#faf8f5]"
                )}
              >
                <span className="rounded bg-brand-red px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white">
                  Red Corner
                </span>
                <p className="text-display mt-1.5 line-clamp-1 text-base font-bold uppercase text-black">{names.A}</p>
                <p className="text-display mt-1 text-4xl font-bold tabular-nums text-brand-red">{total(scores.A)}</p>
              </div>
              <div
                className={cn(
                  "flex flex-col items-center rounded-lg border-2 p-3 text-center",
                  finish.side === "B" ? "border-blue-700 bg-blue-50 ring-2 ring-blue-700" : "border-black/25 bg-[#faf8f5]"
                )}
              >
                <span className="rounded bg-blue-700 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white">
                  Blue Corner
                </span>
                <p className="text-display mt-1.5 line-clamp-1 text-base font-bold uppercase text-black">{names.B}</p>
                <p className="text-display mt-1 text-4xl font-bold tabular-nums text-blue-700">{total(scores.B)}</p>
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button variant="outline" className="border-2 border-black" disabled={working} onClick={onCancel}>
                Cancel
              </Button>
              {!finish.askWinner ? (
                <Button
                  disabled={working}
                  loading={working}
                  className="border-2 border-black bg-black text-white hover:bg-neutral-800"
                  onClick={() => onConfirm(finish, finish.side)}
                >
                  Confirm Official Result
                </Button>
              ) : (
                (["A", "B"] as const).map((side) => (
                  <Button
                    key={side}
                    disabled={working}
                    className={cn("border-2 border-black text-white", CORNER[side].panel)}
                    onClick={() => onConfirm(finish, side)}
                  >
                    {names[side]}
                  </Button>
                ))
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
