import { describe, expect, it } from "vitest";
import { safeNextPath } from "../safeNext";

describe("safeNextPath", () => {
  it("keeps paths on this site", () => {
    expect(safeNextPath("/recap/2026")).toBe("/recap/2026");
    expect(safeNextPath("/orders?groupBy=user")).toBe("/orders?groupBy=user");
  });

  it("falls back to the home page for anything else", () => {
    for (const bad of [
      null,
      undefined,
      "",
      "recap",
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
    ]) {
      expect(safeNextPath(bad)).toBe("/");
    }
  });
});
