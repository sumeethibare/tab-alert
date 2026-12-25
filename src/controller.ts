import { createAttentionManager } from "./attention.js";
import {
  applyFaviconBadge,
  claimFavicon,
  registerFaviconOwner,
  releaseFavicon,
  unregisterFaviconOwner,
} from "./favicon.js";
import {
  claimTitle,
  formatDocumentTitle,
  getOriginalTitle,
  normalizeCount,
  registerTitleOwner,
  releaseTitle,
  syncTitle,
  unregisterTitleOwner,
} from "./title.js";
import type {
  AttentionOptions,
  BadgeState,
  TabAlertController,
  TabAlertOptions,
  TabAlertState,
  VisibilityChangeCallback,
} from "./types.js";
import { createVisibilityTracker } from "./visibility.js";

const DEFAULT_MAX_COUNT = 99;

/**
 * Creates a standalone browser tab alert controller.
 * Safe to call in SSR environments where `document` and `window` are undefined.
 */
export function createTabAlert(options: TabAlertOptions = {}): TabAlertController {
  const maxCount = options.maxCount ?? DEFAULT_MAX_COUNT;
  const formatTitle = options.formatTitle;
  const autoBadge = options.autoBadge ?? false;

  const badgeOptions = {
    badgeColor: options.badgeColor,
    textColor: options.textColor,
    favicon: options.favicon,
    size: options.badgeSize,
    maxCount,
  };

  let count = 0;
  let badgeState: BadgeState = { type: "clear" };
  let destroyed = false;
  let hasTitleClaim = false;
  let hasFaviconClaim = false;

  const computeBaseOrCountTitle = (): string =>
    formatDocumentTitle(count, baseTitle, maxCount, formatTitle);

  const computeCurrentTitle = (): string => {
    if (attention.isShowingMessage()) {
      return attention.getMessage();
    }
    return computeBaseOrCountTitle();
  };

  const titleOwner = {
    getComputedTitle: computeCurrentTitle,
  };

  const faviconOwner = {
    apply: () => applyFaviconBadge(badgeState, badgeOptions),
  };

  let originalTitle = registerTitleOwner(titleOwner);
  let baseTitle = options.title ?? originalTitle;

  registerFaviconOwner(faviconOwner);

  const visibility = createVisibilityTracker();

  const shouldClaimTitle = (): boolean =>
    count > 0 || baseTitle !== originalTitle || attention.isShowingMessage();

  const updateTitle = (claimIfActive: boolean): void => {
    if (shouldClaimTitle()) {
      if (claimIfActive || !hasTitleClaim) {
        hasTitleClaim = true;
        claimTitle(titleOwner);
      } else {
        syncTitle(titleOwner);
      }
    } else if (hasTitleClaim) {
      hasTitleClaim = false;
      const preservedExternal = releaseTitle(titleOwner);
      if (preservedExternal) {
        const freshOriginal = getOriginalTitle();
        originalTitle = freshOriginal;
        baseTitle = freshOriginal;
      }
    }
  };

  const attention = createAttentionManager({
    defaultMessage: options.attentionMessage,
    defaultInterval: options.attentionInterval,
    defaultRespectReducedMotion: options.respectReducedMotion,
    getIsVisible: () => visibility.isVisible(),
    onTick: () => {
      if (destroyed) {
        return;
      }
      updateTitle(false);
    },
  });

  const unsubscribeVisibility = visibility.onChange((visible) => {
    if (destroyed) {
      return;
    }
    attention.sync(visible);
  });

  const setBadgeInternal = (state: BadgeState): void => {
    if (
      state.type === "clear" ||
      (state.type === "count" && normalizeCount(state.count) === 0)
    ) {
      badgeState = { type: "clear" };
      if (hasFaviconClaim) {
        hasFaviconClaim = false;
        releaseFavicon(faviconOwner);
      }
      return;
    }

    badgeState = state.type === "count"
      ? { type: "count", count: normalizeCount(state.count) }
      : { type: "dot" };
    hasFaviconClaim = true;
    claimFavicon(faviconOwner);
  };

  const clear = (): void => {
    if (destroyed) {
      return;
    }
    count = 0;
    attention.setEnabled(false);
    if (hasTitleClaim) {
      hasTitleClaim = false;
      const preservedExternal = releaseTitle(titleOwner);
      if (preservedExternal) {
        originalTitle = getOriginalTitle();
      }
    }
    baseTitle = originalTitle;
    badgeState = { type: "clear" };
    if (hasFaviconClaim) {
      hasFaviconClaim = false;
      releaseFavicon(faviconOwner);
    }
  };

  const destroy = (): void => {
    if (destroyed) {
      return;
    }
    clear();
    destroyed = true;
    unsubscribeVisibility();
    attention.destroy();
    visibility.destroy();
    unregisterTitleOwner(titleOwner);
    unregisterFaviconOwner(faviconOwner);
  };

  return {
    setCount: (nextCount: number): void => {
      if (destroyed) {
        return;
      }
      count = normalizeCount(nextCount);
      updateTitle(count > 0);
      if (autoBadge) {
        setBadgeInternal(
          count > 0 ? { type: "count", count } : { type: "clear" },
        );
      }
    },
    setTitle: (nextTitle: string): void => {
      if (destroyed) {
        return;
      }
      baseTitle = nextTitle;
      updateTitle(true);
    },
    setAttention: (enabled: boolean, attentionOptions?: AttentionOptions): void => {
      if (destroyed) {
        return;
      }
      attention.setEnabled(enabled, attentionOptions);
      if (!enabled) {
        updateTitle(false);
      }
    },
    setBadge: (state: BadgeState): void => {
      if (destroyed) {
        return;
      }
      setBadgeInternal(state);
    },
    clearBadge: (): void => {
      if (destroyed) {
        return;
      }
      setBadgeInternal({ type: "clear" });
    },
    isVisible: (): boolean => visibility.isVisible(),
    onVisibilityChange: (callback: VisibilityChangeCallback): (() => void) => {
      if (destroyed) {
        return () => {};
      }
      return visibility.onChange(callback);
    },
    getState: (): TabAlertState => ({
      count,
      baseTitle,
      currentTitle: computeCurrentTitle(),
      attentionEnabled: attention.isEnabled(),
      attentionActive: attention.isActive(),
      attentionMessage: attention.getMessage(),
      badge: badgeState,
      visible: visibility.isVisible(),
      destroyed,
    }),
    clear,
    destroy,
  };
}
