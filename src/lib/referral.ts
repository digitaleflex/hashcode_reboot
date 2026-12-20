import { db } from "@/lib/db";
import { computeReferralBadges } from "@/lib/referral-badges";
import {
  sendReferralBadgeEmail,
  sendReferralRewardEmail,
} from "@/lib/email/builders";
import { canCreditReferral } from "@/lib/referral-rules";

/** Points crédités au parrain quand un filleul est validé. */
export const REFERRAL_POINTS = 100;

/**
 * Crédite les points au parrain quand le filleul est validé (APPROVED),
 * puis notifie le parrain par email (best-effort).
 *
 * Idempotent : le passage `pending → validated` est un UPDATE conditionnel
 * (updateMany) dans la même transaction que l'écriture du ledger. Deux
 * appels concurrents (invite + bulk approve, double requête…) ne peuvent
 * donc pas créer deux lignes de points : le second trouvé `count === 0`.
 *
 * @returns true si des points viennent d'être crédités par cet appel.
 */
export async function creditReferralPoints(refereeId: string): Promise<boolean> {
  try {
    const referral = await db.referral.findUnique({
      where: { refereeId },
      include: {
        referrer: { select: { id: true, email: true, firstName: true } },
        referee: { select: { profileStatus: true } },
      },
    });
    if (!referral) return false;

    const decision = canCreditReferral({
      referrerId: referral.referrerId,
      refereeId,
      referralStatus: referral.status,
      refereeProfileStatus: referral.referee.profileStatus,
    });
    if (!decision.ok) return false;

    const credited = await db.$transaction(async (tx) => {
      // Claim atomique : un seul appelant peut faire passer le lien de
      // `pending` à `validated`. Le second voit count === 0 (la ligne est
      // verrouillée jusqu'au commit) et n'écrit aucun point.
      const claimed = await tx.referral.updateMany({
        where: { id: referral.id, status: "pending" },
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
    if (!credited) return false;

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

    return true;
  } catch {
    /* best-effort : le flux appelant ne doit jamais casser */
    return false;
  }
}
