"use client";

import { useActionState, useState } from "react";
import { updateScheduleAction, type MatchActionState } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

const initialState: MatchActionState = {};

function toLocalDatetimeValue(date: string | Date | null | undefined) {
  if (!date) return "";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ScheduleMatchDialog({
  eventId,
  matchId,
  currentScheduledAt,
  currentMat,
}: {
  eventId: string;
  matchId: string;
  currentScheduledAt?: string | Date | null | undefined;
  currentMat?: string;
}) {
  const [open, setOpen] = useState(false);
  const [scheduledValue, setScheduledValue] = useState(() => toLocalDatetimeValue(currentScheduledAt));
  const [allowConflicts, setAllowConflicts] = useState(false);

  const [state, formAction, pending] = useActionState(
    async (prev: MatchActionState, fd: FormData) => {
      const res = await updateScheduleAction(prev, fd);
      if (res.ok) setOpen(false);
      return res;
    },
    initialState
  );

  const setOffsetMinutes = (minutesFromNow: number) => {
    const target = new Date(Date.now() + minutesFromNow * 60_000);
    setScheduledValue(toLocalDatetimeValue(target));
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setScheduledValue(toLocalDatetimeValue(currentScheduledAt));
          setAllowConflicts(false);
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant="outline"
          className="h-9 border-2 border-black bg-[#faf8f5] px-3 text-xs font-semibold text-black hover:bg-neutral-200"
        >
          Edit Schedule
        </Button>
      </DialogTrigger>
      <DialogContent className="border-2 border-black bg-white shadow-[8px_8px_0_0_#000]">
        <DialogHeader>
          <DialogTitle className="text-display text-xl uppercase tracking-wide">Edit Match Schedule</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="matchId" value={matchId} />

          {state.error && (
            <div className="rounded border-2 border-brand-red bg-rose-50 p-3 text-xs font-medium text-rose-900">
              <p>{state.error}</p>
              {state.conflict && (
                <label className="mt-2 flex cursor-pointer items-center gap-2 font-semibold text-black">
                  <input
                    type="checkbox"
                    name="allowConflicts"
                    checked={allowConflicts}
                    onChange={(e) => setAllowConflicts(e.target.checked)}
                    className="size-4 accent-black"
                  />
                  <span>Override schedule overlap and save anyway</span>
                </label>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor={`scheduledAt-${matchId}`} className="block text-xs font-bold uppercase tracking-wider">
              Date &amp; Time
            </Label>
            <Input
              id={`scheduledAt-${matchId}`}
              name="scheduledAt"
              type="datetime-local"
              value={scheduledValue}
              onChange={(e) => setScheduledValue(e.target.value)}
              className="border-2 border-black"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 border-2 border-black bg-[#faf8f5] text-xs font-semibold text-black hover:bg-neutral-200"
                onClick={() => setOffsetMinutes(0)}
              >
                Prioritize Now
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 border-2 border-black bg-[#faf8f5] text-xs font-semibold text-black hover:bg-neutral-200"
                onClick={() => setOffsetMinutes(15)}
              >
                +15 min
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 border-2 border-black bg-[#faf8f5] text-xs font-semibold text-black hover:bg-neutral-200"
                onClick={() => setOffsetMinutes(30)}
              >
                +30 min
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 border-2 border-black bg-[#faf8f5] text-xs font-semibold text-black hover:bg-neutral-200"
                onClick={() => setOffsetMinutes(60)}
              >
                +1 hr
              </Button>
            </div>
          </div>

          <div>
            <Label htmlFor={`mat-${matchId}`} className="mb-1.5 block text-xs font-bold uppercase tracking-wider">
              Mat / Ring
            </Label>
            <Input
              id={`mat-${matchId}`}
              name="mat"
              defaultValue={currentMat}
              placeholder="e.g. 1"
              className="border-2 border-black"
            />
          </div>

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
              disabled={pending}
              loading={pending}
              className="border-2 border-black bg-black text-white hover:bg-neutral-800"
            >
              {pending ? "Saving…" : "Save Schedule"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
