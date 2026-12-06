import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { sanitizeBigInt } from "@/lib/bigint";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ authenticated: false, user: null }, { status: 200 });
    }

    const primaryAccess = user.supporterAccesses.find((a) => a.accessType === "PRIMARY_OWNER");
    const activePhone = user.phoneAssociations.find((p) => p.isPrimary)?.phoneE164 || user.phoneAssociations[0]?.phoneE164;
    const hasProfile = Boolean(primaryAccess?.supporter);

    return NextResponse.json(
      sanitizeBigInt({
        authenticated: true,
        hasProfile,
        hasSupporterProfile: hasProfile,
        session: {
          userId: user.id,
          phoneE164: activePhone,
          roles: user.userRoles.map((ur) => ur.roleId),
        },
        user: {
          id: user.id,
          email: user.email,
          phoneE164: activePhone,
          roles: user.userRoles.map((ur) => ur.roleId),
          hasProfile,
          supporter: primaryAccess?.supporter || null,
          allLinkedProfiles: user.supporterAccesses.map((a) => ({
            accessType: a.accessType,
            supporter: a.supporter,
          })),
        },
      })
    );
  } catch (err: unknown) {
    console.error("[SESSION-QUERY-ERROR]", err);
    return NextResponse.json({ authenticated: false, error: "Failed to query session." }, { status: 500 });
  }
}
