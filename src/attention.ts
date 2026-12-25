import type { AttentionOptions } from "./types.js";

const DEFAULT_ATTENTION_MESSAGE = "New update";
const DEFAULT_ATTENTION_INTERVAL = 1000;
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * Returns true if the user has requested reduced motion via CSS media query.
 * Safely returns `false` when `window.matchMedia` is unavailable.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  try {
    return window.matchMedia(REDUCED_MOTION_QUERY).matches;
  } catch {
    return false;
  }
}

function subscribeReducedMotion(onChange: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  let mql: MediaQueryList;
  try {
    mql = window.matchMedia(REDUCED_MOTION_QUERY);
  } catch {
    return () => {};
  }

  if (typeof mql.addEventListener === "function") {
    mql.addEventListener("change", onChange);
    return () => {
      mql.removeEventListener("change", onChange);
    };
  }
  if (typeof mql.addListener === "function") {
    mql.addListener(onChange);
    return () => {
      mql.removeListener(onChange);
    };
  }
  return () => {};
}

export interface AttentionConfig {
  defaultMessage?: string;
  defaultInterval?: number;
  defaultRespectReducedMotion?: boolean;
  onTick: (showingMessage: boolean) => void;
  getIsVisible: () => boolean;
}

export interface AttentionManager {
  setEnabled: (enabled: boolean, options?: AttentionOptions) => void;
  sync: (isVisible: boolean) => void;
  isEnabled: () => boolean;
  isActive: () => boolean;
  isShowingMessage: () => boolean;
  getMessage: () => string;
  destroy: () => void;
}

function resolveInterval(interval: number | undefined, fallback: number): number {
  if (interval !== undefined && Number.isFinite(interval) && interval > 0) {
    return interval;
  }
  return fallback;
}

/**
 * Manages alternating attention messages while the tab is hidden.
 * Respects `prefers-reduced-motion` by default and never touches the Notification API.
 */
export function createAttentionManager(config: AttentionConfig): AttentionManager {
  const defaultMessage = config.defaultMessage ?? DEFAULT_ATTENTION_MESSAGE;
  const defaultInterval = resolveInterval(
    config.defaultInterval,
    DEFAULT_ATTENTION_INTERVAL,
  );
  const defaultRespectReducedMotion = config.defaultRespectReducedMotion ?? true;

  let enabled = false;
  let message = defaultMessage;
  let interval = defaultInterval;
  let respectReducedMotion = defaultRespectReducedMotion;
  let showingMessage = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  let destroyed = false;

  const stopTimer = (notify: boolean): void => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
    if (showingMessage) {
      showingMessage = false;
      if (notify && !destroyed) {
        config.onTick(false);
      }
    }
  };

  const shouldRun = (isVisible: boolean): boolean => {
    if (destroyed || !enabled || isVisible) {
      return false;
    }
    if (respectReducedMotion && prefersReducedMotion()) {
      return false;
    }
    return true;
  };

  const startTimer = (): void => {
    if (timer !== null) {
      return;
    }
    timer = setInterval(() => {
      if (destroyed) {
        stopTimer(false);
        return;
      }
      showingMessage = !showingMessage;
      config.onTick(showingMessage);
    }, interval);
  };

  const sync = (isVisible: boolean): void => {
    if (shouldRun(isVisible)) {
      startTimer();
    } else {
      stopTimer(true);
    }
  };

  const unsubscribeMotion = subscribeReducedMotion(() => {
    if (!destroyed && enabled) {
      sync(config.getIsVisible());
    }
  });

  return {
    setEnabled: (nextEnabled: boolean, options?: AttentionOptions): void => {
      if (destroyed) {
        return;
      }
      const nextMessage = options?.message ?? defaultMessage;
      const nextInterval = resolveInterval(options?.interval, defaultInterval);
      const nextRespectReducedMotion =
        options?.respectReducedMotion ?? defaultRespectReducedMotion;

      const intervalChanged = nextInterval !== interval;
      const messageChanged = nextMessage !== message;

      enabled = nextEnabled;
      message = nextMessage;
      interval = nextInterval;
      respectReducedMotion = nextRespectReducedMotion;

      if (!enabled) {
        stopTimer(true);
        return;
      }

      if (intervalChanged && timer !== null) {
        clearInterval(timer);
        timer = null;
      }

      sync(config.getIsVisible());

      if (messageChanged && showingMessage && timer !== null) {
        config.onTick(true);
      }
    },
    sync,
    isEnabled: () => enabled,
    isActive: () => timer !== null,
    isShowingMessage: () => showingMessage,
    getMessage: () => message,
    destroy: () => {
      if (destroyed) {
        return;
      }
      destroyed = true;
      enabled = false;
      stopTimer(false);
      unsubscribeMotion();
    },
  };
}
