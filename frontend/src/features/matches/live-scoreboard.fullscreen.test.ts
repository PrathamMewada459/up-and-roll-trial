import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SOURCE = fs.readFileSync(path.resolve(__dirname, "./live-scoreboard.tsx"), "utf8");

describe("LiveScoreboard fullscreen referee panel & timer invariants", () => {
  it("keeps fullscreen vertically scrollable with no clipping so referee controls stay accessible", () => {
    expect(SOURCE).toContain("flex h-dvh flex-col space-y-5 overflow-y-auto");
    expect(SOURCE).not.toContain("lg:overflow-hidden");
    expect(SOURCE).not.toContain("max-h-dvh");
  });

  it("renders the End Match / Record Result referee decision panel and Activity History inside fullscreen", () => {
    expect(SOURCE).toContain('aria-label="End match and record result"');
    expect(SOURCE).toContain('aria-label="Match activity history"');
    expect(SOURCE).toContain('aria-label="End match and record official result"');

    // Never hide referee decision options or activity history when isFullscreen is active
    expect(SOURCE).not.toMatch(/!isFullscreen\s*&&\s*!completed/);
    expect(SOURCE).not.toMatch(/!isFullscreen\s*&&\s*\(\s*<section[\s\S]*?Match activity history/);

    // Clicking any outcome button (including Referee Decision) opens the in-fullscreen modal inside rootRef
    expect(SOURCE).toContain("onClick={() => openEndMatchModal(o.code)}");
  });

  it("removes the redundant Timer heading and uses the bigger prominent counter", () => {
    expect(SOURCE).not.toMatch(/<h1[^>]*>\s*Timer\s*<\/h1>/);
    expect(SOURCE).toContain('role="timer"');
    expect(SOURCE).toContain("text-[clamp(6.75rem,17.5vh,11.5rem)]");
    expect(SOURCE).toContain("shadow-[6px_6px_0_0_#000]");
  });
});
