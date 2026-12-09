import { db } from "@/lib/db";
import { sendReferralRewardEmail } from "@/lib/email/builders";

/** Points crédités au parrain quand un filleul est validé. */
export const REFERRAL_POINTS = 100;

/**
 * Crédite les points au parrain quand le filleul est validé (APPROVED),
 * puis notifie le parrain par email (best-effort).
 */
export async function creditReferralPoints(refereeId: string): Promise<void> {
  try {
    const referral = await db.referral.findUnique({
      where: { refereeId },
      include: {
        referrer: { select: { id: true, email: true, firstName: true } },
      },
    });
    if (!referral || referral.status === "validated") return;

    await db.$transaction([
      db.referral.update({
        where: { id: referral.id },
        data: { status: "validated", validatedAt: new Date() },
      }),
      db.pointsLedger.create({
        data: {
          memberId: referral.referrerId,
          delta: REFERRAL_POINTS,
          reason: "referral_validated",
          referralId: referral.id,
        },
      }),
    ]);

    // Notification email (jamais bloquante pour le flux appelant).
    try {
      const agg = await db.pointsLedger.aggregate({
        where: { memberId: referral.referrerId },
        _sum: { delta: true },
      });
      const base =
        process.env.NEXT_PUBLIC_SITE_URL ||
        process.env.NEXT_PUBLIC_URL ||
        "https://reboot.joinhashcode.com";
      await sendReferralRewardEmail({
        to: referral.referrer.email,
        firstName: referral.referrer.firstName,
        points: REFERRAL_POINTS,
        balance: agg._sum.delta ?? 0,
        rewardsUrl: `${base.replace(/\/$/, "")}/dashboard/rewards`,
      });
    } catch {
      /* email best-effort */
    }
  } catch {
    /* best-effort */
  }
}
