"use client";

import { useId } from "react";
import { Crown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Side } from "./scoreboard-types";

type LetterPose = {
  char: string;
  x: number;
  y: number;
  rotate: number;
  delayMs: number;
};

/** Playful arched, snugly kerned bouncy letter-by-letter poses for W-I-N-N-E-R */
const WINNER_LETTERS: LetterPose[] = [
  { char: "W", x: 222, y: 208, rotate: -12, delayMs: 0 },
  { char: "I", x: 342, y: 184, rotate: -6, delayMs: 75 },
  { char: "N", x: 436, y: 170, rotate: -3, delayMs: 150 },
  { char: "N", x: 552, y: 184, rotate: 5, delayMs: 225 },
  { char: "E", x: 666, y: 170, rotate: 2, delayMs: 300 },
  { char: "R", x: 776, y: 198, rotate: 12, delayMs: 375 },
];

function SparkleStar({ className, delayMs = 0 }: { className: string; delayMs?: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 36 36"
      className={cn("winner-sparkle pointer-events-none", className)}
      style={{ animationDelay: `${delayMs}ms` }}
    >
      <path
        d="M18 1 L21.8 14.2 L35 18 L21.8 21.8 L18 35 L14.2 21.8 L1 18 L14.2 14.2 Z"
        fill="#fde047"
        stroke="#f59e0b"
        strokeWidth="1.2"
      />
    </svg>
  );
}

/**
 * Bouncy, celebratory arcade-trophy Winner emblem:
 * - Glossy metallic gold Crown coin + sunburst rays (clear spacing above lettering)
 * - Arched, individually bounced "W-I-N-N-E-R" letters in vivid Blue/Red with rich metallic gold borders,
 *   side speed rays, motion swooshes, and twinkling golden sparkle stars
 * - Sleek metallic-rimmed jet-black ribbon banner with bold italic white fighter name
 */
export function WinnerEmblem({ winner, name }: { winner: Side; name: string }) {
  const uid = useId().replace(/:/g, "");
  const fillGradId = `winner-fill-${uid}`;
  const goldBorderId = `winner-gold-border-${uid}`;
  const goldOuterId = `winner-gold-outer-${uid}`;
  const swooshGradId = `winner-swoosh-${uid}`;
  const isRed = winner === "A";
  const accentBright = isRed ? "#fb7185" : "#38bdf8";
  const accentCore = isRed ? "#e11d48" : "#2563eb";

  return (
    <div
      data-testid="winner-emblem"
      className="winner-slam-bouncy pointer-events-none relative z-30 flex w-full max-w-6xl flex-col items-center px-4 text-center select-none"
    >
      {/* 1. Glossy Golden Crown Coin + Flanking Sunburst Rays */}
      <div className="relative z-20 mb-2 flex items-center justify-center sm:mb-3">
        {/* Left Crown Rays */}
        <svg aria-hidden="true" viewBox="0 0 74 62" className="-mr-1 h-12 w-14 shrink-0 sm:h-16 sm:w-18">
          <polygon points="70,52 16,12 32,2" fill="#facc15" />
          <polygon points="62,56 6,42 14,28" fill="#f59e0b" />
        </svg>

        {/* Glossy Metallic Gold Crown Coin */}
        <div className="winner-crown-badge relative flex size-24 items-center justify-center rounded-full border-[4px] border-[#fef08a] bg-[radial-gradient(circle_at_32%_24%,#fff7b2_0%,#facc15_45%,#d97706_100%)] text-[#111318] shadow-[0_0_28px_rgba(250,204,21,0.55),0_8px_18px_rgba(0,0,0,0.45)] sm:size-30">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-8 -rotate-25 rounded-full bg-white/75"
          />
          <SparkleStar className="absolute -right-2 -top-2 size-6" delayMs={120} />
          <Crown className="size-13 stroke-[2.5] sm:size-16" aria-hidden="true" />
        </div>

        {/* Right Crown Rays */}
        <svg aria-hidden="true" viewBox="0 0 74 62" className="-ml-1 h-12 w-14 shrink-0 sm:h-16 sm:w-18">
          <polygon points="4,52 58,12 42,2" fill="#facc15" />
          <polygon points="12,56 68,42 60,28" fill="#f59e0b" />
        </svg>
      </div>

      {/* 2. Arched, Bouncy Letter-by-Letter "WINNER" + Side Speed Sparks + Twinkling Stars */}
      <div className="relative z-10 flex w-full items-center justify-center">
        {/* Left Speed Sparks */}
        <svg
          aria-hidden="true"
          viewBox="0 0 84 78"
          className="-mr-5 hidden h-18 w-20 shrink-0 sm:block md:h-24 md:w-24"
        >
          <polygon points="78,44 12,8 4,24" fill="#facc15" />
          <polygon points="74,58 10,48 12,64" fill="#ffffff" />
        </svg>

        <div className="relative w-full max-w-[min(88vw,920px)]">
          {/* Twinkling Golden Sparkle Stars around WINNER */}
          <SparkleStar className="absolute -left-2 bottom-2 size-7 sm:left-4 sm:size-9" delayMs={0} />
          <SparkleStar className="absolute right-[24%] bottom-0 size-6 sm:size-7" delayMs={320} />
          <SparkleStar className="absolute right-2 top-3 size-6 sm:right-6 sm:size-8" delayMs={580} />

          <svg
            role="img"
            aria-label="WINNER"
            viewBox="120 0 760 265"
            className="w-full overflow-visible drop-shadow-[0_12px_22px_rgba(0,0,0,0.5)]"
          >
            <defs>
              {/* Vivid Corner Fill Gradient (Electric Blue or Crimson Red) */}
              <linearGradient id={fillGradId} x1="0" y1="0" x2="0" y2="1">
                {isRed ? (
                  <>
                    <stop offset="0%" stopColor="#fb7185" />
                    <stop offset="45%" stopColor="#dc2626" />
                    <stop offset="100%" stopColor="#991b1b" />
                  </>
                ) : (
                  <>
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="45%" stopColor="#2563eb" />
                    <stop offset="100%" stopColor="#1d4ed8" />
                  </>
                )}
              </linearGradient>

              {/* Lustrous Metallic Gold Rim Gradient */}
              <linearGradient id={goldBorderId} x1="0" y1="0" x2="0.8" y2="1">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="30%" stopColor="#facc15" />
                <stop offset="58%" stopColor="#fff7cc" />
                <stop offset="82%" stopColor="#d97706" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>

              {/* Warm Burnished Gold Outer Bevel */}
              <linearGradient id={goldOuterId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ca8a04" />
                <stop offset="100%" stopColor="#78350f" />
              </linearGradient>

              {/* Curved Golden Swoosh Underline Gradient */}
              <linearGradient id={swooshGradId} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#f59e0b" stopOpacity="0" />
                <stop offset="30%" stopColor="#facc15" />
                <stop offset="52%" stopColor="#fef08a" />
                <stop offset="75%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Playful Comic Motion Swoosh Lines beside W */}
            <path
              d="M148 104 Q172 78 212 72"
              fill="none"
              stroke="#fde047"
              strokeWidth="4.5"
              strokeLinecap="round"
              opacity="0.88"
            />
            <path
              d="M160 116 Q180 96 210 92"
              fill="none"
              stroke="#fef08a"
              strokeWidth="2.5"
              strokeLinecap="round"
              opacity="0.7"
            />

            {/* Each letter sits on its own arched pose and bounces playfully! */}
            {WINNER_LETTERS.map((l, idx) => (
              <g key={`${l.char}-${idx}`} transform={`translate(${l.x}, ${l.y}) rotate(${l.rotate})`}>
                <g className="winner-letter-hop" style={{ animationDelay: `${l.delayMs}ms` }}>
                  {/* 1. Deep 3D Shadow Drop */}
                  <text
                    x="5"
                    y="12"
                    textAnchor="middle"
                    className="text-display"
                    fontSize="196"
                    fontWeight="900"
                    fill="#060913"
                    stroke="#060913"
                    strokeWidth="30"
                    strokeLinejoin="round"
                    paintOrder="stroke fill"
                    opacity="0.75"
                  >
                    {l.char}
                  </text>

                  {/* 2. Burnished Gold Outer Bevel Depth */}
                  <text
                    x="2"
                    y="6"
                    textAnchor="middle"
                    className="text-display"
                    fontSize="196"
                    fontWeight="900"
                    fill={`url(#${goldOuterId})`}
                    stroke={`url(#${goldOuterId})`}
                    strokeWidth="26"
                    strokeLinejoin="round"
                    paintOrder="stroke fill"
                  >
                    {l.char}
                  </text>

                  {/* 3. Main Electric Blue / Crimson Red Letter with Bright Metallic Gold Border */}
                  <text
                    x="0"
                    y="0"
                    textAnchor="middle"
                    className="text-display"
                    fontSize="196"
                    fontWeight="900"
                    fill={`url(#${fillGradId})`}
                    stroke={`url(#${goldBorderId})`}
                    strokeWidth="20"
                    strokeLinejoin="round"
                    paintOrder="stroke fill"
                  >
                    {l.char}
                  </text>
                </g>
              </g>
            ))}

            {/* Curved Golden Energy Swoosh Arc Under WINNER */}
            <path
              d="M250 248 Q500 202 750 242 Q500 218 250 248 Z"
              fill={`url(#${swooshGradId})`}
            />
          </svg>
        </div>

        {/* Right Speed Sparks */}
        <svg
          aria-hidden="true"
          viewBox="0 0 84 78"
          className="-ml-5 hidden h-18 w-20 shrink-0 sm:block md:h-24 md:w-24"
        >
          <polygon points="6,44 72,8 80,24" fill="#facc15" />
          <polygon points="10,58 74,48 72,64" fill="#ffffff" />
        </svg>
      </div>

      {/* 3. Sleek Metallic-Rimmed Jet-Black Name Banner + Flanking Triangles + Golden Accent Swoosh */}
      <div className="relative z-20 mt-1 flex max-w-[96vw] items-center justify-center sm:mt-2">
        {/* Left Glowing Corner Triangle */}
        <svg aria-hidden="true" viewBox="0 0 36 36" className="mr-1.5 hidden h-7 w-7 shrink-0 sm:block">
          <polygon points="32,6 4,20 32,32" fill={accentBright} />
        </svg>

        {/* Sleek Angled Metallic-Bordered Ribbon */}
        <div
          className={cn(
            "relative -rotate-[2.5deg] -skew-x-10 rounded-2xl p-[4px] shadow-[0_14px_32px_rgba(0,0,0,0.65)]",
            isRed
              ? "bg-gradient-to-r from-[#fda4af] via-[#e11d48] to-[#fda4af] shadow-[0_0_28px_rgba(225,29,72,0.55),0_14px_30px_rgba(0,0,0,0.6)]"
              : "bg-gradient-to-r from-[#bae6fd] via-[#2563eb] to-[#bae6fd] shadow-[0_0_28px_rgba(56,189,248,0.55),0_14px_30px_rgba(0,0,0,0.6)]"
          )}
        >
          {/* Subtle Metallic Glint Highlight on Bottom-Left Rim */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1 left-6 h-2 w-20 rounded-full bg-amber-300/80 blur-[3px]"
          />

          <div className="rounded-[12px] bg-[#060913] px-8 py-2.5 sm:px-14 sm:py-3.5">
            <h2
              className="text-display max-w-[84vw] text-[clamp(2.35rem,6.8vw,5.4rem)] font-black uppercase leading-none tracking-[0.04em] text-white"
              style={{ textShadow: `0 4px 14px ${accentCore}66` }}
            >
              {name}
            </h2>
          </div>
        </div>

        {/* Right Glowing Corner Triangle */}
        <svg aria-hidden="true" viewBox="0 0 36 36" className="ml-1.5 hidden h-7 w-7 shrink-0 sm:block">
          <polygon points="4,6 32,20 4,32" fill={accentBright} />
        </svg>

        {/* Bottom-Right Golden Accent Star & Swoosh */}
        <SparkleStar className="absolute -bottom-5 right-2 size-7 sm:-right-4 sm:size-8" delayMs={460} />
      </div>
    </div>
  );
}
