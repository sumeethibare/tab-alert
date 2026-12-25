import { formatCount, hasDocument, normalizeCount } from "./title.js";
import type { BadgeState, FaviconBadgeOptions } from "./types.js";

const DEFAULT_BADGE_COLOR = "#ef4444";
const DEFAULT_TEXT_COLOR = "#ffffff";
const DEFAULT_SIZE = 64;
const DEFAULT_MAX_COUNT = 99;

interface OriginalFavicon {
  element: HTMLLinkElement;
  href: string | null;
  type: string | null;
}

interface FaviconOwner {
  apply: () => boolean;
}

let originalFavicon: OriginalFavicon | null = null;
const registeredOwners = new Set<FaviconOwner>();
const activeStack: FaviconOwner[] = [];
let renderSeq = 0;
let activeImage: HTMLImageElement | null = null;

function cancelPendingImage(): void {
  if (activeImage) {
    activeImage.onload = null;
    activeImage.onerror = null;
    activeImage = null;
  }
}

/**
 * Finds the active favicon `<link>` element, if present in the document.
 */
export function findFaviconLink(): HTMLLinkElement | null {
  if (!hasDocument()) {
    return null;
  }
  const links = document.querySelectorAll("link[rel]");
  let fallback: HTMLLinkElement | null = null;

  for (let i = 0; i < links.length; i += 1) {
    const link = links[i];
    if (!link) continue;
    const rel = link.getAttribute("rel")?.toLowerCase() ?? "";
    const tokens = rel.split(/\s+/);
    if (!tokens.includes("icon")) {
      continue;
    }
    const candidate = link as HTMLLinkElement;
    if (tokens.length === 1 && tokens[0] === "icon") {
      return candidate;
    }
    if (!fallback) {
      fallback = candidate;
    }
  }

  return fallback;
}

function captureOriginalFavicon(): OriginalFavicon | null {
  if (originalFavicon && originalFavicon.element.isConnected) {
    return originalFavicon;
  }
  const element = findFaviconLink();
  if (!element) {
    originalFavicon = null;
    return null;
  }
  originalFavicon = {
    element,
    href: element.getAttribute("href"),
    type: element.getAttribute("type"),
  };
  return originalFavicon;
}

function restoreOriginalFavicon(): void {
  renderSeq += 1;
  cancelPendingImage();
  if (!originalFavicon) {
    return;
  }
  const { element, href, type } = originalFavicon;
  if (element.isConnected) {
    if (href === null) {
      element.removeAttribute("href");
    } else {
      element.setAttribute("href", href);
    }
    if (type === null) {
      element.removeAttribute("type");
    } else {
      element.setAttribute("type", type);
    }
  }
  if (activeStack.length === 0) {
    originalFavicon = null;
  }
}

function isSupportedFaviconUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.length === 0) {
    return false;
  }
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("data:")) {
    return lower.startsWith("data:image/");
  }
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("mailto:") ||
    lower.startsWith("vbscript:")
  ) {
    return false;
  }
  return true;
}

function isCrossOriginUrl(url: string): boolean {
  if (typeof window === "undefined" || !window.location) {
    return false;
  }
  const trimmed = url.trim().toLowerCase();
  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) {
    return false;
  }
  try {
    const resolved = new URL(url, window.location.href);
    return resolved.origin !== window.location.origin;
  } catch {
    return false;
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function renderBadgeToCanvas(
  img: HTMLImageElement,
  state: Exclude<BadgeState, { type: "clear" }>,
  options: FaviconBadgeOptions,
): string | null {
  if (!hasDocument()) {
    return null;
  }

  let canvas: HTMLCanvasElement;
  try {
    canvas = document.createElement("canvas");
  } catch {
    return null;
  }

  const size = options.size && Number.isFinite(options.size) && options.size > 0
    ? Math.floor(options.size)
    : DEFAULT_SIZE;
  canvas.width = size;
  canvas.height = size;

  let ctx: CanvasRenderingContext2D | null;
  try {
    ctx = canvas.getContext("2d");
  } catch {
    return null;
  }

  if (!ctx) {
    return null;
  }

  try {
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);

    const badgeColor = options.badgeColor ?? DEFAULT_BADGE_COLOR;
    const textColor = options.textColor ?? DEFAULT_TEXT_COLOR;

    if (state.type === "dot") {
      const radius = size * 0.22;
      const cx = size - radius - size * 0.04;
      const cy = radius + size * 0.04;

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = badgeColor;
      ctx.fill();
      ctx.lineWidth = Math.max(1, size * 0.04);
      ctx.strokeStyle = textColor;
      ctx.stroke();
    } else {
      const label = formatCount(state.count, options.maxCount ?? DEFAULT_MAX_COUNT);
      const badgeHeight = size * 0.56;
      const fontSize = Math.round(size * (label.length >= 3 ? 0.34 : 0.4));
      ctx.font = `bold ${fontSize}px sans-serif`;

      const textMetrics = ctx.measureText(label);
      const textWidth = textMetrics?.width ?? fontSize * label.length * 0.6;
      const paddingX = size * 0.14;
      const badgeWidth = Math.min(size, Math.max(badgeHeight, textWidth + paddingX * 2));
      const x = size - badgeWidth;
      const y = 0;

      drawRoundedRect(ctx, x, y, badgeWidth, badgeHeight, badgeHeight / 2);
      ctx.fillStyle = badgeColor;
      ctx.fill();

      ctx.fillStyle = textColor;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, x + badgeWidth / 2, y + badgeHeight / 2 + size * 0.02);
    }

    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

/**
 * Renders a favicon badge onto the document's favicon link.
 * Gracefully no-ops and returns `false` when the DOM, favicon, canvas, or image API is unavailable or fails.
 */
export function applyFaviconBadge(
  state: BadgeState,
  options: FaviconBadgeOptions = {},
): boolean {
  if (!hasDocument()) {
    return false;
  }

  if (state.type === "clear") {
    restoreOriginalFavicon();
    return true;
  }

  if (state.type === "count" && normalizeCount(state.count) === 0) {
    restoreOriginalFavicon();
    return true;
  }

  const captured = captureOriginalFavicon();
  if (!captured) {
    return false;
  }

  const sourceHref = options.favicon ?? captured.href;
  if (!sourceHref || !isSupportedFaviconUrl(sourceHref)) {
    return false;
  }

  if (typeof Image === "undefined") {
    return false;
  }

  const currentSeq = ++renderSeq;
  cancelPendingImage();
  let img: HTMLImageElement;
  try {
    img = new Image();
  } catch {
    return false;
  }

  activeImage = img;

  if (isCrossOriginUrl(sourceHref)) {
    img.crossOrigin = "anonymous";
  }

  img.onload = () => {
    img.onload = null;
    img.onerror = null;
    if (activeImage === img) {
      activeImage = null;
    }
    if (currentSeq !== renderSeq) {
      return;
    }
    const dataUrl = renderBadgeToCanvas(img, state, options);
    if (!dataUrl || currentSeq !== renderSeq) {
      return;
    }
    captured.element.setAttribute("type", "image/png");
    captured.element.setAttribute("href", dataUrl);
  };

  img.onerror = () => {
    img.onload = null;
    img.onerror = null;
    if (activeImage === img) {
      activeImage = null;
    }
    // Gracefully keep the original favicon when the image fails to load or format is unsupported.
  };

  try {
    img.src = sourceHref;
  } catch {
    cancelPendingImage();
    return false;
  }

  return true;
}

export function registerFaviconOwner(owner: FaviconOwner): void {
  registeredOwners.add(owner);
}

export function claimFavicon(owner: FaviconOwner): boolean {
  const idx = activeStack.indexOf(owner);
  if (idx !== -1) {
    activeStack.splice(idx, 1);
  }
  activeStack.push(owner);
  return owner.apply();
}

export function releaseFavicon(owner: FaviconOwner): void {
  const idx = activeStack.indexOf(owner);
  if (idx === -1) {
    return;
  }
  const wasTop = idx === activeStack.length - 1;
  activeStack.splice(idx, 1);
  if (!wasTop) {
    return;
  }
  const nextOwner = activeStack[activeStack.length - 1];
  if (nextOwner) {
    nextOwner.apply();
  } else {
    restoreOriginalFavicon();
  }
}

export function unregisterFaviconOwner(owner: FaviconOwner): void {
  releaseFavicon(owner);
  registeredOwners.delete(owner);
  if (registeredOwners.size === 0) {
    originalFavicon = null;
  }
}
