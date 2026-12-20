/**
 * HASHCODE REBOOT — échange de points contre récompense (#290).
 *
 * Logique métier extraite de la route pour être testable : transaction
 * atomique, verrou par membre (pas de double dépense), stock protégé.
 */

import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { canExchangeReward } from "@/lib/referral-rules";

export interface ExchangeResult {
  reward: { id: string; key: string; name: string; costPoints: number };
  entryId: string;
  newBalance: number;
}

export async function exchangeReward(
  memberId: string,
  rewardId: string,
): Promise<ExchangeResult> {
  return db.$transaction(async (tx) => {
    // Sérialise les échanges concurrents du MÊME membre : sans ce verrou,
    // deux transactions pourraient lire le même solde et créer deux dépenses.
    await tx.$queryRaw`SELECT id FROM "Member" WHERE id = ${memberId} FOR UPDATE`;

    const reward = await tx.reward.findUnique({ where: { id: rewardId } });

    const agg = await tx.pointsLedger.aggregate({
      where: { memberId },
      _sum: { delta: true },
    });
    const balance = agg._sum.delta ?? 0;

    const decision = reward
      ? canExchangeReward({
          isActive: reward.isActive,
          stock: reward.stock,
          costPoints: reward.costPoints,
          balance,
        })
      : ({ ok: false, reason: "REWARD_INACTIVE" } as const);

    if (!decision.ok) {
      if (decision.reason === "OUT_OF_STOCK") {
        throw new AppError("Récompense épuisée.", { status: 409, code: "OUT_OF_STOCK" });
      }
      if (decision.reason === "INSUFFICIENT_BALANCE") {
        throw new AppError("Solde insuffisant.", { status: 409, code: "INSUFFICIENT_BALANCE" });
      }
      throw new AppError("Récompense indisponible.", { status: 404, code: "NOT_FOUND" });
    }
    if (!reward) {
      throw new AppError("Récompense indisponible.", { status: 404, code: "NOT_FOUND" });
    }

    if (reward.stock > 0) {
      const updated = await tx.reward.updateMany({
        where: { id: reward.id, stock: { gt: 0 } },
        data: { stock: { decrement: 1 } },
      });
      if (updated.count === 0) {
        throw new AppError("Récompense épuisée.", { status: 409, code: "OUT_OF_STOCK" });
      }
    }

    const entry = await tx.pointsLedger.create({
      data: {
        memberId,
        delta: -reward.costPoints,
        reason: "reward_exchange",
        rewardId: reward.id,
      },
    });

    const newAgg = await tx.pointsLedger.aggregate({
      where: { memberId },
      _sum: { delta: true },
    });

    return {
      reward: {
        id: reward.id,
        key: reward.key,
        name: reward.name,
        costPoints: reward.costPoints,
      },
      entryId: entry.id,
      newBalance: newAgg._sum.delta ?? 0,
    };
  });
}
