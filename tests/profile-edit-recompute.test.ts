/**
 * Tests — Recalcul profil + orientation (déterminisme).
 * Run: npx tsx --test tests/profile-edit-recompute.test.ts
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { generateProfile } from "../src/lib/profiling/engine";
import {
  orientationEngine,
  ORIENTATION_ENGINE_VERSION,
} from "../src/lib/orientation/engine";
import type { ProfileAnswers } from "../src/lib/profiling/types";

function base(overrides: Partial<ProfileAnswers> = {}): ProfileAnswers {
  return {
    firstName: "Ama",
    lastName: "",
    email: "ama@example.com",
    phone: "",
    country: "BJ",
    city: "",
    primaryDomain: "web",
    level: "beginner",
    goal: "project",
    availability: "2-5h",
    learningStyle: "practice",
    mentoringInterest: "no",
    threeMonthGoal: "Construire ma première interface web et la publier.",
    ...overrides,
  };
}

describe("profile-edit recompute", () => {
  test("déterminisme generateProfile + evaluate", () => {
    const p = base();
    assert.deepEqual(generateProfile(p), generateProfile(p));
    const o1 = orientationEngine.evaluate(p);
    const o2 = orientationEngine.evaluate(p);
    assert.deepEqual(o1, o2);
    assert.equal(o1.engineVersion, ORIENTATION_ENGINE_VERSION);
  });

  test("web/beginner → WEB BUILDER, edit level=advanced → WEB ARCHITECT", () => {
    const before = generateProfile(base()).archetype;
    assert.equal(before, "WEB BUILDER");
    const after = generateProfile(base({ level: "advanced" }));
    assert.equal(after.archetype, "WEB ARCHITECT");
    assert.ok(!after.tags.includes("BEGINNER"));
    assert.ok(after.tags.includes("ADVANCED"));
  });

  test("primaryDomain web → ai → AI EXPLORER + tags", () => {
    const after = generateProfile(base({ primaryDomain: "ai" }));
    assert.equal(after.archetype, "AI EXPLORER");
    assert.ok(after.tags.includes("AI"));
    assert.ok(!after.tags.includes("WEB"));
  });

  test("profil partiel → INSUFFICIENT_DATA, pas de throw", () => {
    const partial = base({ primaryDomain: undefined, level: undefined });
    const o = orientationEngine.evaluate(partial);
    assert.equal(o.status, "INSUFFICIENT_DATA");
    assert.equal(o.recommendations.length, 0);
  });

  test("orientation suit le domaine (domains + archetype profil)", () => {
    const o1 = orientationEngine.evaluate(base());
    const o2 = orientationEngine.evaluate(base({ primaryDomain: "ai" }));
    assert.ok(o1.domains.includes("web"));
    assert.ok(o2.domains.includes("ai"));
    assert.notDeepEqual(o1.scores, o2.scores);
  });
});
