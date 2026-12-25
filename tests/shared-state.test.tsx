import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTabAlert } from "../dist/index.js";
import { useTabAlert, type UseTabAlertReturn } from "../dist/react.js";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

describe("built bundle shared runtime state", () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    document.title = "Base";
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

  it("shares the title ownership stack between dist/index.js and dist/react.js", () => {
    const core = createTabAlert();
    let hookApi!: UseTabAlertReturn;

    function TestComponent() {
      hookApi = useTabAlert();
      return <span>{hookApi.count}</span>;
    }

    try {
      core.setCount(2);
      expect(document.title).toBe("(2) Base");

      root = createRoot(container);
      act(() => {
        root?.render(<TestComponent />);
      });

      // Must reuse sharedOriginalTitle ("Base"), not capture "(2) Base".
      act(() => {
        hookApi.setCount(5);
      });
      expect(document.title).toBe("(5) Base");

      // Releasing the React owner must restore the core owner's title.
      act(() => {
        hookApi.clear();
      });
      expect(document.title).toBe("(2) Base");

      act(() => {
        hookApi.setCount(7);
      });
      expect(document.title).toBe("(7) Base");

      // Unmounting the React owner must delegate back to core.
      act(() => {
        root?.unmount();
      });
      root = null;
      expect(document.title).toBe("(2) Base");
    } finally {
      core.destroy();
    }

    expect(document.title).toBe("Base");
  });
});
