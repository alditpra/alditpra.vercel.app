import { describe, expect, it } from "vitest";
import { getRelativePointerPosition } from "../src/lib/actions/spotlight";
import { getTooltipPosition, togglePinnedModel } from "../src/lib/actions/model-tooltip";

describe("model tooltip geometry", () => {
  it("pins and unpins one model", () => {
    expect(togglePinnedModel(null, "gpt")).toBe("gpt");
    expect(togglePinnedModel("gpt", "gpt")).toBeNull();
    expect(togglePinnedModel("gpt", "claude")).toBe("claude");
  });

  it("keeps the tooltip inside the viewport and moves below when needed", () => {
    expect(getTooltipPosition(
      { left: 4, top: 10, right: 44, bottom: 50, width: 40, height: 40 },
      { width: 180, height: 100 },
      { left: 0, top: 0, width: 320, height: 640 }
    )).toEqual({ left: 12, top: 62 });

    expect(getTooltipPosition(
      { left: 270, top: 300, right: 310, bottom: 340, width: 40, height: 40 },
      { width: 180, height: 100 },
      { left: 0, top: 0, width: 320, height: 640 }
    ).left).toBe(128);
  });
});

it("clamps spotlight coordinates to the active surface", () => {
  const bounds = { left: 100, top: 50, width: 200, height: 80 };
  expect(getRelativePointerPosition(50, 200, bounds)).toEqual({ x: 0, y: 80 });
  expect(getRelativePointerPosition(175, 75, bounds)).toEqual({ x: 75, y: 25 });
});
