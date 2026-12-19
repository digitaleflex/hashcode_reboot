/**
 * Tests unitaires — préférences de mentorat (#287).
 *
 * Run: npx tsx --test tests/mentoring-request.test.ts
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { mentoringRequestSchema } from "../src/lib/mentoring-request";
import {
  parseMentoringDomains,
  serializeMentoringDomains,
} from "../src/lib/mentoring-options";

const valid = {
  domains: ["web", "ai"],
  goals: "Structurer un projet web complet et progresser sur l'architecture.",
  availability: "2-5h",
  frequency: "biweekly",
  format: "visio",
};

describe("mentoringRequestSchema", () => {
  test("accepte une demande complète", () => {
    const parsed = mentoringRequestSchema.safeParse(valid);
    assert.equal(parsed.success, true);
  });

  test("refuse zéro domaine", () => {
    assert.equal(mentoringRequestSchema.safeParse({ ...valid, domains: [] }).success, false);
  });

  test("refuse un domaine inconnu", () => {
    assert.equal(
      mentoringRequestSchema.safeParse({ ...valid, domains: ["blockchain"] }).success,
      false,
    );
  });

  test("refuse les doublons de domaine", () => {
    assert.equal(
      mentoringRequestSchema.safeParse({ ...valid, domains: ["web", "web"] }).success,
      false,
    );
  });

  test("refuse un objectif trop court", () => {
    assert.equal(mentoringRequestSchema.safeParse({ ...valid, goals: "aide" }).success, false);
  });

  test("refuse les enums inconnus", () => {
    assert.equal(
      mentoringRequestSchema.safeParse({ ...valid, availability: "99h" }).success,
      false,
    );
    assert.equal(
      mentoringRequestSchema.safeParse({ ...valid, format: "telepathy" }).success,
      false,
    );
  });

  test("strict : refuse les champs non prévus", () => {
    assert.equal(
      mentoringRequestSchema.safeParse({ ...valid, mentorId: "x" }).success,
      false,
    );
  });
});

describe("serialize/parse des domaines", () => {
  test("aller-retour", () => {
    const raw = serializeMentoringDomains(["ai", "web", "ai"]);
    assert.deepEqual(parseMentoringDomains(raw), ["ai", "web"]);
  });

  test("JSON invalide ou valeurs inconnues ⇒ [] / filtré", () => {
    assert.deepEqual(parseMentoringDomains("pas du json"), []);
    assert.deepEqual(parseMentoringDomains('["web","hack"]'), ["web"]);
    assert.deepEqual(parseMentoringDomains(null), []);
  });
});
