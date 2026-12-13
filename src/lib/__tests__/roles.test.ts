import { describe, expect, it } from "vitest";
import {
  accessLevelFor,
  hasAccess,
  isOwnerEmail,
  isRole,
  OWNER_EMAIL,
  roleChangeProblem,
} from "../roles";

const GOOGLE_ID = "0b7c4a52-3f1e-4d9a-9c2b-5e8f1a2b3c4d";

describe("isOwnerEmail", () => {
  it("matches only the owner, ignoring case and spaces", () => {
    expect(isOwnerEmail(OWNER_EMAIL)).toBe(true);
    expect(isOwnerEmail(" Minh.VD@Teko.vn ")).toBe(true);
  });

  it("rejects everyone else", () => {
    for (const email of [null, undefined, "", "minh.vd@teko.vn.evil.com", "x.minh.vd@teko.vn", "minh.vd@gmail.com"]) {
      expect(isOwnerEmail(email)).toBe(false);
    }
  });
});

describe("accessLevelFor", () => {
  it("makes the owner an owner whatever the stored role", () => {
    expect(accessLevelFor(OWNER_EMAIL, "USER")).toBe("owner");
    expect(accessLevelFor(OWNER_EMAIL, null)).toBe("owner");
  });

  it("follows the stored role for everyone else", () => {
    expect(accessLevelFor("a@teko.vn", "ADMIN")).toBe("admin");
    expect(accessLevelFor("a@teko.vn", "USER")).toBe("user");
    expect(accessLevelFor("a@teko.vn", null)).toBe("user");
  });
});

describe("hasAccess", () => {
  it("ranks owner above admin above user", () => {
    expect(hasAccess("owner", "owner")).toBe(true);
    expect(hasAccess("owner", "admin")).toBe(true);
    expect(hasAccess("admin", "admin")).toBe(true);
    expect(hasAccess("admin", "owner")).toBe(false);
    expect(hasAccess("user", "admin")).toBe(false);
    expect(hasAccess("user", "user")).toBe(true);
  });

  it("never grants anything when signed out", () => {
    expect(hasAccess(null, "user")).toBe(false);
    expect(hasAccess(undefined, "user")).toBe(false);
  });
});

describe("isRole", () => {
  it("accepts only the two stored roles", () => {
    expect(isRole("ADMIN")).toBe(true);
    expect(isRole("USER")).toBe(true);
    for (const bad of ["admin", "OWNER", "", null, 1, {}]) expect(isRole(bad)).toBe(false);
  });
});

describe("roleChangeProblem", () => {
  const account = { id: GOOGLE_ID, email: "a@teko.vn" };

  it("allows promoting and demoting a Google account", () => {
    expect(roleChangeProblem(account, "ADMIN")).toBeNull();
    expect(roleChangeProblem(account, "USER")).toBeNull();
  });

  it("refuses unknown roles", () => {
    expect(roleChangeProblem(account, "OWNER")).not.toBeNull();
    expect(roleChangeProblem(account, undefined)).not.toBeNull();
  });

  it("refuses guest profiles and missing accounts", () => {
    expect(roleChangeProblem(null, "ADMIN")).not.toBeNull();
    expect(roleChangeProblem({ id: "tuan.nv", email: null }, "ADMIN")).not.toBeNull();
    expect(roleChangeProblem({ id: GOOGLE_ID, email: null }, "ADMIN")).not.toBeNull();
  });

  it("never changes the owner", () => {
    expect(roleChangeProblem({ id: GOOGLE_ID, email: OWNER_EMAIL }, "USER")).not.toBeNull();
    expect(roleChangeProblem({ id: GOOGLE_ID, email: OWNER_EMAIL }, "ADMIN")).not.toBeNull();
  });
});
