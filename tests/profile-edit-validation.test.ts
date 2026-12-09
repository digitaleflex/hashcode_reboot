/**
 * Tests — Validation édition profil (Tier1 + Tier2).
 * Importe le VRAI schéma. Run: npx tsx --test tests/profile-edit-validation.test.ts
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { accountProfileUpdateSchema } from "../src/lib/account-profile-edit";

describe("profile-edit validation", () => {
  test("Tier1 partiel accepté", () => {
    const r = accountProfileUpdateSchema.safeParse({ phone: "+229 90 00 00 00" });
    assert.equal(r.success, true);
  });

  test("Tier2 partiel accepté : level + goal", () => {
    const r = accountProfileUpdateSchema.safeParse({ level: "advanced", goal: "project" });
    assert.equal(r.success, true);
  });

  test("email/firstName/country rejetés (strict)", () => {
    for (const body of [
      { email: "x@y.com" },
      { firstName: "Ama" },
      { country: "BJ" },
      { profileStatus: "APPROVED" },
    ]) {
      const r = accountProfileUpdateSchema.safeParse(body);
      assert.equal(r.success, false, JSON.stringify(body));
    }
  });

  test("goal=employment sans goalSituation → OK (optionnel)", () => {
    const r = accountProfileUpdateSchema.safeParse({ goal: "employment" });
    assert.equal(r.success, true);
  });

  test("budgetRange sans mentorat → 422", () => {
    const r = accountProfileUpdateSchema.safeParse({ budgetRange: "5000-10000" });
    assert.equal(r.success, false);
  });

  test("budgetRange avec maybe → OK", () => {
    const r = accountProfileUpdateSchema.safeParse({
      mentoringInterest: "maybe",
      budgetRange: "5000-10000",
    });
    assert.equal(r.success, true);
  });

  test("goalSituation avec goal=project → 422 (exclusif)", () => {
    const r = accountProfileUpdateSchema.safeParse({
      goal: "project",
      goalSituation: "student",
    });
    assert.equal(r.success, false);
  });

  test("goalProjectStage avec goal=employment → 422 (exclusif)", () => {
    const r = accountProfileUpdateSchema.safeParse({
      goal: "employment",
      goalProjectStage: "idea",
    });
    assert.equal(r.success, false);
  });

  test("threeMonthGoal trop court → 422, trop long → 422", () => {
    assert.equal(accountProfileUpdateSchema.safeParse({ threeMonthGoal: "abc" }).success, false);
    assert.equal(
      accountProfileUpdateSchema.safeParse({ threeMonthGoal: "x".repeat(281) }).success,
      false,
    );
    assert.equal(
      accountProfileUpdateSchema.safeParse({ threeMonthGoal: "Objectif valide ici" }).success,
      true,
    );
  });

  test("body vide → OK (aucune modification, géré route)", () => {
    const r = accountProfileUpdateSchema.safeParse({});
    assert.equal(r.success, true);
  });
});
