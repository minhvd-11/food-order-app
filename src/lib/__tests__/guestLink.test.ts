import { describe, expect, it } from "vitest";
import {
  emailLocalPart,
  findSameDayConflicts,
  isGuestRow,
  isLinkTarget,
  linkProblem,
  pickShortName,
  reclaimedShortName,
  suggestLinks,
  type LinkCandidate,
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

describe("shortNames of Google accounts", () => {
  it("takes the email's local part, lowercased", () => {
    expect(emailLocalPart("Thu.HTM@teko.vn")).toBe("thu.htm");
  });

  it("uses the local part when it is free", () => {
    expect(pickShortName("thu.htm", ["thu.htmx", "an.nv"])).toBe("thu.htm");
  });

  it("adds the first free suffix when a guest or account holds it", () => {
    expect(pickShortName("thu.htm", ["Thu.htm"])).toBe("thu.htm-2");
    expect(pickShortName("thu.htm", ["thu.htm", "thu.htm-2", "thu.htm-4"])).toBe(
      "thu.htm-3",
    );
  });

  it("gives the plain shortName back when its guest is linked", () => {
    const account = { shortName: "thu.htm-2", email: "thu.htm@teko.vn" };
    expect(reclaimedShortName({ shortName: "thu.htm", email: null }, account)).toBe(
      "thu.htm",
    );
    expect(reclaimedShortName({ shortName: "Thu.HTM", email: null }, account)).toBe(
      "thu.htm",
    );
  });

  it("leaves the shortName alone otherwise", () => {
    const account = { shortName: "thu.htm-2", email: "thu.htm@teko.vn" };
    expect(reclaimedShortName({ shortName: "Thu", email: null }, account)).toBeNull();
    expect(
      reclaimedShortName(
        { shortName: "an.nv", email: null },
        { shortName: "an.nv", email: "an.nv@teko.vn" },
      ),
    ).toBeNull();
  });
});

describe("suggestLinks", () => {
  const candidate = (over: Partial<LinkCandidate>): LinkCandidate => ({
    id: "x",
    email: null,
    name: "",
    shortName: "",
    orders: 0,
    firstOrder: null,
    lastOrder: null,
    ...over,
  });
  const thuGuest = candidate({ id: "thu.htm", name: "Thu", shortName: "thu.htm" });
  const lanGuest = candidate({ id: "Lan", name: "Nguyễn Lan", shortName: "Lan" });
  const otherGuest = candidate({ id: "Khách", name: "Khách", shortName: "Khách" });
  const thu = candidate({
    id: google.id,
    email: "thu.htm@teko.vn",
    name: "Hoàng Thu",
    shortName: "thu.htm-2",
  });
  const lan = candidate({
    id: "1b6f9c1e-3a2d-4c5b-9e8f-1a2b3c4d5e6f",
    email: "lan.nt@teko.vn",
    name: "nguyễn lan ",
    shortName: "lan.nt",
  });

  it("pairs guests with accounts by email local part, then by name", () => {
    expect(suggestLinks([thuGuest, lanGuest, otherGuest], [thu, lan])).toEqual([
      { guestId: "thu.htm", targetId: google.id, reason: "shortName" },
      { guestId: "Lan", targetId: lan.id, reason: "name" },
    ]);
  });
});
