import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  claimTitle,
  defaultFormatTitle,
  formatCount,
  formatDocumentTitle,
  normalizeCount,
  registerTitleOwner,
  releaseTitle,
  unregisterTitleOwner,
  writeDocumentTitle,
} from "../src/title.js";

describe("title utilities", () => {
  beforeEach(() => {
    document.title = "Dashboard";
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("normalizes empty, zero, negative, float, and non-finite counts", () => {
    expect(normalizeCount(0)).toBe(0);
    expect(normalizeCount(-1)).toBe(0);
    expect(normalizeCount(-999)).toBe(0);
    expect(normalizeCount(Number.NaN)).toBe(0);
    expect(normalizeCount(Number.POSITIVE_INFINITY)).toBe(0);
    expect(normalizeCount(Number.NEGATIVE_INFINITY)).toBe(0);
    expect(normalizeCount(3.9)).toBe(3);
    expect(normalizeCount(42)).toBe(42);
  });

  it("formats counts and respects maxCount", () => {
    expect(formatCount(0, 99)).toBe("0");
    expect(formatCount(5, 99)).toBe("5");
    expect(formatCount(99, 99)).toBe("99");
    expect(formatCount(100, 99)).toBe("99+");
    expect(formatCount(1500, 999)).toBe("999+");
    expect(formatCount(150)).toBe("150");
  });

  it("formats document titles with default and custom formatters", () => {
    expect(defaultFormatTitle(3, "Dashboard", "3")).toBe("(3) Dashboard");
    expect(defaultFormatTitle(3, "", "3")).toBe("(3)");
    expect(formatDocumentTitle(0, "Dashboard", 99)).toBe("Dashboard");
    expect(formatDocumentTitle(-4, "Dashboard", 99)).toBe("Dashboard");
    expect(formatDocumentTitle(120, "Inbox", 99)).toBe("(99+) Inbox");
    expect(
      formatDocumentTitle(
        120,
        "Inbox",
        99,
        (_count, base, formatted) => `${base} [${formatted}]`,
      ),
    ).toBe("Inbox [99+]");
  });

  it("avoids redundant document.title writes when value is unchanged", () => {
    const ownDescriptor = Object.getOwnPropertyDescriptor(document, "title");
    let writeCount = 0;
    let backing = "Dashboard";

    Object.defineProperty(document, "title", {
      configurable: true,
      get: () => backing,
      set: (val: string) => {
        writeCount += 1;
        backing = val;
      },
    });

    try {
      expect(writeDocumentTitle("Dashboard")).toBe(false);
      expect(writeCount).toBe(0);

      expect(writeDocumentTitle("(3) Dashboard")).toBe(true);
      expect(writeCount).toBe(1);

      expect(writeDocumentTitle("(3) Dashboard")).toBe(false);
      expect(writeCount).toBe(1);
    } finally {
      if (ownDescriptor) {
        Object.defineProperty(document, "title", ownDescriptor);
      } else {
        Reflect.deleteProperty(document, "title");
      }
    }
  });

  it("coordinates multiple title owners and restores original title", () => {
    const ownerA = { getComputedTitle: () => "(2) Dashboard" };
    const ownerB = { getComputedTitle: () => "(5) Dashboard" };

    expect(registerTitleOwner(ownerA)).toBe("Dashboard");
    expect(registerTitleOwner(ownerB)).toBe("Dashboard");

    claimTitle(ownerA);
    expect(document.title).toBe("(2) Dashboard");

    claimTitle(ownerB);
    expect(document.title).toBe("(5) Dashboard");

    releaseTitle(ownerB);
    expect(document.title).toBe("(2) Dashboard");

    unregisterTitleOwner(ownerB);
    unregisterTitleOwner(ownerA);
    expect(document.title).toBe("Dashboard");
  });
});
