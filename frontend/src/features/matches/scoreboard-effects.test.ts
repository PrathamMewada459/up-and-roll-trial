import { afterEach, describe, expect, it, vi } from "vitest";
import { buildScoringNotificationSpec, CORNER_COLORS, pointFx, winnerFx } from "./scoreboard-effects";

class MockElement {
  tagName: string;
  className = "";
  textContent: string | null = "";
  style: { cssText: string } = { cssText: "" };
  dataset: Record<string, string> = {};
  attributes: Record<string, string> = {};
  children: MockElement[] = [];
  parent: MockElement | null = null;
  lastKeyframes: Keyframe[] | null = null;
  lastOptions: KeyframeAnimationOptions | null = null;

  constructor(tagName = "div") {
    this.tagName = tagName;
  }

  get isConnected(): boolean {
    return this.parent !== null;
  }

  setAttribute(name: string, value: string) {
    this.attributes[name] = value;
  }

  append(...nodes: MockElement[]) {
    for (const node of nodes) {
      node.parent = this;
      this.children.push(node);
    }
  }

  remove() {
    if (!this.parent) return;
    this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }

  animate(frames: Keyframe[], options?: KeyframeAnimationOptions) {
    this.lastKeyframes = frames;
    this.lastOptions = options ?? null;
    return { onfinish: null as null | (() => void) };
  }

  collectText(): string {
    return [this.textContent ?? "", ...this.children.map((c) => c.collectText())].filter(Boolean).join(" ").trim();
  }
}

function installMockDom(fullscreenHost?: MockElement | null) {
  const body = new MockElement("body");
  vi.stubGlobal("window", {
    matchMedia: () => ({ matches: false }),
    innerWidth: 1280,
    innerHeight: 800,
  });
  vi.stubGlobal("innerWidth", 1280);
  vi.stubGlobal("innerHeight", 800);
  vi.stubGlobal("navigator", { vibrate: vi.fn() });
  vi.stubGlobal("document", {
    body,
    fullscreenElement: fullscreenHost ?? null,
    createElement: (tag: string) => new MockElement(tag),
  });
  return { body };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("buildScoringNotificationSpec", () => {
  it("formats exact action headline and corner/points subline for every 2-point and 3-point action", () => {
    const cases: Array<{ side: "A" | "B"; label: string; points: number; subline: string }> = [
      { side: "A", label: "Takedown", points: 2, subline: "RED +2 PTS" },
      { side: "B", label: "Sweep", points: 2, subline: "BLUE +2 PTS" },
      { side: "A", label: "Knee on belly", points: 2, subline: "RED +2 PTS" },
      { side: "B", label: "Mount", points: 2, subline: "BLUE +2 PTS" },
      { side: "A", label: "Guard pass", points: 3, subline: "RED +3 PTS" },
      { side: "B", label: "Back control", points: 3, subline: "BLUE +3 PTS" },
      { side: "A", label: "Back take", points: 3, subline: "RED +3 PTS" },
    ];

    for (const c of cases) {
      expect(buildScoringNotificationSpec(c.side, c.label, c.points)).toEqual({
        headline: `${c.label}!`,
        subline: c.subline,
        side: c.side,
        points: c.points,
      });
    }
  });
});

describe("pointFx unified full-screen comic slam notifications", () => {
  it("renders the exact same centered full-screen comic slam for BOTH +2 and +3 scoring actions", () => {
    const { body } = installMockDom();
    const actions: Array<{ side: "A" | "B"; label: string; points: number }> = [
      { side: "A", label: "Takedown", points: 2 },
      { side: "B", label: "Sweep", points: 2 },
      { side: "A", label: "Knee on belly", points: 2 },
      { side: "B", label: "Mount", points: 2 },
      { side: "A", label: "Guard pass", points: 3 },
      { side: "B", label: "Back control", points: 3 },
    ];

    for (const { side, label, points } of actions) {
      pointFx(null, null, side, label, points);
      const slamEl = body.children.find((el) => el.dataset.notificationStyle === "comic-slam");
      expect(slamEl).toBeDefined();
      expect(slamEl?.dataset.actionLabel).toBe(`${label}!`);
      expect(slamEl?.collectText()).toContain(`${label}!`);
      expect(slamEl?.collectText()).toContain(side === "A" ? `RED +${points} PTS` : `BLUE +${points} PTS`);
      // Full-screen centered comic slam positioned slightly below the timer so it never overlaps the clock
      expect(slamEl?.style.cssText).toContain("inset:0");
      expect(slamEl?.style.cssText).toContain("align-items:center;justify-content:center");
      expect(slamEl?.style.cssText).toContain("padding-top:20vh");
      // Inner content wrapper holds the animation so zooming never shifts vertical position
      const content = slamEl?.children[0];
      expect(content?.style.cssText).toContain("transform-origin:center center");
      expect(content?.children[0]?.style.cssText).toContain("clamp(48px,14vw,200px)");
      expect(content?.children[0]?.style.cssText).toContain(`color:${CORNER_COLORS[side]}`);
      expect(content?.children[0]?.style.cssText).toContain("-webkit-text-stroke:3px #000");
      expect(content?.children[0]?.style.cssText).toContain("text-shadow:8px 8px 0 #000");
      expect(content?.lastKeyframes?.[0]).toEqual({ transform: "scale(4) rotate(-14deg)", opacity: 0 });
    }

    // Rapid actions replace the previous active slam cleanly instead of stacking
    expect(body.children.filter((el) => el.dataset.notificationStyle === "comic-slam").length).toBe(1);
  });

  it("mounts inside fullscreenElement without shaking it (preventing position:fixed jump)", () => {
    const fsRoot = new MockElement("div");
    const { body } = installMockDom(fsRoot);

    pointFx(fsRoot as unknown as Element, null, "B", "Knee on belly", 2);
    expect(body.children.length).toBe(0);
    // fsRoot must NOT receive a transform shake while it is document.fullscreenElement
    expect(fsRoot.lastKeyframes).toBeNull();
    expect(fsRoot.children.some((el) => el.dataset.notificationStyle === "comic-slam" && el.dataset.actionLabel === "Knee on belly!")).toBe(true);

    pointFx(fsRoot as unknown as Element, null, "A", "Guard pass", 3);
    expect(fsRoot.children.filter((el) => el.dataset.notificationStyle === "comic-slam").length).toBe(1);
    expect(fsRoot.children[0]?.dataset.actionLabel).toBe("Guard pass!");
  });
});

describe("winnerFx celebration coordination", () => {
  it("does not obstruct the full-screen Winner Announcement overlay when a corner wins", () => {
    const { body } = installMockDom();
    winnerFx(null, "A", "Red wins!");
    expect(body.children.length).toBe(0);

    winnerFx(null, "B", "Submission!");
    expect(body.children.length).toBe(0);
  });

  it("displays a draw slam overlay when no winning corner exists", () => {
    const { body } = installMockDom();
    winnerFx(null, null, "Draw");
    expect(body.children.length).toBe(1);
    expect(body.children[0]?.dataset.actionLabel).toBe("Draw");
  });
});
