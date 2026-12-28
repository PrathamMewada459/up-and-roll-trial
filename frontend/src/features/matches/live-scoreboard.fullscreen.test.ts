import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SOURCE = fs.readFileSync(path.resolve(__dirname, "./live-scoreboard.tsx"), "utf8");

describe("LiveScoreboard fullscreen layout, controls & timer invariants", () => {
  it("keeps fullscreen vertically scrollable with no clipping", () => {
    expect(SOURCE).toContain("flex h-dvh flex-col space-y-5 overflow-y-auto");
    expect(SOURCE).not.toContain("lg:overflow-hidden");
    expect(SOURCE).not.toContain("max-h-dvh");
  });

  it("keeps the top End Match modal and Activity History inside fullscreen without the duplicate bottom result bar", () => {
    expect(SOURCE).not.toContain('aria-label="End match and record result"');
    expect(SOURCE).toContain('aria-label="Match activity history"');
    expect(SOURCE).toContain('aria-label="End match and record official result"');
    expect(SOURCE).not.toMatch(/!isFullscreen\s*&&\s*\(\s*<section[\s\S]*?Match activity history/);
  });

  it("removes the redundant Timer heading and uses the bigger prominent counter", () => {
    expect(SOURCE).not.toMatch(/<h1[^>]*>\s*Timer\s*<\/h1>/);
    expect(SOURCE).toContain('role="timer"');
    expect(SOURCE).toContain("text-[clamp(6.75rem,17.5vh,11.5rem)]");
    expect(SOURCE).toContain("shadow-[6px_6px_0_0_#000]");
  });

  it("displays a box-free funky comic slam winner screen dismissed via Escape", () => {
    expect(SOURCE).not.toContain("Inspect Scorecard");
    expect(SOURCE).not.toContain("Back to Matches");
    expect(SOURCE).not.toContain("formatWinnerMethod");
    expect(SOURCE).not.toContain("winner-method-pop");
    expect(SOURCE).toContain("winner-slam-card");
    expect(SOURCE).toContain("winner-slam-title");
    expect(SOURCE).toContain("winner-slam-name-red");
    expect(SOURCE).toContain("winner-slam-name-blue");
    expect(SOURCE).toContain('e.key === "Escape"');
  });
});
