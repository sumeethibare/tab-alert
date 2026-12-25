import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAttentionManager } from "../src/attention.js";

function mockReducedMotion(matches: boolean) {
  const listeners = new Set<() => void>();
  const mql = {
    get matches() {
      return currentMatches;
    },
    media: "(prefers-reduced-motion: reduce)",
    addEventListener: vi.fn((_event: string, cb: () => void) => {
      listeners.add(cb);
    }),
    removeEventListener: vi.fn((_event: string, cb: () => void) => {
      listeners.delete(cb);
    }),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
    onchange: null,
  };
  let currentMatches = matches;

  vi.stubGlobal("matchMedia", vi.fn(() => mql));

  return {
    mql,
    setMatches(next: boolean) {
      currentMatches = next;
      for (const cb of listeners) {
        cb();
      }
    },
  };
}

describe("attention manager", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("alternates only while tab is hidden and stops when visible", () => {
    mockReducedMotion(false);
    let visible = false;
    const ticks: boolean[] = [];

    const manager = createAttentionManager({
      defaultMessage: "New message!",
      defaultInterval: 500,
      onTick: (showing) => ticks.push(showing),
      getIsVisible: () => visible,
    });

    manager.setEnabled(true);
    expect(manager.isActive()).toBe(true);

    vi.advanceTimersByTime(500);
    expect(ticks).toEqual([true]);

    vi.advanceTimersByTime(500);
    expect(ticks).toEqual([true, false]);

    vi.advanceTimersByTime(500);
    expect(ticks).toEqual([true, false, true]);

    // Becoming visible stops alternation and resets showingMessage to false
    visible = true;
    manager.sync(true);
    expect(manager.isActive()).toBe(false);
    expect(manager.isShowingMessage()).toBe(false);
    expect(ticks).toEqual([true, false, true, false]);

    vi.advanceTimersByTime(2000);
    expect(ticks).toEqual([true, false, true, false]);

    manager.destroy();
  });

  it("respects prefers-reduced-motion by default and reacts to changes", () => {
    const motion = mockReducedMotion(true);
    const ticks: boolean[] = [];

    const manager = createAttentionManager({
      defaultMessage: "Alert",
      defaultInterval: 500,
      onTick: (showing) => ticks.push(showing),
      getIsVisible: () => false,
    });

    manager.setEnabled(true);
    expect(manager.isActive()).toBe(false);

    vi.advanceTimersByTime(2000);
    expect(ticks).toEqual([]);

    // User disables reduced motion while tab is hidden
    motion.setMatches(false);
    expect(manager.isActive()).toBe(true);
    vi.advanceTimersByTime(500);
    expect(ticks).toEqual([true]);

    // User re-enables reduced motion
    motion.setMatches(true);
    expect(manager.isActive()).toBe(false);
    expect(ticks).toEqual([true, false]);

    manager.destroy();
  });

  it("allows overriding reduced motion policy explicitly", () => {
    mockReducedMotion(true);
    const ticks: boolean[] = [];

    const manager = createAttentionManager({
      defaultMessage: "Urgent",
      defaultInterval: 400,
      onTick: (showing) => ticks.push(showing),
      getIsVisible: () => false,
    });

    manager.setEnabled(true, { respectReducedMotion: false });
    expect(manager.isActive()).toBe(true);

    vi.advanceTimersByTime(400);
    expect(ticks).toEqual([true]);

    manager.destroy();
  });
});
