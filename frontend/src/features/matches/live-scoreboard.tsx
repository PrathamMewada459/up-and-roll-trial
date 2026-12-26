"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import {
  finishMatchAction,
  loadScoreboardAction,
  scoreAction,
  startMatchAction,
  undoScoreAction,
} from "./scoreboard-actions";
import {
  clockOfLength,
  currentTime,
  formatClock,
  parseClock,
  pauseClock,
  remainingMs,
  startClock,
  tingsForSecond,
  type Clock,
} from "./scoreboard-clock";
import * as fx from "./scoreboard-effects";
import type { ScoreboardProps, ScoreboardResult, Side } from "./scoreboard-types";

const PRESET_MINUTES = [2, 3, 4, 5, 6];
const LENGTH_STEPS = [
  { label: "−1 min", seconds: -60 },
  { label: "+1 min", seconds: 60 },
  { label: "−10 sec", seconds: -10 },
  { label: "+10 sec", seconds: 10 },
];
const SYNC_MS = 5000;

const CORNER = {
  A: { title: "Red", panel: "bg-brand-red", text: "text-brand-red", border: "border-brand-red" },
  B: { title: "Blue", panel: "bg-blue-700", text: "text-blue-700", border: "border-blue-700" },
} as const;

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");
const total = (n: number) => (n < 0 ? `−${Math.abs(n)}` : String(n));

type Pending = { key: string; side: Side; value: number; label: string };
type Finish = { code: string; label: string; side: Side | null; askWinner: boolean };
type Saved = { clock: Clock; names: Record<Side, string> };

const noSubscribe = () => () => {};

/** The clock is kept in this browser, so the board is only drawn once that storage can be read. */
export function LiveScoreboard(props: ScoreboardProps) {
  const inBrowser = useSyncExternalStore(noSubscribe, () => true, () => false);
  if (!inBrowser) return <p className="py-16 text-center text-sm text-muted-foreground">Loading scoreboard…</p>;
  return <Board {...props} />;
}

function readSaved(key: string, nameA: string, nameB: string): Saved {
  let raw: Partial<Saved> | null = null;
  try {
    raw = JSON.parse(localStorage.getItem(key) ?? "null") as Partial<Saved> | null;
  } catch {
    // Unreadable storage falls back to a fresh clock.
  }
  return { clock: parseClock(raw?.clock), names: { A: raw?.names?.A ?? nameA, B: raw?.names?.B ?? nameB } };
}

function Board(props: ScoreboardProps) {
  const { eventId, matchId, rules } = props;
  const storageKey = `upnroll:scoreboard:${matchId}`;
  const [saved] = useState(() => readSaved(storageKey, props.nameA, props.nameB));
  const [clock, setClock] = useState(saved.clock);
  const [names, setNames] = useState(saved.names);
  const [now, setNow] = useState(() => Date.now());
  const [snapshot, setSnapshot] = useState(props.initial);
  const [pending, setPending] = useState<Pending[]>([]);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [finish, setFinish] = useState<Finish | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  const rootRef = useRef<HTMLDivElement>(null);
  const clockRef = useRef<HTMLDivElement>(null);
  const panelRefs = useRef<Record<Side, HTMLDivElement | null>>({ A: null, B: null });
  const versionRef = useRef(props.initial.version);
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const queuedRef = useRef(0);

  const live = snapshot.status === "LIVE";
  const completed = snapshot.status === "COMPLETED";
  const canStart = snapshot.status === "SCHEDULED" || snapshot.status === "DELAYED";
  const secondsLeft = Math.ceil(remainingMs(clock, now) / 1000);
  const running = clock.endsAt !== null;
  const timeUp = secondsLeft === 0;
  const displayName = (side: Side) => names[side].trim() || CORNER[side].title;

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ clock, names }));
    } catch {
      // Private browsing can refuse storage; the board still works until reload.
    }
  }, [storageKey, clock, names]);

  const accept = useCallback((result: ScoreboardResult) => {
    // A slow background sync must never overwrite a newer score.
    if (result.snapshot && result.snapshot.version >= versionRef.current) {
      versionRef.current = result.snapshot.version;
      setSnapshot(result.snapshot);
    }
  }, []);

  /** Saves run one at a time, so quick taps each use the version left by the tap before. */
  const enqueue = useCallback(
    (change: () => Promise<ScoreboardResult>, rejected?: string) => {
      queuedRef.current += 1;
      const job = queueRef.current.then(async () => {
        let result: ScoreboardResult;
        try {
          result = await change();
        } catch {
          result = { error: "Couldn't reach the server. Check the score before you carry on." };
        }
        accept(result);
        if (result.error) setError(result.snapshot && rejected ? rejected : result.error);
        queuedRef.current -= 1;
        return result;
      });
      queueRef.current = job;
      return job;
    },
    [accept]
  );

  useEffect(() => {
    if (!running) return;
    let last: number | null = null;
    const id = setInterval(() => {
      const at = Date.now();
      const second = Math.ceil(remainingMs(clock, at) / 1000);
      setNow(at);
      if (second === 0) {
        clearInterval(id);
        setClock(pauseClock(clock, at));
        fx.timeUpFx(rootRef.current);
        return;
      }
      if (last !== null && second !== last) {
        const tings = tingsForSecond(second);
        if (tings) fx.tingFx(clockRef.current, tings);
      }
      last = second;
    }, 100);
    return () => clearInterval(id);
  }, [clock, running]);

  // Picks up points a judge records from another device.
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => {
      if (document.hidden || queuedRef.current > 0) return;
      loadScoreboardAction(matchId).then(accept, () => {});
    }, SYNC_MS);
    return () => clearInterval(id);
  }, [live, matchId, accept]);

  const pause = () => {
    const at = currentTime();
    setNow(at);
    setClock((c) => pauseClock(c, at));
  };

  const toggleClock = () => {
    fx.clockFx(!running);
    if (running) return pause();
    const at = currentTime();
    setNow(at);
    setClock((c) => startClock(c, at));
  };

  const start = async () => {
    setError(null);
    setWorking(true);
    const result = await enqueue(() => startMatchAction(eventId, matchId));
    setWorking(false);
    if (!result.error) fx.fightFx(rootRef.current);
  };

  const score = async (type: "POINT" | "PENALTY", side: Side, code: string, label: string, value: number) => {
    const key = crypto.randomUUID();
    setPending((p) => [...p, { key, side, value, label }]);
    if (type === "POINT") fx.pointFx(rootRef.current, panelRefs.current[side], side, label, value);
    else fx.penaltyFx(rootRef.current, Math.abs(value));
    await enqueue(
      () => scoreAction({ matchId, type, side, code, idempotencyKey: key, expectedVersion: versionRef.current }),
      `${label} for ${CORNER[side].title} wasn't added. Check the score, then tap it again if it's missing.`
    );
    setPending((p) => p.filter((e) => e.key !== key));
  };

  const lastEntry = snapshot.entries.at(-1);
  const undo = async () => {
    if (!lastEntry) return;
    setError(null);
    setWorking(true);
    fx.undoFx();
    await enqueue(() =>
      undoScoreAction({
        matchId,
        eventId: lastEntry.id,
        idempotencyKey: crypto.randomUUID(),
        expectedVersion: versionRef.current,
      })
    );
    setWorking(false);
  };

  const askFinish = (next: Finish) => {
    if (running) pause();
    setFinish(next);
  };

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
      fx.winnerFx(rootRef.current, side, outcome.code === "SUBMISSION" ? "Submission!" : side ? `${CORNER[side].title} wins!` : "Match over");
    }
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
  const saving = working || pending.length > 0;
  const submission = rules.outcomes.find((o) => o.code === "SUBMISSION");

  const errorBox = error && (
    <div
      role="alert"
      className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-xl items-center justify-between gap-3 border-2 border-black bg-white px-4 py-3 text-left text-sm font-semibold text-brand-red shadow-[4px_4px_0_0_#000]"
    >
      <span>{error}</span>
      <button
        type="button"
        className="min-h-11 shrink-0 rounded-lg border-2 border-black px-3 text-black"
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
        <p className="mt-2 text-sm text-muted-foreground">Set the points for this event before you open the scoreboard.</p>
        <Button asChild className="mt-4">
          <Link href={`/admin/events/${eventId}/scoring-rules`}>Set scoring rules</Link>
        </Button>
      </div>
    );
  }

  if (!live && !completed) {
    return (
      <div className="mx-auto mt-6 max-w-lg space-y-5 border-2 border-black bg-white p-6 text-center shadow-[8px_8px_0_0_#000] sm:p-8">
        <p className="text-sm font-semibold text-muted-foreground">
          {[props.divisionName, props.mat].filter(Boolean).join(" · ")}
        </p>
        <h1 className="text-display text-2xl font-semibold uppercase break-words sm:text-3xl">
          {displayName("A")} vs {displayName("B")}
        </h1>
        {canStart ? (
          <p className="text-sm text-muted-foreground">The timer and scoreboard open once the match is started.</p>
        ) : (
          <p className="text-sm text-muted-foreground">This match can&apos;t be started right now.</p>
        )}
        {errorBox}
        <Button
          size="lg"
          className="w-full"
          disabled={!canStart || working}
          loading={working}
          onClick={() => {
            fx.unlockSound();
            void start();
          }}
        >
          Start match
        </Button>
      </div>
    );
  }

  const control = "min-h-12 rounded-lg border-2 border-black bg-white px-4 text-sm font-bold disabled:border-neutral-400 disabled:text-neutral-400";

  return (
    <>
      {/* Outside the board: the shake effect would otherwise drag this fixed bar along. */}
      {errorBox}
      <div
        ref={rootRef}
        className="mt-3 space-y-5 border-2 border-black bg-[#fbfaf8] bg-[radial-gradient(#000_1px,transparent_1.15px)] bg-[length:12px_12px] p-3 sm:p-6"
        onPointerDown={(e) => {
          const button = (e.target as Element).closest("button");
          if (!button || button.disabled) return;
          fx.unlockSound();
          fx.tapFx(button);
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
          <span className="bg-white px-2 py-1">{[props.divisionName, props.mat].filter(Boolean).join(" · ")}</span>
          <button
            type="button"
            aria-pressed={soundOn}
            className={control}
            onClick={() => {
              fx.setMuted(soundOn);
              setSoundOn(!soundOn);
            }}
          >
            {soundOn ? "Sound on" : "Sound off"}
          </button>
        </div>

        <section className="flex flex-col items-center gap-3 border-b-[3px] border-black pb-5" aria-label="Match timer">
          <h1 className="text-display bg-white px-3 py-0.5 text-lg font-semibold uppercase tracking-[0.18em]">Timer</h1>
          <div
            ref={clockRef}
            role="timer"
            className={cn(
              "text-display rounded-xl border-[3px] border-black bg-white px-6 py-2 text-8xl font-bold leading-none tabular-nums sm:text-9xl",
              secondsLeft <= 30 && "text-brand-red"
            )}
          >
            {formatClock(secondsLeft)}
          </div>
          {!completed && (
            <>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  disabled={timeUp}
                  onClick={toggleClock}
                  className={cn(control, "min-w-32 bg-black text-white")}
                >
                  {running ? "Pause" : clock.leftMs < clock.lengthSec * 1000 ? "Resume" : "Start timer"}
                </button>
                <button type="button" className={control} disabled={running} onClick={() => setClock(clockOfLength(clock.lengthSec))}>
                  Reset timer
                </button>
                <button type="button" className={control} disabled={!lastEntry || saving} onClick={undo}>
                  Undo last action
                </button>
              </div>
              <div
                className={cn("flex flex-wrap items-center justify-center gap-2", running && "max-sm:hidden")}
                role="group"
                aria-label="Match length"
              >
                <span className="bg-white px-2 py-1 text-sm font-semibold">Match length {formatClock(clock.lengthSec)}</span>
                {PRESET_MINUTES.map((m) => {
                  const on = clock.lengthSec === m * 60;
                  return (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={on}
                      disabled={running}
                      onClick={() => setClock(clockOfLength(m * 60))}
                      className={cn(control, "min-h-11 px-3", on && "bg-black text-white")}
                    >
                      {m} min
                    </button>
                  );
                })}
                {LENGTH_STEPS.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    disabled={running}
                    onClick={() => setClock(clockOfLength(clock.lengthSec + s.seconds))}
                    className={cn(control, "min-h-11 px-3")}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </section>

        {(completed || timeUp) && (
          <div role="status" className="text-display rounded-lg bg-black p-4 text-center text-xl uppercase text-white sm:text-2xl">
            {completed
              ? winner
                ? `${displayName(winner)} wins · ${snapshot.resultMethod}`
                : `Match over · ${snapshot.resultMethod}`
              : leader
                ? `Time · ${displayName(leader)} leads ${total(scores[leader])} to ${total(scores[leader === "A" ? "B" : "A"])}`
                : "Time · Scores are level"}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 sm:gap-4 lg:gap-6">
          {(["A", "B"] as const).map((side) => {
            const corner = CORNER[side];
            const entries = [...snapshot.entries, ...pending.map((p) => ({ ...p, id: p.key }))].filter((e) => e.side === side);
            const last = entries.at(-1);
            return (
              <section
                key={side}
                aria-label={`${corner.title} corner`}
                className={cn("flex min-w-0 flex-col gap-3 lg:flex-row lg:items-start lg:gap-4", side === "B" && "lg:flex-row-reverse")}
              >
                {!completed && (
                  <div className="order-2 flex shrink-0 flex-col gap-2 lg:order-none lg:w-44">
                    {rules.points.map((p) => (
                      <button
                        key={p.code}
                        type="button"
                        disabled={working}
                        onClick={() => score("POINT", side, p.code, p.label, p.points)}
                        className={cn(
                          "flex min-h-13 items-center justify-between gap-1 rounded-lg border-2 bg-white px-2 py-1 sm:px-3 text-left text-sm font-semibold disabled:opacity-40",
                          corner.border
                        )}
                      >
                        <span>{p.label}</span>
                        <span className={cn("text-display text-xl", corner.text)}>+{p.points}</span>
                      </button>
                    ))}
                    {submission && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => askFinish({ code: submission.code, label: submission.label, side, askWinner: false })}
                        className={cn(
                          "text-display min-h-15 rounded-lg border-[3px] border-black text-lg uppercase tracking-wide text-white shadow-[3px_3px_0_0_#000] disabled:opacity-40",
                          corner.panel
                        )}
                      >
                        {submission.label}
                      </button>
                    )}
                    {rules.penalties.length > 0 && (
                      <p className="mt-2 self-start bg-white px-2 py-1 text-xs font-bold">Penalties</p>
                    )}
                    {rules.penalties.map((p) => (
                      <button
                        key={p.code}
                        type="button"
                        disabled={working}
                        onClick={() => score("PENALTY", side, p.code, p.label, -Math.abs(p.pointsAgainst))}
                        className="min-h-11 rounded-lg border border-dashed border-neutral-600 bg-white px-3 py-1 text-left text-xs disabled:opacity-40"
                      >
                        {p.label} <strong>−{Math.abs(p.pointsAgainst)}</strong>
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex min-w-0 flex-1 flex-col gap-3">
                  <input
                    type="text"
                    maxLength={40}
                    aria-label={`${corner.title} fighter name on this scoreboard`}
                    value={names[side]}
                    onChange={(e) => setNames({ ...names, [side]: e.target.value })}
                    className="text-display w-full min-w-0 rounded-lg border-2 border-dashed border-neutral-500 bg-white px-1 py-1 text-center text-base font-bold uppercase sm:text-2xl"
                  />
                  <div
                    ref={(el) => {
                      panelRefs.current[side] = el;
                    }}
                    className={cn(
                      "flex flex-col items-center justify-start gap-1 rounded-xl border-[3px] border-black p-2 text-center text-white shadow-[3px_3px_0_0_#000] sm:min-h-52 sm:justify-center sm:p-4 lg:min-h-72 lg:shadow-[6px_6px_0_0_#000]",
                      corner.panel
                    )}
                  >
                    <p className="text-display text-base uppercase tracking-[0.18em] sm:text-xl">{corner.title}</p>
                    <p className="text-display text-5xl font-bold leading-tight sm:text-7xl">{signed(last?.value ?? 0)}</p>
                    <p className="line-clamp-1 text-xs font-semibold sm:text-sm">{last?.label ?? "No score yet"}</p>
                    <ul className="mt-2 hidden flex-wrap justify-center gap-1.5 sm:flex">
                      {entries.slice(-8).map((e) => (
                        <li key={e.id} className="rounded bg-white px-2 py-1 text-xs font-semibold text-black">
                          {e.label} {signed(e.value)}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex flex-col items-center rounded-xl border-[3px] border-black bg-white px-4 py-2">
                    <span className="text-sm font-bold uppercase tracking-widest">Total</span>
                    <span
                      data-testid={`total-${side}`}
                      className={cn("text-display text-6xl font-bold leading-tight tabular-nums sm:text-7xl", corner.text)}
                    >
                      {total(scores[side])}
                    </span>
                  </div>
                </div>
              </section>
            );
          })}
        </div>

        {!completed && (
          <section className="space-y-3 border-t-[3px] border-black pt-5" aria-label="Finish match">
            <h2 className="text-display inline-block bg-white px-2 py-1 text-lg font-semibold uppercase">Finish match</h2>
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
                      disabled={saving || blocked}
                      onClick={() =>
                        askFinish({
                          code: o.code,
                          label: o.label,
                          side: byPoints ? leader : null,
                          askWinner: !byPoints && o.requiresExplicitWinner,
                        })
                      }
                      className={control}
                    >
                      {o.label}
                    </button>
                  );
                })}
            </div>
          </section>
        )}

        <FinishDialog
          finish={finish}
          working={working}
          names={{ A: displayName("A"), B: displayName("B") }}
          onCancel={() => setFinish(null)}
          onConfirm={confirmFinish}
        />
      </div>
    </>
  );
}

function FinishDialog({
  finish,
  working,
  names,
  onCancel,
  onConfirm,
}: {
  finish: Finish | null;
  working: boolean;
  names: Record<Side, string>;
  onCancel: () => void;
  onConfirm: (finish: Finish, side: Side | null) => void;
}) {
  return (
    <Dialog open={finish !== null} onOpenChange={(open) => !open && !working && onCancel()}>
      <DialogContent>
        {finish && (
          <>
            <DialogHeader>
              <DialogTitle>
                {finish.side
                  ? `${names[finish.side]} wins by ${finish.label.toLowerCase()}?`
                  : finish.askWinner
                    ? `${finish.label}: who won?`
                    : finish.code === "POINTS"
                      ? "Record a draw?"
                      : `End match: ${finish.label}?`}
              </DialogTitle>
              <DialogDescription>
                This ends the match and saves the official result.
                {(finish.side || finish.askWinner) && " The winner goes through to the next round, if there is one."}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2">
              <Button variant="outline" disabled={working} onClick={onCancel}>
                Keep scoring
              </Button>
              {!finish.askWinner ? (
                <Button disabled={working} loading={working} onClick={() => onConfirm(finish, finish.side)}>
                  End match
                </Button>
              ) : (
                (["A", "B"] as const).map((side) => (
                  <Button
                    key={side}
                    disabled={working}
                    className={cn("text-white", CORNER[side].panel)}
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
