"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";
import type { Side } from "./scoreboard-types";

/**
 * Championship broadcast metallic Winner emblem matching the reference video:
 * - Volumetric corner-tinted radial starburst rays + glowing core flare behind the emblem
 * - Slanted bold metallic chrome-white "WINNER" with 3D deep extrusion, neon blue/red rim,
 *   horizontal speed-blur whip-slam entrance, and sweeping diagonal specular light sheen
 * - 3D notched swallow-tail dark ribbon banner that unfurls underneath WINNER before
 *   revealing the bold italic white fighter name with glowing edge flares
 */
export function WinnerEmblem({ winner, name }: { winner: Side; name: string }) {
  const uid = useId().replace(/:/g, "");
  const isRed = winner === "A";

  const theme = isRed
    ? {
        faceTop: "#ffffff",
        faceMid: "#fff1f2",
        faceShade: "#f3bfc9",
        faceBounce: "#ffe4e6",
        faceBottom: "#e58f9f",
        extrude: "#22040a",
        innerBevel: "#6b0d20",
        rimOuter: "#fb7185",
        rimDeep: "#dc2626",
        glowRgba: "rgba(239, 68, 68, 0.72)",
        glowSoftRgba: "rgba(244, 63, 94, 0.34)",
        ribbonBgFrom: "#29050c",
        ribbonBgMid: "#140206",
        ribbonBgTo: "#2d060e",
        wingFill: "#7f1227",
        wingShadow: "#350610",
        edgeHighlight: "#fda4af",
        edgeMid: "#ef4444",
        nameGlow: "rgba(251, 113, 133, 0.55)",
      }
    : {
        faceTop: "#ffffff",
        faceMid: "#eef6ff",
        faceShade: "#c2d8f8",
        faceBounce: "#eaf3ff",
        faceBottom: "#8bb4f0",
        extrude: "#030a24",
        innerBevel: "#0b2a73",
        rimOuter: "#38bdf8",
        rimDeep: "#2563eb",
        glowRgba: "rgba(56, 189, 248, 0.72)",
        glowSoftRgba: "rgba(37, 99, 235, 0.36)",
        ribbonBgFrom: "#05143a",
        ribbonBgMid: "#02081a",
        ribbonBgTo: "#061844",
        wingFill: "#0f3c91",
        wingShadow: "#051538",
        edgeHighlight: "#7dd3fc",
        edgeMid: "#2563eb",
        nameGlow: "rgba(56, 189, 248, 0.58)",
      };

  const faceGradId = `win-chrome-face-${uid}`;
  const rimGradId = `win-chrome-rim-${uid}`;
  const sheenGradId = `win-chrome-sheen-${uid}`;
  const textMaskId = `win-chrome-mask-${uid}`;
  const blurFilterId = `win-speed-blur-${uid}`;

  // Scale font size slightly for very long names so they stay cleanly inside the ribbon plate
  const nameLen = name.trim().length;
  const nameSizeClass =
    nameLen > 20
      ? "text-[clamp(1.35rem,3.3vw,2.6rem)]"
      : nameLen > 14
        ? "text-[clamp(1.65rem,4.1vw,3.35rem)]"
        : "text-[clamp(2rem,5vw,4.1rem)]";

  return (
    <div
      data-testid="winner-emblem"
      className="pointer-events-none relative z-30 flex w-full max-w-6xl flex-col items-center justify-center px-3 text-center select-none"
    >
      {/* Volumetric radial starburst + center core flare behind WINNER (keeps outer bubbles vivid) */}
      <div
        aria-hidden="true"
        className="winner-rays-layer pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[min(92vh,860px)] w-[min(96vw,1180px)] -translate-x-1/2 -translate-y-1/2"
      >
        <div
          className="winner-rays-spin absolute inset-0 rounded-full opacity-55"
          style={{
            background: `repeating-conic-gradient(from 0deg, ${theme.glowSoftRgba} 0deg 4deg, transparent 4deg 14deg)`,
            maskImage: "radial-gradient(ellipse 52% 48% at 50% 54%, black 12%, transparent 72%)",
            WebkitMaskImage: "radial-gradient(ellipse 52% 48% at 50% 54%, black 12%, transparent 72%)",
          }}
        />
        <div
          className="winner-core-flare absolute left-1/2 top-[56%] h-64 w-[min(86vw,780px)] -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl"
          style={{
            background: `radial-gradient(ellipse at center, rgba(255,255,255,0.68) 0%, ${theme.glowRgba} 24%, ${theme.glowSoftRgba} 52%, transparent 78%)`,
          }}
        />
      </div>

      {/* Main tilted championship block (exact subtle -2.5deg upward broadcast tilt from reference video) */}
      <div className="relative flex w-full -rotate-[2.5deg] flex-col items-center">
        {/* 1. Metallic Chrome "WINNER" with horizontal speed-blur whip-slam entrance */}
        <div className="relative flex w-full items-center justify-center">
          <svg
            role="img"
            aria-label="WINNER"
            viewBox="0 0 1120 270"
            className="w-full max-w-[min(94vw,1000px)] overflow-visible"
            style={{ filter: `drop-shadow(0 0 28px ${theme.glowSoftRgba}) drop-shadow(0 16px 26px rgba(0,0,0,0.58))` }}
          >
            <defs>
              {/* Metallic Chrome-White Face Gradient */}
              <linearGradient id={faceGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={theme.faceTop} />
                <stop offset="36%" stopColor={theme.faceMid} />
                <stop offset="60%" stopColor={theme.faceShade} />
                <stop offset="78%" stopColor={theme.faceBounce} />
                <stop offset="100%" stopColor={theme.faceBottom} />
              </linearGradient>

              {/* Neon Blue / Crimson Outer Rim Gradient */}
              <linearGradient id={rimGradId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={theme.rimOuter} />
                <stop offset="50%" stopColor="#ffffff" stopOpacity="0.95" />
                <stop offset="52%" stopColor={theme.rimOuter} />
                <stop offset="100%" stopColor={theme.rimDeep} />
              </linearGradient>

              {/* Diagonal Metallic Light Sheen Sweep */}
              <linearGradient id={sheenGradId} x1="0" y1="0" x2="1" y2="0.15">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                <stop offset="38%" stopColor="#ffffff" stopOpacity="0" />
                <stop offset="50%" stopColor="#ffffff" stopOpacity="0.92" />
                <stop offset="62%" stopColor="#ffffff" stopOpacity="0" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>

              {/* Horizontal Speed-Blur Filter mimicking frame 0.833–1.000s whip streak */}
              <filter id={blurFilterId} filterUnits="userSpaceOnUse" x="-260" y="-40" width="1640" height="350">
                <feGaussianBlur in="SourceGraphic" stdDeviation="28 1.5" />
              </filter>

              {/* Text Shape Mask pinned in userSpace so the diagonal sheen glides across WINNER */}
              <mask id={textMaskId} maskUnits="userSpaceOnUse" x="0" y="0" width="1120" height="270">
                <g transform="skewX(-11)">
                  <text
                    x="608"
                    y="214"
                    textAnchor="middle"
                    className="text-display"
                    fontSize="228"
                    fontWeight="700"
                    letterSpacing="4"
                    fill="#ffffff"
                  >
                    WINNER
                  </text>
                </g>
              </mask>
            </defs>

            {/* Layer A: Horizontal Speed-Blur Streak Ghost (flashes across first during whip-slam) */}
            <g className="winner-word-streak" filter={`url(#${blurFilterId})`} aria-hidden="true">
              <g transform="skewX(-11)">
                <text
                  x="608"
                  y="214"
                  textAnchor="middle"
                  className="text-display"
                  fontSize="228"
                  fontWeight="700"
                  letterSpacing="4"
                  fill="#ffffff"
                  stroke={theme.rimOuter}
                  strokeWidth="16"
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                >
                  WINNER
                </text>
              </g>
            </g>

            {/* Layer B: Hero Crisp Metallic Chrome 3D "WINNER" */}
            <g className="winner-word-hero">
              <g transform="skewX(-11)">
                {/* Deep 3D Extruded Solid Block Shadow */}
                <text
                  x="617"
                  y="227"
                  textAnchor="middle"
                  className="text-display"
                  fontSize="228"
                  fontWeight="700"
                  letterSpacing="4"
                  fill={theme.extrude}
                  stroke={theme.extrude}
                  strokeWidth="36"
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                >
                  WINNER
                </text>

                {/* Outer Glowing Neon Blue / Red Rim */}
                <text
                  x="608"
                  y="214"
                  textAnchor="middle"
                  className="text-display"
                  fontSize="228"
                  fontWeight="700"
                  letterSpacing="4"
                  fill={theme.rimOuter}
                  stroke={`url(#${rimGradId})`}
                  strokeWidth="26"
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                >
                  WINNER
                </text>

                {/* Crisp Dark Inner Bevel Separator */}
                <text
                  x="608"
                  y="214"
                  textAnchor="middle"
                  className="text-display"
                  fontSize="228"
                  fontWeight="700"
                  letterSpacing="4"
                  fill={theme.innerBevel}
                  stroke={theme.innerBevel}
                  strokeWidth="11"
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                >
                  WINNER
                </text>

                {/* Main Metallic Chrome-White Letter Face */}
                <text
                  x="608"
                  y="214"
                  textAnchor="middle"
                  className="text-display"
                  fontSize="228"
                  fontWeight="700"
                  letterSpacing="4"
                  fill={`url(#${faceGradId})`}
                >
                  WINNER
                </text>
              </g>

              {/* Diagonal Metallic Light-Sweep Sheen Clipped to Letter Face */}
              <g mask={`url(#${textMaskId})`} aria-hidden="true">
                <rect
                  x="-360"
                  y="0"
                  width="360"
                  height="270"
                  fill={`url(#${sheenGradId})`}
                  className="winner-chrome-sheen"
                />
              </g>
            </g>
          </svg>
        </div>

        {/* 2. 3D Notched Swallow-Tail Dark Ribbon Banner (unfurls AFTER WINNER locks in!) */}
        <div className="winner-ribbon-unfurl relative z-20 -mt-3 flex items-center justify-center sm:-mt-6">
          {/* Left Swallow-Tail Folded Ribbon Wing */}
          <svg
            aria-hidden="true"
            viewBox="0 0 92 96"
            className="-mr-5 h-16 w-16 shrink-0 translate-y-2 sm:-mr-6 sm:h-22 sm:w-22 sm:translate-y-2.5"
          >
            <polygon points="88,12 6,16 32,48 4,84 88,80" fill={theme.wingFill} stroke={theme.edgeHighlight} strokeWidth="2.6" strokeLinejoin="round" />
            <polygon points="88,12 60,26 60,80 88,80" fill={theme.wingShadow} opacity="0.9" />
          </svg>

          {/* Main Dark Ribbon Plate with Crisp Neon Top & Bottom Rims + Center Specular Flares */}
          <div
            className="relative -skew-x-10 rounded-md px-8 py-3 sm:px-14 sm:py-4"
            style={{
              background: `linear-gradient(180deg, ${theme.ribbonBgFrom} 0%, ${theme.ribbonBgMid} 52%, ${theme.ribbonBgTo} 100%)`,
              borderTop: `3px solid ${theme.edgeHighlight}`,
              borderBottom: `3px solid ${theme.edgeHighlight}`,
              borderLeft: `2px solid ${theme.edgeMid}`,
              borderRight: `2px solid ${theme.edgeMid}`,
              boxShadow: `0 0 24px ${theme.glowRgba}, inset 0 0 18px ${theme.glowSoftRgba}, 0 16px 30px rgba(0,0,0,0.68)`,
            }}
          >
            {/* Top Center Bright Glint Flare */}
            <span
              aria-hidden="true"
              className="winner-ribbon-glint pointer-events-none absolute -top-[3px] left-1/2 h-[4px] w-28 -translate-x-1/2 rounded-full bg-white sm:w-40"
              style={{ boxShadow: `0 0 14px 3px ${theme.edgeHighlight}, 0 0 26px ${theme.glowRgba}` }}
            />
            {/* Bottom Center Bright Glint Flare */}
            <span
              aria-hidden="true"
              className="winner-ribbon-glint pointer-events-none absolute -bottom-[3px] left-1/2 h-[4px] w-28 -translate-x-1/2 rounded-full bg-white sm:w-40"
              style={{ boxShadow: `0 0 14px 3px ${theme.edgeHighlight}, 0 0 26px ${theme.glowRgba}` }}
            />

            {/* 3. Fighter Name (reveals cleanly inside the ribbon after it unfurls!) */}
            <h2
              className={cn(
                "winner-name-reveal text-display max-w-[72vw] whitespace-nowrap font-bold italic uppercase leading-none tracking-[0.06em] text-white",
                nameSizeClass
              )}
              style={{ textShadow: `0 3px 14px rgba(0,0,0,0.85), 0 0 18px ${theme.nameGlow}` }}
            >
              {name}
            </h2>
          </div>

          {/* Right Swallow-Tail Folded Ribbon Wing */}
          <svg
            aria-hidden="true"
            viewBox="0 0 92 96"
            className="-ml-5 h-16 w-16 shrink-0 translate-y-2 sm:-ml-6 sm:h-22 sm:w-22 sm:translate-y-2.5"
          >
            <polygon points="4,12 86,16 60,48 88,84 4,80" fill={theme.wingFill} stroke={theme.edgeHighlight} strokeWidth="2.6" strokeLinejoin="round" />
            <polygon points="4,12 32,26 32,80 4,80" fill={theme.wingShadow} opacity="0.9" />
          </svg>
        </div>
      </div>
    </div>
  );
}
