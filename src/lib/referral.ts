import { db } from "@/lib/db";
import { computeReferralBadges } from "@/lib/referral-badges";
import {
  sendReferralBadgeEmail,
  sendReferralRewardEmail,
} from "@/lib/email/builders";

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

    // Attribution idempotente : `updateMany` conditionnel prend un verrou de
    // ligne et ne crédite qu'une fois, même en cas d'appels concurrents
    // (contrairement à un update simple après lecture).
    const credited = await db.$transaction(async (tx) => {
      const claimed = await tx.referral.updateMany({
        where: { id: referral.id, status: { not: "validated" } },
        data: { status: "validated", validatedAt: new Date() },
      });
      if (claimed.count === 0) return false;

      await tx.pointsLedger.create({
        data: {
          memberId: referral.referrerId,
          delta: REFERRAL_POINTS,
          reason: "referral_validated",
          referralId: referral.id,
        },
      });
      return true;
    });
    if (!credited) return;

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

      // Badge éventuellement débloqué par CE parrainage (avant/après).
      const validatedCount = await db.referral.count({
        where: { referrerId: referral.referrerId, status: "validated" },
      });
      const now = computeReferralBadges(validatedCount);
      const before = computeReferralBadges(Math.max(0, validatedCount - 1));
      const unlocked = now.find((b, i) => b.unlocked && !before[i].unlocked);
      if (unlocked) {
        await sendReferralBadgeEmail({
          to: referral.referrer.email,
          firstName: referral.referrer.firstName,
          badgeLabel: unlocked.label,
          threshold: unlocked.threshold,
          referralUrl: `${base.replace(/\/$/, "")}/dashboard/referral`,
        });
      }
    } catch {
      /* email best-effort */
    }
  } catch {
    /* best-effort */
  }
}
