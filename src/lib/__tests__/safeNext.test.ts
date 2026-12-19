import { describe, expect, it } from "vitest";
import { safeNextPath } from "../safeNext";

describe("safeNextPath", () => {
  it("keeps paths on this site", () => {
    expect(safeNextPath("/recap/2026")).toBe("/recap/2026");
    expect(safeNextPath("/orders?groupBy=user")).toBe("/orders?groupBy=user");
    expect(safeNextPath("/recap/2026#closing")).toBe("/recap/2026#closing");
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
      "/\t/evil.example",
      "/\n/evil.example",
      "/\r\n//evil.example",
      "\t//evil.example",
      "/.//evil.example",
      "/%2e//evil.example",
      "/a/..//evil.example",
      "/./\\evil.example",
      "/.//evil.example?x=1#y",
    ]) {
      expect(safeNextPath(bad)).toBe("/");
    }
  });
});
