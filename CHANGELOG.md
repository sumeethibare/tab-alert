# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-25

### Added

- Core zero-dependency `createTabAlert()` controller (`tab-alert`):
  - `setCount()` with negative/non-finite clamping, `maxCount` capping (e.g. `99+`), custom `formatTitle`, and redundant `document.title` write avoidance.
  - `setTitle()` preserving the original title for restoration on `clear()` / `destroy()`.
  - `setAttention()` alternating title messages while hidden, stopping automatically when visible, and respecting `prefers-reduced-motion` by default.
  - `setBadge()` / `clearBadge()` rendering canvas favicon badges (`count`, `dot`, `clear`) with custom colors, custom favicon URL, original favicon restoration, and graceful no-ops.
  - `isVisible()` and `onVisibilityChange()` using the `visibilitychange` event.
  - `getState()`, `clear()`, and idempotent `destroy()`.
  - Shared ownership stack so multiple controller instances restore cleanly.
  - Full SSR safety (zero `document`/`window` access on import or in Node).
- Optional SSR-safe React hook `useTabAlert()` (`tab-alert/react`) with stable callbacks and automatic unmount cleanup.
- Pure helper exports: `normalizeCount`, `formatCount`, `defaultFormatTitle`, `formatDocumentTitle`.
- Dual ESM/CJS builds with TypeScript declarations.
- Vitest test suite covering title, favicon, visibility, attention, controller, SSR (Node), and React hook behavior.
