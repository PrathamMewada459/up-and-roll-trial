"use client";

import { useId } from "react";
import type { Side } from "./scoreboard-types";

/**
 * UP'N'ROLL signature manga / comic pop-art Winner emblem:
 * - Jaunty black-outlined golden halftone crown with 3 corner-colored jewels perched over W
 * - Bold slanted comic "WINNER" with black->white->black sticker rim, 3D corner-colored ink-hatched
 *   extrusion, bright yellow fill + halftone dot shading on the lower half, and 3-spike side bursts
 * - Skewed white manga nameplate with corner-tinted edge halftones, hard black comic shadow,
 *   and heavy black italic fighter name with Red/Blue comic offset shadow
 */
export function WinnerEmblem({ winner, name }: { winner: Side; name: string }) {
  const uid = useId().replace(/:/g, "");
  const isRed = winner === "A";

  const accentHex = isRed ? "#dc2626" : "#2563eb";
  const accentLightHex = isRed ? "#f43f5e" : "#3b82f6";
  const dotTint = isRed ? "rgba(220,38,38,0.28)" : "rgba(37,99,235,0.28)";

  const fillGradId = `upn-win-fill-${uid}`;
  const halftonePatId = `upn-win-dots-${uid}`;
  const halftoneMaskId = `upn-win-mask-${uid}`;
  const halftoneGradId = `upn-win-mgrad-${uid}`;
  const hatchPatId = `upn-win-hatch-${uid}`;
  const crownDotsId = `upn-crown-dots-${uid}`;

  return (
    <div
      data-testid="winner-emblem"
      className="winner-slam-bouncy pointer-events-none relative z-30 flex w-full max-w-6xl flex-col items-center px-3 text-center select-none"
    >
      {/* 1. Manga Comic "WINNER" Splash Graphic + Perched Crown + 3-Ray Side Bursts */}
      <div className="relative flex w-full items-center justify-center">
        <svg
          role="img"
          aria-label="WINNER"
          viewBox="0 0 1120 365"
          className="w-full max-w-[min(95vw,1060px)] overflow-visible drop-shadow-[0_18px_28px_rgba(0,0,0,0.45)]"
        >
          <defs>
            {/* Bright Comic Canary-to-Gold Base Fill */}
            <linearGradient id={fillGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff34d" />
              <stop offset="55%" stopColor="#ffd000" />
              <stop offset="100%" stopColor="#ffaa00" />
            </linearGradient>

            {/* Comic Pop-Art Halftone Dot Pattern for Lower Half of WINNER */}
            <pattern id={halftonePatId} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(20)">
              <circle cx="5" cy="5" r="2.7" fill="#f95700" />
            </pattern>

            {/* Vertical Fade Mask so Halftone Dots Intensify Toward the Bottom */}
            <linearGradient id={halftoneGradId} x1="0" y1="0.22" x2="0" y2="0.92">
              <stop offset="0%" stopColor="#000000" />
              <stop offset="42%" stopColor="#666666" />
              <stop offset="100%" stopColor="#ffffff" />
            </linearGradient>
            <mask id={halftoneMaskId}>
              <rect x="0" y="0" width="1120" height="365" fill={`url(#${halftoneGradId})`} />
            </mask>

            {/* Diagonal Manga Ink Hatching Pattern for the 3D Red/Blue Extrusion */}
            <pattern id={hatchPatId} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
              <rect width="9" height="9" fill={accentHex} />
              <line x1="0" y1="0" x2="0" y2="9" stroke="#090a0f" strokeWidth="2.8" />
            </pattern>

            {/* Subtle Halftone Pattern Inside the Golden Crown */}
            <pattern id={crownDotsId} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(15)">
              <rect width="7" height="7" fill="#ffd000" />
              <circle cx="3.5" cy="3.5" r="1.4" fill="#f59e0b" />
            </pattern>
          </defs>

          {/* Left 3-Spike Comic Action Burst (Yellow / White / Yellow) hugging W */}
          <g stroke="#090a0f" strokeWidth="5.5" strokeLinejoin="round">
            <polygon points="196,198 106,154 98,180" fill="#ffd000" />
            <polygon points="192,230 82,220 86,248" fill="#ffffff" />
            <polygon points="200,262 112,288 124,310" fill="#ffd000" />
          </g>

          {/* Right 3-Spike Comic Action Burst (White / Yellow / White) hugging R */}
          <g stroke="#090a0f" strokeWidth="5.5" strokeLinejoin="round">
            <polygon points="924,148 1004,104 1018,128" fill="#ffffff" />
            <polygon points="930,182 1036,166 1034,194" fill="#ffd000" />
            <polygon points="924,214 1016,230 1006,254" fill="#ffffff" />
          </g>

          {/* Main Tilted Comic "WINNER" Block */}
          <g transform="translate(560, 205) rotate(-5) translate(-560, -205)">
            {/* Perched Jaunty Manga Crown Directly on Top-Left of W */}
            <g className="winner-crown-perch" transform="translate(212, 6) rotate(-14)">
              {/* Crown Body */}
              <path
                d="M14,82 L0,22 L42,50 L68,8 L94,50 L136,22 L122,82 Z"
                fill={`url(#${crownDotsId})`}
                stroke="#090a0f"
                strokeWidth="7"
                strokeLinejoin="round"
              />
              {/* Crown Base Band */}
              <rect
                x="14"
                y="78"
                width="108"
                height="16"
                rx="3"
                fill="#ffaa00"
                stroke="#090a0f"
                strokeWidth="6.5"
              />
              {/* 3 Glossy Corner-Colored Crown Jewels */}
              <circle cx="0" cy="20" r="11.5" fill={accentLightHex} stroke="#090a0f" strokeWidth="5.5" />
              <circle cx="-3" cy="17" r="3" fill="#ffffff" />
              <circle cx="68" cy="6" r="13" fill={accentLightHex} stroke="#090a0f" strokeWidth="5.5" />
              <circle cx="64" cy="2" r="3.5" fill="#ffffff" />
              <circle cx="136" cy="20" r="11.5" fill={accentLightHex} stroke="#090a0f" strokeWidth="5.5" />
              <circle cx="133" cy="17" r="3" fill="#ffffff" />
            </g>

            {/* Skewed Bold Comic "WINNER" Layers */}
            <g transform="skewX(-12)">
              {/* Layer 1: Chunky Outer Black Comic Drop-Block Shadow */}
              <text
                x="634"
                y="302"
                textAnchor="middle"
                className="text-display"
                fontSize="248"
                fontWeight="700"
                letterSpacing="-3"
                fill="#090a0f"
                stroke="#090a0f"
                strokeWidth="40"
                strokeLinejoin="round"
                paintOrder="stroke fill"
              >
                WINNER
              </text>

              {/* Layer 2: 3D Extruded Red/Blue Ink-Hatched Comic Depth */}
              <text
                x="628"
                y="294"
                textAnchor="middle"
                className="text-display"
                fontSize="248"
                fontWeight="700"
                letterSpacing="-3"
                fill={`url(#${hatchPatId})`}
                stroke={`url(#${hatchPatId})`}
                strokeWidth="28"
                strokeLinejoin="round"
                paintOrder="stroke fill"
              >
                WINNER
              </text>

              {/* Layer 3: Outer Black Rim Around the White Sticker Border */}
              <text
                x="618"
                y="274"
                textAnchor="middle"
                className="text-display"
                fontSize="248"
                fontWeight="700"
                letterSpacing="-3"
                fill="#090a0f"
                stroke="#090a0f"
                strokeWidth="36"
                strokeLinejoin="round"
                paintOrder="stroke fill"
              >
                WINNER
              </text>

              {/* Layer 4: Crisp White Comic Sticker Rim */}
              <text
                x="618"
                y="274"
                textAnchor="middle"
                className="text-display"
                fontSize="248"
                fontWeight="700"
                letterSpacing="-3"
                fill="#ffffff"
                stroke="#ffffff"
                strokeWidth="24"
                strokeLinejoin="round"
                paintOrder="stroke fill"
              >
                WINNER
              </text>

              {/* Layer 5: Inner Crisp Black Keyline + Bright Yellow/Gold Fill */}
              <text
                x="618"
                y="274"
                textAnchor="middle"
                className="text-display"
                fontSize="248"
                fontWeight="700"
                letterSpacing="-3"
                fill={`url(#${fillGradId})`}
                stroke="#090a0f"
                strokeWidth="12"
                strokeLinejoin="round"
                paintOrder="stroke fill"
              >
                WINNER
              </text>

              {/* Layer 6: Pop-Art Orange Halftone Dot Shading on Lower Half of Letters */}
              <text
                x="618"
                y="274"
                textAnchor="middle"
                className="text-display"
                fontSize="248"
                fontWeight="700"
                letterSpacing="-3"
                fill={`url(#${halftonePatId})`}
                mask={`url(#${halftoneMaskId})`}
              >
                WINNER
              </text>
            </g>
          </g>
        </svg>
      </div>

      {/* 2. Skewed White Manga Nameplate Banner + Edge Halftone Dots + Bold Black/Accent Fighter Name */}
      <div className="relative z-20 -mt-5 sm:-mt-8">
        <div
          className="relative -rotate-[3deg] -skew-x-12 overflow-hidden border-[5px] border-[#090a0f] bg-white px-8 py-2.5 shadow-[10px_11px_0_0_#090a0f] sm:px-14 sm:py-3.5"
        >
          {/* Left-edge Manga Halftone Dot Accent */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-16 sm:w-24"
            style={{
              backgroundImage: `radial-gradient(${dotTint} 2.2px, transparent 2.3px)`,
              backgroundSize: "8px 8px",
              maskImage: "linear-gradient(to right, black 35%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(to right, black 35%, transparent 100%)",
            }}
          />
          {/* Right-edge Manga Halftone Dot Accent */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-16 sm:w-24"
            style={{
              backgroundImage: `radial-gradient(${dotTint} 2.2px, transparent 2.3px)`,
              backgroundSize: "8px 8px",
              maskImage: "linear-gradient(to left, black 35%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(to left, black 35%, transparent 100%)",
            }}
          />

          <h2
            className="text-display relative z-10 max-w-[82vw] text-[clamp(2.25rem,6.4vw,5.25rem)] font-bold italic uppercase leading-none tracking-[0.04em] text-[#090a0f]"
            style={{ textShadow: `3px 3px 0 ${accentHex}` }}
          >
            {name}
          </h2>
        </div>
      </div>
    </div>
  );
}
