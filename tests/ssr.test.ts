// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createTabAlert, formatDocumentTitle } from "../src/index.js";

describe("SSR safety (node environment)", () => {
  it("runs without document or window globals", () => {
    expect(typeof document).toBe("undefined");
    expect(typeof window).toBe("undefined");

    const alert = createTabAlert({ title: "App" });

    expect(alert.isVisible()).toBe(true);
    expect(alert.getState().baseTitle).toBe("App");

    alert.setCount(4);
    expect(alert.getState().count).toBe(4);
    expect(alert.getState().currentTitle).toBe("(4) App");

    alert.setTitle("Inbox");
    expect(alert.getState().currentTitle).toBe("(4) Inbox");

    alert.setAttention(true, { message: "Ping!" });
    expect(alert.getState().attentionEnabled).toBe(true);
    expect(alert.getState().attentionActive).toBe(false);

    alert.setBadge({ type: "count", count: 4 });
    alert.clearBadge();

    const unsub = alert.onVisibilityChange(() => {});
    unsub();

    alert.clear();
    expect(alert.getState().count).toBe(0);

    alert.destroy();
    alert.destroy();
    expect(alert.getState().destroyed).toBe(true);

    expect(formatDocumentTitle(100, "App", 99)).toBe("(99+) App");
  });
});
