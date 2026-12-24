import type { FastifyInstance } from "fastify";
import { prisma } from "../../lib/prisma";
import { getCurrentSession } from "../../lib/session";
import { recordAuditLog } from "../../lib/audit";
import { sanitizeBigInt } from "../../lib/bigint";
import { getClientIp, getUserAgent } from "../../middleware/auth";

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
  photoUrl?: string;
  audioUrl?: string;
  whatsappPhoneE164?: string;
  interestedIn?: string | string[];
  willingAnnaprasadam1L?: boolean;
  referralByName?: string;
  referralByPhone?: string;
  interests?: string[];
  consents?: ConsentInput[];
}

export async function supporterRoutes(app: FastifyInstance) {
  // POST /api/supporter/register
  app.post("/api/supporter/register", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const body = (request.body || {}) as RegisterInput & { referralCode?: string };
      const { firstName, lastName, displayName, contactEmail, city, stateProvince, country, postalCode, preferredLanguage, photoUrl, audioUrl, whatsappPhoneE164, interestedIn, willingAnnaprasadam1L, referralByName, referralByPhone, interests, consents, referralCode } = body;

      if (!firstName || !firstName.trim()) {
        return reply.code(400).send({ success: false, error: "First name is required" });
      }

      const trimmedPhotoUrl = photoUrl?.trim() || null;
      if (trimmedPhotoUrl && !/^https:\/\/.+/.test(trimmedPhotoUrl)) {
        return reply.code(400).send({ success: false, error: "Devotee photo must be a valid HTTPS URL" });
      }
      const trimmedAudioUrl = audioUrl?.trim() || null;
      if (trimmedAudioUrl && !/^https:\/\/.+/.test(trimmedAudioUrl)) {
        return reply.code(400).send({ success: false, error: "Devotee audio must be a valid HTTPS URL" });
      }
      const resolvedWhatsapp = whatsappPhoneE164?.trim() || session.phoneE164;

      const trimmedFirstName = firstName.trim();
      const trimmedLastName = lastName?.trim() || null;
      const computedDisplayName =
        displayName?.trim() || (trimmedLastName ? `${trimmedFirstName} ${trimmedLastName}` : trimmedFirstName);

      const ipAddress = getClientIp(request);
      const userAgent = getUserAgent(request);

      const result = await prisma.$transaction(async (tx) => {
        const supporter = await tx.supporter.create({
          data: {
            firstName: trimmedFirstName,
            lastName: trimmedLastName,
            displayName: computedDisplayName,
            contactPhoneE164: session.phoneE164,
            whatsappPhoneE164: resolvedWhatsapp,
            isPhoneVerified: true,
            phoneVerifiedAt: new Date(),
            phoneVerifiedByUserId: session.userId,
            contactEmail: contactEmail?.trim() || null,
            city: city?.trim() || null,
            stateProvince: stateProvince?.trim() || null,
            country: country?.trim() || "India",
            postalCode: postalCode?.trim() || null,
            preferredLanguage: preferredLanguage?.trim() || "en",
            photoUrl: trimmedPhotoUrl,
            audioUrl: trimmedAudioUrl,
            profileStatus: "ACTIVE",
            sourceChannel: "SELF_WEB",
          },
        });

        const access = await tx.accountSupporterAccess.create({
          data: {
            userAccountId: session.userId,
            supporterId: supporter.id,
            accessType: "PRIMARY_OWNER",
            isActive: true,
            grantedByUserId: session.userId,
          },
        });

        if (interests && Array.isArray(interests) && interests.length > 0) {
          const validCategories = await tx.interestCategory.findMany({
            where: { id: { in: interests }, isActive: true },
            select: { id: true },
          });
          if (validCategories.length > 0) {
            await tx.supporterInterest.createMany({
              data: validCategories.map((c) => ({
                supporterId: supporter.id,
                interestId: c.id,
                status: "ACTIVE",
                source: "SELF_SELECTION",
                recordedByUserId: session.userId,
              })),
            });
          }
        }

        const defaultPurposes = [
          { purpose: "TERMS_AND_PRIVACY", isGranted: true },
          { purpose: "SEVA_COMMUNICATIONS", isGranted: true },
        ];
        const mergedConsents = consents && consents.length > 0 ? [...consents] : [...defaultPurposes];
        const interestedInList = Array.isArray(interestedIn)
          ? interestedIn.map((v) => (typeof v === "string" ? v.trim() : "")).filter(Boolean)
          : typeof interestedIn === "string" && interestedIn.trim()
            ? [interestedIn.trim()]
            : [];
        for (const item of Array.from(new Set(interestedInList))) {
          mergedConsents.push({
            purpose: `INTERESTED_IN:${item}`.slice(0, 60),
            isGranted: true,
          });
        }
        if (willingAnnaprasadam1L) {
          mergedConsents.push({
            purpose: "WILLING_ANNAPRASADAM_1L",
            isGranted: true,
          });
        }
        if (referralByName && referralByName.trim()) {
          mergedConsents.push({
            purpose: `REFERRAL_NAME:${referralByName.trim()}`.slice(0, 60),
            isGranted: true,
          });
        }
        if (referralByPhone && referralByPhone.trim()) {
          mergedConsents.push({
            purpose: `REFERRAL_PHONE:${referralByPhone.trim()}`.slice(0, 60),
            isGranted: true,
          });
        }

        if (mergedConsents.length > 0) {
          await tx.supporterConsent.createMany({
            data: mergedConsents.map((c) => ({
              supporterId: supporter.id,
              consentType: "EXPLICIT_WEB_FORM",
              purpose: c.purpose,
              channel: "SMS_AND_WHATSAPP",
              consentVersion: "v1.0",
              isGranted: Boolean(c.isGranted),
              ipAddress,
              userAgent,
            })),
          });
        }

        let assignedLeader: { id: string; supporterId: string; referralCode: string | null; displayName: string } | null = null;
        if (referralCode && typeof referralCode === "string" && referralCode.trim()) {
          const normalizedRef = referralCode.trim().toUpperCase();
          const refLeader = await tx.leaderNetworkNode.findFirst({
            where: { referralCode: normalizedRef, status: "ACTIVE" },
            include: { supporter: { select: { displayName: true } } },
          });
          if (refLeader && refLeader.supporterId !== supporter.id) {
            const existingRel = await tx.supporterLeaderRelationship.findFirst({
              where: { supporterId: supporter.id, status: "ACTIVE" },
              select: { id: true },
            });
            if (!existingRel) {
              await tx.supporterLeaderRelationship.create({
                data: {
                  supporterId: supporter.id,
                  leaderNodeId: refLeader.id,
                  relationshipType: "SEVA_COORDINATOR",
                  isPrimary: true,
                  status: "ACTIVE",
                  notes: `Auto-assigned via leader referral code ${normalizedRef}`,
                },
              });
              assignedLeader = {
                id: refLeader.id,
                supporterId: refLeader.supporterId,
                referralCode: refLeader.referralCode,
                displayName: refLeader.supporter.displayName,
              };
            }
          }
        }

        return { supporter, access, assignedLeader };
      });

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

      if (result.assignedLeader) {
        await recordAuditLog({
          actorUserId: session.userId,
          action: "SUPPORTER_REFERRAL_ASSIGNED",
          targetEntity: "supporter_leader_relationships",
          targetId: result.supporter.id,
          clientIp: ipAddress,
          sanitizedDiff: {
            supporterId: result.supporter.id,
            leaderNodeId: result.assignedLeader.id,
            referralCode: result.assignedLeader.referralCode,
          },
        });

        const leaderAccount = await prisma.accountSupporterAccess.findFirst({
          where: { supporterId: result.assignedLeader.supporterId, accessType: "PRIMARY_OWNER", isActive: true },
          select: { userAccountId: true },
        });
        if (leaderAccount) {
          await prisma.notification.create({
            data: {
              userId: leaderAccount.userAccountId,
              type: "NEW_SUPPORTER",
              title: "New Devotee Joined via Your Referral",
              body: `${result.supporter.displayName} registered using your referral link (${result.assignedLeader.referralCode}).`,
            },
          });
        }
      }

      return reply.send(
        sanitizeBigInt({
          success: true,
          message: "Supporter profile registered successfully",
          supporter: result.supporter,
        })
      );
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[SUPPORTER-REGISTER-ERROR]", error);
      return reply.code(500).send({
        success: false,
        error: "Failed to register supporter profile: " + error.message,
      });
    }
  });

  // GET /api/supporter/profile
  app.get("/api/supporter/profile", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const accesses = await prisma.accountSupporterAccess.findMany({
        where: { userAccountId: session.userId, isActive: true },
        include: {
          supporter: {
            include: {
              interests: { where: { status: "ACTIVE" }, include: { category: true } },
              consents: { orderBy: { recordedAt: "desc" } },
            },
          },
        },
        orderBy: { grantedAt: "asc" },
      });

      if (!accesses || accesses.length === 0) {
        return reply.send({ success: true, hasProfile: false, supporter: null, linkedProfiles: [] });
      }

      const primaryAccess = accesses.find((a) => a.accessType === "PRIMARY_OWNER") || accesses[0];
      const otherAccesses = accesses.filter((a) => a.id !== primaryAccess.id);

      return reply.send(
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
      return reply.code(500).send({ success: false, error: "Failed to load supporter profile" });
    }
  });

  // PUT /api/supporter/profile
  app.put("/api/supporter/profile", async (request, reply) => {
    try {
      const session = getCurrentSession(request);
      if (!session) {
        return reply.code(401).send({ success: false, error: "Authentication required" });
      }

      const body = (request.body || {}) as Record<string, unknown>;
      const requestedSupporterId = typeof body.supporterId === "string" ? body.supporterId.trim() : "";
      const firstName = body.firstName as string | undefined;
      const lastName = body.lastName as string | undefined;
      const displayName = body.displayName as string | undefined;
      const contactEmail = body.contactEmail as string | undefined;
      const city = body.city as string | undefined;
      const stateProvince = body.stateProvince as string | undefined;
      const country = body.country as string | undefined;
      const postalCode = body.postalCode as string | undefined;
      const preferredLanguage = body.preferredLanguage as string | undefined;
      const photoUrl = body.photoUrl as string | undefined;
      const audioUrl = body.audioUrl as string | undefined;
      const whatsappPhoneE164 = body.whatsappPhoneE164 as string | undefined;
      const interests = body.interests as string[] | undefined;

      if (photoUrl !== undefined && photoUrl !== null && photoUrl.trim() && !/^https:\/\/.+/.test(photoUrl.trim())) {
        return reply.code(400).send({ success: false, error: "Devotee photo must be a valid HTTPS URL" });
      }
      if (audioUrl !== undefined && audioUrl !== null && audioUrl.trim() && !/^https:\/\/.+/.test(audioUrl.trim())) {
        return reply.code(400).send({ success: false, error: "Devotee audio must be a valid HTTPS URL" });
      }

      const access = await prisma.accountSupporterAccess.findFirst({
        where: {
          userAccountId: session.userId,
          ...(requestedSupporterId ? { supporterId: requestedSupporterId } : { accessType: "PRIMARY_OWNER" }),
          isActive: true,
        },
      });

      if (!access) {
        return reply.code(403).send({ success: false, error: "Profile not found or access denied" });
      }
      const supporterId = access.supporterId;

      const trimmedFirstName = firstName?.trim();
      const trimmedLastName = lastName !== undefined ? lastName?.trim() || null : undefined;
      const computedDisplayName =
        displayName?.trim() ||
        (trimmedFirstName ? (trimmedLastName ? `${trimmedFirstName} ${trimmedLastName}` : trimmedFirstName) : undefined);

      const ipAddress = getClientIp(request);

      const updated = await prisma.$transaction(async (tx) => {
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
            ...(photoUrl !== undefined && photoUrl?.trim() && { photoUrl: photoUrl.trim() }),
            ...(audioUrl !== undefined && audioUrl?.trim() && { audioUrl: audioUrl.trim() }),
            ...(whatsappPhoneE164 !== undefined && { whatsappPhoneE164: whatsappPhoneE164?.trim() || null }),
          },
          include: {
            interests: { where: { status: "ACTIVE" }, include: { category: true } },
          },
        });

        if (interests && Array.isArray(interests)) {
          const existingInterests = await tx.supporterInterest.findMany({ where: { supporterId: supporter.id } });

          for (const existing of existingInterests) {
            if (existing.status === "ACTIVE" && !interests.includes(existing.interestId)) {
              await tx.supporterInterest.update({
                where: { id: existing.id },
                data: { status: "WITHDRAWN", withdrawnAt: new Date() },
              });
            }
          }

          for (const interestId of interests) {
            const existing = existingInterests.find((i) => i.interestId === interestId);
            if (existing) {
              if (existing.status !== "ACTIVE") {
                await tx.supporterInterest.update({
                  where: { id: existing.id },
                  data: { status: "ACTIVE", reactivatedAt: new Date() },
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

      await recordAuditLog({
        actorUserId: session.userId,
        action: "SUPPORTER_PROFILE_UPDATED",
        targetEntity: "supporters",
        targetId: supporterId,
        clientIp: ipAddress,
        sanitizedDiff: { supporterId, displayName: updated.displayName, city: updated.city },
      });

      const finalSupporter = await prisma.supporter.findUnique({
        where: { id: supporterId },
        include: { interests: { where: { status: "ACTIVE" }, include: { category: true } } },
      });

      return reply.send(
        sanitizeBigInt({
          success: true,
          message: "Profile updated successfully",
          supporter: finalSupporter,
        })
      );
    } catch (err: unknown) {
      const error = err as Error;
      console.error("[SUPPORTER-PROFILE-PUT-ERROR]", error);
      return reply.code(500).send({ success: false, error: "Failed to update profile: " + error.message });
    }
  });
}
