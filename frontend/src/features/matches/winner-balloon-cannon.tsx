"use client";

import { useEffect, useRef } from "react";
import type { Side } from "./scoreboard-types";

type BubbleColor = {
  center: string;
  mid: string;
  rim: string;
  glow: string;
  stroke: string;
};

type Bubble = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: BubbleColor;
  buoyancy: number;
  wobbleAmp: number;
  wobbleFreq: number;
  wobblePhase: number;
  age: number;
  opacity: number;
};

/** Glossy translucent red bubbles matching the celebratory soap/glass bubble aesthetic. */
const RED_PALETTE: BubbleColor[] = [
  {
    center: "rgba(255, 228, 224, 0.34)",
    mid: "rgba(239, 68, 68, 0.56)",
    rim: "rgba(185, 28, 28, 0.92)",
    glow: "rgba(239, 68, 68, 0.38)",
    stroke: "rgba(254, 202, 202, 0.72)",
  },
  {
    center: "rgba(255, 236, 238, 0.30)",
    mid: "rgba(225, 29, 72, 0.52)",
    rim: "rgba(159, 18, 57, 0.90)",
    glow: "rgba(244, 63, 94, 0.36)",
    stroke: "rgba(253, 164, 175, 0.72)",
  },
  {
    center: "rgba(255, 240, 236, 0.36)",
    mid: "rgba(200, 16, 46, 0.58)",
    rim: "rgba(127, 29, 29, 0.92)",
    glow: "rgba(220, 38, 38, 0.42)",
    stroke: "rgba(254, 205, 211, 0.75)",
  },
  {
    center: "rgba(255, 244, 244, 0.28)",
    mid: "rgba(251, 113, 133, 0.46)",
    rim: "rgba(225, 29, 72, 0.85)",
    glow: "rgba(251, 113, 133, 0.34)",
    stroke: "rgba(255, 228, 230, 0.78)",
  },
];

/** Glossy translucent blue bubbles matching the celebratory soap/glass bubble aesthetic. */
const BLUE_PALETTE: BubbleColor[] = [
  {
    center: "rgba(224, 242, 254, 0.34)",
    mid: "rgba(59, 130, 246, 0.56)",
    rim: "rgba(29, 78, 216, 0.92)",
    glow: "rgba(59, 130, 246, 0.40)",
    stroke: "rgba(191, 219, 254, 0.76)",
  },
  {
    center: "rgba(219, 234, 254, 0.30)",
    mid: "rgba(37, 99, 235, 0.54)",
    rim: "rgba(30, 58, 138, 0.92)",
    glow: "rgba(37, 99, 235, 0.38)",
    stroke: "rgba(147, 197, 253, 0.74)",
  },
  {
    center: "rgba(224, 247, 255, 0.36)",
    mid: "rgba(14, 165, 233, 0.52)",
    rim: "rgba(3, 105, 161, 0.88)",
    glow: "rgba(56, 189, 248, 0.36)",
    stroke: "rgba(186, 230, 253, 0.78)",
  },
  {
    center: "rgba(239, 246, 255, 0.28)",
    mid: "rgba(96, 165, 250, 0.48)",
    rim: "rgba(37, 99, 235, 0.86)",
    glow: "rgba(96, 165, 250, 0.34)",
    stroke: "rgba(219, 234, 254, 0.80)",
  },
];

const ACCENT_PEARL: BubbleColor = {
  center: "rgba(255, 255, 255, 0.26)",
  mid: "rgba(255, 255, 255, 0.38)",
  rim: "rgba(241, 245, 249, 0.82)",
  glow: "rgba(255, 255, 255, 0.28)",
  stroke: "rgba(255, 255, 255, 0.85)",
};

const MAX_BUBBLES = 270;

function pickColor(winner: Side): BubbleColor {
  if (Math.random() < 0.88) {
    const primary = winner === "A" ? RED_PALETTE : BLUE_PALETTE;
    return primary[Math.floor(Math.random() * primary.length)]!;
  }
  return ACCENT_PEARL;
}

function pickRadius(viewportMin: number): number {
  const scale = Math.max(0.68, Math.min(1.18, viewportMin / 820));
  const tier = Math.random();
  if (tier < 0.3) return (12 + Math.random() * 12) * scale; // fast sparkle bubbles
  if (tier < 0.78) return (24 + Math.random() * 18) * scale; // medium glossy bubbles
  return (42 + Math.random() * 20) * scale; // large hero glossy bubbles
}

/** Spawns a cannon-fired bubble from either the left or right screen edge with explosive velocity. */
function spawnCannonBubble(
  side: "left" | "right",
  winner: Side,
  width: number,
  height: number,
  yMinRatio: number,
  yMaxRatio: number,
  power: number
): Bubble {
  const dir = side === "left" ? 1 : -1;
  const radius = pickRadius(Math.min(width, height));
  const yRatio = yMinRatio + Math.random() * (yMaxRatio - yMinRatio);

  // Horizontal speed scales with screen width so bubbles gush across mobile, laptop, and 4K TV equally fast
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
    opacity: 0.84 + Math.random() * 0.16,
  };
}

/** Draws a glossy, translucent 3D sphere bubble with soft aura glow and crisp glass reflections. */
function drawBubble(ctx: CanvasRenderingContext2D, b: Bubble) {
  const r = b.radius;

  ctx.save();
  ctx.globalAlpha = b.opacity;
  ctx.translate(b.x, b.y);

  // Soft outer radial glow halo
  const halo = ctx.createRadialGradient(0, 0, r * 0.82, 0, 0, r * 1.24);
  halo.addColorStop(0, b.color.glow);
  halo.addColorStop(1, "rgba(0,0,0,0)");
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2);
  ctx.fillStyle = halo;
  ctx.fill();

  // Translucent glossy bubble sphere body
  const sphere = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.06, 0, 0, r);
  sphere.addColorStop(0, b.color.center);
  sphere.addColorStop(0.55, b.color.mid);
  sphere.addColorStop(0.92, b.color.rim);
  sphere.addColorStop(1, b.color.stroke);

  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = sphere;
  ctx.fill();

  // Crisp glossy rim outline
  ctx.strokeStyle = b.color.stroke;
  ctx.lineWidth = Math.max(1, r * 0.045);
  ctx.stroke();

  // Upper-left curved glass specular highlight
  ctx.beginPath();
  ctx.ellipse(-r * 0.34, -r * 0.34, r * 0.26, r * 0.14, -0.78, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.fill();

  // Secondary pinpoint light catch
  ctx.beginPath();
  ctx.arc(-r * 0.12, -r * 0.56, Math.max(1.5, r * 0.075), 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.fill();

  // Soft bottom-right reflected inner rim light
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.84, 0.28, 1.28);
  ctx.strokeStyle = "rgba(255,255,255,0.34)";
  ctx.lineWidth = Math.max(1.2, r * 0.06);
  ctx.lineCap = "round";
  ctx.stroke();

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

    // Reduced-motion fallback: festive static frame of glossy bubbles framing both sides
    if (reducedMotion) {
      const staticBubbles: Bubble[] = [];
      for (let i = 0; i < 84; i++) {
        const left = i % 2 === 0;
        const b = spawnCannonBubble(left ? "left" : "right", winner, width, height, 0.08, 0.94, 1);
        b.x = left ? width * (0.04 + Math.random() * 0.34) : width * (0.62 + Math.random() * 0.34);
        b.y = height * (0.06 + Math.random() * 0.88);
        staticBubbles.push(b);
      }
      ctx.clearRect(0, 0, width, height);
      staticBubbles.sort((a, b) => a.radius - b.radius);
      for (const b of staticBubbles) drawBubble(ctx, b);
      return () => window.removeEventListener("resize", resize);
    }

    const bubbles: Bubble[] = [];

    const fireVolley = (countPerSide: number, yMin: number, yMax: number, power: number) => {
      for (let i = 0; i < countPerSide; i++) {
        bubbles.push(spawnCannonBubble("left", winner, width, height, yMin, yMax, power));
        bubbles.push(spawnCannonBubble("right", winner, width, height, yMin, yMax, power));
      }
      if (bubbles.length > MAX_BUBBLES) {
        bubbles.splice(0, bubbles.length - MAX_BUBBLES);
      }
    };

    // VOLLEY 1 (T = 0ms): MASSIVE twin bottom-flank cannon blast (136 bubbles!)
    fireVolley(68, 0.64, 0.99, 1.18);

    // VOLLEY 2 (T = 170ms): Twin mid-side cannon blast (92 more bubbles!)
    const volley2Id = window.setTimeout(() => fireVolley(46, 0.3, 0.72, 1.08), 170);

    // VOLLEY 3 (T = 380ms): Twin upper-flank fill blast (60 more bubbles!)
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
        const perSide = bubbles.length < 185 ? 4 : 2;
        fireVolley(perSide, 0.42, 0.96, 0.92);
      }

      ctx.clearRect(0, 0, width, height);

      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i]!;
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

        // Remove once fully floated off the top or far outside horizontal bounds
        if (b.y < -b.radius * 2.2 || b.x < -width * 0.35 || b.x > width * 1.35) {
          bubbles.splice(i, 1);
          continue;
        }

        drawBubble(ctx, b);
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
      data-testid="winner-bubble-cannon"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full"
    />
  );
}
