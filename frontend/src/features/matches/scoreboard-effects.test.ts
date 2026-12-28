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
  const twoPointActions = ["Takedown", "Sweep", "Knee on belly", "Mount"];
  const threePointActions = ["Guard pass", "Back take", "Back control"];

  it("maps every 2-point action to standard-2pt with its own exact action label and corner", () => {
    for (const action of twoPointActions) {
      const redSpec = buildScoringNotificationSpec("A", action, 2);
      expect(redSpec).toEqual({
        tier: "standard-2pt",
        headline: `${action}!`,
        subline: "RED +2 PTS",
        side: "A",
        points: 2,
      });

      const blueSpec = buildScoringNotificationSpec("B", action, 2);
      expect(blueSpec).toEqual({
        tier: "standard-2pt",
        headline: `${action}!`,
        subline: "BLUE +2 PTS",
        side: "B",
        points: 2,
      });
    }
  });

  it("preserves major-3pt tier for every 3-point+ action (Guard Pass, Back Take/Control, etc.)", () => {
    for (const action of threePointActions) {
      const redSpec = buildScoringNotificationSpec("A", action, 3);
      expect(redSpec).toEqual({
        tier: "major-3pt",
        headline: `${action}!`,
        subline: "RED +3 PTS",
        side: "A",
        points: 3,
      });

      const blueSpec = buildScoringNotificationSpec("B", action, 3);
      expect(blueSpec).toEqual({
        tier: "major-3pt",
        headline: `${action}!`,
        subline: "BLUE +3 PTS",
        side: "B",
        points: 3,
      });
    }

    expect(buildScoringNotificationSpec("A", "Mount", 4).tier).toBe("major-3pt");
  });
});

describe("pointFx DOM notification rendering", () => {
  it("renders distinct standard-2pt comic callouts for every 2-point action", () => {
    const { body } = installMockDom();
    const actions: Array<{ side: "A" | "B"; label: string }> = [
      { side: "A", label: "Takedown" },
      { side: "B", label: "Sweep" },
      { side: "A", label: "Knee on belly" },
      { side: "B", label: "Mount" },
    ];

    for (const { side, label } of actions) {
      pointFx(null, null, side, label, 2);
      const active = body.children.find((el) => el.dataset.notificationTier === "standard-2pt");
      expect(active).toBeDefined();
      expect(active?.dataset.actionLabel).toBe(`${label}!`);
      expect(active?.collectText()).toContain(`${label}!`);
      expect(active?.collectText()).toContain(side === "A" ? "RED +2 PTS" : "BLUE +2 PTS");
      // Wrapper uses flex centering while the inner comic card holds the animation
      expect(active?.style.cssText).toContain("justify-content:center");
      expect(active?.children[0]?.style.cssText).toContain(`box-shadow:8px 8px 0 ${CORNER_COLORS[side]}`);
      expect(active?.children[0]?.lastKeyframes).not.toBeNull();
    }

    // Rapid actions replace the previous active callout cleanly instead of stacking
    const activeCount = body.children.filter((el) => Boolean(el.dataset.notificationTier)).length;
    expect(activeCount).toBe(1);
  });

  it("preserves the original full-screen major-3pt comic slam for Guard Pass and Back Control/Take", () => {
    const { body } = installMockDom();

    for (const label of ["Guard pass", "Back take", "Back control"]) {
      pointFx(null, null, "A", label, 3);
      const slamEl = body.children.find((el) => el.dataset.notificationTier === "major-3pt");
      expect(slamEl).toBeDefined();
      expect(slamEl?.dataset.actionLabel).toBe(`${label}!`);
      expect(slamEl?.collectText()).toContain(`${label}!`);
      expect(slamEl?.collectText()).toContain("RED +3 PTS");
      // Original full-screen comic slam styling untouched
      expect(slamEl?.children[0]?.style.cssText).toContain("clamp(48px,14vw,200px)");
      expect(slamEl?.children[0]?.style.cssText).toContain("-webkit-text-stroke:3px #000");
      expect(slamEl?.children[0]?.style.cssText).toContain("text-shadow:8px 8px 0 #000");
      expect(slamEl?.lastKeyframes?.[0]).toEqual({ transform: "scale(4) rotate(-14deg)", opacity: 0 });
    }
  });

  it("mounts notifications inside document.fullscreenElement when fullscreen is active", () => {
    const fsRoot = new MockElement("div");
    const { body } = installMockDom(fsRoot);

    pointFx(null, null, "B", "Takedown", 2);
    expect(body.children.length).toBe(0);
    expect(fsRoot.children.some((el) => el.dataset.notificationTier === "standard-2pt" && el.dataset.actionLabel === "Takedown!")).toBe(true);

    pointFx(null, null, "A", "Guard pass", 3);
    expect(fsRoot.children.filter((el) => Boolean(el.dataset.notificationTier)).length).toBe(1);
    expect(fsRoot.children[0]?.dataset.notificationTier).toBe("major-3pt");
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
