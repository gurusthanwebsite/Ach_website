import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const categories = await prisma.interestCategory.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        displayName: true,
        description: true,
        sortOrder: true,
      },
    });

    return NextResponse.json({
      success: true,
      categories,
    });
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[INTERESTS-GET-ERROR]", error);
    return NextResponse.json(
      { success: false, error: "Failed to load interest categories" },
      { status: 500 }
    );
  }
}
