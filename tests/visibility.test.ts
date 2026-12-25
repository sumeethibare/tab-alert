import { afterEach, describe, expect, it, vi } from "vitest";
import { createVisibilityTracker, isDocumentVisible } from "../src/visibility.js";

function setVisibilityState(state: DocumentVisibilityState): void {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: state,
  });
  Object.defineProperty(document, "hidden", {
    configurable: true,
    value: state === "hidden",
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

describe("visibility tracker", () => {
  afterEach(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: false,
    });
    vi.restoreAllMocks();
  });

  it("reports current visibility state and emits on change", () => {
    const tracker = createVisibilityTracker();
    const cb = vi.fn();
    const unsubscribe = tracker.onChange(cb);

    expect(isDocumentVisible()).toBe(true);
    expect(tracker.isVisible()).toBe(true);

    setVisibilityState("hidden");
    expect(tracker.isVisible()).toBe(false);
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb).toHaveBeenLastCalledWith(false);

    // Duplicate hidden event does not re-emit
    document.dispatchEvent(new Event("visibilitychange"));
    expect(cb).toHaveBeenCalledTimes(1);

    setVisibilityState("visible");
    expect(tracker.isVisible()).toBe(true);
    expect(cb).toHaveBeenCalledTimes(2);
    expect(cb).toHaveBeenLastCalledWith(true);

    unsubscribe();
    setVisibilityState("hidden");
    expect(cb).toHaveBeenCalledTimes(2);

    tracker.destroy();
  });

  it("removes event listener on destroy", () => {
    const removeSpy = vi.spyOn(document, "removeEventListener");
    const tracker = createVisibilityTracker();
    tracker.destroy();
    tracker.destroy();

    expect(removeSpy).toHaveBeenCalledTimes(1);
    expect(removeSpy).toHaveBeenCalledWith("visibilitychange", expect.any(Function));
  });
});
