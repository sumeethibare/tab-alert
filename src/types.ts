export type FormatTitle = (
  count: number,
  baseTitle: string,
  formattedCount: string,
) => string;

export type BadgeState =
  | { type: "count"; count: number }
  | { type: "dot" }
  | { type: "clear" };

export interface AttentionOptions {
  /** Message shown alternating with the base title while the tab is hidden. */
  message?: string;
  /** Alternation interval in milliseconds. Defaults to 1000. */
  interval?: number;
  /**
   * When true (default), title alternation is skipped if the user prefers reduced motion
   * (`(prefers-reduced-motion: reduce)`).
   */
  respectReducedMotion?: boolean;
}

export interface FaviconBadgeOptions {
  /** Badge background color (CSS color string). Defaults to "#ef4444". */
  badgeColor?: string;
  /** Badge text color (CSS color string). Defaults to "#ffffff". */
  textColor?: string;
  /** Custom base favicon URL to draw the badge onto. */
  favicon?: string;
  /** Canvas size in pixels. Defaults to 64. */
  size?: number;
  /** Maximum count displayed on the favicon badge before appending "+". Defaults to 99. */
  maxCount?: number;
}

export interface TabAlertOptions {
  /** Initial base title. Defaults to current `document.title` when available. */
  title?: string;
  /** Maximum count before formatting as `<maxCount>+` (e.g. `99+`). Defaults to 99. */
  maxCount?: number;
  /** Custom title formatter invoked when count > 0. */
  formatTitle?: FormatTitle;
  /** Default message used for attention alternation. Defaults to "New update". */
  attentionMessage?: string;
  /** Default interval in ms for attention alternation. Defaults to 1000. */
  attentionInterval?: number;
  /** Whether attention respects `prefers-reduced-motion`. Defaults to true. */
  respectReducedMotion?: boolean;
  /** Badge background color (CSS color string). Defaults to "#ef4444". */
  badgeColor?: string;
  /** Badge text color (CSS color string). Defaults to "#ffffff". */
  textColor?: string;
  /** Custom base favicon URL. */
  favicon?: string;
  /** Automatically update the favicon badge when `setCount` is called. Defaults to false. */
  autoBadge?: boolean;
  /** Canvas size in pixels for favicon badges. Defaults to 64. */
  badgeSize?: number;
}

export type VisibilityChangeCallback = (visible: boolean) => void;

export interface TabAlertState {
  /** Current normalized unread count (always >= 0). */
  count: number;
  /** Current base title. */
  baseTitle: string;
  /** Title currently displayed (or computed in SSR). */
  currentTitle: string;
  /** Whether attention mode is requested/enabled. */
  attentionEnabled: boolean;
  /** Whether attention alternation is actively running (tab hidden & motion allowed). */
  attentionActive: boolean;
  /** Current attention message. */
  attentionMessage: string;
  /** Current favicon badge state. */
  badge: BadgeState;
  /** Whether the document is currently visible. */
  visible: boolean;
  /** Whether the controller has been destroyed. */
  destroyed: boolean;
}

export interface TabAlertController {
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
  /** Returns whether the tab is currently visible. */
  isVisible: () => boolean;
  /** Subscribes to tab visibility changes. Returns an unsubscribe function. */
  onVisibilityChange: (callback: VisibilityChangeCallback) => () => void;
  /** Returns a snapshot of the current controller state. */
  getState: () => TabAlertState;
  /** Clears count, attention, and favicon badge and restores original title & favicon. */
  clear: () => void;
  /** Clears everything and removes all event listeners and timers. Safe to call multiple times. */
  destroy: () => void;
}
