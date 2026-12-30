import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const EMBLEM = fs.readFileSync(path.resolve(__dirname, "./winner-emblem.tsx"), "utf8");
const CSS = fs.readFileSync(path.resolve(__dirname, "../../app/globals.css"), "utf8");

describe("WinnerEmblem broadcast chrome animation & red/blue parity", () => {
  it("supports both Red (A) and Blue (B) corner palettes with matching neon rim, extrusion, and ribbon wings", () => {
    expect(EMBLEM).toContain("const isRed = winner === \"A\"");
    expect(EMBLEM).toContain("rimOuter: \"#fb7185\"");
    expect(EMBLEM).toContain("rimOuter: \"#38bdf8\"");
    expect(EMBLEM).toContain("wingFill: \"#7f1227\"");
    expect(EMBLEM).toContain("wingFill: \"#0f3c91\"");
    expect(EMBLEM).toContain("nameGlow:");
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
      "winner-ribbon-glint",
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
