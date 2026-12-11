/**
 * Tests — Quota édition Tier2 (3x / 30j glissants).
 * Pur, sans DB. Run: npx tsx --test tests/profile-edit-quota.test.ts
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  getQuotaStatus,
  PROFILE_EDIT_LIMIT,
  PROFILE_EDIT_WINDOW_MS,
} from "../src/lib/account-profile-edit";

const DAY = 24 * 3600 * 1000;
const NOW = new Date("2026-12-09T12:00:00Z");
const ago = (days: number) => new Date(NOW.getTime() - days * DAY);

describe("profile-edit quota — sliding window 30j", () => {
  test("0/3 → autorisé, remaining=3", () => {
    const s = getQuotaStatus([], NOW);
    assert.equal(s.used, 0);
    assert.equal(s.remaining, 3);
    assert.equal(s.nextAllowedAt, null);
  });

  test("1/3 et 2/3 → remaining dégressif", () => {
    assert.equal(getQuotaStatus([ago(1)], NOW).remaining, 2);
    assert.equal(getQuotaStatus([ago(1), ago(2)], NOW).remaining, 1);
  });

  test("3/3 dans fenêtre → bloqué, nextAllowedAt = oldest+30j", () => {
    const oldest = ago(10);
    const s = getQuotaStatus([oldest, ago(5), ago(1)], NOW);
    assert.equal(s.used, 3);
    assert.equal(s.remaining, 0);
    assert.ok(s.nextAllowedAt);
    const expected = new Date(oldest.getTime() + PROFILE_EDIT_WINDOW_MS).toISOString();
    assert.equal(s.nextAllowedAt, expected);
  });

  test("fenêtre glissante : J-31 expiré → autorisé", () => {
    const s = getQuotaStatus([ago(31), ago(29), ago(1)], NOW);
    assert.equal(s.used, 2);
    assert.equal(s.remaining, 1);
    assert.equal(s.nextAllowedAt, null);
  });

  test("frontière exacte : now-30j inclus, hors fenêtre exclu", () => {
    const exact = new Date(NOW.getTime() - PROFILE_EDIT_WINDOW_MS);
    const justOut = new Date(NOW.getTime() - PROFILE_EDIT_WINDOW_MS - 1000);
    const sIn = getQuotaStatus([exact, ago(1)], NOW);
    assert.equal(sIn.used, 2);
    const sOut = getQuotaStatus([justOut, ago(1)], NOW);
    assert.equal(sOut.used, 1);
  });

  test("time-travel : 3/3 bloqué puis +30j → autorisé", () => {
    const logs = [ago(10), ago(5), ago(1)];
    assert.equal(getQuotaStatus(logs, NOW).remaining, 0);
    const future = new Date(NOW.getTime() + 31 * DAY);
    assert.equal(getQuotaStatus(logs, future).remaining, 3);
  });

  test("constantes : limite 3, fenêtre 30j", () => {
    assert.equal(PROFILE_EDIT_LIMIT, 3);
    assert.equal(PROFILE_EDIT_WINDOW_MS, 30 * DAY);
  });
});
