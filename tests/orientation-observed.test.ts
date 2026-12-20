/**
 * Tests — M5 boucle comportementale (toObservedSignals, pure).
 *
 * Teste le VRAI code TS via tsx. Le loader DB (`loadObservedSignals`)
 * n'est pas testé ici (adaptateur fin, I/O) — la normalisation pure
 * couvre la logique de la boucle OBSERVE → RE-SCORE.
 *
 * Run:  tsx --test tests/orientation-observed.test.ts
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { toObservedSignals, type ObservedSignalInput } from "../src/lib/orientation/observed";
import {
  buildLayeredProfile,
  isObservedEmpty,
} from "../src/lib/profiling/dynamicProfile";
import { resolveOrientation } from "../src/lib/orientation/resolve";
import type { ProfileAnswers } from "../src/lib/profiling/types";

const BASE_INPUT: ObservedSignalInput = {
  workshopsStarted: 0,
  workshopsCompleted: 0,
  eventsJoined: 0,
  mentoringRequested: false,
  invitationClicks: 0,
  invitationAccepted: false,
  invitationSent: false,
  activityDates: [],
};

function profile(overrides: Partial<ProfileAnswers> = {}): ProfileAnswers {
  return {
    firstName: "Ama",
    lastName: "D.",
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

describe("m5 — toObservedSignals", () => {
  test("entrée vide → signaux nuls + lastActivityAt null", () => {
    const s = toObservedSignals({
      workshopsStarted: 0,
      workshopsCompleted: 0,
      eventsJoined: 0,
      mentoringRequested: false,
      invitationClicks: 0,
      invitationAccepted: false,
      invitationSent: false,
      activityDates: [],
    });
    assert.deepEqual(s, {
      workshopsStarted: 0,
      workshopsCompleted: 0,
      eventsJoined: 0,
      eventsAttended: 0,
      quizzesPassed: 0,
      missionsApproved: 0,
      competenciesValidated: 0,
      mentoringRequested: false,
      recosAccepted: 0,
      recosIgnored: 0,
      lastActivityAt: null,
      observedDominantDomain: undefined,
    });
    assert.ok(isObservedEmpty(s));
  });

  test("activité mixte → compteurs + dernière date (max)", () => {
    const s = toObservedSignals({
      workshopsStarted: 2,
      workshopsCompleted: 1,
      eventsJoined: 3,
      mentoringRequested: true,
      invitationClicks: 0,
      invitationAccepted: false,
      invitationSent: true,
      activityDates: [
        "2026-09-01T10:00:00.000Z",
        new Date("2026-10-01T10:00:00.000Z"),
        null,
        "not-a-date",
      ],
    });
    assert.equal(s.workshopsStarted, 2);
    assert.equal(s.eventsJoined, 3);
    assert.equal(s.lastActivityAt, "2026-10-01T10:00:00.000Z");
    assert.ok(!isObservedEmpty(s));
  });

  test("invitation acceptée → recosAccepted ≥ 1, jamais recosIgnored", () => {
    const s = toObservedSignals({
      workshopsStarted: 0,
      workshopsCompleted: 0,
      eventsJoined: 0,
      mentoringRequested: false,
      invitationClicks: 0,
      invitationAccepted: true,
      invitationSent: true,
      activityDates: [],
    });
    assert.ok(s.recosAccepted >= 1);
    assert.equal(s.recosIgnored, 0);
  });

  test("invitation envoyée sans clic ni acceptation → recosIgnored = 1", () => {
    const s = toObservedSignals({
      workshopsStarted: 0,
      workshopsCompleted: 0,
      eventsJoined: 0,
      mentoringRequested: false,
      invitationClicks: 0,
      invitationAccepted: false,
      invitationSent: true,
      activityDates: [],
    });
    assert.equal(s.recosAccepted, 0);
    assert.equal(s.recosIgnored, 1);
  });

  test("compteurs négatifs ou NaN → normalisés à 0", () => {
    const s = toObservedSignals({
      workshopsStarted: -5,
      workshopsCompleted: Number.NaN,
      eventsJoined: 2.9,
      mentoringRequested: false,
      invitationClicks: 0,
      invitationAccepted: false,
      invitationSent: false,
      activityDates: [],
    });
    assert.equal(s.workshopsStarted, 0);
    assert.equal(s.workshopsCompleted, 0);
    assert.equal(s.eventsJoined, 2);
  });

  test("déterministe : même entrée → même sortie", () => {
    const input = {
      workshopsStarted: 1,
      workshopsCompleted: 1,
      eventsJoined: 1,
      mentoringRequested: true,
      invitationClicks: 2,
      invitationAccepted: true,
      invitationSent: true,
      activityDates: ["2026-08-15T12:00:00.000Z"],
    };
    assert.deepEqual(toObservedSignals(input), toObservedSignals(input));
  });

  test("domaine dominant déduit des activités vérifiées", () => {
    const s = toObservedSignals({
      ...BASE_INPUT,
      domainActivity: ["ai", "ai", "web", null, "hack"],
    });
    assert.equal(s.observedDominantDomain, "ai");
  });

  test("aucune activité de domaine → pas de domaine dominant", () => {
    assert.equal(
      toObservedSignals({ ...BASE_INPUT, domainActivity: [] }).observedDominantDomain,
      undefined,
    );
  });
});

describe("m5 — observation → re-score (effet réel)", () => {
  test("RSVP seul : aucun upgrade de niveau ni changement de domaine", () => {
    const observed = toObservedSignals({
      ...BASE_INPUT,
      eventsJoined: 5,
      activityDates: ["2026-10-01T10:00:00.000Z"],
    });
    const layered = buildLayeredProfile(profile(), observed);
    assert.equal(layered.levelUpgradeSuggested, false);
    assert.equal(layered.domainAffinityShift, null);
    assert.equal(layered.effectiveLevel, "beginner");
    assert.ok(layered.explanations.includes("factor:rsvp-unverified=5"));
  });

  test("2 ateliers terminés : upgrade de niveau suggéré", () => {
    const observed = toObservedSignals({ ...BASE_INPUT, workshopsCompleted: 2 });
    const layered = buildLayeredProfile(profile(), observed);
    assert.equal(layered.levelUpgradeSuggested, true);
    assert.equal(layered.effectiveLevel, "practicing");
    assert.ok(layered.explanations.includes("level:upgrade-suggested"));
  });

  test("2 quiz réussis : preuve validée, upgrade", () => {
    const observed = toObservedSignals({ ...BASE_INPUT, quizzesPassed: 2 });
    const layered = buildLayeredProfile(profile(), observed);
    assert.equal(layered.levelUpgradeSuggested, true);
    assert.ok(layered.explanations.includes("factor:validated-completions=2"));
  });

  test("2 missions approuvées : preuve validée, upgrade", () => {
    const observed = toObservedSignals({ ...BASE_INPUT, missionsApproved: 2 });
    assert.equal(buildLayeredProfile(profile(), observed).levelUpgradeSuggested, true);
  });

  test("compétences validées : projection, jamais un second compteur d'upgrade", () => {
    const observed = toObservedSignals({ ...BASE_INPUT, competenciesValidated: 2 });
    const layered = buildLayeredProfile(profile(), observed);
    assert.equal(layered.levelUpgradeSuggested, false);
    assert.ok(layered.explanations.includes("factor:competencies-projection=2"));
  });

  test("activité vérifiée suffisante + domaine dominant : affinité déplacée", () => {
    const observed = toObservedSignals({
      ...BASE_INPUT,
      workshopsCompleted: 3,
      domainActivity: ["ai", "ai", "ai"],
    });
    const layered = buildLayeredProfile(profile(), observed);
    assert.equal(layered.domainAffinityShift, "ai");
    assert.ok(layered.explanations.includes("domain:affinity-shift"));
    assert.ok(layered.explanations.includes("factor:domain-activity=ai"));
  });

  test("le niveau effectif change réellement le score d'orientation", () => {
    const declared = profile();
    const observed = toObservedSignals({ ...BASE_INPUT, workshopsCompleted: 2 });

    const without = resolveOrientation(declared, null, []);
    const withObserved = resolveOrientation(declared, observed, []);

    assert.equal(withObserved.usedEffectiveLevel, true);
    assert.ok(
      withObserved.orientation.scores.builder > without.orientation.scores.builder,
      `builder sans=${without.orientation.scores.builder} avec=${withObserved.orientation.scores.builder}`,
    );
  });
});
