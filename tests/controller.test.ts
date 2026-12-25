import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTabAlert } from "../src/index.js";

function setVisibility(state: DocumentVisibilityState): void {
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

describe("createTabAlert controller", () => {
  const activeAlerts: Array<ReturnType<typeof createTabAlert>> = [];
  const track = (alert: ReturnType<typeof createTabAlert>) => {
    activeAlerts.push(alert);
    return alert;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    document.head.innerHTML = "";
    document.title = "Dashboard";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: false,
    });
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        matches: false,
        media: "(prefers-reduced-motion: reduce)",
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
        onchange: null,
      })),
    );
  });

  afterEach(() => {
    while (activeAlerts.length > 0) {
      activeAlerts.pop()?.destroy();
    }
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("updates count, caps at maxCount, supports custom formatTitle, and restores original title", () => {
    const alert = track(createTabAlert({ maxCount: 99 }));

    alert.setCount(3);
    expect(document.title).toBe("(3) Dashboard");
    expect(alert.getState().count).toBe(3);

    alert.setCount(150);
    expect(document.title).toBe("(99+) Dashboard");

    alert.setCount(-5);
    expect(document.title).toBe("Dashboard");
    expect(alert.getState().count).toBe(0);

    alert.setTitle("Analytics");
    alert.setCount(2);
    expect(document.title).toBe("(2) Analytics");

    alert.clear();
    expect(document.title).toBe("Dashboard");
    expect(alert.getState().count).toBe(0);

    alert.destroy();
  });

  it("supports custom title formatting", () => {
    const alert = track(
      createTabAlert({
        formatTitle: (_count, base, formatted) => `[${formatted}] ${base}`,
      }),
    );

    alert.setCount(12);
    expect(document.title).toBe("[12] Dashboard");

    alert.destroy();
    expect(document.title).toBe("Dashboard");
  });

  it("avoids redundant document.title writes", () => {
    const ownDescriptor = Object.getOwnPropertyDescriptor(document, "title");
    let writes = 0;
    let backing = "Dashboard";

    Object.defineProperty(document, "title", {
      configurable: true,
      get: () => backing,
      set: (val: string) => {
        writes += 1;
        backing = val;
      },
    });

    try {
      const alert = track(createTabAlert());
      alert.setCount(0);
      expect(writes).toBe(0);

      alert.setCount(4);
      expect(writes).toBe(1);

      alert.setCount(4);
      alert.setCount(4.8);
      expect(writes).toBe(1);

      alert.destroy();
      expect(writes).toBe(2);
    } finally {
      if (ownDescriptor) {
        Object.defineProperty(document, "title", ownDescriptor);
      } else {
        Reflect.deleteProperty(document, "title");
      }
    }
  });

  it("alternates attention message while hidden and stops when visible", () => {
    const alert = track(
      createTabAlert({
        attentionMessage: "New reply!",
        attentionInterval: 1000,
      }),
    );

    alert.setCount(1);
    alert.setAttention(true);

    // Visible tab should NOT alternate
    vi.advanceTimersByTime(3000);
    expect(document.title).toBe("(1) Dashboard");
    expect(alert.getState().attentionActive).toBe(false);

    // Hide tab -> alternation starts
    setVisibility("hidden");
    expect(alert.getState().attentionActive).toBe(true);

    vi.advanceTimersByTime(1000);
    expect(document.title).toBe("New reply!");

    vi.advanceTimersByTime(1000);
    expect(document.title).toBe("(1) Dashboard");

    vi.advanceTimersByTime(1000);
    expect(document.title).toBe("New reply!");

    // Return to tab -> stops immediately and restores count title
    setVisibility("visible");
    expect(alert.getState().attentionActive).toBe(false);
    expect(document.title).toBe("(1) Dashboard");

    alert.destroy();
  });

  it("coordinates multiple instances cleanly", () => {
    const a = track(createTabAlert());
    const b = track(createTabAlert());

    a.setCount(2);
    expect(document.title).toBe("(2) Dashboard");

    b.setCount(7);
    expect(document.title).toBe("(7) Dashboard");

    b.destroy();
    expect(document.title).toBe("(2) Dashboard");

    a.destroy();
    expect(document.title).toBe("Dashboard");
  });

  it("handles out-of-order multi-instance destroy and restores original title", () => {
    const a = track(createTabAlert());
    const b = track(createTabAlert());
    const c = track(createTabAlert());

    a.setCount(1);
    b.setCount(2);
    c.setCount(3);
    expect(document.title).toBe("(3) Dashboard");

    // Destroy middle instance (b) while c is on top
    b.destroy();
    expect(document.title).toBe("(3) Dashboard");

    // Destroy bottom instance (a) while c is on top
    a.destroy();
    expect(document.title).toBe("(3) Dashboard");

    // Destroy remaining top instance (c) -> restores original title
    c.destroy();
    expect(document.title).toBe("Dashboard");
  });

  it("does not clobber an external document.title change on clear or setCount(0)", () => {
    const alert = track(createTabAlert());

    alert.setCount(3);
    expect(document.title).toBe("(3) Dashboard");

    // Host app navigates externally while count is active
    document.title = "Settings";

    alert.clear();
    expect(document.title).toBe("Settings");
    expect(alert.getState().baseTitle).toBe("Settings");

    // Subsequent updates build on the new external title
    alert.setCount(2);
    expect(document.title).toBe("(2) Settings");

    document.title = "Profile";
    alert.setCount(0);
    expect(document.title).toBe("Profile");
    expect(alert.getState().baseTitle).toBe("Profile");

    alert.destroy();
    expect(document.title).toBe("Profile");
  });

  it("clamps NaN, Infinity, -Infinity, and floors float counts via controller", () => {
    const alert = track(createTabAlert({ maxCount: 99 }));

    alert.setCount(Number.NaN);
    expect(alert.getState().count).toBe(0);
    expect(document.title).toBe("Dashboard");

    alert.setCount(Number.POSITIVE_INFINITY);
    expect(alert.getState().count).toBe(0);
    expect(document.title).toBe("Dashboard");

    alert.setCount(Number.NEGATIVE_INFINITY);
    expect(alert.getState().count).toBe(0);
    expect(document.title).toBe("Dashboard");

    alert.setCount(5.9);
    expect(alert.getState().count).toBe(5);
    expect(document.title).toBe("(5) Dashboard");

    alert.destroy();
    expect(document.title).toBe("Dashboard");
  });

  it("toggles attention off and restores title when prefers-reduced-motion changes mid-attention", () => {
    const listeners = new Set<() => void>();
    let reducedMatches = false;
    const mql = {
      get matches() {
        return reducedMatches;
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
    vi.stubGlobal("matchMedia", vi.fn(() => mql));

    const alert = track(
      createTabAlert({
        attentionMessage: "Ping!",
        attentionInterval: 500,
      }),
    );

    alert.setCount(2);
    alert.setAttention(true);
    setVisibility("hidden");
    expect(alert.getState().attentionActive).toBe(true);

    vi.advanceTimersByTime(500);
    expect(document.title).toBe("Ping!");

    // User enables reduced motion mid-attention
    reducedMatches = true;
    for (const cb of listeners) {
      cb();
    }
    expect(alert.getState().attentionActive).toBe(false);
    expect(document.title).toBe("(2) Dashboard");

    // User disables reduced motion -> alternation resumes while still hidden
    reducedMatches = false;
    for (const cb of listeners) {
      cb();
    }
    expect(alert.getState().attentionActive).toBe(true);
    vi.advanceTimersByTime(500);
    expect(document.title).toBe("Ping!");

    alert.destroy();
    expect(listeners.size).toBe(0);
    expect(document.title).toBe("Dashboard");
  });

  it("destroy is idempotent and stops further updates and listeners", () => {
    const alert = track(createTabAlert());
    const onVis = vi.fn();
    alert.onVisibilityChange(onVis);

    alert.setCount(5);
    expect(document.title).toBe("(5) Dashboard");

    alert.destroy();
    alert.destroy();

    expect(alert.getState().destroyed).toBe(true);
    expect(document.title).toBe("Dashboard");

    alert.setCount(9);
    alert.setTitle("Ignored");
    expect(document.title).toBe("Dashboard");

    setVisibility("hidden");
    expect(onVis).not.toHaveBeenCalled();
  });
});
