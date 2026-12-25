import { act, StrictMode, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useTabAlert, type UseTabAlertReturn } from "../src/react/use-tab-alert.js";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

describe("useTabAlert React hook", () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    document.title = "My App";
    container = document.createElement("div");
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
      root = null;
    }
    container.remove();
  });

  it("mounts, updates title/count, exposes stable callbacks, and restores on unmount", () => {
    let latest!: UseTabAlertReturn;
    let firstCallbacks!: Pick<
      UseTabAlertReturn,
      "setCount" | "setTitle" | "setAttention" | "setBadge" | "clearBadge" | "clear"
    >;

    function TestComponent() {
      const api = useTabAlert({ maxCount: 99 });
      latest = api;
      if (!firstCallbacks) {
        firstCallbacks = {
          setCount: api.setCount,
          setTitle: api.setTitle,
          setAttention: api.setAttention,
          setBadge: api.setBadge,
          clearBadge: api.clearBadge,
          clear: api.clear,
        };
      }
      return <span data-testid="count">{api.count}</span>;
    }

    root = createRoot(container);
    act(() => {
      root?.render(<TestComponent />);
    });

    expect(container.textContent).toBe("0");
    expect(latest.isVisible).toBe(true);
    expect(document.title).toBe("My App");

    act(() => {
      latest.setCount(3);
    });

    expect(container.textContent).toBe("3");
    expect(latest.count).toBe(3);
    expect(document.title).toBe("(3) My App");

    // Callback identities remain stable across re-renders
    expect(latest.setCount).toBe(firstCallbacks.setCount);
    expect(latest.setTitle).toBe(firstCallbacks.setTitle);
    expect(latest.setAttention).toBe(firstCallbacks.setAttention);
    expect(latest.setBadge).toBe(firstCallbacks.setBadge);
    expect(latest.clearBadge).toBe(firstCallbacks.clearBadge);
    expect(latest.clear).toBe(firstCallbacks.clear);

    act(() => {
      latest.setTitle("Inbox");
    });
    expect(document.title).toBe("(3) Inbox");

    act(() => {
      latest.clear();
    });
    expect(latest.count).toBe(0);
    expect(document.title).toBe("My App");

    act(() => {
      latest.setCount(5);
    });
    expect(document.title).toBe("(5) My App");

    // Unmount destroys controller and restores original title
    act(() => {
      root?.unmount();
    });
    root = null;
    expect(document.title).toBe("My App");
  });

  it("renders safely with renderToString (SSR)", () => {
    function SSRComponent() {
      const { count, isVisible } = useTabAlert({ title: "SSR Page" });
      return (
        <div>
          count:{count},visible:{String(isVisible)}
        </div>
      );
    }

    const html = renderToString(<SSRComponent />);
    expect(html.replace(/<!--.*?-->/g, "")).toContain("count:0,visible:true");
  });

  it("handles React StrictMode double-invoke cleanly and syncs count set before parent effect", () => {
    let latest!: UseTabAlertReturn;
    const addListenerSpy = vi.spyOn(document, "addEventListener");
    const removeListenerSpy = vi.spyOn(document, "removeEventListener");

    function Child({ setCount }: { setCount: (n: number) => void }) {
      useEffect(() => {
        setCount(4);
      }, [setCount]);
      return null;
    }

    function StrictComponent() {
      const api = useTabAlert({ maxCount: 99 });
      latest = api;
      return (
        <div>
          <span>{api.count}</span>
          <Child setCount={api.setCount} />
        </div>
      );
    }

    root = createRoot(container);
    act(() => {
      root?.render(
        <StrictMode>
          <StrictComponent />
        </StrictMode>,
      );
    });

    expect(latest.count).toBe(4);
    expect(document.title).toBe("(4) My App");

    // Mount -> unmount -> remount adds 2 visibilitychange listeners and removes 1 so far
    const visAdds = addListenerSpy.mock.calls.filter(([e]) => e === "visibilitychange").length;
    const visRemoves = removeListenerSpy.mock.calls.filter(([e]) => e === "visibilitychange").length;
    expect(visAdds - visRemoves).toBe(1);

    act(() => {
      root?.unmount();
    });
    root = null;
    expect(document.title).toBe("My App");
    const visRemovesAfter = removeListenerSpy.mock.calls.filter(
      ([e]) => e === "visibilitychange",
    ).length;
    expect(visAdds - visRemovesAfter).toBe(0);
    addListenerSpy.mockRestore();
    removeListenerSpy.mockRestore();
  });

  it("does not recreate controller or reset state on unstable inline options objects", () => {
    let latest!: UseTabAlertReturn;
    let renderCount = 0;

    function InlineOptionsComponent({ tick }: { tick: number }) {
      renderCount += 1;
      const api = useTabAlert({
        maxCount: 99,
        attentionMessage: `Tick ${tick}`,
        formatTitle: (_c, base, formatted) => `[${formatted}] ${base}`,
      });
      latest = api;
      return <span>{tick}:{api.count}</span>;
    }

    root = createRoot(container);
    act(() => {
      root?.render(<InlineOptionsComponent tick={1} />);
    });

    const firstSetCount = latest.setCount;
    const firstClear = latest.clear;

    act(() => {
      latest.setCount(6);
    });
    expect(document.title).toBe("[6] My App");

    // Re-render with brand-new inline options object and function reference
    act(() => {
      root?.render(<InlineOptionsComponent tick={2} />);
    });

    expect(renderCount).toBeGreaterThanOrEqual(3);
    expect(latest.count).toBe(6);
    expect(document.title).toBe("[6] My App");
    expect(latest.setCount).toBe(firstSetCount);
    expect(latest.clear).toBe(firstClear);
  });
});
