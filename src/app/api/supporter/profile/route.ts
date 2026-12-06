import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { sanitizeBigInt } from "@/lib/bigint";

export async function GET() {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      );
    }

    // Retrieve all active supporter profiles linked to this user account
    const accesses = await prisma.accountSupporterAccess.findMany({
      where: {
        userAccountId: session.userId,
        isActive: true,
      },
      include: {
        supporter: {
          include: {
            interests: {
              where: { status: "ACTIVE" },
              include: { category: true },
            },
            consents: {
              orderBy: { recordedAt: "desc" },
            },
          },
        },
      },
      orderBy: { grantedAt: "asc" },
    });

    if (!accesses || accesses.length === 0) {
      return NextResponse.json({
        success: true,
        hasProfile: false,
        supporter: null,
        linkedProfiles: [],
      });
    }

    // Primary owner profile is default
    const primaryAccess = accesses.find((a) => a.accessType === "PRIMARY_OWNER") || accesses[0];
    const otherAccesses = accesses.filter((a) => a.id !== primaryAccess.id);

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        hasProfile: true,
        supporter: primaryAccess.supporter,
        accessType: primaryAccess.accessType,
        linkedProfiles: otherAccesses.map((a) => ({
          accessType: a.accessType,
          supporter: a.supporter,
        })),
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[SUPPORTER-PROFILE-GET-ERROR]", error);
    return NextResponse.json(
      { success: false, error: "Failed to load supporter profile" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { supporterId, firstName, lastName, displayName, contactEmail, city, stateProvince, country, postalCode, preferredLanguage, interests } = body;

    // Verify user has active access to this supporter profile
    const access = await prisma.accountSupporterAccess.findFirst({
      where: {
        userAccountId: session.userId,
        supporterId: supporterId,
        isActive: true,
      },
    });

    if (!access) {
      return NextResponse.json(
        { success: false, error: "Profile not found or access denied" },
        { status: 403 }
      );
    }

    const trimmedFirstName = firstName?.trim();
    const trimmedLastName = lastName !== undefined ? (lastName?.trim() || null) : undefined;
    const computedDisplayName = displayName?.trim() || (trimmedFirstName ? (trimmedLastName ? `${trimmedFirstName} ${trimmedLastName}` : trimmedFirstName) : undefined);

    const ipAddress = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "127.0.0.1";

    const updated = await prisma.$transaction(async (tx) => {
      // 1. Update basic profile fields
      const supporter = await tx.supporter.update({
        where: { id: supporterId },
        data: {
          ...(trimmedFirstName && { firstName: trimmedFirstName }),
          ...(trimmedLastName !== undefined && { lastName: trimmedLastName }),
          ...(computedDisplayName && { displayName: computedDisplayName }),
          ...(contactEmail !== undefined && { contactEmail: contactEmail?.trim() || null }),
          ...(city !== undefined && { city: city?.trim() || null }),
          ...(stateProvince !== undefined && { stateProvince: stateProvince?.trim() || null }),
          ...(country !== undefined && { country: country?.trim() || "India" }),
          ...(postalCode !== undefined && { postalCode: postalCode?.trim() || null }),
          ...(preferredLanguage && { preferredLanguage: preferredLanguage.trim() }),
        },
        include: {
          interests: {
            where: { status: "ACTIVE" },
            include: { category: true },
          },
        },
      });

      // 2. Reconcile interests if array provided
      if (interests && Array.isArray(interests)) {
        const existingInterests = await tx.supporterInterest.findMany({
          where: { supporterId: supporter.id },
        });

        // Mark withdrawn for any active interest not in new list
        for (const existing of existingInterests) {
          if (existing.status === "ACTIVE" && !interests.includes(existing.interestId)) {
            await tx.supporterInterest.update({
              where: { id: existing.id },
              data: {
                status: "WITHDRAWN",
                withdrawnAt: new Date(),
              },
            });
          }
        }

        // Add or reactivate newly selected interests
        for (const interestId of interests) {
          const existing = existingInterests.find((i) => i.interestId === interestId);
          if (existing) {
            if (existing.status !== "ACTIVE") {
              await tx.supporterInterest.update({
                where: { id: existing.id },
                data: {
                  status: "ACTIVE",
                  reactivatedAt: new Date(),
                },
              });
            }
          } else {
            await tx.supporterInterest.create({
              data: {
                supporterId: supporter.id,
                interestId,
                status: "ACTIVE",
                source: "SELF_SELECTION",
                recordedByUserId: session.userId,
              },
            });
          }
        }
      }

      return supporter;
    });

    // 3. Append audit log
    await recordAuditLog({
      actorUserId: session.userId,
      action: "SUPPORTER_PROFILE_UPDATED",
      targetEntity: "supporters",
      targetId: supporterId,
      clientIp: ipAddress,
      sanitizedDiff: {
        supporterId,
        displayName: updated.displayName,
        city: updated.city,
      },
    });

    // Re-fetch with fresh relations
    const finalSupporter = await prisma.supporter.findUnique({
      where: { id: supporterId },
      include: {
        interests: {
          where: { status: "ACTIVE" },
          include: { category: true },
        },
      },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        message: "Profile updated successfully",
        supporter: finalSupporter,
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[SUPPORTER-PROFILE-PUT-ERROR]", error);
    return NextResponse.json(
      { success: false, error: "Failed to update profile: " + error.message },
      { status: 500 }
    );
  }
}
