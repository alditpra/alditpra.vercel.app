import { describe, expect, it } from "vitest";
import {
  getNextPalette,
  hasEntityDialogMarker,
  migratePalette,
  withoutEntityDialogMarker
} from "../src/lib/state/app.svelte";

describe("application state helpers", () => {
  it("migrates legacy palettes and rejects unknown values", () => {
    expect(migratePalette("dark")).toBe("lime");
    expect(migratePalette("light")).toBe("cyan");
    expect(migratePalette("violet")).toBe("violet");
    expect(migratePalette("unknown")).toBe("lime");
    expect(migratePalette(null)).toBe("lime");
  });

  it("cycles through four dark palettes", () => {
    expect(getNextPalette("lime")).toBe("cyan");
    expect(getNextPalette("cyan")).toBe("violet");
    expect(getNextPalette("violet")).toBe("coral");
    expect(getNextPalette("coral")).toBe("lime");
  });

  it("recognizes and clears only the matching entity-dialog marker", () => {
    const state: App.PageState = {
      orbitEntityDialog: { type: "prompt", id: "prompt-004" }
    };

    expect(hasEntityDialogMarker(state, {
      type: "prompt",
      id: "prompt-004"
    })).toBe(true);
    expect(hasEntityDialogMarker(state, {
      type: "prompt",
      id: "prompt-001"
    })).toBe(false);
    expect(withoutEntityDialogMarker(state)).toEqual({});
    expect(state.orbitEntityDialog).toEqual({
      type: "prompt",
      id: "prompt-004"
    });
  });
});
