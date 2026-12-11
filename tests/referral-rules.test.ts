/**
 * Tests unitaires — règles pures du parrainage et de l'échange.
 *
 * Run: npx tsx --test tests/referral-rules.test.ts
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { canCreditReferral, canExchangeReward } from "../src/lib/referral-rules";

const baseReferral = {
  referrerId: "member_ref",
  refereeId: "member_new",
  referralStatus: "pending",
  refereeProfileStatus: "APPROVED",
};

describe("canCreditReferral", () => {
  test("cas nominal : parrainage pending d'un filleul APPROVED", () => {
    assert.deepEqual(canCreditReferral(baseReferral), { ok: true });
  });

  test("auto-parrainage refusé (même id)", () => {
    assert.deepEqual(
      canCreditReferral({ ...baseReferral, referrerId: "member_new" }),
      { ok: false, reason: "SELF_REFERRAL" },
    );
  });

  test("parrain id vide refusé", () => {
    assert.deepEqual(canCreditReferral({ ...baseReferral, referrerId: "" }), {
      ok: false,
      reason: "SELF_REFERRAL",
    });
  });

  test("déjà validé → jamais une seconde attribution", () => {
    assert.deepEqual(
      canCreditReferral({ ...baseReferral, referralStatus: "validated" }),
      { ok: false, reason: "REFERRAL_NOT_PENDING" },
    );
  });

  test("rejeté → aucun point", () => {
    assert.deepEqual(
      canCreditReferral({ ...baseReferral, referralStatus: "rejected" }),
      { ok: false, reason: "REFERRAL_NOT_PENDING" },
    );
  });

  test("filleul non APPROVED → aucun point (quel que soit l'appelant)", () => {
    for (const status of ["PENDING", "WAITLIST", "REJECTED", "APPROVED "]) {
      assert.deepEqual(
        canCreditReferral({ ...baseReferral, refereeProfileStatus: status }),
        { ok: false, reason: "REFEREE_NOT_APPROVED" },
        `statut ${JSON.stringify(status)}`,
      );
    }
  });
});

const baseReward = {
  isActive: true,
  stock: 10,
  costPoints: 100,
  balance: 100,
};

describe("canExchangeReward", () => {
  test("cas nominal : solde exactement égal au coût", () => {
    assert.deepEqual(canExchangeReward(baseReward), { ok: true });
  });

  test("stock illimité (-1) accepté", () => {
    assert.deepEqual(canExchangeReward({ ...baseReward, stock: -1 }), { ok: true });
  });

  test("récompense inactive refusée", () => {
    assert.deepEqual(canExchangeReward({ ...baseReward, isActive: false }), {
      ok: false,
      reason: "REWARD_INACTIVE",
    });
  });

  test("stock zéro ou invalide refusé", () => {
    for (const stock of [0, -2, -100]) {
      assert.deepEqual(canExchangeReward({ ...baseReward, stock }), {
        ok: false,
        reason: "OUT_OF_STOCK",
      });
    }
  });

  test("solde insuffisant refusé (y compris solde négatif)", () => {
    for (const balance of [0, 99, -50]) {
      assert.deepEqual(canExchangeReward({ ...baseReward, balance }), {
        ok: false,
        reason: "INSUFFICIENT_BALANCE",
      });
    }
  });

  test("priorité : inactif > stock > solde", () => {
    assert.deepEqual(
      canExchangeReward({ isActive: false, stock: 0, costPoints: 10, balance: 0 }),
      { ok: false, reason: "REWARD_INACTIVE" },
    );
    assert.deepEqual(
      canExchangeReward({ isActive: true, stock: 0, costPoints: 10, balance: 0 }),
      { ok: false, reason: "OUT_OF_STOCK" },
    );
  });
});
