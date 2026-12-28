"use client";

import { useId } from "react";
import { Crown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Side } from "./scoreboard-types";

/**
 * Arcade / comic-book Winner emblem matching the dynamic slam aesthetic:
 * - Glossy golden crown medallion with flanking comic burst rays
 * - Massive 3D-extruded gold-gradient "WINNER" SVG lettering (zero font stroke artifacts) + side sparks
 * - Skewed Red/Blue comic ribbon banner with bold italic white fighter name + corner accent triangles
 */
export function WinnerEmblem({ winner, name }: { winner: Side; name: string }) {
  const uid = useId().replace(/:/g, "");
  const fillGradId = `winner-fill-${uid}`;
  const borderGradId = `winner-gold-border-${uid}`;
  const isRed = winner === "A";
  const accentFill = isRed ? "#e11d48" : "#2563eb";
  const accentBright = isRed ? "#fb7185" : "#3b82f6";

  return (
    <div
      data-testid="winner-emblem"
      className="winner-slam-card pointer-events-none relative z-30 flex w-full max-w-6xl flex-col items-center px-4 text-center select-none"
    >
      {/* 1. Golden Crown Medallion + Flanking Comic Burst Rays (clear spacing above WINNER) */}
      <div className="relative z-20 mb-3 flex items-center justify-center sm:mb-4">
        {/* Left Crown Rays */}
        <svg
          aria-hidden="true"
          viewBox="0 0 80 70"
          className="-mr-1 h-14 w-16 shrink-0 sm:h-18 sm:w-20"
        >
          <polygon
            points="74,60 12,18 32,4"
            fill="#ffd014"
            stroke="#080a10"
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <polygon
            points="66,64 4,48 14,32"
            fill="#ffae00"
            stroke="#080a10"
            strokeWidth="5"
            strokeLinejoin="round"
          />
        </svg>

        {/* Glossy Golden Crown Coin */}
        <div className="winner-crown-badge relative flex size-26 items-center justify-center rounded-full border-[5px] border-[#080a10] bg-[radial-gradient(circle_at_30%_25%,#fff380_0%,#ffcc00_48%,#f59e0b_100%)] text-[#080a10] shadow-[6px_7px_0_0_#080a10] sm:size-32">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-8 -rotate-25 rounded-full bg-white/70"
          />
          <Crown className="size-14 stroke-[2.6] sm:size-18" aria-hidden="true" />
        </div>

        {/* Right Crown Rays */}
        <svg
          aria-hidden="true"
          viewBox="0 0 80 70"
          className="-ml-1 h-14 w-16 shrink-0 sm:h-18 sm:w-20"
        >
          <polygon
            points="6,60 68,18 48,4"
            fill="#ffd014"
            stroke="#080a10"
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <polygon
            points="14,64 76,48 66,32"
            fill="#ffae00"
            stroke="#080a10"
            strokeWidth="5"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* 2. Massive 3D Gold-Gradient "WINNER" SVG Lettering + Side Yellow/White Sparks */}
      <div className="relative z-10 flex w-full items-center justify-center">
        {/* Left Yellow/White Comic Sparks */}
        <svg
          aria-hidden="true"
          viewBox="0 0 76 74"
          className="-mr-4 hidden h-18 w-18 shrink-0 sm:block md:h-24 md:w-24"
        >
          <polygon
            points="70,42 10,8 4,24"
            fill="#ffd014"
            stroke="#080a10"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <polygon
            points="68,54 8,44 10,60"
            fill="#ffffff"
            stroke="#080a10"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
        </svg>

        <svg
          role="img"
          aria-label="WINNER"
          viewBox="0 0 920 225"
          className="w-full max-w-[min(92vw,1060px)] overflow-visible drop-shadow-[0_0_22px_rgba(245,158,11,0.55)]"
        >
          <defs>
            <linearGradient id={fillGradId} x1="0" y1="0" x2="0" y2="1">
              {isRed ? (
                <>
                  <stop offset="0%" stopColor="#f87171" />
                  <stop offset="48%" stopColor="#dc2626" />
                  <stop offset="100%" stopColor="#991b1b" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor="#60a5fa" />
                  <stop offset="48%" stopColor="#2563eb" />
                  <stop offset="100%" stopColor="#1e40af" />
                </>
              )}
            </linearGradient>
            {/* Rich 5-stop metallic championship gold gradient */}
            <linearGradient id={borderGradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="28%" stopColor="#d97706" />
              <stop offset="52%" stopColor="#fef08a" />
              <stop offset="76%" stopColor="#ca8a04" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
          </defs>

          <g transform="skewX(-7)">
            {/* Deep 3D Comic Black Extrusion Layer */}
            <text
              x="491"
              y="188"
              textAnchor="middle"
              className="text-display"
              fontSize="196"
              fontWeight="900"
              letterSpacing="6"
              fill="#07090f"
              stroke="#07090f"
              strokeWidth="36"
              strokeLinejoin="round"
              paintOrder="stroke fill"
            >
              WINNER
            </text>

            {/* Primary Corner-Colored (Blue / Red) Text with Rich Metallic Gold Border */}
            <text
              x="481"
              y="174"
              textAnchor="middle"
              className="text-display"
              fontSize="196"
              fontWeight="900"
              letterSpacing="6"
              fill={`url(#${fillGradId})`}
              stroke={`url(#${borderGradId})`}
              strokeWidth="28"
              strokeLinejoin="round"
              paintOrder="stroke fill"
            >
              WINNER
            </text>
          </g>
        </svg>

        {/* Right Yellow/White Comic Sparks */}
        <svg
          aria-hidden="true"
          viewBox="0 0 76 74"
          className="-ml-4 hidden h-18 w-18 shrink-0 sm:block md:h-24 md:w-24"
        >
          <polygon
            points="6,42 66,8 72,24"
            fill="#ffffff"
            stroke="#080a10"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <polygon
            points="8,54 68,44 66,60"
            fill="#ffd014"
            stroke="#080a10"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* 3. Dynamic Skewed Red/Blue Comic Name Ribbon + Bold Italic White Fighter Name */}
      <div className="relative z-20 -mt-2 flex max-w-[96vw] items-center justify-center sm:-mt-3">
        {/* Left Accent Triangle */}
        <svg
          aria-hidden="true"
          viewBox="0 0 42 46"
          className="-mr-2 hidden h-11 w-11 shrink-0 sm:block"
        >
          <polygon
            points="38,38 6,12 34,6"
            fill={accentBright}
            stroke="#080a10"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
        </svg>

        {/* Colored Outer Comic Ribbon Frame */}
        <div
          className={cn(
            "relative -skew-x-10 rounded-xl border-[5px] border-[#080a10] p-1.5 shadow-[8px_10px_0_0_#080a10] sm:p-2.5",
            isRed
              ? "bg-gradient-to-b from-[#f43f5e] via-[#dc2626] to-[#991b1b]"
              : "bg-gradient-to-b from-[#3b82f6] via-[#2563eb] to-[#1d4ed8]"
          )}
        >
          {/* Inner Jet-Black Backing Plate */}
          <div className="rounded-lg bg-[#080a10] px-8 py-2.5 sm:px-14 sm:py-3.5">
            <h2
              className="winner-ribbon-name text-display max-w-[86vw] text-[clamp(2.5rem,7.2vw,5.75rem)] font-black uppercase leading-none tracking-[0.04em] text-white"
            >
              {name}
            </h2>
          </div>

          {/* Sharp Bottom Highlight Speed-Slash */}
          <div
            aria-hidden="true"
            className="mx-auto mt-1.5 h-2 w-[86%] rounded-full"
            style={{ backgroundColor: accentFill }}
          />
        </div>

        {/* Right Accent Triangle */}
        <svg
          aria-hidden="true"
          viewBox="0 0 42 46"
          className="-ml-2 hidden h-11 w-11 shrink-0 sm:block"
        >
          <polygon
            points="4,38 36,12 8,6"
            fill={accentBright}
            stroke="#080a10"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}
