"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Crown,
  Flag,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Square,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
const SCORE_TOAST_DURATION_MS = 2800;
const MAX_SCORE_TOASTS = 2;

/** Primary Red & Blue competitor colors preserved; scoring action buttons use toned-down accents. */
const CORNER = {
  A: {
    title: "Red",
    panel: "bg-brand-red",
    text: "text-brand-red",
    toastBg: "border-black bg-brand-red text-white shadow-[6px_6px_0_0_#000]",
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
    toastBg: "border-black bg-blue-700 text-white shadow-[6px_6px_0_0_#000]",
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
  endY: number;
  durationSec: number;
  delaySec: number;
};

/** 110 multi-size glossy bubbles & bright particles gushing continuously from BOTH ends across the whole viewport. */
const WINNER_BUBBLES: BubbleSpec[] = Array.from({ length: 110 }, (_, idx) => {
  const side: "left" | "right" = idx % 2 === 0 ? "left" : "right";
  const seq = Math.floor(idx / 2); // 0..54 per side
  // 3 visual size tiers: large hero glossy bubbles (58-106px), medium bubbles (28-54px), fast sparkle orbs (10-24px)
  const tier = seq % 3;
  const sizePx =
    tier === 0
      ? 58 + ((seq * 17) % 48)
      : tier === 1
        ? 28 + ((seq * 13) % 27)
        : 10 + ((seq * 7) % 15);
  const startY = 8 + ((seq * 23) % 94); // gushes across the ENTIRE vertical edge (8vh..101vh)
  const midX = 10 + ((seq * 19) % 38); // sweeps 10vw..47vw inward from each flank
  const midY = Math.max(-6, startY - 22 - ((seq * 11) % 36));
  const endX = midX + 8 + ((seq * 9) % 24);
  const endY = Math.max(-24, midY - 28 - ((seq * 7) % 24));
  const durationSec = tier === 2 ? 1.7 + ((idx * 5) % 10) * 0.14 : 2.3 + ((idx * 7) % 14) * 0.18;
  const delaySec = -(((idx * 13) % 36) * 0.13);
  return { id: idx, side, sizePx, startY, midX, midY, endX, endY, durationSec, delaySec };
});

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");
const total = (n: number) => (n < 0 ? `−${Math.abs(n)}` : String(n));

type Pending = { key: string; side: Side; value: number; label: string };
type ScoreToast = { id: string; side: Side; label: string; points: number };

type EndMatchFlow = {
  step: "select" | "confirm";
  outcomeCode: string;
  outcomeLabel: string;
  winnerSide: Side | null;
};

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
  const [soundOn, setSoundOn] = useState(true);
  const [streamConnected, setStreamConnected] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Unified prominent scoring notification stack (identical for 2-pt, 3-pt, 4-pt; lives inside rootRef for Fullscreen!)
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
  const finalizingRef = useRef(false);

  // Fullscreen-safe in-panel End Match / Record Result flow (renders inside rootRef — never exits Fullscreen!)
  const [endFlow, setEndFlow] = useState<EndMatchFlow | null>(null);

  // Full-screen opaque Winner Announcement overlay (auto-shows on newly completed match; reopenable via Show Winner)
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
      setEndFlow(null);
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

  // Start / Stop Match controls (Stop Match pauses match & timer without finalizing!)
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

  // Scoring action: EVERY point value (+2, +3, +4...) triggers identical prominent notification + FX!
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

  const scores: Record<Side, number> = { A: snapshot.scoreA, B: snapshot.scoreB };
  for (const p of pending) scores[p.side] += p.value;
  const leader: Side | null = scores.A > scores.B ? "A" : scores.B > scores.A ? "B" : null;
  const winner: Side | null =
    snapshot.winnerRegistrationId === props.registrationAId
      ? "A"
      : snapshot.winnerRegistrationId === props.registrationBId
        ? "B"
        : null;

  // Authoritative finalization helper (duplicate-finalization safe!)
  const executeFinalize = async (outcomeCode: string, outcomeLabel: string, side: Side | null) => {
    if (completed || finalizingRef.current) return;
    finalizingRef.current = true;
    setError(null);
    setWorking(true);
    try {
      const winnerRegistrationId = side ? (side === "A" ? props.registrationAId : props.registrationBId) : null;
      const result = await enqueue(() =>
        finishMatchAction(eventId, {
          matchId,
          outcomeCode,
          winnerRegistrationId,
          idempotencyKey: crypto.randomUUID(),
          expectedVersion: versionRef.current,
        })
      );
      if (!result.error) {
        setEndFlow(null);
        setWinnerDismissed(false);
        fx.winnerFx(
          rootRef.current,
          side,
          outcomeCode === "SUBMISSION" ? "Submission!" : side ? `${CORNER[side].title} wins!` : outcomeLabel
        );
      }
    } finally {
      setWorking(false);
      finalizingRef.current = false;
    }
  };

  // Double-click Submission protection on the main board (1st click arms, 2nd confirms immediately)
  const submissionOutcome = rules.outcomes.find((o) => o.code === "SUBMISSION");
  const handleSubmissionClick = async (side: Side) => {
    if (!submissionOutcome || completed || !live || working || finalizingRef.current) return;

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
    await executeFinalize(submissionOutcome.code, submissionOutcome.label, side);
  };

  // Open the in-fullscreen End Match / Record Result workflow (pauses running clock first, stays 100% inside Fullscreen!)
  const openEndMatchModal = (preselectedOutcomeCode?: string) => {
    if (completed || finalizingRef.current) return;
    clearArmedSubmission();
    if (running) void mutateTimer({ action: "PAUSE" });

    const pointsOutcome = rules.outcomes.find((o) => o.code === "POINTS");
    const chosen =
      (preselectedOutcomeCode ? rules.outcomes.find((o) => o.code === preselectedOutcomeCode) : null) ??
      (leader && pointsOutcome ? pointsOutcome : rules.outcomes[0]);

    if (!chosen) {
      setError("No official result outcomes are configured for this event.");
      return;
    }

    const isPoints = chosen.code === "POINTS";
    const initialWinner: Side | null = isPoints ? leader : null;
    // If preselected a non-ambiguous Points result with a clear leader, go straight to confirm step!
    const jumpToConfirm = Boolean(preselectedOutcomeCode && isPoints && leader && rules.winByHighestScore);

    setEndFlow({
      step: jumpToConfirm ? "confirm" : "select",
      outcomeCode: chosen.code,
      outcomeLabel: chosen.label,
      winnerSide: initialWinner,
    });
  };

  const selectedOutcomeConfig = useMemo(
    () => (endFlow ? rules.outcomes.find((o) => o.code === endFlow.outcomeCode) ?? null : null),
    [endFlow, rules.outcomes]
  );

  const canProceedEndFlow = useMemo(() => {
    if (!endFlow || !selectedOutcomeConfig) return false;
    if (selectedOutcomeConfig.code === "POINTS") {
      if (!rules.winByHighestScore) return false;
      if (!leader && !rules.allowTies) return false;
      return true;
    }
    if (selectedOutcomeConfig.requiresExplicitWinner) {
      return endFlow.winnerSide !== null;
    }
    return true;
  }, [endFlow, selectedOutcomeConfig, rules.winByHighestScore, rules.allowTies, leader]);

  const showWinnerOverlay = completed && Boolean(winner) && !winnerDismissed;

  const errorBox = error && (
    <div
      role="alert"
      className="fixed inset-x-3 bottom-3 z-[98] mx-auto flex max-w-xl items-center justify-between gap-3 border-2 border-black bg-[#faf8f5] px-4 py-3 text-left text-sm font-semibold text-brand-red shadow-[4px_4px_0_0_#000]"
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

      {/* PROMINENT UNIFIED SCORING NOTIFICATION POP-UP (identical for +2, +3, +4...; fullscreen-safe!) */}
      {scoreToasts.length > 0 && (
        <div
          aria-live="polite"
          aria-label="Scoring notification"
          className="pointer-events-none fixed left-1/2 top-4 z-[82] flex w-[min(92vw,30rem)] -translate-x-1/2 flex-col items-center gap-2"
        >
          {scoreToasts.map((t) => (
            <div
              key={t.id}
              className={cn(
                "score-toast-enter flex w-full flex-col items-center rounded-xl border-[3px] px-6 py-3 text-center",
                CORNER[t.side].toastBg
              )}
            >
              <p className="text-display text-2xl font-black uppercase leading-none tracking-wider sm:text-3xl">
                {t.label}
              </p>
              <p className="mt-1.5 inline-flex items-center gap-2 rounded bg-black/30 px-3 py-0.5 text-sm font-extrabold uppercase tracking-[0.2em] text-white sm:text-base">
                <span>{CORNER[t.side].title}</span>
                <span>·</span>
                <span className="tabular-nums">+{t.points} {t.points === 1 ? "POINT" : "POINTS"}</span>
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Top Utility Bar: Back | Match & LIVE Indicator | Start Match, Stop Match, End Match, Sound, Fullscreen */}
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
            {live ? "LIVE" : completed ? "COMPLETED" : "PAUSED"}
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
              className={utilityBtn}
              title="Pause the match timer without finalizing the match"
            >
              <Square className="size-3.5" aria-hidden="true" />
              <span>Stop Match</span>
            </button>
          )}
          {!completed && (
            <button
              type="button"
              disabled={working}
              onClick={() => openEndMatchModal()}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border-2 border-black bg-rose-800 px-3.5 text-xs font-bold uppercase tracking-wider text-white shadow-[2px_2px_0_0_#000] hover:bg-rose-900 disabled:opacity-40"
            >
              <Flag className="size-3.5" aria-hidden="true" />
              <span>End Match</span>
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
          className="flex flex-wrap items-center justify-center gap-3 rounded-lg border-2 border-black bg-black px-4 py-3 text-center text-white"
        >
          <span className="text-display text-lg uppercase tracking-wide sm:text-xl">
            {completed
              ? winner
                ? `${displayName(winner)} (${CORNER[winner].title}) wins · ${snapshot.resultMethod} (${total(scores.A)} – ${total(scores.B)})`
                : `Match over · ${snapshot.resultMethod}`
              : timeUp
                ? leader
                  ? `Time · ${displayName(leader)} leads ${total(scores[leader])} to ${total(scores[leader === "A" ? "B" : "A"])}`
                  : "Time · Scores are level"
                : "Match is paused — click Start Match to resume live scoring"}
          </span>
          {!completed && timeUp && (
            <button
              type="button"
              onClick={() => openEndMatchModal(leader ? "POINTS" : undefined)}
              className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded border-2 border-white bg-brand-red px-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-rose-700"
            >
              <Flag className="size-3.5" />
              <span>End Match &amp; Record Result</span>
            </button>
          )}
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

      {/* Quick In-Fullscreen Result Triggers (all open the fullscreen-safe End Match modal inside rootRef!) */}
      {!completed && (
        <section className="space-y-2.5 border-t-[3px] border-black pt-4" aria-label="End match and record result">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-display inline-block bg-[#faf8f5] px-2 py-0.5 text-base font-semibold uppercase tracking-wider">
              End Match / Record Result
            </h2>
            <button
              type="button"
              disabled={working}
              onClick={() => openEndMatchModal()}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border-2 border-black bg-black px-3.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-neutral-800 disabled:opacity-40"
            >
              <Flag className="size-3.5" />
              <span>End Match</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {rules.outcomes.map((o) => {
              const byPoints = o.code === "POINTS";
              const blocked = byPoints && (!rules.winByHighestScore || (!leader && !rules.allowTies));
              return (
                <button
                  key={o.code}
                  type="button"
                  disabled={working || blocked}
                  onClick={() => openEndMatchModal(o.code)}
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

      {/* ========================================================================
          IN-FULLSCREEN END MATCH & RECORD RESULT WORKFLOW
          Rendered directly inside rootRef (NO document.body portal!) so the
          administrator NEVER leaves Fullscreen to record & confirm a result.
         ======================================================================== */}
      {endFlow && !completed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="End match and record official result"
          className="fixed inset-0 z-[88] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-xl border-[3px] border-black bg-white p-6 text-black shadow-[10px_10px_0_0_#000]">
            <div className="flex items-start justify-between gap-3 border-b-2 border-black/15 pb-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-brand-red">
                  {endFlow.step === "select" ? "Step 1 of 2 · End Match" : "Step 2 of 2 · Final Confirmation"}
                </p>
                <h2 className="text-display mt-0.5 text-2xl font-bold uppercase tracking-wide">
                  {endFlow.step === "select" ? "Record Official Result" : "Confirm Official Result"}
                </h2>
              </div>
              <button
                type="button"
                disabled={working}
                onClick={() => setEndFlow(null)}
                aria-label="Close end match dialog"
                className="inline-flex size-9 cursor-pointer items-center justify-center rounded-md border-2 border-black bg-[#faf8f5] text-black hover:bg-neutral-200 disabled:opacity-40"
              >
                <X className="size-4" />
              </button>
            </div>

            {endFlow.step === "select" ? (
              <div className="mt-4 space-y-5">
                {/* 1. Select Result Method */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-neutral-700">
                    1. Select Result Method
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {rules.outcomes.map((o) => {
                      const active = endFlow.outcomeCode === o.code;
                      return (
                        <button
                          key={o.code}
                          type="button"
                          onClick={() => {
                            const isPoints = o.code === "POINTS";
                            setEndFlow({
                              step: "select",
                              outcomeCode: o.code,
                              outcomeLabel: o.label,
                              winnerSide: isPoints ? leader : endFlow.winnerSide,
                            });
                          }}
                          className={cn(
                            "min-h-10 cursor-pointer rounded-md border-2 px-3 py-2 text-xs font-bold uppercase tracking-wider transition-colors",
                            active
                              ? "border-black bg-black text-white shadow-[2px_2px_0_0_#c8102e]"
                              : "border-black/40 bg-[#faf8f5] text-black hover:border-black hover:bg-neutral-200"
                          )}
                        >
                          {o.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Score Summary & Winner Selection */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-neutral-700">
                    {selectedOutcomeConfig?.code === "POINTS"
                      ? "2. Points Evaluation (From Final Score)"
                      : "2. Select Winning Competitor"}
                  </p>

                  {selectedOutcomeConfig?.code === "POINTS" && !leader && !rules.allowTies && (
                    <p className="rounded border-2 border-brand-red bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-900">
                      Scores are currently tied ({total(scores.A)} – {total(scores.B)}). Select Referee Decision or another
                      outcome to determine the winner.
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    {(["A", "B"] as const).map((side) => {
                      const isPoints = selectedOutcomeConfig?.code === "POINTS";
                      const chosen = isPoints ? leader === side : endFlow.winnerSide === side;
                      const interactive = !isPoints && Boolean(selectedOutcomeConfig?.requiresExplicitWinner);

                      return (
                        <button
                          key={side}
                          type="button"
                          disabled={!interactive}
                          onClick={() => {
                            if (!interactive) return;
                            setEndFlow((prev) => (prev ? { ...prev, winnerSide: side } : prev));
                          }}
                          className={cn(
                            "flex flex-col items-center rounded-lg border-2 p-4 text-center transition-all",
                            interactive ? "cursor-pointer" : "cursor-default",
                            chosen
                              ? side === "A"
                                ? "border-brand-red bg-rose-50 ring-2 ring-brand-red shadow-[4px_4px_0_0_#000]"
                                : "border-blue-700 bg-blue-50 ring-2 ring-blue-700 shadow-[4px_4px_0_0_#000]"
                              : "border-black/30 bg-[#faf8f5] hover:border-black"
                          )}
                        >
                          <span
                            className={cn(
                              "rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white",
                              CORNER[side].panel
                            )}
                          >
                            {CORNER[side].title} Corner
                          </span>
                          <p className="text-display mt-2 line-clamp-2 text-lg font-bold uppercase leading-tight text-black">
                            {displayName(side)}
                          </p>
                          <span className="mt-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                            Score
                          </span>
                          <span className={cn("text-display text-5xl font-bold leading-none tabular-nums", CORNER[side].text)}>
                            {total(scores[side])}
                          </span>
                          <span
                            className={cn(
                              "mt-3 inline-flex items-center gap-1 rounded px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider",
                              chosen ? "bg-black text-white" : "bg-neutral-200 text-neutral-600"
                            )}
                          >
                            {chosen && <Check className="size-3" />}
                            {chosen ? "Winner" : isPoints ? "—" : "Select Winner"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-2 border-t border-black/15 pt-4">
                  <button type="button" onClick={() => setEndFlow(null)} className={utilityBtn}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!canProceedEndFlow}
                    onClick={() =>
                      setEndFlow((prev) =>
                        prev
                          ? {
                              ...prev,
                              step: "confirm",
                              winnerSide: prev.outcomeCode === "POINTS" ? leader : prev.winnerSide,
                            }
                          : prev
                      )
                    }
                    className="inline-flex min-h-10 cursor-pointer items-center rounded-md border-2 border-black bg-black px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Review &amp; Confirm →
                  </button>
                </div>
              </div>
            ) : (
              /* Step 2: Review Final Scores, Method & Winner -> Confirm Official Result */
              <div className="mt-4 space-y-5">
                <div className="grid grid-cols-2 gap-3">
                  {(["A", "B"] as const).map((side) => {
                    const isSelectedWinner = endFlow.winnerSide === side;
                    return (
                      <div
                        key={side}
                        className={cn(
                          "flex flex-col items-center rounded-lg border-2 p-4 text-center",
                          isSelectedWinner
                            ? side === "A"
                              ? "border-brand-red bg-rose-50 ring-2 ring-brand-red"
                              : "border-blue-700 bg-blue-50 ring-2 ring-blue-700"
                            : "border-black/20 bg-neutral-100 opacity-75"
                        )}
                      >
                        <span
                          className={cn(
                            "rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white",
                            CORNER[side].panel
                          )}
                        >
                          {CORNER[side].title} Corner
                        </span>
                        <p className="text-display mt-2 text-lg font-bold uppercase text-black">{displayName(side)}</p>
                        <p className={cn("text-display mt-1 text-5xl font-bold tabular-nums", CORNER[side].text)}>
                          {total(scores[side])}
                        </p>
                        {isSelectedWinner && (
                          <span className="mt-2 rounded bg-black px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                            Official Winner
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-lg border-2 border-black bg-[#faf8f5] p-4 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Result Method
                    </span>
                    <span className="font-bold uppercase">{endFlow.outcomeLabel}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Official Winner
                    </span>
                    <span className="font-bold uppercase">
                      {endFlow.winnerSide
                        ? `${displayName(endFlow.winnerSide)} (${CORNER[endFlow.winnerSide].title})`
                        : "Draw / No Winner"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap justify-between gap-2 border-t border-black/15 pt-4">
                  <button
                    type="button"
                    disabled={working}
                    onClick={() => setEndFlow((prev) => (prev ? { ...prev, step: "select" } : prev))}
                    className={utilityBtn}
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    disabled={working}
                    onClick={() =>
                      void executeFinalize(endFlow.outcomeCode, endFlow.outcomeLabel, endFlow.winnerSide)
                    }
                    className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-md border-2 border-black bg-black px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-neutral-800 disabled:opacity-40"
                  >
                    <Check className="size-4" />
                    <span>{working ? "Finalizing…" : "Confirm Official Result"}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================
          100% OPAQUE FULL-SCREEN WINNER ANNOUNCEMENT
          Completely hides the underlying Scoring Panel + 110 glossy Red/Blue
          bubbles & particles gushing energetically from BOTH sides of the screen!
         ======================================================================== */}
      {showWinnerOverlay && winner && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Winner announcement"
          className={cn(
            "fixed inset-0 z-[92] flex items-center justify-center overflow-hidden p-6",
            winner === "A" ? "winner-stage-red" : "winner-stage-blue"
          )}
        >
          {/* 110 Glossy multi-size bubbles & bright particles gushing from BOTH left and right ends */}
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
                  ["--end-y" as string]: `${b.endY}vh`,
                }}
              />
            ))}
          </div>

          {/* Crisp Focal-Point Central Winner Card */}
          <div
            className={cn(
              "relative z-30 flex w-full max-w-xl flex-col items-center rounded-xl border-[4px] border-black bg-white px-8 py-10 text-center sm:px-12",
              winner === "A"
                ? "shadow-[0_0_80px_rgba(220,38,38,0.65),12px_12px_0_0_#c8102e]"
                : "shadow-[0_0_80px_rgba(37,99,235,0.65),12px_12px_0_0_#1d4ed8]"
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
