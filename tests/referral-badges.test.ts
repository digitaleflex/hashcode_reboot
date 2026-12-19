/**
 * Tests unitaires — badges de parrainage (#290).
 * Run: npx tsx --test tests/referral-badges.test.ts
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  REFERRAL_BADGES,
  computeReferralBadges,
  nextReferralBadge,
} from "../src/lib/referral-badges";

describe("computeReferralBadges", () => {
  test("0 parrainage : tout verrouillé", () => {
    const badges = computeReferralBadges(0);
    assert.equal(badges.length, REFERRAL_BADGES.length);
    assert.ok(badges.every((b) => !b.unlocked));
  });

  test("seuils progressifs", () => {
    assert.deepEqual(
      computeReferralBadges(1).filter((b) => b.unlocked).map((b) => b.key),
      ["first"],
    );
    assert.deepEqual(
      computeReferralBadges(5).filter((b) => b.unlocked).map((b) => b.key),
      ["first", "connector"],
    );
    assert.deepEqual(
      computeReferralBadges(10).filter((b) => b.unlocked).map((b) => b.key),
      ["first", "connector", "ambassador"],
    );
    assert.ok(computeReferralBadges(25).every((b) => b.unlocked));
  });

  test("valeurs invalides normalisées à 0", () => {
    assert.ok(computeReferralBadges(-3).every((b) => !b.unlocked));
    assert.ok(computeReferralBadges(Number.NaN).every((b) => !b.unlocked));
  });
});

describe("nextReferralBadge", () => {
  test("prochain badge selon le compteur", () => {
    assert.equal(nextReferralBadge(0)?.key, "first");
    assert.equal(nextReferralBadge(1)?.key, "connector");
    assert.equal(nextReferralBadge(6)?.key, "ambassador");
  });

  test("tous débloqués → null", () => {
    assert.equal(nextReferralBadge(25), null);
  });
});
