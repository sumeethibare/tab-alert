import type { FormatTitle } from "./types.js";

/**
 * Returns true when running in an environment with a global `document`.
 */
export function hasDocument(): boolean {
  return typeof document !== "undefined";
}

/**
 * Normalizes an unread count to a non-negative integer.
 * Non-finite values (NaN, Infinity) and negative numbers are clamped to 0.
 */
export function normalizeCount(count: number): number {
  if (!Number.isFinite(count) || count <= 0) {
    return 0;
  }
  return Math.floor(count);
}

/**
 * Formats a normalized count, capping at `maxCount` with a trailing "+" (e.g. `99+`).
 */
export function formatCount(count: number, maxCount?: number): string {
  const normalized = normalizeCount(count);
  if (
    maxCount !== undefined &&
    Number.isFinite(maxCount) &&
    maxCount > 0 &&
    normalized > Math.floor(maxCount)
  ) {
    return `${Math.floor(maxCount)}+`;
  }
  return String(normalized);
}

/**
 * Default title formatter: `(count) baseTitle` (or `(count)` if baseTitle is empty).
 */
export function defaultFormatTitle(
  _count: number,
  baseTitle: string,
  formattedCount: string,
): string {
  return baseTitle.length > 0 ? `(${formattedCount}) ${baseTitle}` : `(${formattedCount})`;
}

/**
 * Computes the document title for the given count and base title.
 * When the normalized count is 0, returns `baseTitle` unchanged.
 */
export function formatDocumentTitle(
  count: number,
  baseTitle: string,
  maxCount?: number,
  formatTitle?: FormatTitle,
): string {
  const normalized = normalizeCount(count);
  if (normalized === 0) {
    return baseTitle;
  }
  const formattedCount = formatCount(normalized, maxCount);
  const formatter = formatTitle ?? defaultFormatTitle;
  return formatter(normalized, baseTitle, formattedCount);
}

/**
 * Safely reads `document.title`, returning `""` when `document` is unavailable.
 */
export function readDocumentTitle(): string {
  if (!hasDocument()) {
    return "";
  }
  return document.title;
}

/**
 * Writes `document.title` only if it differs from the current value.
 * Returns `true` if a write occurred, `false` otherwise.
 */
export function writeDocumentTitle(title: string): boolean {
  if (!hasDocument()) {
    return false;
  }
  if (document.title === title) {
    return false;
  }
  document.title = title;
  return true;
}

interface TitleOwner {
  getComputedTitle: () => string;
}

const registeredOwners = new Set<TitleOwner>();
const activeStack: TitleOwner[] = [];
let sharedOriginalTitle: string | null = null;
let lastWrittenTitle: string | null = null;

/**
 * Returns the currently tracked original document title.
 */
export function getOriginalTitle(): string {
  return sharedOriginalTitle ?? "";
}

/**
 * Registers a title owner and returns the original document title captured
 * before any registered owner modified it.
 */
export function registerTitleOwner(owner: TitleOwner): string {
  if (registeredOwners.size === 0) {
    sharedOriginalTitle = readDocumentTitle();
    lastWrittenTitle = null;
  }
  registeredOwners.add(owner);
  return sharedOriginalTitle ?? "";
}

/**
 * Marks an owner as actively controlling the title (moves it to the top of the stack)
 * and writes its computed title to `document.title` if changed.
 */
export function claimTitle(owner: TitleOwner): string {
  const idx = activeStack.indexOf(owner);
  if (idx !== -1) {
    activeStack.splice(idx, 1);
  }
  activeStack.push(owner);
  const nextTitle = owner.getComputedTitle();
  writeDocumentTitle(nextTitle);
  lastWrittenTitle = nextTitle;
  return nextTitle;
}

/**
 * Updates `document.title` if this owner is currently the top active owner.
 */
export function syncTitle(owner: TitleOwner): string {
  const top = activeStack[activeStack.length - 1];
  const nextTitle = owner.getComputedTitle();
  if (top === owner) {
    writeDocumentTitle(nextTitle);
    lastWrittenTitle = nextTitle;
  }
  return nextTitle;
}

/**
 * Releases an owner's active claim on the title, delegating to the previous
 * active owner or restoring the original document title if none remain.
 * Returns `true` if an external title change was detected and preserved.
 */
export function releaseTitle(owner: TitleOwner): boolean {
  const idx = activeStack.indexOf(owner);
  if (idx === -1) {
    return false;
  }
  const wasTop = idx === activeStack.length - 1;
  activeStack.splice(idx, 1);
  if (!wasTop) {
    return false;
  }
  const nextOwner = activeStack[activeStack.length - 1];
  if (nextOwner) {
    const nextTitle = nextOwner.getComputedTitle();
    writeDocumentTitle(nextTitle);
    lastWrittenTitle = nextTitle;
    return false;
  }

  let preservedExternal = false;
  if (hasDocument()) {
    const currentTitle = readDocumentTitle();
    if (lastWrittenTitle !== null && currentTitle !== lastWrittenTitle) {
      // External code updated document.title while we owned it; do not clobber it.
      sharedOriginalTitle = currentTitle;
      preservedExternal = true;
    } else if (sharedOriginalTitle !== null) {
      writeDocumentTitle(sharedOriginalTitle);
    }
  }
  lastWrittenTitle = null;
  return preservedExternal;
}

/**
 * Unregisters an owner completely. Restores the original title if it was active
 * and no other active owners remain.
 */
export function unregisterTitleOwner(owner: TitleOwner): void {
  releaseTitle(owner);
  registeredOwners.delete(owner);
  if (registeredOwners.size === 0) {
    sharedOriginalTitle = null;
    lastWrittenTitle = null;
  }
}
