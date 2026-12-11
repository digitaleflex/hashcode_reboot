import { NextResponse } from "next/server";
import { getSession } from "@/lib/account-auth";
import { AuthError, errorToResponse } from "@/lib/errors";

export const runtime = "nodejs";

// Lien de parrainage du membre connecté. Authentifié : pas d'oracle
// d'existence sur un memberId arbitraire.
export async function GET() {
  try {
    const session = await getSession();
    if (!session) throw new AuthError("Non authentifié.", "UNAUTHENTICATED");
    const memberId = session.member.id;
    const base = process.env.NEXT_PUBLIC_SITE_URL || "https://reboot.joinhashcode.com";
    return NextResponse.json({ ok: true, code: memberId, url: `${base}?ref=${memberId}` });
  } catch (err) {
    return errorToResponse(err);
  }
}
