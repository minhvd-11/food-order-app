import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "@supabase/supabase-js";
import { Prisma } from "@/generated/prisma";

const user = vi.hoisted(() => ({
  findUnique: vi.fn(),
  findMany: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: { user } }));

import { syncUserWithPrisma } from "@/lib/prisma/syncUser";

const account = {
  id: "0b6f9c1e-3a2d-4c5b-9e8f-1a2b3c4d5e6f",
  email: "thu.htm@teko.vn",
  user_metadata: { full_name: "Hoàng Thu", avatar_url: "https://lh3.googleusercontent.com/a" },
} as unknown as User;

const uniqueViolation = () =>
  new Prisma.PrismaClientKnownRequestError("Unique constraint", {
    code: "P2002",
    clientVersion: "test",
  });

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});

describe("syncUserWithPrisma", () => {
  it("refreshes email and avatar of an existing profile, never its name", async () => {
    user.findUnique.mockResolvedValueOnce({ id: account.id });

    await syncUserWithPrisma(account);

    expect(user.update).toHaveBeenCalledWith({
      where: { id: account.id },
      data: { email: "thu.htm@teko.vn", avatarUrl: "https://lh3.googleusercontent.com/a" },
    });
    expect(user.create).not.toHaveBeenCalled();
  });

  it("creates a profile with the email's local part", async () => {
    user.findUnique.mockResolvedValue(null);
    user.findMany.mockResolvedValue([]);

    await syncUserWithPrisma(account);

    expect(user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ id: account.id, name: "Hoàng Thu", shortName: "thu.htm" }),
    });
  });

  it("still creates a profile when a guest holds that shortName", async () => {
    user.findUnique.mockResolvedValue(null);
    user.findMany.mockResolvedValue([{ shortName: "thu.htm" }]);

    await syncUserWithPrisma(account);

    expect(user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ shortName: "thu.htm-2" }),
    });
  });

  it("picks again when another sign-in takes the shortName meanwhile", async () => {
    user.findUnique.mockResolvedValue(null);
    user.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ shortName: "thu.htm" }]);
    user.create.mockRejectedValueOnce(uniqueViolation()).mockResolvedValueOnce({});

    await syncUserWithPrisma(account);

    expect(user.create).toHaveBeenCalledTimes(2);
    expect(user.create.mock.calls[1][0].data.shortName).toBe("thu.htm-2");
  });

  it("stops when a second sign-in of the same account made the profile", async () => {
    user.findUnique
      .mockResolvedValueOnce(null) // by id
      .mockResolvedValueOnce(null) // by email
      .mockResolvedValueOnce({ id: account.id }); // by id, after the conflict
    user.findMany.mockResolvedValue([]);
    user.create.mockRejectedValueOnce(uniqueViolation());

    await syncUserWithPrisma(account);

    expect(user.create).toHaveBeenCalledTimes(1);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("does not create a second profile for an email that already has one", async () => {
    user.findUnique
      .mockResolvedValueOnce(null) // by id
      .mockResolvedValueOnce({ id: "old-id" }); // by email

    await syncUserWithPrisma(account);

    expect(user.create).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });
});
