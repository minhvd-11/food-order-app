import { describe, expect, it } from "vitest";
import {
  findSameDayConflicts,
  isGuestRow,
  isLinkTarget,
  linkProblem,
} from "../guestLink";

const google = { id: "0b6f9c1e-3a2d-4c5b-9e8f-1a2b3c4d5e6f", email: "an.nv@teko.vn" };
const guest = { id: "Hùng", email: null };
const legacy = { id: "cmlegacy123", email: "legacy@teko.vn" };

const day = (key: string) => new Date(`${key}T00:00:00Z`);

describe("guest and target detection", () => {
  it("tells guests from Google accounts", () => {
    expect(isGuestRow(guest)).toBe(true);
    expect(isLinkTarget(guest)).toBe(false);
    expect(isGuestRow(google)).toBe(false);
    expect(isLinkTarget(google)).toBe(true);
  });

  it("treats a non-UUID row with an email as neither", () => {
    expect(isGuestRow(legacy)).toBe(false);
    expect(isLinkTarget(legacy)).toBe(false);
  });

  it("does not take a UUID without email as a target", () => {
    expect(isLinkTarget({ id: google.id, email: null })).toBe(false);
  });
});

describe("linkProblem", () => {
  it("allows a guest to be linked to a Google account", () => {
    expect(linkProblem(guest, google)).toBeNull();
  });

  it("rejects anything else", () => {
    expect(linkProblem(null, google)).not.toBeNull();
    expect(linkProblem(guest, null)).not.toBeNull();
    expect(linkProblem(google, google)).not.toBeNull();
    expect(linkProblem(guest, guest)).not.toBeNull();
    expect(linkProblem(legacy, google)).not.toBeNull();
    expect(linkProblem(guest, legacy)).not.toBeNull();
  });
});

describe("findSameDayConflicts", () => {
  it("lists the days both profiles ordered, sorted and once each", () => {
    expect(
      findSameDayConflicts(
        [day("2026-03-05"), day("2026-03-02"), day("2026-03-05"), day("2026-04-01")],
        [day("2026-03-02"), day("2026-03-05"), day("2026-03-06")],
      ),
    ).toEqual(["2026-03-02", "2026-03-05"]);
  });

  it("is empty when the histories don't overlap", () => {
    expect(findSameDayConflicts([day("2026-03-02")], [day("2026-03-03")])).toEqual([]);
  });
});
