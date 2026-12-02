import { useId } from "react";

export type MedalTier = "gold" | "silver" | "bronze";

export type PodiumAllocation = {
  rank: 1 | 2 | 3;
  tier: MedalTier;
  medalLabel: string;
  placeLabel: string;
  points: number;
  pointsLabel: string;
};

export const PODIUM_ALLOCATIONS: Record<1 | 2 | 3, PodiumAllocation> = {
  1: {
    rank: 1,
    tier: "gold",
    medalLabel: "Gold",
    placeLabel: "1st",
    points: 5,
    pointsLabel: "+5 pts",
  },
  2: {
    rank: 2,
    tier: "silver",
    medalLabel: "Silver",
    placeLabel: "2nd",
    points: 3,
    pointsLabel: "+3 pts",
  },
  3: {
    rank: 3,
    tier: "bronze",
    medalLabel: "Bronze",
    placeLabel: "3rd",
    points: 2,
    pointsLabel: "+2 pts",
  },
};

export const COMPETED_ALLOCATION = {
  label: "Competed (No Medal)",
  shortLabel: "Competed",
  points: 1,
  pointsLabel: "+1 pt",
} as const;

const MEDAL_PALETTE: Record<
  MedalTier,
  {
    rimLight: string;
    rimMid: string;
    rimDark: string;
    chevronLight: string;
    chevronDark: string;
    ringStroke: string;
  }
> = {
  gold: {
    rimLight: "#fff29c",
    rimMid: "#f0b418",
    rimDark: "#8a5800",
    chevronLight: "#ffe169",
    chevronDark: "#bd7c00",
    ringStroke: "#fff8cc",
  },
  silver: {
    rimLight: "#ffffff",
    rimMid: "#c2ccd9",
    rimDark: "#4e5a6b",
    chevronLight: "#f5f8fc",
    chevronDark: "#748296",
    ringStroke: "#ffffff",
  },
  bronze: {
    rimLight: "#ffd0a6",
    rimMid: "#cc7633",
    rimDark: "#682e08",
    chevronLight: "#f2ad74",
    chevronDark: "#944914",
    ringStroke: "#ffe3c7",
  },
};

/**
 * Compact octagonal championship medal inspired by the Up 'n Roll medal artwork:
 * black ribbon with white/red chevrons, metallic octagon rim, and central chevron mark.
 */
export function ChampionshipMedal({
  tier,
  className = "h-12 w-10",
}: {
  tier: MedalTier;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const palette = MEDAL_PALETTE[tier];
  const rimGradId = `medal-rim-${tier}-${uid}`;
  const chevronGradId = `medal-chev-${tier}-${uid}`;

  return (
    <svg
      viewBox="0 0 64 78"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={rimGradId} x1="12" y1="22" x2="52" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.rimLight} />
          <stop offset="50%" stopColor={palette.rimMid} />
          <stop offset="100%" stopColor={palette.rimDark} />
        </linearGradient>
        <linearGradient id={chevronGradId} x1="22" y1="34" x2="40" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.chevronLight} />
          <stop offset="100%" stopColor={palette.chevronDark} />
        </linearGradient>
      </defs>

      {/* Black lanyard ribbon with Up 'n Roll chevron stripes */}
      <path d="M22 2H42V22H22V2Z" fill="#111111" stroke="#000000" strokeWidth="2" />
      <path d="M27 8L32 4L37 8V11L32 7L27 11V8Z" fill="#FFFFFF" />
      <path d="M27 14L32 10L37 14V17L32 13L27 17V14Z" fill="#C8102E" />

      {/* Top clasp loop */}
      <rect x="24" y="19" width="16" height="6" rx="1.5" fill={`url(#${rimGradId})`} stroke="#000000" strokeWidth="2" />

      {/* Octagonal medal body */}
      <polygon
        points="21,24 43,24 56,37 56,59 43,72 21,72 8,59 8,37"
        fill={`url(#${rimGradId})`}
        stroke="#000000"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <polygon
        points="22.5,27 41.5,27 52.5,38 52.5,58 41.5,69 22.5,69 11.5,58 11.5,38"
        fill="none"
        stroke={palette.ringStroke}
        strokeOpacity="0.55"
        strokeWidth="1.25"
      />

      {/* Inner dark medallion face */}
      <circle cx="32" cy="48" r="16.5" fill="#141414" stroke="#000000" strokeWidth="2" />
      <circle cx="32" cy="48" r="13.5" fill="none" stroke={palette.rimMid} strokeOpacity="0.65" strokeWidth="1" />

      {/* Up 'n Roll split chevron + red accent bar */}
      <path d="M23 48L32 37L37 42.5L32 48L37 54L32 59L23 48Z" fill={`url(#${chevronGradId})`} />
      <path d="M32 37L40 46V59L32 51.5L32 37Z" fill="#0A0A0A" />
      <rect x="38.5" y="40" width="3.5" height="9" fill="#C8102E" />
      <rect x="38.5" y="51" width="3.5" height="7" fill="#FFFFFF" />

      {/* Bottom OSS tab */}
      <rect x="24" y="69" width="16" height="6" rx="1.5" fill={`url(#${rimGradId})`} stroke="#000000" strokeWidth="2" />
    </svg>
  );
}

/** Star icon for competed (no medal) +1 pt allocation. */
export function CompetedStarIcon({ className = "h-5 w-5" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const gradId = `competed-star-${uid}`;

  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE680" />
          <stop offset="55%" stopColor="#E3AA24" />
          <stop offset="100%" stopColor="#9C6A08" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.4L14.95 8.38L21.55 9.34L16.77 14L17.9 20.57L12 17.47L6.1 20.57L7.23 14L2.45 9.34L9.05 8.38L12 2.4Z"
        fill={`url(#${gradId})`}
        stroke="#000000"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const SHOWCASE_SLOTS: Array<{
  rank: 1 | 2 | 3;
  orderClass: string;
  riseClass: string;
  medalClass: string;
  stageClass: string;
  glowStyle: string;
  badgeClass: string;
  labelClass: string;
  padClass: string;
}> = [
  {
    rank: 2,
    orderClass: "order-1",
    riseClass: "podium-rise-2",
    medalClass: "h-20 w-16 sm:h-24 sm:w-20",
    stageClass:
      "border-2 border-black bg-gradient-to-b from-[#f8fafc] via-[#d2dbe6] to-[#9fb0c4] shadow-[4px_4px_0_0_#000] ring-1 ring-inset ring-white/80",
    glowStyle: "radial-gradient(circle, rgba(255,255,255,0.85) 0%, transparent 70%)",
    badgeClass: "border-2 border-black bg-[#0f172a] text-white shadow-[2px_2px_0_0_#000]",
    labelClass: "text-[#0f172a]",
    padClass: "px-2 pb-3 pt-4 sm:px-4 sm:pb-4 sm:pt-5",
  },
  {
    rank: 1,
    orderClass: "order-2",
    riseClass: "podium-rise-1",
    medalClass: "h-24 w-20 sm:h-28 sm:w-24",
    stageClass:
      "border-2 border-black bg-gradient-to-b from-[#fff099] via-[#f7c531] to-[#d99407] shadow-[6px_6px_0_0_#000] ring-1 ring-inset ring-white/70",
    glowStyle: "radial-gradient(circle, rgba(255,250,210,0.9) 0%, transparent 70%)",
    badgeClass: "border-2 border-black bg-brand-red text-white shadow-[2px_2px_0_0_#000]",
    labelClass: "text-black",
    padClass: "px-2 pb-4 pt-6 sm:px-5 sm:pb-5 sm:pt-8",
  },
  {
    rank: 3,
    orderClass: "order-3",
    riseClass: "podium-rise-3",
    medalClass: "h-[4.5rem] w-[3.75rem] sm:h-[5.5rem] sm:w-[4.5rem]",
    stageClass:
      "border-2 border-black bg-gradient-to-b from-[#f7cfa6] via-[#da8a49] to-[#b56122] shadow-[4px_4px_0_0_#000] ring-1 ring-inset ring-white/45",
    glowStyle: "radial-gradient(circle, rgba(255,224,192,0.75) 0%, transparent 70%)",
    badgeClass: "border-2 border-black bg-[#261104] text-[#ffe4c7] shadow-[2px_2px_0_0_#000]",
    labelClass: "text-[#1a0902]",
    padClass: "px-2 pb-2.5 pt-3 sm:px-4 sm:pb-3.5 sm:pt-4",
  },
];

/** Single prominent podium medal + points showcase for the rankings page header. */
export function RankingsMedalShowcase() {
  return (
    <section
      aria-label="Ranking medals and points per position"
      className="relative w-full flex-1 overflow-hidden border-2 border-black bg-[#fffdf8] shadow-[6px_6px_0_0_#000]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black bg-black px-4 py-2 text-white">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-red">
          Position Point Allocation
        </p>
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/75">
          Gold · Silver · Bronze · Competed
        </p>
      </div>

      <div className="relative px-3 pb-4 pt-6 sm:px-6 sm:pb-5 sm:pt-8">
        <div className="pointer-events-none absolute inset-0 speed-lines opacity-35" aria-hidden="true" />
        <ol className="relative grid grid-cols-3 items-end gap-2 sm:gap-5">
          {SHOWCASE_SLOTS.map((slot) => {
            const alloc = PODIUM_ALLOCATIONS[slot.rank];
            return (
              <li
                key={slot.rank}
                className={`podium-slot min-w-0 transition-transform duration-200 hover:-translate-y-1 ${slot.orderClass} ${slot.riseClass}`}
              >
                <div className={`relative flex min-w-0 flex-col items-center text-center ${slot.stageClass} ${slot.padClass}`}>
                  {/* Subtle metallic sheen */}
                  <div
                    className="pointer-events-none absolute inset-0 bg-[linear-gradient(125deg,rgba(255,255,255,0.42)_0%,transparent_42%,rgba(255,255,255,0.18)_58%,transparent_100%)]"
                    aria-hidden="true"
                  />
                  {/* Corner rank watermark */}
                  <span
                    className="pointer-events-none absolute left-2 top-1 text-display text-3xl font-bold leading-none text-black/10 sm:left-3 sm:top-1.5 sm:text-5xl"
                    aria-hidden="true"
                  >
                    {slot.rank}
                  </span>

                  {slot.rank === 1 ? (
                    <span className="absolute -top-3 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap border-2 border-black bg-brand-red px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.18em] text-white shadow-[2px_2px_0_0_#000] sm:text-[10px]">
                      1st Place
                    </span>
                  ) : null}

                  <div className="relative flex items-center justify-center">
                    <div
                      className="pointer-events-none absolute -inset-3 rounded-full"
                      style={{ background: slot.glowStyle }}
                      aria-hidden="true"
                    />
                    <ChampionshipMedal
                      tier={alloc.tier}
                      className={`relative ${slot.medalClass} shrink-0 drop-shadow-[0_4px_0_rgba(0,0,0,0.45)]`}
                    />
                  </div>

                  <p className={`relative text-display mt-2 text-base font-bold uppercase tracking-wider sm:text-2xl ${slot.labelClass}`}>
                    {alloc.medalLabel}
                  </p>
                  <span
                    className={`relative mt-1.5 inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider tabular-nums sm:px-3.5 sm:py-1 sm:text-sm ${slot.badgeClass}`}
                  >
                    <span>{alloc.placeLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{alloc.pointsLabel}</span>
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="checker-strip h-2 border-t-2 border-black" aria-hidden="true" />
      <div className="flex flex-wrap items-center justify-center gap-2.5 border-t-2 border-black bg-[#141414] px-4 py-2.5 text-white">
        <CompetedStarIcon className="h-5 w-5 shrink-0" />
        <span className="text-xs font-bold uppercase tracking-[0.14em] sm:text-sm">
          {COMPETED_ALLOCATION.label}
        </span>
        <span className="border border-[#ffe47a]/60 bg-[#ffe47a]/15 px-2.5 py-0.5 text-display text-sm font-semibold uppercase tracking-wider text-[#ffe47a]">
          {COMPETED_ALLOCATION.pointsLabel}
        </span>
      </div>
    </section>
  );
}
