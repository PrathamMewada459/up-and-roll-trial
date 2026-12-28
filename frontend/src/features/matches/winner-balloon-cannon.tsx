"use client";

import { useEffect, useRef } from "react";
import type { Side } from "./scoreboard-types";

type BalloonColor = {
  highlight: string;
  body: string;
  shade: string;
  stringColor: string;
};

type Balloon = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: BalloonColor;
  buoyancy: number;
  wobbleAmp: number;
  wobbleFreq: number;
  wobblePhase: number;
  age: number;
  rotation: number;
  stringLen: number;
  opacity: number;
};

const RED_PALETTE: BalloonColor[] = [
  { highlight: "#fecaca", body: "#dc2626", shade: "#7f1d1d", stringColor: "rgba(254,202,202,0.75)" },
  { highlight: "#fda4af", body: "#e11d48", shade: "#881337", stringColor: "rgba(253,164,175,0.75)" },
  { highlight: "#fca5a5", body: "#ef4444", shade: "#991b1b", stringColor: "rgba(252,165,165,0.75)" },
  { highlight: "#ffedd5", body: "#c8102e", shade: "#640615", stringColor: "rgba(255,228,230,0.8)" },
  { highlight: "#fda4af", body: "#f43f5e", shade: "#9f1239", stringColor: "rgba(254,205,211,0.75)" },
  { highlight: "#ffffff", body: "#fb7185", shade: "#be123c", stringColor: "rgba(255,241,242,0.8)" },
];

const BLUE_PALETTE: BalloonColor[] = [
  { highlight: "#bfdbfe", body: "#2563eb", shade: "#1e3a8a", stringColor: "rgba(191,219,254,0.75)" },
  { highlight: "#93c5fd", body: "#1d4ed8", shade: "#172554", stringColor: "rgba(147,197,253,0.75)" },
  { highlight: "#dbeafe", body: "#3b82f6", shade: "#1e40af", stringColor: "rgba(219,234,254,0.8)" },
  { highlight: "#bae6fd", body: "#0284c7", shade: "#0c4a6e", stringColor: "rgba(186,230,253,0.75)" },
  { highlight: "#e0f2fe", body: "#60a5fa", shade: "#1d4ed8", stringColor: "rgba(224,242,254,0.8)" },
  { highlight: "#c7d2fe", body: "#4f46e5", shade: "#312e81", stringColor: "rgba(199,210,254,0.75)" },
];

const ACCENT_WHITE: BalloonColor = {
  highlight: "#ffffff",
  body: "#f8fafc",
  shade: "#cbd5e1",
  stringColor: "rgba(255,255,255,0.75)",
};

const ACCENT_GOLD: BalloonColor = {
  highlight: "#fef9c3",
  body: "#fbbf24",
  shade: "#b45309",
  stringColor: "rgba(254,240,138,0.85)",
};

const MAX_BALLOONS = 270;

function pickColor(winner: Side): BalloonColor {
  const roll = Math.random();
  if (roll < 0.82) {
    const primary = winner === "A" ? RED_PALETTE : BLUE_PALETTE;
    return primary[Math.floor(Math.random() * primary.length)]!;
  }
  return roll < 0.92 ? ACCENT_WHITE : ACCENT_GOLD;
}

function pickRadius(viewportMin: number): number {
  const scale = Math.max(0.68, Math.min(1.18, viewportMin / 820));
  const tier = Math.random();
  if (tier < 0.28) return (16 + Math.random() * 10) * scale; // fast small balloons
  if (tier < 0.8) return (26 + Math.random() * 16) * scale; // medium hero balloons
  return (42 + Math.random() * 16) * scale; // large dramatic foreground balloons
}

/** Spawns a cannon-fired balloon from either the left or right screen edge with explosive velocity. */
function spawnCannonBalloon(
  side: "left" | "right",
  winner: Side,
  width: number,
  height: number,
  yMinRatio: number,
  yMaxRatio: number,
  power: number
): Balloon {
  const dir = side === "left" ? 1 : -1;
  const radius = pickRadius(Math.min(width, height));
  const yRatio = yMinRatio + Math.random() * (yMaxRatio - yMinRatio);

  // Horizontal speed scales with screen width so balloons blast across mobile, laptop, and 4K TV equally fast
  const baseVx = Math.max(15, width * (0.017 + Math.random() * 0.024)) * power;
  const baseVy = -(Math.max(11, height * (0.016 + Math.random() * 0.032)) * power);

  return {
    x: side === "left" ? -radius * 0.7 - Math.random() * 24 : width + radius * 0.7 + Math.random() * 24,
    y: height * yRatio,
    vx: dir * baseVx,
    vy: baseVy,
    radius,
    color: pickColor(winner),
    buoyancy: 1.5 + Math.random() * 2.1,
    wobbleAmp: 0.45 + Math.random() * 0.9,
    wobbleFreq: 1.8 + Math.random() * 2.1,
    wobblePhase: Math.random() * Math.PI * 2,
    age: 0,
    rotation: dir * (0.28 + Math.random() * 0.35),
    stringLen: radius * (1.35 + Math.random() * 0.75),
    opacity: 0.92 + Math.random() * 0.08,
  };
}

function drawBalloon(ctx: CanvasRenderingContext2D, b: Balloon) {
  const rx = b.radius * 0.84;
  const ry = b.radius * 1.06;

  ctx.save();
  ctx.globalAlpha = b.opacity;
  ctx.translate(b.x, b.y);
  ctx.rotate(b.rotation);

  // Fluttering string tail trailing below the tied knot
  const sway = Math.sin(b.age * 7 + b.wobblePhase) * (b.radius * 0.24);
  ctx.beginPath();
  ctx.moveTo(0, ry + 3);
  ctx.bezierCurveTo(sway, ry + b.stringLen * 0.38, -sway * 0.9, ry + b.stringLen * 0.72, sway * 0.55, ry + b.stringLen);
  ctx.strokeStyle = b.color.stringColor;
  ctx.lineWidth = Math.max(1.2, b.radius * 0.055);
  ctx.stroke();

  // Tied balloon knot at neck
  const knotW = Math.max(3, b.radius * 0.17);
  const knotH = Math.max(4, b.radius * 0.16);
  ctx.beginPath();
  ctx.moveTo(0, ry - 1);
  ctx.lineTo(-knotW, ry + knotH);
  ctx.lineTo(knotW, ry + knotH);
  ctx.closePath();
  ctx.fillStyle = b.color.shade;
  ctx.fill();

  // Glossy 3D oval balloon body (classic tapered latex balloon silhouette)
  const grad = ctx.createRadialGradient(-rx * 0.34, -ry * 0.34, b.radius * 0.08, 0, 0, ry * 1.12);
  grad.addColorStop(0, b.color.highlight);
  grad.addColorStop(0.32, b.color.body);
  grad.addColorStop(1, b.color.shade);

  ctx.beginPath();
  ctx.moveTo(0, -ry);
  ctx.bezierCurveTo(rx * 1.08, -ry, rx * 1.06, ry * 0.25, 0, ry);
  ctx.bezierCurveTo(-rx * 1.06, ry * 0.25, -rx * 1.08, -ry, 0, -ry);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle dark rim for crisp contrast against bright stage glow
  ctx.strokeStyle = "rgba(0,0,0,0.18)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Curved white glossy specular reflection
  ctx.beginPath();
  ctx.ellipse(-rx * 0.34, -ry * 0.32, rx * 0.22, ry * 0.34, -0.35, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.44)";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(-rx * 0.42, -ry * 0.52, Math.max(1.8, rx * 0.09), 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.fill();

  ctx.restore();
}

export function WinnerBalloonCannon({ winner }: { winner: Side }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(320, Math.round(rect.width || window.innerWidth));
      height = Math.max(320, Math.round(rect.height || window.innerHeight));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    // Reduced-motion fallback: festive static frame of glossy balloons framing both sides & sky
    if (reducedMotion) {
      const staticBalloons: Balloon[] = [];
      for (let i = 0; i < 84; i++) {
        const left = i % 2 === 0;
        const b = spawnCannonBalloon(left ? "left" : "right", winner, width, height, 0.08, 0.94, 1);
        b.x = left ? width * (0.04 + Math.random() * 0.34) : width * (0.62 + Math.random() * 0.34);
        b.y = height * (0.06 + Math.random() * 0.88);
        b.rotation = (Math.random() - 0.5) * 0.22;
        staticBalloons.push(b);
      }
      ctx.clearRect(0, 0, width, height);
      staticBalloons.sort((a, b) => a.radius - b.radius);
      for (const b of staticBalloons) drawBalloon(ctx, b);
      return () => window.removeEventListener("resize", resize);
    }

    const balloons: Balloon[] = [];

    const fireVolley = (countPerSide: number, yMin: number, yMax: number, power: number) => {
      for (let i = 0; i < countPerSide; i++) {
        balloons.push(spawnCannonBalloon("left", winner, width, height, yMin, yMax, power));
        balloons.push(spawnCannonBalloon("right", winner, width, height, yMin, yMax, power));
      }
      if (balloons.length > MAX_BALLOONS) {
        balloons.splice(0, balloons.length - MAX_BALLOONS);
      }
    };

    // VOLLEY 1 (T = 0ms): MASSIVE twin bottom-flank cannon blast (136 balloons!)
    fireVolley(68, 0.64, 0.99, 1.18);

    // VOLLEY 2 (T = 170ms): Twin mid-side cannon blast (92 more balloons!)
    const volley2Id = window.setTimeout(() => fireVolley(46, 0.3, 0.72, 1.08), 170);

    // VOLLEY 3 (T = 380ms): Twin upper-flank fill blast (60 more balloons!)
    const volley3Id = window.setTimeout(() => fireVolley(30, 0.14, 0.48, 0.95), 380);

    let rafId = 0;
    let lastTime = performance.now();
    let streamAccum = 0;

    const tick = (now: number) => {
      const dtMs = Math.min(32, Math.max(8, now - lastTime));
      const step = dtMs / 16.667; // 60fps-normalized step
      const dtSec = dtMs / 1000;
      lastTime = now;

      // Sustained energetic side-cannon stream so the stadium stays full after the opening explosion
      streamAccum += dtMs;
      if (streamAccum >= 135) {
        streamAccum = 0;
        const perSide = balloons.length < 185 ? 4 : 2;
        fireVolley(perSide, 0.42, 0.96, 0.92);
      }

      ctx.clearRect(0, 0, width, height);

      for (let i = balloons.length - 1; i >= 0; i--) {
        const b = balloons[i]!;
        b.age += dtSec;

        // Strong aerodynamic drag transitions the high-speed cannon jet into lively buoyant float
        const drag = Math.pow(0.942, step);
        b.vx *= drag;
        b.vy = b.vy * Math.pow(0.952, step) - b.buoyancy * 0.12 * step;

        // Clamp terminal upward float speed once initial cannon impulse settles
        if (b.age > 0.55 && b.vy < -b.buoyancy * 1.9) {
          b.vy += 0.18 * step;
        }

        const swayVx = Math.cos(b.age * b.wobbleFreq + b.wobblePhase) * b.wobbleAmp;
        b.x += (b.vx + swayVx) * step;
        b.y += b.vy * step;

        // Tilt follows horizontal jet velocity smoothly, settling into gentle upright sway
        const targetRot = Math.max(-0.52, Math.min(0.52, (b.vx + swayVx * 2) * 0.032));
        b.rotation += (targetRot - b.rotation) * Math.min(1, 0.14 * step);

        // Remove once fully floated off the top or far outside horizontal bounds
        if (b.y < -b.radius * 3.4 || b.x < -width * 0.35 || b.x > width * 1.35) {
          balloons.splice(i, 1);
          continue;
        }

        drawBalloon(ctx, b);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(volley2Id);
      window.clearTimeout(volley3Id);
      window.removeEventListener("resize", resize);
    };
  }, [winner]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="winner-balloon-cannon"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full"
    />
  );
}
