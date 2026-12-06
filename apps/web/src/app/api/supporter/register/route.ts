import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { sanitizeBigInt } from "@/lib/bigint";

interface ConsentInput {
  purpose: string;
  isGranted: boolean;
}

interface RegisterInput {
  firstName: string;
  lastName?: string;
  displayName?: string;
  contactEmail?: string;
  city?: string;
  stateProvince?: string;
  country?: string;
  postalCode?: string;
  preferredLanguage?: string;
  interests?: string[];
  consents?: ConsentInput[];
}

export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      );
    }

    const body: RegisterInput = await req.json();
    const { firstName, lastName, displayName, contactEmail, city, stateProvince, country, postalCode, preferredLanguage, interests, consents } = body;

    if (!firstName || !firstName.trim()) {
      return NextResponse.json(
        { success: false, error: "First name is required" },
        { status: 400 }
      );
    }

    const trimmedFirstName = firstName.trim();
    const trimmedLastName = lastName?.trim() || null;
    const computedDisplayName = (displayName?.trim()) || (trimmedLastName ? `${trimmedFirstName} ${trimmedLastName}` : trimmedFirstName);

    // Header IP and User-Agent for audit & consent
    const ipAddress = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "127.0.0.1";
    const userAgent = req.headers.get("user-agent") || "unknown";

    // Perform atomic transaction: create supporter, link account access, attach interests and consents
    const result = await prisma.$transaction(async (tx) => {
      // 1. Create Supporter Profile
      const supporter = await tx.supporter.create({
        data: {
          firstName: trimmedFirstName,
          lastName: trimmedLastName,
          displayName: computedDisplayName,
          contactPhoneE164: session.phoneE164,
          isPhoneVerified: true,
          phoneVerifiedAt: new Date(),
          phoneVerifiedByUserId: session.userId,
          contactEmail: contactEmail?.trim() || null,
          city: city?.trim() || null,
          stateProvince: stateProvince?.trim() || null,
          country: country?.trim() || "India",
          postalCode: postalCode?.trim() || null,
          preferredLanguage: preferredLanguage?.trim() || "en",
          profileStatus: "ACTIVE",
          sourceChannel: "SELF_WEB",
        },
      });

      // 2. Grant PRIMARY_OWNER account access
      const access = await tx.accountSupporterAccess.create({
        data: {
          userAccountId: session.userId,
          supporterId: supporter.id,
          accessType: "PRIMARY_OWNER",
          isActive: true,
          grantedByUserId: session.userId,
        },
      });

      // 3. Attach selected interests
      if (interests && Array.isArray(interests) && interests.length > 0) {
        // Validate valid category IDs
        const validCategories = await tx.interestCategory.findMany({
          where: { id: { in: interests }, isActive: true },
          select: { id: true },
        });
        const validIds = validCategories.map((c) => c.id);

        for (const interestId of validIds) {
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

      // 4. Capture consents
      const defaultPurposes = [
        { purpose: "TERMS_AND_PRIVACY", isGranted: true },
        { purpose: "SEVA_COMMUNICATIONS", isGranted: true },
      ];
      const mergedConsents = consents && consents.length > 0 ? consents : defaultPurposes;

      for (const c of mergedConsents) {
        await tx.supporterConsent.create({
          data: {
            supporterId: supporter.id,
            consentType: "EXPLICIT_WEB_FORM",
            purpose: c.purpose,
            channel: "SMS_AND_WHATSAPP",
            consentVersion: "v1.0",
            isGranted: Boolean(c.isGranted),
            ipAddress,
            userAgent,
          },
        });
      }

      return { supporter, access };
    });

    // 5. Append audit log
    await recordAuditLog({
      actorUserId: session.userId,
      action: "SUPPORTER_REGISTERED",
      targetEntity: "supporters",
      targetId: result.supporter.id,
      clientIp: ipAddress,
      sanitizedDiff: {
        supporterId: result.supporter.id,
        phoneE164: session.phoneE164,
        displayName: result.supporter.displayName,
        city: result.supporter.city,
        stateProvince: result.supporter.stateProvince,
        interestsCount: interests?.length || 0,
      },
    });

    return NextResponse.json(
      sanitizeBigInt({
        success: true,
        message: "Supporter profile registered successfully",
        supporter: result.supporter,
      })
    );
  } catch (err: unknown) {
    const error = err as Error;
    console.error("[SUPPORTER-REGISTER-ERROR]", error);
    return NextResponse.json(
      { success: false, error: "Failed to register supporter profile: " + error.message },
      { status: 500 }
    );
  }
}
