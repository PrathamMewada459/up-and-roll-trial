import { connection } from "next/server";
import { cachedRankingBoardEntries } from "@/lib/public-reads";
import { RankingsMedalShowcase } from "@/features/rankings/ranking-medals";
import { RankingsBoard, type RankingsLevel } from "@/features/rankings/rankings-board";
import { SectionBanner } from "@/components/home/section-banner";

/** Request-bound via searchParams. Do not instant-prerender. */
export const instant = false;

export default async function PublicRankingsPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string }>;
}) {
  await connection();
  const { level: levelParam } = await searchParams;
  const level: RankingsLevel = levelParam?.toLowerCase() === "intermediate" ? "INTERMEDIATE" : "BEGINNER";

  // The board fills in automatically: a grappler appears in their division once their
  // registration is confirmed, and ranks start once matches are decided.
  const entries = await cachedRankingBoardEntries();

  return (
    <main className="route-enter min-h-screen bg-background halftone-bg">
      <div className="mx-auto max-w-7xl px-4 pb-8 pt-10 sm:px-6 sm:pb-10 sm:pt-14 lg:px-8">
        <div className="flex flex-col gap-6">
          <div>
            <SectionBanner>On the board</SectionBanner>
            <h1 className="text-display text-4xl font-semibold uppercase tracking-wide sm:text-5xl">
              Rankings
            </h1>
          </div>
          <RankingsMedalShowcase />
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8">
        <RankingsBoard key={level} entries={entries} level={level} />
      </div>
    </main>
  );
}
