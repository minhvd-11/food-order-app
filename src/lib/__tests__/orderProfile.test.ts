import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma";

const user = vi.hoisted(() => ({
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: { user } }));

import { findOrCreateGuest, findPickedProfile } from "@/lib/prisma/orderProfile";

const hung = { id: "uuid-hung", name: "Hùng", shortName: "hung.nv" };

beforeEach(() => {
  vi.resetAllMocks();
});

describe("findPickedProfile", () => {
  it("books on the picked profile, unchanged", async () => {
    user.findUnique.mockResolvedValue(hung);
    expect(await findPickedProfile("uuid-hung")).toEqual({ user: hung });
  });

  it("refuses an unknown id", async () => {
    user.findUnique.mockResolvedValue(null);
    expect(await findPickedProfile("nope")).toMatchObject({ status: 400 });
  });
});

describe("findOrCreateGuest", () => {
  it("creates a guest when no profile uses the name", async () => {
    user.findFirst.mockResolvedValue(null);
    user.create.mockImplementation(({ data }) => Promise.resolve(data));

    expect(await findOrCreateGuest("Lan", undefined)).toEqual({
      user: { id: "Lan", shortName: "Lan", name: "Lan" },
    });
  });

  it("refuses a name or shortName in use, and never renames or updates", async () => {
    user.findFirst.mockResolvedValue({ id: "uuid-hung" });

    const result = await findOrCreateGuest("HUNG.NV", undefined);

    expect(result).toMatchObject({ status: 409 });
    expect(user.create).not.toHaveBeenCalled();
    const where = user.findFirst.mock.calls[0][0].where;
    expect(where.OR).toContainEqual({ shortName: { equals: "HUNG.NV", mode: "insensitive" } });
    expect(where.OR).toContainEqual({ name: { equals: "HUNG.NV", mode: "insensitive" } });
  });

  it("refuses when another request took the name first", async () => {
    user.findFirst.mockResolvedValue(null);
    user.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique constraint", {
        code: "P2002",
        clientVersion: "test",
      }),
    );
    expect(await findOrCreateGuest("Lan", undefined)).toMatchObject({ status: 409 });
  });

  it("keeps booking an old form's pick on that profile", async () => {
    user.findUnique.mockResolvedValue(hung);
    expect(await findOrCreateGuest("Hùng", "hung.nv")).toEqual({ user: hung });
    expect(user.create).not.toHaveBeenCalled();
  });

  it("does not let an old-form payload rename a profile", async () => {
    user.findUnique.mockResolvedValue(hung);
    user.findFirst.mockResolvedValue({ id: "uuid-hung" });

    expect(await findOrCreateGuest("Tên giả", "hung.nv")).toMatchObject({ status: 409 });
    expect(user.create).not.toHaveBeenCalled();
  });
});
