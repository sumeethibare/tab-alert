# tab-alert

Make your web app's browser tab communicate important updates.

[![CI](https://github.com/sumeethibare/tab-alert/actions/workflows/ci.yml/badge.svg)](https://github.com/sumeethibare/tab-alert/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/tab-alert)](https://www.npmjs.com/package/tab-alert)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-ready-3178c6.svg)](https://www.typescriptlang.org/)

*By **isuh & co** — Small packages. Useful solutions.*

A lightweight, zero-dependency TypeScript utility for unread title counts, attention-grabbing background title alternation, canvas favicon badges, and tab visibility tracking — with an optional SSR-safe React hook.

```text
Default tab:      Dashboard
Unread count:     (3) Dashboard
Overflow count:   (99+) Dashboard
Hidden tab alert: New reply!  ⇄  (3) Dashboard
Favicon badge:    [icon with red dot or "3" pill]
Tab visible:      Stops alternating automatically and restores (3) Dashboard
```

## Why This Package Exists

Browser tabs are often the first—and least intrusive—place users notice new activity while multitasking. Yet implementing tab indicators cleanly in production is easy to get wrong:

- Naive `document.title` updates overwrite titles set by routers, leave stale prefixes behind, or break when multiple components update the tab at once.
- Naive flashing intervals annoy users, ignore `prefers-reduced-motion`, and keep running even after the tab becomes visible again.
- Dynamic favicon badges require boilerplate canvas drawing, original favicon restoration, and careful handling when CORS or browser support gets in the way.
- Many small utilities crash during SSR in Next.js, Remix, Astro, SvelteKit, or Nuxt by touching `window` or `document` at import time.

`tab-alert` solves these problems in one focused, zero-dependency package without requesting browser `Notification` permission.

## Installation

```bash
npm install tab-alert
```

With pnpm or yarn:

```bash
pnpm add tab-alert
yarn add tab-alert
```

`tab-alert` has **zero runtime dependencies**. React (`>=18.0.0`) is an optional peer dependency used only if you import from `tab-alert/react`.

## Quick Start

### Vanilla / Framework-Independent

```ts
import { createTabAlert } from "tab-alert";

const alert = createTabAlert({
  maxCount: 99,
  attentionMessage: "New message!",
  autoBadge: true,
});

alert.setCount(3);
// document.title -> "(3) Dashboard"

alert.setAttention(true);
// Alternates title only when the tab is hidden and reduced motion is not preferred

alert.onVisibilityChange((visible) => {
  if (visible) {
    alert.setAttention(false);
  }
});

// Later, clean up and restore original title & favicon
alert.destroy();
```

### React (`tab-alert/react`)

```tsx
import { useEffect } from "react";
import { useTabAlert } from "tab-alert/react";

export function InboxBadge({ unreadCount }: { unreadCount: number }) {
  const { setCount, setAttention, clear, isVisible, count } = useTabAlert({
    maxCount: 99,
    attentionMessage: "New message!",
    autoBadge: true,
  });

  useEffect(() => {
    setCount(unreadCount);
    setAttention(unreadCount > 0 && !isVisible);
  }, [unreadCount, isVisible, setCount, setAttention]);

  return (
    <button type="button" onClick={clear} disabled={count === 0}>
      Mark all read ({count})
    </button>
  );
}
```

## API Reference

### `createTabAlert(options?)`

Creates and returns a `TabAlertController`:

| Method | Signature | Description |
| --- | --- | --- |
| `setCount` | `(count: number) => void` | Sets the unread count (negative and non-finite values clamp to `0`). Skips redundant `document.title` writes. |
| `setTitle` | `(title: string) => void` | Updates the base title while preserving the original title for restoration on `clear()` / `destroy()`. |
| `setAttention` | `(enabled: boolean, options?) => void` | Alternates between the current title and an attention message while the tab is hidden. Stops automatically when visible. Respects `prefers-reduced-motion` by default. Never requests `Notification` permission. |
| `setBadge` | `(state: BadgeState) => void` | Draws a canvas favicon badge: `{ type: "count", count }`, `{ type: "dot" }`, or `{ type: "clear" }`. No-ops safely if favicon, canvas, or document is unavailable or unsupported. |
| `clearBadge` | `() => void` | Clears the favicon badge and restores the original favicon `href` and `type`. |
| `isVisible` | `() => boolean` | Returns whether the tab is currently visible (`true` during SSR). |
| `onVisibilityChange` | `(cb: (visible: boolean) => void) => () => void` | Subscribes to `visibilitychange` updates and returns an unsubscribe function. |
| `getState` | `() => TabAlertState` | Returns a snapshot of `count`, `baseTitle`, `currentTitle`, `attentionEnabled`, `attentionActive`, `attentionMessage`, `badge`, `visible`, and `destroyed`. |
| `clear` | `() => void` | Resets count, stops attention, clears favicon badge, and restores original title and favicon. |
| `destroy` | `() => void` | Clears everything and removes all event listeners and timers. Idempotent and safe to call multiple times. |

### `useTabAlert(options?)` (`tab-alert/react`)

SSR-safe React hook returning `UseTabAlertReturn`:

```ts
{
  setCount: (count: number) => void;
  setTitle: (title: string) => void;
  setAttention: (enabled: boolean, options?: AttentionOptions) => void;
  setBadge: (state: BadgeState) => void;
  clearBadge: () => void;
  clear: () => void;
  isVisible: boolean;
  count: number;
}
```

All returned callback functions have stable identities across renders. The underlying controller is created on mount and destroyed on unmount.

### Helper Utilities

Pure helpers are also exported from `tab-alert`:

- `normalizeCount(count)` — clamps non-finite/negative numbers to `0` and floors positive numbers.
- `formatCount(count, maxCount?)` — formats a count and applies `<maxCount>+` capping.
- `defaultFormatTitle(count, baseTitle, formattedCount)` — returns `"(3) Dashboard"` (or `"(3)"` if `baseTitle` is empty).
- `formatDocumentTitle(count, baseTitle, maxCount?, formatTitle?)` — computes the final title string (returns `baseTitle` unchanged when the normalized count is `0`).

### Exported Types

From `tab-alert`:

`AttentionOptions`, `BadgeState`, `FaviconBadgeOptions`, `FormatTitle`, `TabAlertController`, `TabAlertOptions`, `TabAlertState`, `VisibilityChangeCallback`

From `tab-alert/react`:

`UseTabAlertReturn`

### Configuration (`TabAlertOptions`)

All fields in `TabAlertOptions` are optional:

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `title` | `string` | `document.title` | Initial base title used when formatting counts. |
| `maxCount` | `number` | `99` | Threshold above which counts display as `<maxCount>+`. |
| `formatTitle` | `(count, baseTitle, formattedCount) => string` | `(n) base` | Custom formatter called when `count > 0`. |
| `attentionMessage` | `string` | `"New update"` | Default message shown while alternating in hidden tabs. |
| `attentionInterval` | `number` | `1000` | Interval in milliseconds between title swaps. |
| `respectReducedMotion` | `boolean` | `true` | Skip title alternation when `prefers-reduced-motion: reduce` matches. |
| `badgeColor` | `string` | `"#ef4444"` | Fill color for favicon badges. |
| `textColor` | `string` | `"#ffffff"` | Text/outline color for favicon badges. |
| `favicon` | `string` | existing `<link rel="icon">` | Custom base favicon URL to draw badges onto. |
| `autoBadge` | `boolean` | `false` | Automatically update the favicon badge whenever `setCount` is called. |
| `badgeSize` | `number` | `64` | Square canvas size (px) used when generating badge PNGs. |

## Practical Examples

### Custom Title Format

```ts
import { createTabAlert } from "tab-alert";

const alert = createTabAlert({
  maxCount: 9,
  formatTitle: (_count, base, formatted) => `[${formatted}] ${base}`,
});

alert.setCount(15);
// document.title -> "[9+] Dashboard"
```

### Custom Favicon Badge Colors & Dot State

```ts
const alert = createTabAlert({
  badgeColor: "#2563eb",
  textColor: "#ffffff",
  favicon: "/icons/app-64.png",
});

alert.setBadge({ type: "dot" });
// Later:
alert.setBadge({ type: "count", count: 5 });
// Restore original favicon:
alert.clearBadge();
```

### Multiple Instances & External Title Changes

Multiple controllers share an internal ownership stack for `document.title` and the favicon link. When the most recently active controller calls `clear()` or `destroy()`, control cleanly falls back to the previous active controller or restores the original title/favicon. If external code (such as a client-side router) modifies `document.title` while `tab-alert` owns it, releasing ownership preserves the new external title instead of clobbering it.

## Framework Compatibility

- **Node.js**: `>= 18.0.0` (CI verifies type-checking, build, and tests on Node.js `22`, `24`, and `26`).
- **Browsers**: All modern browsers supporting `document.visibilityState`, `window.matchMedia`, and HTML5 `<canvas>` (with graceful no-ops when missing).
- **Module formats**: Dual ESM (`import`) and CJS (`require`) with bundled TypeScript declarations (`.d.ts` / `.d.cts`).
- **SSR / Meta-frameworks**: Safe to import and call in Node.js, Next.js (use `useTabAlert` inside `"use client"` components), Remix, Astro, SvelteKit, and Nuxt. Zero `window`/`document` access during module init or SSR.
- **React**: Optional peer dependency `>= 18.0.0` (tested with React 19).
- **Vanilla / Vue / Svelte / Solid / Angular**: Use `createTabAlert()` directly from `tab-alert` with cleanup in the framework's unmount hook.

## Limitations

- **Page-level utility only**: `tab-alert` updates the current browser tab while the page is open. It does not send background push notifications, manage service workers, or request `Notification` permission.
- **Favicon rendering differs across browsers**: Some browsers cache favicons aggressively, ignore dynamic `data:` URLs on specific platforms (notably certain Safari versions), or block canvas export (`toDataURL`) when a cross-origin favicon lacks CORS headers. When this happens, `tab-alert` leaves the original favicon intact.
- **Background tab timer throttling**: Modern browsers throttle `setInterval` timers in hidden or inactive tabs (often to once per second or less frequently under power saving). Attention alternation intervals are best-effort targets, not strict real-time guarantees.

### Troubleshooting

- **Favicon badge does not appear**:
  - Verify your HTML includes a `<link rel="icon" href="...">` element.
  - If your favicon is served from another origin/CDN, ensure it sends `Access-Control-Allow-Origin` headers so `<canvas>` is not tainted, or pass a same-origin/data URL via the `favicon` option.
- **Attention title does not alternate**:
  - Attention mode only runs when the tab is hidden (`document.visibilityState === "hidden"`).
  - Check whether your OS/browser has **Reduce motion** enabled (`prefers-reduced-motion: reduce`). `tab-alert` respects this setting by default. Pass `{ respectReducedMotion: false }` only if explicitly intended.
- **Next.js / SSR warnings**:
  - `tab-alert` never touches `document` or `window` during module evaluation or SSR. In React, call `useTabAlert` inside client components (`"use client"`).

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md), [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md), and [SECURITY.md](./SECURITY.md) before opening a pull request or reporting an issue at <https://github.com/sumeethibare/tab-alert>.

## License

[MIT](./LICENSE) © 2026 isuh & co

---

*Built by **isuh & co** — Small packages. Useful solutions.*
