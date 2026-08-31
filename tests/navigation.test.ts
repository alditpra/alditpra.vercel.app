import { describe, expect, it } from "vitest";
import {
  getHashTargetId,
  getMobileScrollSpyRootMargin,
  isBeforeFirstTrackedSection,
  resolveDocumentEdgeSection,
  resolveMarkerSection
} from "../src/lib/actions/scroll-spy";

describe("mobile navigation", () => {
  it("uses the forty-percent marker and document edges", () => {
    expect(getMobileScrollSpyRootMargin(1000)).toBe("-400px 0px -599px 0px");
    expect(isBeforeFirstTrackedSection(0, 800, 900)).toBe(true);
    expect(isBeforeFirstTrackedSection(600, 800, 900)).toBe(false);
    expect(resolveDocumentEdgeSection(0, 800, 3000, "awal", "akhir")).toBe("awal");
    expect(resolveDocumentEdgeSection(2200, 800, 3000, "awal", "akhir")).toBe("akhir");
    expect(resolveDocumentEdgeSection(900, 800, 3000, "awal", "akhir")).toBeNull();
  });

  it("selects the last section above the marker", () => {
    const sections = [
      { id: "context", top: 800 },
      { id: "prompt", top: 1600 },
      { id: "saved", top: 2400 }
    ];
    expect(resolveMarkerSection(400, sections)).toBeNull();
    expect(resolveMarkerSection(1800, sections)).toBe("prompt");
  });

  it("only restores valid decoded hashes", () => {
    expect(getHashTargetId("#model-podium")).toBe("model-podium");
    expect(getHashTargetId("#prompt%2Dlab")).toBe("prompt-lab");
    expect(getHashTargetId("#")).toBeNull();
    expect(getHashTargetId("#%E0%A4%A")).toBeNull();
  });
});
