/** Sound, vibration and motion for the live scoreboard. Browser only; motion respects reduced-motion settings. */

let audio: AudioContext | null = null;
let muted = false;

export const CORNER_COLORS = { A: "#c8102e", B: "#1d4ed8" } as const;
const GOLD = "#fbbf24";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export type ScoringNotificationSpec = {
  headline: string;
  subline: string;
  side: "A" | "B";
  points: number;
};

/**
 * Maps every scoring action (+2 and +3 alike) to its full-screen comic slam spec,
 * clearly showing the exact action name, corner (RED/BLUE), and points awarded.
 */
export function buildScoringNotificationSpec(
  side: "A" | "B",
  label: string,
  points: number
): ScoringNotificationSpec {
  const cleanLabel = label.trim() || "Points";
  const sideLabel = side === "A" ? "RED" : "BLUE";
  const ptsUnit = points === 1 ? "PT" : "PTS";
  return {
    headline: `${cleanLabel}!`,
    subline: `${sideLabel} +${points} ${ptsUnit}`,
    side,
    points,
  };
}

export function setMuted(value: boolean) {
  muted = value;
}

/** Browsers only allow sound after a tap, so call this from a click handler. */
export function unlockSound() {
  if (typeof AudioContext === "undefined") return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") void audio.resume();
}

function tone(freq: number, seconds: number, type: OscillatorType, volume: number, delay = 0, slideTo?: number) {
  if (muted || !audio) return;
  const at = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + seconds);
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
  osc.connect(gain).connect(audio.destination);
  osc.start(at);
  osc.stop(at + seconds);
}

function softChordNote(freq: number, seconds: number, volume: number, delay = 0) {
  if (muted || !audio) return;
  const at = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(freq, at);
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(2200, at);
  filter.frequency.exponentialRampToValueAtTime(900, at + seconds);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(volume, at + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0008, at + seconds);
  osc.connect(filter).connect(gain).connect(audio.destination);
  osc.start(at);
  osc.stop(at + seconds + 0.02);
}

/** Crisp party-popper / balloon cannon air-blast + low punch, timed with the twin balloon volleys. */
function cannonPop(delay = 0) {
  if (muted || !audio) return;
  const at = audio.currentTime + delay;

  // Punchy low air-thump (155Hz -> 42Hz)
  tone(155, 0.14, "sine", 0.34, delay, 42);

  // Short bandpass-filtered noise burst for the crisp celebration cannon POP
  const sampleCount = Math.max(1, Math.floor(audio.sampleRate * 0.085));
  const buffer = audio.createBuffer(1, sampleCount, audio.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    const env = Math.pow(1 - i / sampleCount, 2.2);
    channel[i] = (Math.random() * 2 - 1) * env;
  }
  const src = audio.createBufferSource();
  src.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(1150, at);
  filter.Q.setValueAtTime(0.9, at);
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.28, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + 0.085);
  src.connect(filter).connect(gain).connect(audio.destination);
  src.start(at);
}

/** Polished stadium championship victory fanfare (rising major pickup -> warm sustained triad). */
function victoryFanfare() {
  if (muted || !audio) return;
  // Crisp rising fanfare motif: C4 -> E4 -> G4 -> C5
  const pickup: Array<[number, number, number]> = [
    [261.63, 0.16, 0.07],
    [329.63, 0.16, 0.15],
    [392.0, 0.18, 0.23],
    [523.25, 0.35, 0.31],
  ];
  for (const [freq, dur, delay] of pickup) {
    softChordNote(freq, dur, 0.15, delay);
  }
  // Lush resolved stadium victory chord (C4 + G4 + C5 + E5 + G5) with warm smooth decay
  const chord: Array<[number, number]> = [
    [261.63, 0.13],
    [392.0, 0.11],
    [523.25, 0.14],
    [659.25, 0.1],
    [783.99, 0.07],
  ];
  for (const [freq, vol] of chord) {
    softChordNote(freq, 1.55, vol, 0.36);
  }
}

const buzz = (pattern: number | number[]) => navigator.vibrate?.(pattern);
const gong = () => [196, 294, 392].forEach((f) => tone(f, 1.4, "triangle", 0.2));
const horn = () =>
  [0, 0.28, 0.56].forEach((d) => [233, 311, 370].forEach((f) => tone(f, d === 0.56 ? 0.9 : 0.2, "sawtooth", 0.12, d)));

function overlay(css: string) {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  el.style.cssText = `position:fixed;pointer-events:none;z-index:95;${css}`;
  const host = document.fullscreenElement ?? document.body;
  host.append(el);
  return el;
}

let activeSlamEl: HTMLDivElement | null = null;

function replaceActiveSlam(el: HTMLDivElement) {
  if (activeSlamEl && activeSlamEl.isConnected) {
    activeSlamEl.remove();
  }
  activeSlamEl = el;
}

/** Full-screen high-impact comic slam used for every scoring action (+2 and +3), Fight!, Time!, and draws. */
function slam(text: string, color: string, hold = 650, subtext?: string, offsetTop = "0") {
  const topPad = offsetTop !== "0" ? `padding-top:${offsetTop};` : "";
  const el = overlay(
    `inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:16px;${topPad}`
  );
  el.dataset.notificationStyle = "comic-slam";
  el.dataset.actionLabel = text;
  replaceActiveSlam(el);

  // Animate an inner wrapper so scale/rotate zooms cleanly around the text's own center with ZERO vertical drift
  const content = document.createElement("div");
  content.style.cssText = `display:flex;flex-direction:column;align-items:center;justify-content:center;transform-origin:center center;`;

  const main = document.createElement("div");
  main.className = "text-display";
  main.style.cssText = `font-weight:700;font-size:clamp(48px,14vw,200px);line-height:1;text-transform:uppercase;color:${color};-webkit-text-stroke:3px #000;text-shadow:8px 8px 0 #000;`;
  main.textContent = text;
  content.append(main);

  if (subtext) {
    const sub = document.createElement("div");
    sub.className = "text-display";
    sub.style.cssText = `margin-top:10px;padding:4px 18px;border:3px solid #000;background:#000;color:#fff;font-weight:700;font-size:clamp(18px,3.2vw,34px);letter-spacing:0.18em;text-transform:uppercase;box-shadow:5px 5px 0 ${color};`;
    sub.textContent = subtext;
    content.append(sub);
  }

  el.append(content);

  const frames: Keyframe[] = calm()
    ? [{ opacity: 1 }, { opacity: 1 }]
    : [
        { transform: "scale(4) rotate(-14deg)", opacity: 0 },
        { transform: "scale(.9) rotate(-4deg)", opacity: 1, offset: 0.25 },
        { transform: "scale(1) rotate(-4deg)", opacity: 1, offset: 0.8 },
        { transform: "scale(1.4) rotate(-4deg)", opacity: 0 },
      ];
  content.animate(frames, { duration: hold + 350, easing: "ease-out" }).onfinish = () => {
    if (activeSlamEl === el) activeSlamEl = null;
    el.remove();
  };
}

function shake(el: Element | null, power: number) {
  if (!el || calm()) return;
  // Never apply CSS transform to document.fullscreenElement — doing so changes the containing block of
  // position:fixed overlays inside it, causing notifications to jump when the 380ms shake finishes!
  if (typeof document !== "undefined" && el === document.fullscreenElement) return;
  el.animate(
    [0, 1, -1, 0.7, -0.7, 0.3, 0].map((k) => ({ transform: `translate(${k * power}px, ${-k * power * 0.5}px)` })),
    { duration: 380 }
  );
}

function burst(x: number, y: number, colors: string[], count: number, power: number) {
  if (calm()) return;
  for (let i = 0; i < count; i++) {
    const size = 5 + Math.random() * 9;
    const el = overlay(`left:${x}px;top:${y}px;width:${size}px;height:${size / 2}px;background:${colors[i % colors.length]}`);
    const angle = Math.random() * Math.PI * 2;
    const reach = (0.3 + Math.random()) * power;
    const dx = Math.cos(angle) * reach;
    const dy = Math.sin(angle) * reach - power * 0.4;
    el.animate(
      [
        { transform: "translate(0,0) rotate(0)", opacity: 1 },
        { transform: `translate(${dx}px,${dy}px) rotate(360deg)`, opacity: 1, offset: 0.4 },
        { transform: `translate(${dx * 1.4}px,${dy + power * 1.6}px) rotate(900deg)`, opacity: 0 },
      ],
      { duration: 900 + Math.random() * 700, easing: "ease-out" }
    ).onfinish = () => el.remove();
  }
}

export function tapFx(button: Element) {
  buzz(18);
  tone(900, 0.04, "square", 0.06);
  if (!calm()) {
    button.animate([{ transform: "scale(.9)" }, { transform: "scale(1.04)", offset: 0.7 }, { transform: "scale(1)" }], {
      duration: 240,
    });
  }
}

export function fightFx(root: Element | null) {
  slam("Fight!", CORNER_COLORS.A, 800);
  gong();
  shake(root, 14);
  buzz([100, 60, 100, 60, 300]);
}

export function clockFx(started: boolean) {
  if (started) {
    gong();
    buzz(150);
  } else {
    tone(600, 0.25, "triangle", 0.25, 0, 200);
    buzz([40, 60, 40]);
  }
}

export function pointFx(root: Element | null, panel: Element | null, side: "A" | "B", label: string, points: number) {
  const spec = buildScoringNotificationSpec(side, label, points);
  const color = CORNER_COLORS[side];

  buzz(points >= 3 ? [60, 40, 60, 40, 140] : [50, 40, 90]);
  tone(150, 0.25, "sine", 0.7, 0, 40);
  for (let i = 0; i < Math.min(points, 5); i++) tone(440 * (1 + i * 0.26), 0.16, "square", 0.12, 0.08 * i + 0.05);
  shake(root, points * 4);

  if (panel) {
    const box = panel.getBoundingClientRect();
    burst(
      box.left + box.width / 2,
      Math.max(80, Math.min(box.top + box.height / 2, innerHeight - 80)),
      [color, "#000", GOLD, "#fff"],
      points * 14,
      90 + points * 30
    );
    if (!calm()) {
      panel.animate(
        [{ transform: "scale(1)", filter: "brightness(2)" }, { transform: "scale(1.05)", offset: 0.3 }, { transform: "scale(1)", filter: "brightness(1)" }],
        { duration: 420 }
      );
    }
  }

  // Every scoring action (+2 and +3 alike) pops across the scoreboard slightly below the timer so they never overlap
  slam(spec.headline, color, 450, spec.subline, "20vh");
}

export function penaltyFx(root: Element | null, value: number) {
  buzz([200, 80, 200]);
  tone(110, 0.45, "sawtooth", 0.3);
  tone(116, 0.45, "square", 0.2);
  shake(root, 10);
  slam(`Penalty −${value}`, GOLD, 500);
}

export function undoFx() {
  tone(800, 0.3, "sawtooth", 0.12, 0, 100);
  buzz(70);
}

export function tingFx(clock: Element | null, times: 1 | 2) {
  if (times === 1) {
    // Clean single 30-second heads-up chime
    tone(880, 0.24, "sine", 0.16, 0);
    tone(1318.5, 0.2, "triangle", 0.05, 0);
    buzz(35);
    if (clock && !calm()) clock.animate([{ transform: "scale(1.08)" }, { transform: "scale(1)" }], { duration: 300 });
    return;
  }

  // Final 10-second countdown crisp clock "tik-tik" (two tight percussive ticks per second)
  tone(1150, 0.036, "triangle", 0.24, 0, 620);
  tone(2200, 0.022, "sine", 0.09, 0, 1100);
  tone(1420, 0.036, "triangle", 0.22, 0.135, 760);
  tone(2600, 0.022, "sine", 0.08, 0.135, 1300);
  buzz([30, 65, 30]);
  if (clock && !calm()) clock.animate([{ transform: "scale(1.06)" }, { transform: "scale(1)" }], { duration: 240 });
}

export function timeUpFx(root: Element | null) {
  horn();
  buzz([300, 100, 300, 100, 600]);
  shake(root, 18);
  slam("Time!", GOLD, 1400);
}

export function winnerFx(root: Element | null, side: "A" | "B" | null, text: string) {
  // Coordinated twin balloon-cannon POP! POP! + second flank volley pop + triumphant victory fanfare
  cannonPop(0);
  cannonPop(0.06);
  cannonPop(0.18);
  victoryFanfare();
  buzz([120, 60, 140, 60, 320]);
  shake(root, 12);
  // Only slam text on draws where the full-screen Winner Announcement card is not displayed
  if (!side) {
    slam(text, GOLD, 1400);
  }
}
