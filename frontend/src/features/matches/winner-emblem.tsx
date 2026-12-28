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

/**
 * Exact chunky wide arched W-I-N-N-E-R geometry matching the championship reference:
 * Rendered with N2 nestled slightly behind N1 & E for authentic overlapping 3D depth.
 */
const WINNER_LETTERS: LetterPose[] = [
  { char: "N", x: 556, y: 194, rotate: 7, delayMs: 240 },
  { char: "W", x: 185, y: 218, rotate: -16, delayMs: 0 },
  { char: "I", x: 320, y: 188, rotate: -8, delayMs: 80 },
  { char: "N", x: 424, y: 166, rotate: -4, delayMs: 160 },
  { char: "E", x: 680, y: 166, rotate: -1, delayMs: 320 },
  { char: "R", x: 798, y: 198, rotate: 14, delayMs: 400 },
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
 * Championship arcade-trophy Winner emblem:
 * - Glossy golden Crown coin with specular glint + flanking golden sunburst rays
 * - Chunky wide geometric (Montserrat 900) arched W-I-N-N-E-R lettering in vivid Blue/Red with
 *   lustrous beveled metallic gold borders, curved comic motion arcs, side speed rays, and golden swoosh
 * - Sleek angled metallic-rimmed jet-black ribbon banner with bold italic geometric fighter name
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
      {/* 1. Glossy Golden Crown Coin + Flanking Sunburst Rays (clear above lettering) */}
      <div className="relative z-20 mb-2 flex items-center justify-center sm:mb-3">
        {/* Left Crown Rays */}
        <svg aria-hidden="true" viewBox="0 0 74 62" className="-mr-1 h-12 w-14 shrink-0 sm:h-16 sm:w-18">
          <polygon points="70,52 16,12 32,2" fill="#facc15" />
          <polygon points="62,56 6,42 14,28" fill="#f59e0b" />
        </svg>

        {/* Glossy Metallic Gold Crown Coin */}
        <div className="winner-crown-badge relative flex size-24 items-center justify-center rounded-full border-[4px] border-[#fef08a] bg-[radial-gradient(circle_at_32%_24%,#fff7b2_0%,#facc15_45%,#d97706_100%)] text-[#111318] shadow-[0_0_28px_rgba(250,204,21,0.58),0_8px_18px_rgba(0,0,0,0.45)] sm:size-28">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-8 -rotate-25 rounded-full bg-white/75"
          />
          <SparkleStar className="absolute -right-2 -top-2 size-6" delayMs={120} />
          <Crown className="size-13 stroke-[2.5] sm:size-15" aria-hidden="true" />
        </div>

        {/* Right Crown Rays */}
        <svg aria-hidden="true" viewBox="0 0 74 62" className="-ml-1 h-12 w-14 shrink-0 sm:h-16 sm:w-18">
          <polygon points="4,52 58,12 42,2" fill="#facc15" />
          <polygon points="12,56 68,42 60,28" fill="#f59e0b" />
        </svg>
      </div>

      {/* 2. Chunky Wide Arched W-I-N-N-E-R + Side Speed Sparks + Motion Arcs + Twinkling Stars */}
      <div className="relative z-10 flex w-full items-center justify-center">
        {/* Left Yellow + White Speed Rays */}
        <svg
          aria-hidden="true"
          viewBox="0 0 88 80"
          className="-mr-4 hidden h-18 w-20 shrink-0 sm:block md:h-24 md:w-24"
        >
          <polygon points="82,44 12,8 4,24" fill="#facc15" />
          <polygon points="78,58 10,48 12,64" fill="#ffffff" />
        </svg>

        <div className="relative w-full max-w-[min(88vw,960px)]">
          {/* Twinkling Golden Sparkle Stars around WINNER */}
          <SparkleStar className="absolute left-0 bottom-0 size-7 sm:left-4 sm:size-9" delayMs={0} />
          <SparkleStar className="absolute right-[26%] bottom-0 size-6 sm:size-8" delayMs={320} />

          <svg
            role="img"
            aria-label="WINNER"
            viewBox="55 0 850 268"
            className="w-full overflow-visible drop-shadow-[0_14px_26px_rgba(0,0,0,0.55)]"
          >
            <defs>
              {/* Vivid Corner Fill Gradient (Electric Blue or Crimson Red) */}
              <linearGradient id={fillGradId} x1="0" y1="0" x2="0" y2="1">
                {isRed ? (
                  <>
                    <stop offset="0%" stopColor="#fb7185" />
                    <stop offset="42%" stopColor="#dc2626" />
                    <stop offset="100%" stopColor="#991b1b" />
                  </>
                ) : (
                  <>
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="42%" stopColor="#1d63ff" />
                    <stop offset="100%" stopColor="#1034a6" />
                  </>
                )}
              </linearGradient>

              {/* Lustrous Metallic Gold Rim Gradient */}
              <linearGradient id={goldBorderId} x1="0" y1="0" x2="0.8" y2="1">
                <stop offset="0%" stopColor="#fff7b8" />
                <stop offset="28%" stopColor="#facc15" />
                <stop offset="56%" stopColor="#fef9c3" />
                <stop offset="80%" stopColor="#d97706" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>

              {/* Warm Burnished Gold 3D Outer Bevel */}
              <linearGradient id={goldOuterId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ca8a04" />
                <stop offset="100%" stopColor="#78350f" />
              </linearGradient>

              {/* Curved Golden Swoosh Underline Gradient */}
              <linearGradient id={swooshGradId} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#f59e0b" stopOpacity="0" />
                <stop offset="28%" stopColor="#facc15" />
                <stop offset="50%" stopColor="#fff9c4" />
                <stop offset="72%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Playful Curved Motion Arcs top-left of W */}
            <path
              d="M72 116 Q98 84 138 78"
              fill="none"
              stroke="#fde047"
              strokeWidth="4.5"
              strokeLinecap="round"
              opacity="0.9"
            />
            <path
              d="M84 128 Q106 102 136 98"
              fill="none"
              stroke="#fef08a"
              strokeWidth="2.5"
              strokeLinecap="round"
              opacity="0.72"
            />

            {/* Subtle Motion Arcs bottom-right of R */}
            <path
              d="M852 224 Q874 206 878 182"
              fill="none"
              stroke="#ffffff"
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0.72"
            />
            <path
              d="M866 232 Q886 216 888 196"
              fill="none"
              stroke="#fef08a"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.58"
            />

            {/* Chunky Wide Arched W-I-N-N-E-R Letters (subtle calm float) */}
            {WINNER_LETTERS.map((l, idx) => (
              <g key={`${l.char}-${idx}`} transform={`translate(${l.x}, ${l.y}) rotate(${l.rotate})`}>
                <g className="winner-letter-hop" style={{ animationDelay: `${l.delayMs}ms` }}>
                  {/* 1. Deep 3D Shadow Drop */}
                  <text
                    x="5"
                    y="12"
                    textAnchor="middle"
                    className="font-winner"
                    fontSize="168"
                    fontWeight="900"
                    fill="#050814"
                    stroke="#050814"
                    strokeWidth="30"
                    strokeLinejoin="round"
                    paintOrder="stroke fill"
                    opacity="0.78"
                  >
                    {l.char}
                  </text>

                  {/* 2. Burnished Gold 3D Bevel Depth */}
                  <text
                    x="2"
                    y="6"
                    textAnchor="middle"
                    className="font-winner"
                    fontSize="168"
                    fontWeight="900"
                    fill={`url(#${goldOuterId})`}
                    stroke={`url(#${goldOuterId})`}
                    strokeWidth="26"
                    strokeLinejoin="round"
                    paintOrder="stroke fill"
                  >
                    {l.char}
                  </text>

                  {/* 3. Glossy Electric Blue / Crimson Red Letter with Bright Metallic Gold Rim */}
                  <text
                    x="0"
                    y="0"
                    textAnchor="middle"
                    className="font-winner"
                    fontSize="168"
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
              d="M205 256 Q480 202 745 244 Q480 220 205 256 Z"
              fill={`url(#${swooshGradId})`}
            />
          </svg>
        </div>

        {/* Right Yellow + White Speed Rays */}
        <svg
          aria-hidden="true"
          viewBox="0 0 88 80"
          className="-ml-4 hidden h-18 w-20 shrink-0 sm:block md:h-24 md:w-24"
        >
          <polygon points="6,44 76,8 84,24" fill="#facc15" />
          <polygon points="10,58 78,48 76,64" fill="#ffffff" />
        </svg>
      </div>

      {/* 3. Sleek Angled Metallic-Rimmed Jet-Black Name Banner + Wide Bold Italic Geometric Name */}
      <div className="relative z-20 mt-1 flex max-w-[96vw] items-center justify-center sm:mt-2">
        {/* Left Glowing Corner Triangle */}
        <svg aria-hidden="true" viewBox="0 0 36 36" className="mr-1.5 hidden h-7 w-7 shrink-0 sm:block">
          <polygon points="32,6 4,20 32,32" fill={accentBright} />
        </svg>

        {/* Sleek Angled Metallic-Bordered Pill Ribbon */}
        <div
          className={cn(
            "relative -rotate-[3deg] -skew-x-10 rounded-2xl p-[4px] shadow-[0_14px_32px_rgba(0,0,0,0.65)]",
            isRed
              ? "bg-gradient-to-r from-[#fda4af] via-[#e11d48] to-[#fda4af] shadow-[0_0_28px_rgba(225,29,72,0.58),0_14px_30px_rgba(0,0,0,0.6)]"
              : "bg-gradient-to-r from-[#bae6fd] via-[#2563eb] to-[#bae6fd] shadow-[0_0_28px_rgba(56,189,248,0.58),0_14px_30px_rgba(0,0,0,0.6)]"
          )}
        >
          {/* Warm Golden Glint Highlight on Bottom-Left Rim */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1 left-8 h-2.5 w-24 rounded-full bg-amber-300/85 blur-[3px]"
          />

          <div className="rounded-[12px] bg-[#060913] px-8 py-3 sm:px-14 sm:py-4">
            <h2
              className="font-winner max-w-[84vw] text-[clamp(1.85rem,5.2vw,4.25rem)] font-black italic uppercase leading-none tracking-[0.02em] text-white"
              style={{ textShadow: `0 4px 14px ${accentCore}66` }}
            >
              {name}
            </h2>
          </div>

          {/* Twin Curved Golden Accent Swooshes Tucked Under Bottom-Right */}
          <svg
            aria-hidden="true"
            viewBox="0 0 180 42"
            className="pointer-events-none absolute -bottom-7 right-3 h-8 w-36 sm:h-9 sm:w-44"
          >
            <path
              d="M12 34 Q112 26 168 4 Q122 32 12 34 Z"
              fill="#facc15"
            />
            <path
              d="M64 38 Q128 32 170 16"
              fill="none"
              stroke="#fde047"
              strokeWidth="2.5"
              strokeLinecap="round"
              opacity="0.85"
            />
          </svg>
        </div>

        {/* Right Glowing Corner Triangle */}
        <svg aria-hidden="true" viewBox="0 0 36 36" className="ml-1.5 hidden h-7 w-7 shrink-0 sm:block">
          <polygon points="4,6 32,20 4,32" fill={accentBright} />
        </svg>

        {/* Bottom-Right Golden Accent Star */}
        <SparkleStar className="absolute -bottom-6 right-1 size-7 sm:-right-5 sm:size-8" delayMs={460} />
      </div>
    </div>
  );
}
