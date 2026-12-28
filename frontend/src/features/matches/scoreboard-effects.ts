/** Sound, vibration and motion for the live scoreboard. Browser only; motion respects reduced-motion settings. */

let audio: AudioContext | null = null;
let muted = false;

export const CORNER_COLORS = { A: "#c8102e", B: "#1d4ed8" } as const;
const GOLD = "#fbbf24";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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

const buzz = (pattern: number | number[]) => navigator.vibrate?.(pattern);
const gong = () => [196, 294, 392].forEach((f) => tone(f, 1.4, "triangle", 0.2));
const horn = () =>
  [0, 0.28, 0.56].forEach((d) => [233, 311, 370].forEach((f) => tone(f, d === 0.56 ? 0.9 : 0.2, "sawtooth", 0.12, d)));

function overlay(css: string) {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  el.style.cssText = `position:fixed;pointer-events:none;z-index:90;${css}`;
  const host = document.fullscreenElement ?? document.body;
  host.append(el);
  return el;
}

function slam(text: string, color: string, hold = 650) {
  const el = overlay(
    `inset:0;display:grid;place-items:center;text-align:center;font-weight:700;font-size:clamp(48px,14vw,200px);line-height:1;text-transform:uppercase;color:${color};-webkit-text-stroke:3px #000;text-shadow:8px 8px 0 #000`
  );
  el.className = "text-display";
  el.textContent = text;
  const frames: Keyframe[] = calm()
    ? [{ opacity: 1 }, { opacity: 1 }]
    : [
        { transform: "scale(4) rotate(-14deg)", opacity: 0 },
        { transform: "scale(.9) rotate(-4deg)", opacity: 1, offset: 0.25 },
        { transform: "scale(1) rotate(-4deg)", opacity: 1, offset: 0.8 },
        { transform: "scale(1.4) rotate(-4deg)", opacity: 0 },
      ];
  el.animate(frames, { duration: hold + 350, easing: "ease-out" }).onfinish = () => el.remove();
}

function shake(el: Element | null, power: number) {
  if (!el || calm()) return;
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

function shower(colors: string[], rounds: number) {
  for (let i = 0; i < rounds; i++) {
    setTimeout(
      () => burst(innerWidth * (0.15 + Math.random() * 0.7), innerHeight * (0.2 + Math.random() * 0.3), colors, 45, 260),
      i * 280
    );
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
  buzz(points > 2 ? [60, 40, 60, 40, 140] : [50, 40, 90]);
  tone(150, 0.25, "sine", 0.7, 0, 40);
  for (let i = 0; i < Math.min(points, 5); i++) tone(440 * (1 + i * 0.26), 0.16, "square", 0.12, 0.08 * i + 0.05);
  shake(root, points * 4);
  if (panel) {
    const box = panel.getBoundingClientRect();
    burst(
      box.left + box.width / 2,
      Math.max(80, Math.min(box.top + box.height / 2, innerHeight - 80)),
      [CORNER_COLORS[side], "#000", GOLD, "#fff"],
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
  if (points > 2) slam(`${label}!`, CORNER_COLORS[side], 450);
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
  for (let i = 0; i < times; i++) {
    tone(1568, 0.35, "sine", 0.4, i * 0.18);
    tone(3136, 0.35, "sine", 0.12, i * 0.18);
  }
  buzz(times === 2 ? [70, 90, 70] : 40);
  if (clock && !calm()) clock.animate([{ transform: "scale(1.12)" }, { transform: "scale(1)" }], { duration: 400 });
}

export function timeUpFx(root: Element | null) {
  horn();
  buzz([300, 100, 300, 100, 600]);
  shake(root, 18);
  slam("Time!", GOLD, 1400);
}

export function winnerFx(root: Element | null, side: "A" | "B" | null, text: string) {
  const color = side ? CORNER_COLORS[side] : GOLD;
  horn();
  buzz([300, 80, 300, 80, 700]);
  shake(root, 20);
  slam(text, color, 1600);
  shower([color, GOLD, "#fff"], 5);
}
