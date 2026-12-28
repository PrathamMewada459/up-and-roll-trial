"use client";

import { useActionState, useState } from "react";
import { Check } from "lucide-react";
import { recordResultAction, correctResultAction, type MatchActionState } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const initialState: MatchActionState = {};

const QUICK_METHODS = [
  "Points",
  "Submission",
  "Referee Decision",
  "Referee Stoppage",
  "Opponent Withdrawal",
  "Disqualification",
] as const;

export function MatchResultDialog({
  eventId,
  matchId,
  competitorAId,
  competitorAName,
  competitorBId,
  competitorBName,
  scoreA = 0,
  scoreB = 0,
  divisionName,
  mat,
  round,
  mode,
  currentWinnerId,
  currentMethod,
}: {
  eventId: string;
  matchId: string;
  competitorAId: string;
  competitorAName: string;
  competitorBId: string;
  competitorBName: string;
  scoreA?: number;
  scoreB?: number;
  divisionName?: string;
  mat?: string;
  round?: number;
  mode: "record" | "correct";
  currentWinnerId?: string;
  currentMethod?: string;
}) {
  const defaultWinner =
    currentWinnerId ||
    (scoreA > scoreB ? competitorAId : scoreB > scoreA ? competitorBId : "");

  const [open, setOpen] = useState(false);
  const [selectedWinner, setSelectedWinner] = useState<string>(defaultWinner);
  const [method, setMethod] = useState<string>(currentMethod || (scoreA !== scoreB ? "Points" : ""));

  const actionFn = mode === "record" ? recordResultAction : correctResultAction;
  const [state, formAction, pending] = useActionState(
    async (prev: MatchActionState, fd: FormData) => {
      const res = await actionFn(prev, fd);
      if (res.ok) setOpen(false);
      return res;
    },
    initialState
  );

  const metaParts = [
    divisionName,
    mat ? `Mat ${mat}` : "",
    typeof round === "number" ? `Round ${round + 1}` : "",
  ].filter(Boolean);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setSelectedWinner(defaultWinner);
          setMethod(currentMethod || (scoreA !== scoreB ? "Points" : ""));
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant="outline"
          className={cn(
            "h-9 border-2 border-black px-3 text-xs font-semibold",
            mode === "record"
              ? "bg-rose-50 text-rose-900 hover:bg-rose-100"
              : "bg-[#faf8f5] text-black hover:bg-neutral-200"
          )}
        >
          {mode === "record" ? "Record Result" : "Correct Result"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg border-2 border-black bg-white shadow-[8px_8px_0_0_#000]">
        <DialogHeader>
          <DialogTitle className="text-display text-2xl font-bold uppercase tracking-wide">
            {mode === "record" ? "Record Match Result" : "Correct Match Result"}
          </DialogTitle>
          {metaParts.length > 0 && (
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {metaParts.join(" · ")}
            </p>
          )}
        </DialogHeader>

        <form action={formAction} className="space-y-5">
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="matchId" value={matchId} />
          <input type="hidden" name="winnerRegistrationId" value={selectedWinner} />

          {state.error && (
            <div className="rounded border-2 border-brand-red bg-rose-50 p-3 text-xs font-semibold text-rose-900" role="alert">
              {state.error}
            </div>
          )}

          {/* Prominent Red vs Blue Final Scoreboard + Intuitive Winner Selection */}
          <div className="space-y-2">
            <Label className="block text-xs font-bold uppercase tracking-wider">
              Select Winner &amp; Verify Final Score
            </Label>
            <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Select match winner">
              {[
                {
                  id: competitorAId,
                  name: competitorAName,
                  score: scoreA,
                  corner: "Red Corner",
                  badgeBg: "bg-brand-red",
                  scoreText: "text-brand-red",
                  selectedRing: "border-brand-red bg-rose-50/70 ring-2 ring-brand-red",
                },
                {
                  id: competitorBId,
                  name: competitorBName,
                  score: scoreB,
                  corner: "Blue Corner",
                  badgeBg: "bg-blue-700",
                  scoreText: "text-blue-700",
                  selectedRing: "border-blue-700 bg-blue-50/70 ring-2 ring-blue-700",
                },
              ].map((c) => {
                const chosen = selectedWinner === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={chosen}
                    onClick={() => setSelectedWinner(c.id)}
                    className={cn(
                      "flex cursor-pointer flex-col items-center justify-between rounded-lg border-2 p-4 text-center transition-all",
                      chosen
                        ? cn(c.selectedRing, "shadow-[4px_4px_0_0_#000]")
                        : "border-black/30 bg-[#faf8f5] hover:border-black"
                    )}
                  >
                    <span className={cn("rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white", c.badgeBg)}>
                      {c.corner}
                    </span>
                    <p className="text-display mt-2.5 line-clamp-2 text-lg font-bold uppercase leading-tight text-black">
                      {c.name}
                    </p>
                    <div className="mt-3 flex flex-col items-center">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        Final Score
                      </span>
                      <span className={cn("text-display text-5xl font-bold leading-none tabular-nums", c.scoreText)}>
                        {c.score}
                      </span>
                    </div>
                    <span
                      className={cn(
                        "mt-3 inline-flex items-center gap-1 rounded px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider",
                        chosen ? "bg-black text-white" : "bg-neutral-200/80 text-neutral-600"
                      )}
                    >
                      {chosen && <Check className="size-3" />}
                      {chosen ? "Selected Winner" : "Select Winner"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Match-Ending Method */}
          <div className="space-y-2">
            <Label htmlFor={`method-${matchId}`} className="block text-xs font-bold uppercase tracking-wider">
              Match-Ending Method
            </Label>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={cn(
                    "cursor-pointer rounded border px-2.5 py-1 text-xs font-semibold transition-colors",
                    method === m
                      ? "border-black bg-black text-white"
                      : "border-black/40 bg-[#faf8f5] text-black hover:border-black hover:bg-neutral-200"
                  )}
                >
                  {m}
                </button>
              ))}
            </div>
            <Input
              id={`method-${matchId}`}
              name="method"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              placeholder="e.g. Points, Submission, Referee Decision"
              required
              className="border-2 border-black"
            />
          </div>

          {mode === "correct" && (
            <div>
              <Label htmlFor={`reason-${matchId}`} className="mb-1.5 block text-xs font-bold uppercase tracking-wider">
                Reason for Correction
              </Label>
              <Textarea
                id={`reason-${matchId}`}
                name="reason"
                required
                placeholder="Explain why this official result is being corrected..."
                className="border-2 border-black"
              />
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="border-2 border-black"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={pending || !selectedWinner}
              loading={pending}
              className="border-2 border-black bg-black text-white hover:bg-neutral-800"
            >
              {pending ? "Saving…" : mode === "record" ? "Confirm Official Result" : "Save Correction"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
