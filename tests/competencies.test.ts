/**
 * Tests unitaires — règles de maîtrise des compétences (#289).
 * Run: npx tsx --test tests/competencies.test.ts
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  MASTERY_MAX_SCORE,
  computeMastery,
  levelForScore,
  type CompetencyEvidenceLike,
} from "../src/lib/competencies";

function ev(
  sourceId: string,
  status: "VALIDATED" | "REJECTED",
  weight = 1,
  sourceType = "MISSION_SUBMISSION",
): CompetencyEvidenceLike {
  return { sourceType, sourceId, status, weight };
}

describe("levelForScore", () => {
  test("seuils explicites", () => {
    assert.equal(levelForScore(0), "none");
    assert.equal(levelForScore(1), "discovered");
    assert.equal(levelForScore(2), "practiced");
    assert.equal(levelForScore(3), "validated");
    assert.equal(levelForScore(5), "mastered");
    assert.equal(levelForScore(99), "mastered");
    assert.equal(levelForScore(Number.NaN), "none");
  });
});

describe("computeMastery", () => {
  test("aucune preuve → none", () => {
    const r = computeMastery([]);
    assert.equal(r.level, "none");
    assert.equal(r.score, 0);
    assert.equal(r.validatedCount, 0);
  });

  test("la participation rejetée ne donne aucune maîtrise", () => {
    const r = computeMastery([ev("a", "REJECTED"), ev("b", "REJECTED")]);
    assert.equal(r.level, "none");
    assert.equal(r.score, 0);
    assert.equal(r.rejectedOnlyCount, 2);
  });

  test("une source validée compte une seule fois (meilleur poids)", () => {
    const r = computeMastery([ev("a", "VALIDATED", 1), ev("a", "VALIDATED", 3)]);
    assert.equal(r.validatedCount, 1);
    assert.equal(r.score, 3);
    assert.equal(r.level, "validated");
  });

  test("récidive : rejet puis validation → validée une fois", () => {
    const r = computeMastery([ev("a", "REJECTED"), ev("a", "VALIDATED")]);
    assert.equal(r.validatedCount, 1);
    assert.equal(r.rejectedOnlyCount, 0);
    assert.equal(r.level, "discovered");
  });

  test("récidive : validation puis rejet → la validation reste acquise", () => {
    const r = computeMastery([ev("a", "VALIDATED"), ev("a", "REJECTED")]);
    assert.equal(r.validatedCount, 1);
    assert.equal(r.level, "discovered");
  });

  test("poids borné 1..3 par source", () => {
    const r = computeMastery([ev("a", "VALIDATED", 99), ev("b", "VALIDATED", 0)]);
    assert.equal(r.score, 4); // 3 + 1
  });

  test("score plafonné", () => {
    const many = Array.from({ length: 10 }, (_, i) => ev(`s${i}`, "VALIDATED", 3));
    const r = computeMastery(many);
    assert.equal(r.score, MASTERY_MAX_SCORE);
    assert.equal(r.level, "mastered");
    assert.ok(r.reasons.includes("score-capped"));
  });
});
