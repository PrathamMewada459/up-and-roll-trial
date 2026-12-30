"use client";

import { useId } from "react";
import type { Side } from "./scoreboard-types";

/**
 * Championship broadcast brushed-silver "WINNER" emblem closely matching the reference:
 * - True multi-stop polished silver-chrome metal face gradient + diagonal brushed horizon sheen
 * - Razor-crisp dark inner bevel + thin electric blue/crimson outer contour + deep 3D block depth
 *   (so the silver lettering stays bold, bright, and dominant rather than swallowed by thick blue/red strokes)
 * - Cohesive sculpted curved notched swallow-tail ribbon with a double-layered glowing metallic border,
 *   dark recessed channel, curved 3D end-folds, and bright top/bottom specular flares
 */
export function WinnerEmblem({ winner, name }: { winner: Side; name: string }) {
  const uid = useId().replace(/:/g, "");
  const isRed = winner === "A";

  const theme = isRed
    ? {
        extrude: "#2b050c",
        innerEdge: "#5c1122",
        rimOuter: "#fb7185",
        rimMid: "#e11d48",
        rimDeep: "#9f1239",
        glowRgba: "rgba(244, 63, 94, 0.78)",
        glowSoftRgba: "rgba(225, 29, 72, 0.38)",
        plateTop: "#2c0610",
        plateMid: "#0d0104",
        plateBottom: "#300612",
        plateRimLight: "#fda4af",
        plateRimMain: "#ef4444",
        plateRimDark: "#881337",
        wingOuter: "#be123c",
        wingInner: "#5c091c",
        wingStroke: "#fb7185",
        nameBottom: "#ffe4e6",
        nameGlow: "rgba(251, 113, 133, 0.48)",
        silverTintMid: "#d9c2c9",
        silverTintBottom: "#9e8590",
      }
    : {
        extrude: "#020a26",
        innerEdge: "#0b245f",
        rimOuter: "#38bdf8",
        rimMid: "#0ea5e9",
        rimDeep: "#1d4ed8",
        glowRgba: "rgba(56, 189, 248, 0.8)",
        glowSoftRgba: "rgba(37, 99, 235, 0.4)",
        plateTop: "#061947",
        plateMid: "#010617",
        plateBottom: "#071d52",
        plateRimLight: "#a5f3fc",
        plateRimMain: "#0ea5e9",
        plateRimDark: "#1d4ed8",
        wingOuter: "#0284c7",
        wingInner: "#062564",
        wingStroke: "#67e8f9",
        nameBottom: "#dbeafe",
        nameGlow: "rgba(56, 189, 248, 0.5)",
        silverTintMid: "#b8c7dc",
        silverTintBottom: "#8498b8",
      };

  const silverFaceId = `win-silver-face-${uid}`;
  const silverRimId = `win-silver-rim-${uid}`;
  const neonRimId = `win-neon-rim-${uid}`;
  const sheenGradId = `win-chrome-sheen-${uid}`;
  const brushedPatId = `win-brushed-${uid}`;
  const textMaskId = `win-chrome-mask-${uid}`;
  const blurFilterId = `win-speed-blur-${uid}`;

  const plateGradId = `win-plate-bg-${uid}`;
  const plateBorderId = `win-plate-border-${uid}`;
  const wingGradId = `win-wing-bg-${uid}`;
  const nameGradId = `win-name-fill-${uid}`;

  const cleanName = name.trim().toUpperCase();
  const nameFontSize =
    cleanName.length > 20
      ? 46
      : cleanName.length > 15
        ? 56
        : cleanName.length > 11
          ? 66
          : 74;

  return (
    <div
      data-testid="winner-emblem"
      className="pointer-events-none relative z-30 flex w-full max-w-[1440px] flex-col items-center justify-center px-3 text-center select-none"
    >
      {/* Volumetric radial starburst + center core flare behind WINNER (keeps outer bubbles vivid) */}
      <div
        aria-hidden="true"
        className="winner-rays-layer pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[min(96vh,980px)] w-[min(98vw,1380px)] -translate-x-1/2 -translate-y-1/2"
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
          className="winner-core-flare absolute left-1/2 top-[56%] h-72 w-[min(92vw,980px)] -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl"
          style={{
            background: `radial-gradient(ellipse at center, rgba(255,255,255,0.62) 0%, ${theme.glowRgba} 22%, ${theme.glowSoftRgba} 50%, transparent 78%)`,
          }}
        />
      </div>

      {/* Main tilted championship block (exact subtle -2.5deg upward broadcast tilt from reference video) */}
      <div className="relative flex w-full -rotate-[2.5deg] flex-col items-center">
        {/* 1. Brushed Metallic SILVER "WINNER" with 3D extrusion & crisp neon outer rim */}
        <div className="relative flex w-full items-center justify-center">
          <svg
            role="img"
            aria-label="WINNER"
            viewBox="0 0 1120 262"
            className="w-full max-w-[min(94vw,1220px)] overflow-visible"
            style={{ filter: `drop-shadow(0 0 26px ${theme.glowSoftRgba}) drop-shadow(0 18px 26px rgba(0,0,0,0.62))` }}
          >
            <defs>
              {/* True Polished Steel / Brushed Silver Metallic Face Gradient */}
              <linearGradient id={silverFaceId} x1="0" y1="36" x2="0.18" y2="220" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="28%" stopColor="#f8fafc" />
                <stop offset="48%" stopColor="#e2e8f0" />
                <stop offset="52%" stopColor="#ffffff" />
                <stop offset="68%" stopColor={theme.silverTintMid} />
                <stop offset="86%" stopColor="#eef2f6" />
                <stop offset="100%" stopColor={theme.silverTintBottom} />
              </linearGradient>

              {/* Subtle Diagonal Brushed Metal Sheen Texture */}
              <pattern id={brushedPatId} width="120" height="120" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
                <line x1="0" y1="0" x2="120" y2="0" stroke="#ffffff" strokeOpacity="0.18" strokeWidth="1.2" />
                <line x1="0" y1="4" x2="120" y2="4" stroke="#64748b" strokeOpacity="0.1" strokeWidth="0.9" />
                <line x1="0" y1="11" x2="120" y2="11" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="1.5" />
                <line x1="0" y1="19" x2="120" y2="19" stroke="#334155" strokeOpacity="0.08" strokeWidth="1" />
                <line x1="0" y1="28" x2="120" y2="28" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="1" />
              </pattern>

              {/* Crisp Inner Silver Chisel Bevel Highlight */}
              <linearGradient id={silverRimId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="55%" stopColor="#cbd5e1" />
                <stop offset="100%" stopColor="#64748b" />
              </linearGradient>

              {/* Razor-Thin Electric Blue / Crimson Outer Neon Rim */}
              <linearGradient id={neonRimId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={theme.rimOuter} />
                <stop offset="35%" stopColor="#ffffff" />
                <stop offset="55%" stopColor={theme.rimOuter} />
                <stop offset="100%" stopColor={theme.rimDeep} />
              </linearGradient>

              {/* Diagonal Metallic Light Sheen Sweep */}
              <linearGradient id={sheenGradId} x1="0" y1="0" x2="1" y2="0.18">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                <stop offset="34%" stopColor="#ffffff" stopOpacity="0" />
                <stop offset="50%" stopColor="#ffffff" stopOpacity="0.95" />
                <stop offset="66%" stopColor="#ffffff" stopOpacity="0" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>

              {/* Horizontal Speed-Blur Filter mimicking frame 0.833–1.000s whip streak */}
              <filter id={blurFilterId} filterUnits="userSpaceOnUse" x="-260" y="-40" width="1640" height="350">
                <feGaussianBlur in="SourceGraphic" stdDeviation="28 1.5" />
              </filter>

              {/* Text Shape Mask pinned in userSpace so brushed sheen glides across WINNER */}
              <mask id={textMaskId} maskUnits="userSpaceOnUse" x="0" y="0" width="1120" height="262">
                <g transform="skewX(-11)">
                  <text
                    x="608"
                    y="214"
                    textAnchor="middle"
                    className="text-display"
                    fontSize="232"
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
                  fontSize="232"
                  fontWeight="700"
                  letterSpacing="4"
                  fill="#ffffff"
                  stroke={theme.rimOuter}
                  strokeWidth="12"
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                >
                  WINNER
                </text>
              </g>
            </g>

            {/* Layer B: Hero Brushed Metallic Silver 3D "WINNER" */}
            <g className="winner-word-hero">
              <g transform="skewX(-11)">
                {/* 1a. Outer Neon Rim Around the 3D Extruded Back */}
                <text
                  x="616"
                  y="225"
                  textAnchor="middle"
                  className="text-display"
                  fontSize="232"
                  fontWeight="700"
                  letterSpacing="4"
                  fill={theme.rimOuter}
                  stroke={`url(#${neonRimId})`}
                  strokeWidth="28"
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                >
                  WINNER
                </text>

                {/* 1b. Symmetrical Outer Neon Rim Around Front Edge (top-left & edges) */}
                <text
                  x="608"
                  y="214"
                  textAnchor="middle"
                  className="text-display"
                  fontSize="232"
                  fontWeight="700"
                  letterSpacing="4"
                  fill={theme.rimOuter}
                  stroke={`url(#${neonRimId})`}
                  strokeWidth="22"
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                >
                  WINNER
                </text>

                {/* 2. Deep Dark 3D Block Extrusion Behind Letters */}
                <text
                  x="615"
                  y="224"
                  textAnchor="middle"
                  className="text-display"
                  fontSize="232"
                  fontWeight="700"
                  letterSpacing="4"
                  fill={theme.extrude}
                  stroke={theme.extrude}
                  strokeWidth="20"
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                >
                  WINNER
                </text>

                {/* 3. Subtle Dark Inner Contour Separating Silver from Extrusion */}
                <text
                  x="608"
                  y="214"
                  textAnchor="middle"
                  className="text-display"
                  fontSize="232"
                  fontWeight="700"
                  letterSpacing="4"
                  fill={theme.innerEdge}
                  stroke={theme.innerEdge}
                  strokeWidth="12"
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                >
                  WINNER
                </text>

                {/* 4. Crisp Silver Outer Bevel Edge */}
                <text
                  x="608"
                  y="214"
                  textAnchor="middle"
                  className="text-display"
                  fontSize="232"
                  fontWeight="700"
                  letterSpacing="4"
                  fill={`url(#${silverFaceId})`}
                  stroke={`url(#${silverRimId})`}
                  strokeWidth="5"
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                >
                  WINNER
                </text>

                {/* 5. Main Polished Brushed-Silver Letter Face */}
                <text
                  x="608"
                  y="214"
                  textAnchor="middle"
                  className="text-display"
                  fontSize="232"
                  fontWeight="700"
                  letterSpacing="4"
                  fill={`url(#${silverFaceId})`}
                >
                  WINNER
                </text>
              </g>

              {/* Brushed Steel Micro-Texture + Animated Light-Sweep Sheen Clipped to Letters */}
              <g mask={`url(#${textMaskId})`} aria-hidden="true">
                <rect x="0" y="0" width="1120" height="262" fill={`url(#${brushedPatId})`} />
                <rect
                  x="-360"
                  y="0"
                  width="360"
                  height="262"
                  fill={`url(#${sheenGradId})`}
                  className="winner-chrome-sheen"
                />
              </g>
            </g>
          </svg>
        </div>

        {/* 2. Cohesive Sculpted Curved Notched Swallow-Tail Ribbon Banner (exact reference silhouette & glowing border) */}
        <div className="winner-ribbon-unfurl relative z-20 -mt-6 w-full max-w-[min(86vw,960px)] sm:-mt-10">
          <svg
            viewBox="0 0 880 156"
            className="w-full overflow-visible"
            style={{ filter: `drop-shadow(0 0 18px ${theme.glowSoftRgba}) drop-shadow(0 14px 24px rgba(0,0,0,0.72))` }}
          >
            <defs>
              {/* Deep Midnight Plate Gradient */}
              <linearGradient id={plateGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={theme.plateTop} />
                <stop offset="48%" stopColor={theme.plateMid} />
                <stop offset="100%" stopColor={theme.plateBottom} />
              </linearGradient>

              {/* Double-Layered Glowing Metallic Ribbon Border Gradient */}
              <linearGradient id={plateBorderId} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={theme.plateRimDark} />
                <stop offset="18%" stopColor={theme.plateRimMain} />
                <stop offset="50%" stopColor={theme.plateRimLight} />
                <stop offset="82%" stopColor={theme.plateRimMain} />
                <stop offset="100%" stopColor={theme.plateRimDark} />
              </linearGradient>

              {/* Curved Folded Swallow-Tail Wing Gradient */}
              <linearGradient id={wingGradId} x1="0" y1="0" x2="1" y2="0.4">
                <stop offset="0%" stopColor={theme.wingOuter} />
                <stop offset="55%" stopColor={theme.wingInner} />
                <stop offset="100%" stopColor={theme.extrude} />
              </linearGradient>

              {/* Crisp White-to-Ice-Silver Name Fill */}
              <linearGradient id={nameGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="68%" stopColor="#f8fafc" />
                <stop offset="100%" stopColor={theme.nameBottom} />
              </linearGradient>
            </defs>

            {/* Left Folded Swallow-Tail Ribbon Wing */}
            <path
              d="M150,36 L26,46 L68,91 L16,138 L156,126 Z"
              fill={`url(#${wingGradId})`}
              stroke={theme.wingStroke}
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            <polygon points="150,116 112,130 156,126" fill={theme.extrude} opacity="0.92" />

            {/* Right Folded Swallow-Tail Ribbon Wing */}
            <path
              d="M730,36 L854,46 L812,91 L864,138 L724,126 Z"
              fill={`url(#${wingGradId})`}
              stroke={theme.wingStroke}
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            <polygon points="730,116 768,130 724,126" fill={theme.extrude} opacity="0.92" />

            {/* Outer Metallic Glowing Rim Plate (curved championship banner silhouette) */}
            <path
              d="M118,22 Q440,2 762,22 L738,118 Q440,138 142,118 Z"
              fill={theme.extrude}
              stroke={`url(#${plateBorderId})`}
              strokeWidth="9"
              strokeLinejoin="round"
            />

            {/* Recessed Dark Metallic Channel + Crisp Inner Front Plate */}
            <path
              d="M128,31 Q440,12 752,31 L730,109 Q440,127 150,109 Z"
              fill={`url(#${plateGradId})`}
              stroke={theme.wingStroke}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />

            {/* Top Center Bright Specular Glint Flare */}
            <ellipse
              cx="440"
              cy="14"
              rx="112"
              ry="4.5"
              fill="#ffffff"
              className="winner-ribbon-glint-svg"
              style={{ filter: `drop-shadow(0 0 10px ${theme.plateRimLight})` }}
            />

            {/* Bottom Center Bright Specular Glint Flare */}
            <ellipse
              cx="440"
              cy="126"
              rx="116"
              ry="4.5"
              fill="#ffffff"
              className="winner-ribbon-glint-svg"
              style={{ filter: `drop-shadow(0 0 10px ${theme.plateRimLight})` }}
            />

            {/* 3. Bold Italic White-Silver Fighter Name Inside the Sculpted Ribbon */}
            <g className="winner-name-reveal">
              <g transform="translate(440, 92) skewX(-10)">
                <text
                  x="0"
                  y="3"
                  textAnchor="middle"
                  className="text-display"
                  fontSize={nameFontSize}
                  fontWeight="700"
                  letterSpacing="2.5"
                  fill={theme.extrude}
                  stroke={theme.extrude}
                  strokeWidth="8"
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                >
                  {cleanName}
                </text>
                <text
                  x="0"
                  y="0"
                  textAnchor="middle"
                  className="text-display"
                  fontSize={nameFontSize}
                  fontWeight="700"
                  letterSpacing="2.5"
                  fill={`url(#${nameGradId})`}
                  style={{ filter: `drop-shadow(0 0 10px ${theme.nameGlow})` }}
                >
                  {cleanName}
                </text>
              </g>
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
}
