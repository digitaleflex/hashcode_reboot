/**
 * Tests d'intégration concurrence (#290) — base LOCALE uniquement.
 *
 * Run: npx tsx --test tests/concurrency.integration.test.ts
 *
 * Skip automatique si DATABASE_URL n'est pas localhost/127.0.0.1 : on ne
 * pollue jamais une base distante. Les données créées sont supprimées.
 */

import { test, describe, after } from "node:test";
import assert from "node:assert/strict";

import { db } from "../src/lib/db";
import { creditReferralPoints, REFERRAL_POINTS } from "../src/lib/referral";
import { exchangeReward } from "../src/lib/rewards";

const dbUrl = process.env.DATABASE_URL ?? "";
const isLocalDb = /(localhost|127\.0\.0\.1)/.test(dbUrl);
const skip = isLocalDb ? false : "DATABASE_URL non local (test destructif refusé)";

const tag = `itest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function memberData(suffix: string) {
  return {
    firstName: `IT ${suffix}`,
    email: `${tag}-${suffix}@example.test`,
    country: "BJ",
    primaryDomain: "web",
    level: "beginner",
    goal: "project",
    availability: "2-5h",
    learningStyle: "practice",
  };
}

after(async () => {
  await db.$disconnect();
});

describe("concurrence", () => {
  test("creditReferralPoints : un seul crédit malgré 5 appels concurrents", { skip }, async () => {
    const [referrer, referee] = await Promise.all([
      db.member.create({ data: { ...memberData("ref1"), profileStatus: "APPROVED" } }),
      // Le crédit exige un filleul APPROVED (canCreditReferral).
      db.member.create({ data: { ...memberData("ref2"), profileStatus: "APPROVED" } }),
    ]);
    const referral = await db.referral.create({
      data: { referrerId: referrer.id, refereeId: referee.id, status: "pending" },
    });

    // Pas d'envoi email réel pendant le test.
    const savedKeys = { resend: process.env.RESEND_API_KEY, brevo: process.env.BREVO_API_KEY };
    process.env.RESEND_API_KEY = "";
    process.env.BREVO_API_KEY = "";

    try {
      await Promise.all(Array.from({ length: 5 }, () => creditReferralPoints(referee.id)));

      const updated = await db.referral.findUnique({ where: { id: referral.id } });
      assert.equal(updated?.status, "validated");

      const ledger = await db.pointsLedger.findMany({ where: { referralId: referral.id } });
      assert.equal(ledger.length, 1, "double attribution détectée");
      assert.equal(ledger[0].delta, REFERRAL_POINTS);
    } finally {
      process.env.RESEND_API_KEY = savedKeys.resend;
      process.env.BREVO_API_KEY = savedKeys.brevo;
      await db.pointsLedger.deleteMany({ where: { referralId: referral.id } });
      await db.referral.delete({ where: { id: referral.id } });
      await db.member.deleteMany({ where: { id: { in: [referrer.id, referee.id] } } });
    }
  });

  test("exchangeReward : stock unique et solde jamais négatif", { skip }, async () => {
    const member = await db.member.create({ data: memberData("reward") });
    const reward = await db.reward.create({
      data: {
        key: `${tag}-reward`,
        name: "IT Reward",
        costPoints: 100,
        stock: 1,
        isActive: true,
      },
    });
    await db.pointsLedger.create({
      data: {
        memberId: member.id,
        delta: 200,
        reason: "admin_adjustment",
      },
    });

    try {
      const results = await Promise.allSettled([
        exchangeReward(member.id, reward.id),
        exchangeReward(member.id, reward.id),
      ]);

      const fulfilled = results.filter((r) => r.status === "fulfilled");
      const rejected = results.filter((r) => r.status === "rejected");
      assert.equal(fulfilled.length, 1, "un seul échange doit réussir");
      assert.equal(rejected.length, 1);

      const after = await db.reward.findUnique({ where: { id: reward.id } });
      assert.equal(after?.stock, 0);

      const agg = await db.pointsLedger.aggregate({
        where: { memberId: member.id },
        _sum: { delta: true },
      });
      assert.equal(agg._sum.delta, 100);
      assert.ok((agg._sum.delta ?? 0) >= 0);

      const exchanges = await db.pointsLedger.count({
        where: { memberId: member.id, reason: "reward_exchange" },
      });
      assert.equal(exchanges, 1);
    } finally {
      await db.pointsLedger.deleteMany({ where: { memberId: member.id } });
      await db.reward.delete({ where: { id: reward.id } });
      await db.member.delete({ where: { id: member.id } });
    }
  });
});
