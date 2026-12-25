import { useCallback, useEffect, useRef, useState } from "react";
import { createTabAlert } from "../controller.js";
import { normalizeCount } from "../title.js";
import type {
  AttentionOptions,
  BadgeState,
  TabAlertController,
  TabAlertOptions,
} from "../types.js";

export interface UseTabAlertReturn {
  /** Sets the unread count (clamped to >= 0). */
  setCount: (count: number) => void;
  /** Updates the base document title while preserving the original title for restoration. */
  setTitle: (title: string) => void;
  /** Enables or disables attention title alternation while the tab is hidden. */
  setAttention: (enabled: boolean, options?: AttentionOptions) => void;
  /** Updates the favicon badge (`count`, `dot`, or `clear`). */
  setBadge: (state: BadgeState) => void;
  /** Clears the favicon badge and restores the original favicon. */
  clearBadge: () => void;
  /** Clears count, attention, and favicon badge and restores original title & favicon. */
  clear: () => void;
  /** Whether the browser tab is currently visible. */
  isVisible: boolean;
  /** Current normalized unread count. */
  count: number;
}

/**
 * SSR-safe React hook wrapping `createTabAlert`.
 * Does not access `window` or `document` during SSR or module initialization.
 * Automatically destroys the underlying controller on unmount.
 */
export function useTabAlert(options?: TabAlertOptions): UseTabAlertReturn {
  const optionsRef = useRef<TabAlertOptions | undefined>(options);
  optionsRef.current = options;

  const controllerRef = useRef<TabAlertController | null>(null);
  const countRef = useRef(0);
  const [count, setCountState] = useState(0);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const controller = createTabAlert(optionsRef.current);
    controllerRef.current = controller;
    if (countRef.current > 0) {
      controller.setCount(countRef.current);
    }
    setIsVisible(controller.isVisible());

    const unsubscribe = controller.onVisibilityChange((visible) => {
      setIsVisible(visible);
    });

    return () => {
      unsubscribe();
      controller.destroy();
      controllerRef.current = null;
    };
  }, []);

  const setCount = useCallback((nextCount: number) => {
    const normalized = normalizeCount(nextCount);
    countRef.current = normalized;
    setCountState(normalized);
    controllerRef.current?.setCount(normalized);
  }, []);

  const setTitle = useCallback((nextTitle: string) => {
    controllerRef.current?.setTitle(nextTitle);
  }, []);

  const setAttention = useCallback(
    (enabled: boolean, attentionOptions?: AttentionOptions) => {
      controllerRef.current?.setAttention(enabled, attentionOptions);
    },
    [],
  );

  const setBadge = useCallback((state: BadgeState) => {
    controllerRef.current?.setBadge(state);
  }, []);

  const clearBadge = useCallback(() => {
    controllerRef.current?.clearBadge();
  }, []);

  const clear = useCallback(() => {
    countRef.current = 0;
    setCountState(0);
    controllerRef.current?.clear();
  }, []);

  return {
    setCount,
    setTitle,
    setAttention,
    setBadge,
    clearBadge,
    clear,
    isVisible,
    count,
  };
}
