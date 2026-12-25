import { hasDocument } from "./title.js";
import type { VisibilityChangeCallback } from "./types.js";

/**
 * Returns true when the current tab/document is visible.
 * Defaults to `true` in non-browser (SSR) environments.
 */
export function isDocumentVisible(): boolean {
  if (!hasDocument()) {
    return true;
  }
  if (typeof document.visibilityState === "string") {
    return document.visibilityState !== "hidden";
  }
  return document.hidden !== true;
}

export interface VisibilityTracker {
  isVisible: () => boolean;
  onChange: (callback: VisibilityChangeCallback) => () => void;
  destroy: () => void;
}

/**
 * Tracks browser tab visibility via the `visibilitychange` event.
 * Safe to instantiate during SSR where `document` is undefined.
 */
export function createVisibilityTracker(): VisibilityTracker {
  const listeners = new Set<VisibilityChangeCallback>();
  let lastVisible = isDocumentVisible();
  let destroyed = false;

  const handleVisibilityChange = (): void => {
    if (destroyed) {
      return;
    }
    const visible = isDocumentVisible();
    if (visible === lastVisible) {
      return;
    }
    lastVisible = visible;
    for (const listener of [...listeners]) {
      listener(visible);
    }
  };

  if (hasDocument()) {
    document.addEventListener("visibilitychange", handleVisibilityChange);
  }

  return {
    isVisible: () => isDocumentVisible(),
    onChange: (callback: VisibilityChangeCallback): (() => void) => {
      if (destroyed) {
        return () => {};
      }
      listeners.add(callback);
      return () => {
        listeners.delete(callback);
      };
    },
    destroy: () => {
      if (destroyed) {
        return;
      }
      destroyed = true;
      listeners.clear();
      if (hasDocument()) {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
    },
  };
}
