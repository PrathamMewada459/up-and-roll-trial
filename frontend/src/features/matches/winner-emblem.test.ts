import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const EMBLEM = fs.readFileSync(path.resolve(__dirname, "./winner-emblem.tsx"), "utf8");
const CSS = fs.readFileSync(path.resolve(__dirname, "../../app/globals.css"), "utf8");

describe("WinnerEmblem broadcast chrome animation & red/blue parity", () => {
  it("supports both Red (A) and Blue (B) corner palettes with brushed silver WINNER and sculpted curved ribbon", () => {
    expect(EMBLEM).toContain("const isRed = winner === \"A\"");
    expect(EMBLEM).toContain("rimOuter: \"#fb7185\"");
    expect(EMBLEM).toContain("rimOuter: \"#38bdf8\"");
    expect(EMBLEM).toContain("silverTintMid:");
    expect(EMBLEM).toContain("wingOuter: \"#be123c\"");
    expect(EMBLEM).toContain("wingOuter: \"#0284c7\"");
    expect(EMBLEM).toContain("nameGlow:");
    expect(EMBLEM).toContain("M118,22 Q440,2 762,22");
  });

  it("uses userSpaceOnUse on both speed-blur filter and diagonal sheen mask so nothing clips during animation", () => {
    expect(EMBLEM).toContain('filterUnits="userSpaceOnUse"');
    expect(EMBLEM).toContain('maskUnits="userSpaceOnUse"');
    expect(EMBLEM).toContain('stdDeviation="28 1.5"');
  });

  it("preserves the 4-stage broadcast animation sequence and reduced-motion fallback in CSS", () => {
    for (const cls of [
      "winner-rays-layer",
      "winner-word-streak",
      "winner-word-hero",
      "winner-chrome-sheen",
      "winner-ribbon-unfurl",
      "winner-ribbon-glint-svg",
      "winner-name-reveal",
    ]) {
      expect(EMBLEM).toContain(cls);
      expect(CSS).toContain(`.${cls}`);
    }
    expect(CSS).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("does not include legacy crown or halftone yellow comic elements", () => {
    expect(EMBLEM).not.toContain("winner-crown-perch");
    expect(EMBLEM).not.toContain("upn-win-dots");
    expect(EMBLEM).not.toContain("upn-win-hatch");
  });
});
