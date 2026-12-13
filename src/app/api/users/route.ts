import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

// Public: the order form's name picker loads this before anyone signs in, so
// it must not include emails or roles.
export async function GET() {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      shortName: true,
      avatarUrl: true,
      createdAt: true,
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json(users);
}
