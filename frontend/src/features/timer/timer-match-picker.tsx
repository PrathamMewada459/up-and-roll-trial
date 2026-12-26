"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Play, Search, Timer } from "lucide-react";
import { cn } from "@/lib/utils";

export type TimerHubMatch = {
  id: string;
  eventId: string;
  eventName: string;
  divisionName: string;
  mat: string;
  round: number;
  order: number;
  status: string;
  scoreA: number;
  scoreB: number;
  competitorAName: string;
  competitorBName: string;
  winnerName: string | null;
  resultMethod: string;
};

export function TimerMatchPicker({ matches }: { matches: TimerHubMatch[] }) {
  const [selectedMat, setSelectedMat] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ACTIVE" | "COMPLETED" | "ALL">("ACTIVE");
  const [query, setQuery] = useState("");

  const mats = useMemo(() => {
    const set = new Set<string>();
    for (const m of matches) {
      if (m.mat) set.add(m.mat);
    }
    return [...set].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [matches]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter((m) => {
      if (selectedMat !== "ALL" && m.mat !== selectedMat) return false;
      if (statusFilter === "ACTIVE" && (m.status === "COMPLETED" || m.status === "CANCELLED" || m.status === "BYE")) {
        return false;
      }
      if (statusFilter === "COMPLETED" && m.status !== "COMPLETED") return false;
      if (q) {
        const hay = `${m.competitorAName} ${m.competitorBName} ${m.divisionName} ${m.mat}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [matches, selectedMat, statusFilter, query]);

  const visible = filtered.slice(0, 60);

  return (
    <div className="space-y-5">
      {/* Mat + Status + Search Controls */}
      <div className="space-y-3 border-2 border-black bg-white p-4 shadow-[5px_5px_0_0_#000]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedMat("ALL")}
              className={cn(
                "cursor-pointer border-2 border-black px-3 py-1.5 text-xs font-bold uppercase tracking-wider",
                selectedMat === "ALL" ? "bg-brand-red text-white" : "bg-[#f7f4ef] text-black hover:bg-black hover:text-white"
              )}
            >
              All Mats ({matches.length})
            </button>
            {mats.map((mat) => (
              <button
                key={mat}
                type="button"
                onClick={() => setSelectedMat(mat)}
                className={cn(
                  "cursor-pointer border-2 border-black px-3 py-1.5 text-xs font-bold uppercase tracking-wider",
                  selectedMat === mat ? "bg-brand-red text-white" : "bg-[#f7f4ef] text-black hover:bg-black hover:text-white"
                )}
              >
                Mat {mat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                { key: "ACTIVE", label: "Live & Upcoming" },
                { key: "COMPLETED", label: "Completed" },
                { key: "ALL", label: "All" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={cn(
                  "cursor-pointer border-2 border-black px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider",
                  statusFilter === tab.key ? "bg-black text-white" : "bg-[#f7f4ef] text-black hover:bg-black hover:text-white"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search fighter name or division..."
            className="h-10 w-full border-2 border-black bg-[#faf8f4] pl-9 pr-3 text-sm outline-none focus:bg-white"
          />
        </div>
      </div>

      {/* Match Cards */}
      {visible.length === 0 ? (
        <div className="border-2 border-black bg-white p-8 text-center text-sm text-muted-foreground shadow-[4px_4px_0_0_#000]">
          No bouts match this Mat / filter. Try switching to <strong>All Mats</strong> or launch the{" "}
          <strong>Demo Preview</strong> above.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {visible.map((m) => (
            <article
              key={m.id}
              className="flex flex-col justify-between gap-3 border-2 border-black bg-white p-4 shadow-[5px_5px_0_0_#000]"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="border border-black bg-black px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.16em] text-white">
                      {m.mat ? `MAT ${m.mat}` : "MAT TBD"}
                    </span>
                    <span
                      className={cn(
                        "border border-black px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                        m.status === "LIVE"
                          ? "bg-brand-red text-white"
                          : m.status === "COMPLETED"
                            ? "bg-emerald-600 text-white"
                            : "bg-[#f7f4ef] text-black"
                      )}
                    >
                      {m.status}
                    </span>
                    <span className="text-[11px] font-semibold text-muted-foreground">
                      Round {m.round + 1} · Bout #{m.order + 1}
                    </span>
                  </div>
                </div>

                <p className="mt-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {m.divisionName}
                </p>

                <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-2 border-black bg-[#faf8f4] p-2.5">
                  <div className="min-w-0">
                    <span className="inline-block bg-brand-red px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-white">
                      RED
                    </span>
                    <p className="text-display mt-1 truncate text-base font-bold">{m.competitorAName}</p>
                  </div>
                  <div className="px-2 text-center font-mono text-lg font-black tabular-nums">
                    {m.scoreA} – {m.scoreB}
                  </div>
                  <div className="min-w-0 text-right">
                    <span className="inline-block bg-[#1d4ed8] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-white">
                      BLUE
                    </span>
                    <p className="text-display mt-1 truncate text-base font-bold">{m.competitorBName}</p>
                  </div>
                </div>

                {m.winnerName && (
                  <p className="mt-2 text-xs font-semibold text-emerald-700">
                    Winner: {m.winnerName} ({m.resultMethod || "Official"})
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2">
                <Link
                  href={`/admin/timer/${m.id}`}
                  className="inline-flex min-h-10 items-center gap-1.5 border-2 border-black bg-black px-4 py-2 text-xs font-black uppercase tracking-wider text-white shadow-[3px_3px_0_0_#c8102e] transition-transform hover:-translate-y-0.5"
                >
                  <Timer className="size-3.5 text-brand-red" />
                  <span>Open Live Timer</span>
                  <Play className="size-3" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      {filtered.length > visible.length && (
        <p className="text-center text-xs text-muted-foreground">
          Showing first {visible.length} of {filtered.length} bouts. Filter by Mat or search a fighter name to narrow down.
        </p>
      )}
    </div>
  );
}
