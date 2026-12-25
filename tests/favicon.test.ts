import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyFaviconBadge, findFaviconLink } from "../src/favicon.js";

function createFaviconLink(href: string, rel = "icon", type?: string): HTMLLinkElement {
  const link = document.createElement("link");
  link.setAttribute("rel", rel);
  link.setAttribute("href", href);
  if (type) {
    link.setAttribute("type", type);
  }
  document.head.appendChild(link);
  return link;
}

function createMockCanvasContext() {
  return {
    clearRect: vi.fn(),
    drawImage: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    measureText: vi.fn(() => ({ width: 20 })),
    fillText: vi.fn(),
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 0,
    font: "",
    textAlign: "",
    textBaseline: "",
  };
}

class MockImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  crossOrigin: string | null = null;
  private _src = "";

  get src() {
    return this._src;
  }

  set src(value: string) {
    this._src = value;
    if (value.includes("broken")) {
      this.onerror?.();
    } else {
      this.onload?.();
    }
  }
}

describe("favicon badges", () => {
  const originalCreateElement = document.createElement.bind(document);
  let mockCtx: ReturnType<typeof createMockCanvasContext>;
  let mockToDataURL: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    document.head.innerHTML = "";
    mockCtx = createMockCanvasContext();
    mockToDataURL = vi.fn(() => "data:image/png;base64,BADGE");

    vi.stubGlobal("Image", MockImage);
    vi.spyOn(document, "createElement").mockImplementation((tagName: string) => {
      if (tagName.toLowerCase() === "canvas") {
        return {
          width: 0,
          height: 0,
          getContext: vi.fn(() => mockCtx),
          toDataURL: mockToDataURL,
        } as unknown as HTMLElement;
      }
      return originalCreateElement(tagName);
    });
  });

  afterEach(() => {
    applyFaviconBadge({ type: "clear" });
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("finds icon and shortcut icon links", () => {
    expect(findFaviconLink()).toBeNull();
    const shortcut = createFaviconLink("/short.ico", "shortcut icon");
    expect(findFaviconLink()).toBe(shortcut);
    const primary = createFaviconLink("/favicon.png", "icon", "image/png");
    expect(findFaviconLink()).toBe(primary);
  });

  it("renders count badge with custom colors and restores original favicon", () => {
    const link = createFaviconLink("/favicon.svg", "icon", "image/svg+xml");

    const ok = applyFaviconBadge(
      { type: "count", count: 7 },
      { badgeColor: "#00ff00", textColor: "#000000" },
    );

    expect(ok).toBe(true);
    expect(mockCtx.drawImage).toHaveBeenCalledTimes(1);
    expect(mockCtx.fillText).toHaveBeenCalledWith("7", expect.any(Number), expect.any(Number));
    expect(link.getAttribute("href")).toBe("data:image/png;base64,BADGE");
    expect(link.getAttribute("type")).toBe("image/png");

    applyFaviconBadge({ type: "clear" });
    expect(link.getAttribute("href")).toBe("/favicon.svg");
    expect(link.getAttribute("type")).toBe("image/svg+xml");
  });

  it("renders dot badge and removes added type attribute on restore when originally absent", () => {
    const link = createFaviconLink("/app-icon.png");

    const ok = applyFaviconBadge({ type: "dot" }, { badgeColor: "#123456" });
    expect(ok).toBe(true);
    expect(mockCtx.arc).toHaveBeenCalledTimes(1);
    expect(link.getAttribute("href")).toBe("data:image/png;base64,BADGE");
    expect(link.getAttribute("type")).toBe("image/png");

    applyFaviconBadge({ type: "clear" });
    expect(link.getAttribute("href")).toBe("/app-icon.png");
    expect(link.hasAttribute("type")).toBe(false);
  });

  it("treats count <= 0 as clear", () => {
    const link = createFaviconLink("/icon.png", "icon", "image/png");
    applyFaviconBadge({ type: "count", count: 3 });
    expect(link.getAttribute("href")).toBe("data:image/png;base64,BADGE");

    applyFaviconBadge({ type: "count", count: 0 });
    expect(link.getAttribute("href")).toBe("/icon.png");
  });

  it("no-ops gracefully when favicon link is missing", () => {
    const ok = applyFaviconBadge({ type: "count", count: 2 });
    expect(ok).toBe(false);
    expect(mockCtx.drawImage).not.toHaveBeenCalled();
  });

  it("no-ops gracefully for unsupported favicon URLs", () => {
    const link = createFaviconLink("data:text/plain;base64,abc");
    const ok = applyFaviconBadge({ type: "dot" });
    expect(ok).toBe(false);
    expect(link.getAttribute("href")).toBe("data:text/plain;base64,abc");
  });

  it("supports custom favicon URL and keeps original on load error", () => {
    const link = createFaviconLink("/original.png", "icon", "image/png");
    const ok = applyFaviconBadge(
      { type: "dot" },
      { favicon: "/broken-icon.png" },
    );
    expect(ok).toBe(true);
    // onerror fired, so favicon must remain untouched
    expect(link.getAttribute("href")).toBe("/original.png");
    expect(link.getAttribute("type")).toBe("image/png");
  });

  it("no-ops gracefully when canvas 2d context is unavailable", () => {
    const link = createFaviconLink("/icon.png", "icon", "image/png");
    vi.spyOn(document, "createElement").mockImplementation((tagName: string) => {
      if (tagName.toLowerCase() === "canvas") {
        return {
          width: 0,
          height: 0,
          getContext: vi.fn(() => null),
          toDataURL: mockToDataURL,
        } as unknown as HTMLElement;
      }
      return originalCreateElement(tagName);
    });

    applyFaviconBadge({ type: "count", count: 5 });
    expect(link.getAttribute("href")).toBe("/icon.png");
  });

  it("no-ops gracefully when canvas toDataURL throws", () => {
    const link = createFaviconLink("/icon.png", "icon", "image/png");
    mockToDataURL.mockImplementation(() => {
      throw new Error("Tainted canvas");
    });

    applyFaviconBadge({ type: "count", count: 5 });
    expect(link.getAttribute("href")).toBe("/icon.png");
  });

  it("no-ops gracefully when canvas toDataURL throws SecurityError", () => {
    const link = createFaviconLink("/cors-icon.png", "icon", "image/png");
    mockToDataURL.mockImplementation(() => {
      throw new DOMException("The canvas has been tainted by cross-origin data.", "SecurityError");
    });

    applyFaviconBadge({ type: "count", count: 3 });
    expect(link.getAttribute("href")).toBe("/cors-icon.png");
    expect(link.getAttribute("type")).toBe("image/png");
  });

  it("clears pending Image onload/onerror handlers on clear and restores missing type attribute", () => {
    const instances: Array<{
      onload: (() => void) | null;
      onerror: (() => void) | null;
      src: string;
    }> = [];

    class AsyncMockImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      crossOrigin: string | null = null;
      src = "";
      constructor() {
        instances.push(this);
      }
    }

    vi.stubGlobal("Image", AsyncMockImage);
    const link = createFaviconLink("/no-type.png");
    expect(link.hasAttribute("type")).toBe(false);

    applyFaviconBadge({ type: "dot" });
    expect(instances).toHaveLength(1);
    const pending = instances[0]!;
    expect(pending.onload).not.toBeNull();
    expect(pending.onerror).not.toBeNull();

    // Clearing before image finishes loading cancels handlers
    applyFaviconBadge({ type: "clear" });
    expect(pending.onload).toBeNull();
    expect(pending.onerror).toBeNull();
    expect(link.getAttribute("href")).toBe("/no-type.png");
    expect(link.hasAttribute("type")).toBe(false);
  });

  it("captures fresh favicon href after clear if host app replaced it", () => {
    const link = createFaviconLink("/v1.png", "icon", "image/png");
    applyFaviconBadge({ type: "dot" });
    expect(link.getAttribute("href")).toBe("data:image/png;base64,BADGE");

    applyFaviconBadge({ type: "clear" });
    expect(link.getAttribute("href")).toBe("/v1.png");

    link.setAttribute("href", "/v2.png");
    applyFaviconBadge({ type: "dot" });
    expect(link.getAttribute("href")).toBe("data:image/png;base64,BADGE");

    applyFaviconBadge({ type: "clear" });
    expect(link.getAttribute("href")).toBe("/v2.png");
  });
});
