/**
 * Tests unitaires — machine à états mentorat (#287).
 * Run: npx tsx --test tests/mentoring.test.ts
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  canAdminDeclineRequest,
  canMentorRespond,
  canScheduleSession,
  nextMentorshipStatus,
} from "../src/lib/mentoring";

describe("transitions mentorat", () => {
  test("le mentor ne répond qu'à une affectation PENDING", () => {
    assert.equal(canMentorRespond("PENDING"), true);
    for (const s of ["ACTIVE", "PAUSED", "ENDED", "DECLINED"]) {
      assert.equal(canMentorRespond(s), false, s);
    }
  });

  test("accepter / refuser depuis PENDING", () => {
    assert.equal(nextMentorshipStatus("PENDING", "accept"), "ACTIVE");
    assert.equal(nextMentorshipStatus("PENDING", "decline"), "DECLINED");
  });

  test("aucune transition depuis un état final", () => {
    assert.equal(nextMentorshipStatus("ACTIVE", "accept"), null);
    assert.equal(nextMentorshipStatus("DECLINED", "accept"), null);
    assert.equal(nextMentorshipStatus("ENDED", "decline"), null);
  });

  test("séances seulement sur un suivi ACTIVE/PAUSED", () => {
    assert.equal(canScheduleSession("ACTIVE"), true);
    assert.equal(canScheduleSession("PAUSED"), true);
    assert.equal(canScheduleSession("PENDING"), false);
    assert.equal(canScheduleSession("DECLINED"), false);
    assert.equal(canScheduleSession("ENDED"), false);
  });

  test("l'admin peut refuser une demande en attente ou déjà matchée", () => {
    assert.equal(canAdminDeclineRequest("PENDING"), true);
    assert.equal(canAdminDeclineRequest("MATCHED"), true);
    assert.equal(canAdminDeclineRequest("CANCELLED"), false);
  });
});
