// Server only: which profile an order is booked on (POST /api/orders/create-order).
import { prisma } from "@/lib/prisma";
import { Prisma, type User } from "@/generated/prisma";

export type ProfileResult =
  | { user: User }
  | { message: string; status: number };

export async function findPickedProfile(userId: string): Promise<ProfileResult> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  return user
    ? { user }
    : { message: "Không tìm thấy người dùng", status: 400 };
}

const nameTaken = (name: string): ProfileResult => ({
  message: `Tên “${name}” đã có trong danh sách. Hãy chọn tên đó trong danh sách, hoặc nhập một tên khác.`,
  status: 409,
});

/**
 * A new guest profile for a typed name (its shortName and id are the name).
 * A name that any profile already uses, as its name or its shortName, is
 * refused rather than booked on or renamed: picking from the list is the only
 * way to order for an existing profile.
 */
export async function findOrCreateGuest(
  name: string,
  legacyShortName: string | undefined,
): Promise<ProfileResult> {
  // Forms loaded before `userId` existed send a picked profile as its exact
  // name and shortName; keep booking those on that profile, without renaming it
  if (legacyShortName !== undefined) {
    const legacy = await prisma.user.findUnique({
      where: { shortName: legacyShortName },
    });
    if (legacy && legacy.name.trim() === name) return { user: legacy };
  }

  const taken = await prisma.user.findFirst({
    where: {
      OR: [
        { id: name },
        { shortName: { equals: name, mode: "insensitive" } },
        { name: { equals: name, mode: "insensitive" } },
      ],
    },
    select: { id: true },
  });
  if (taken) return nameTaken(name);

  try {
    const user = await prisma.user.create({
      data: { id: name, shortName: name, name },
    });
    return { user };
  } catch (err) {
    // Someone took the name between the check and the insert
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return nameTaken(name);
    }
    throw err;
  }
}
