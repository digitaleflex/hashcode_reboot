/**
 * Tests unitaires — badges de parrainage (module pur, sans I/O).
 *
 * Run: npx tsx --test tests/referral-badges.test.ts
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  REFERRAL_BADGES,
  computeReferralBadges,
  nextReferralBadge,
} from "../src/lib/referral-badges";

describe("REFERRAL_BADGES", () => {
  test("seuils ordonnés et clés uniques", () => {
    const keys = REFERRAL_BADGES.map((b) => b.key);
    assert.equal(new Set(keys).size, keys.length, "clés dupliquées");
    const thresholds = REFERRAL_BADGES.map((b) => b.threshold);
    assert.deepEqual(thresholds, [...thresholds].sort((a, b) => a - b));
    assert.ok(thresholds.every((t) => Number.isInteger(t) && t > 0));
  });
});

describe("computeReferralBadges", () => {
  test("aucun parrainage → aucun badge débloqué", () => {
    const badges = computeReferralBadges(0);
    assert.equal(badges.length, REFERRAL_BADGES.length);
    assert.ok(badges.every((b) => !b.unlocked));
  });

  test("déblocage exact au seuil, pas avant", () => {
    for (const def of REFERRAL_BADGES) {
      const before = computeReferralBadges(def.threshold - 1).find((b) => b.key === def.key);
      const at = computeReferralBadges(def.threshold).find((b) => b.key === def.key);
      assert.equal(before?.unlocked, false, `${def.key} débloqué trop tôt`);
      assert.equal(at?.unlocked, true, `${def.key} non débloqué au seuil`);
    }
  });

  test("cumul : tous les badges sous le seuil sont débloqués", () => {
    const badges = computeReferralBadges(10);
    assert.deepEqual(
      badges.filter((b) => b.unlocked).map((b) => b.key),
      ["first", "connector", "ambassador"],
    );
  });

  test("grand nombre → tous débloqués", () => {
    assert.ok(computeReferralBadges(999).every((b) => b.unlocked));
  });

  test("entrées invalides traitées comme 0 (jamais de déblocage accidentel)", () => {
    for (const value of [-5, Number.NaN, Number.POSITIVE_INFINITY, 0.9]) {
      const badges = computeReferralBadges(value);
      assert.ok(badges.every((b) => !b.unlocked), `valeur ${value}`);
    }
  });

  test("décimale → plancher", () => {
    const badges = computeReferralBadges(1.9);
    assert.equal(badges.find((b) => b.key === "first")?.unlocked, true);
    assert.equal(badges.find((b) => b.key === "connector")?.unlocked, false);
  });
});

describe("nextReferralBadge", () => {
  test("renvoie le prochain seuil non atteint", () => {
    assert.equal(nextReferralBadge(0)?.key, "first");
    assert.equal(nextReferralBadge(1)?.key, "connector");
    assert.equal(nextReferralBadge(4)?.key, "connector");
    assert.equal(nextReferralBadge(5)?.key, "ambassador");
    assert.equal(nextReferralBadge(10)?.key, "legend");
  });

  test("null quand tout est débloqué", () => {
    assert.equal(nextReferralBadge(25), null);
    assert.equal(nextReferralBadge(1000), null);
  });

  test("entrées invalides → premier badge (cohérent avec computeReferralBadges)", () => {
    assert.equal(nextReferralBadge(Number.NaN)?.key, "first");
    assert.equal(nextReferralBadge(-3)?.key, "first");
  });
});
