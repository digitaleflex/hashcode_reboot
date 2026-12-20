/**
 * Rétention #153 / #291 — politique pure, sans DB.
 * Run: tsx --test tests/retention.test.ts
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  RETENTION,
  purgeCutoffs,
  purgeExpired,
  type PurgeDb,
} from "../src/lib/retention";

const NOW = new Date("2026-10-15T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86400000);

/**
 * Faux db « historique » : uniquement les 4 tables techniques.
 * `member` est volontairement absent → rétro-compatibilité de PurgeDb.
 */
function fakeDb(calls: string[]): PurgeDb {
  const table = (name: string, count: number) => ({
    deleteMany: async (args: unknown) => {
      calls.push(`${name}:${JSON.stringify(args)}`);
      return { count };
    },
  });
  return {
    profilingDraft: table("drafts", 2),
    analyticsEvent: table("analytics", 5),
    memberEmailLog: table("emailLogs", 3),
    emailProviderMetric: table("metrics", 7),
  };
}

interface FakeMember {
  id: string;
  email: string;
  deletedAt: Date | null;
  updatedAt: Date;
  lastActivityAt: Date | null;
}

/** Éligibilité = même règle que retention.ts (activité réelle, repli updatedAt). */
function isInactive(m: FakeMember, args: any): boolean {
  if (m.deletedAt !== null) return false;
  const cutoff: Date = args.where.OR[0].lastActivityAt.lt;
  return m.lastActivityAt ? m.lastActivityAt < cutoff : m.updatedAt < cutoff;
}

interface FakeUser {
  id: string;
  email: string;
  twoFactorEnabled: boolean;
}

/**
 * Faux db complet : members en mémoire + auth liée par email.
 * `$transaction` exécute le callback sur le même faux db (les assertions
 * portent sur l'état final, pas sur l'atomicité du faux).
 */
function fakeFullDb(
  calls: string[],
  members: FakeMember[],
  users: FakeUser[],
): PurgeDb {
  const db: PurgeDb = {
    profilingDraft: { deleteMany: async () => ({ count: 0 }) },
    analyticsEvent: { deleteMany: async () => ({ count: 0 }) },
    memberEmailLog: { deleteMany: async () => ({ count: 0 }) },
    emailProviderMetric: { deleteMany: async () => ({ count: 0 }) },
    member: {
      count: async (args: any) => {
        calls.push(`member.count:${JSON.stringify(args)}`);
        return members.filter((m) => isInactive(m, args)).length;
      },
      findMany: async (args: any) => {
        calls.push(`member.findMany:${JSON.stringify(args)}`);
        return members
          .filter((m) => isInactive(m, args))
          .map((m) => ({ id: m.id, email: m.email }));
      },
      updateMany: async (args: any) => {
        calls.push(`member.updateMany:${JSON.stringify(args)}`);
        const ids = new Set<string>(args.where.id.in);
        let count = 0;
        for (const m of members) {
          if (ids.has(m.id) && m.deletedAt === null) {
            m.deletedAt = args.data.deletedAt;
            count++;
          }
        }
        return { count };
      },
    },
    session: {
      deleteMany: async (args: any) => {
        calls.push(`session.deleteMany:${JSON.stringify(args)}`);
        return { count: args.where.user.email.in.length };
      },
    },
    user: {
      findMany: async (args: any) => {
        calls.push(`user.findMany:${JSON.stringify(args)}`);
        const emails = new Set<string>(args.where.email.in);
        return users
          .filter((u) => emails.has(u.email))
          .map((u) => ({ id: u.id }));
      },
      updateMany: async (args: any) => {
        calls.push(`user.updateMany:${JSON.stringify(args)}`);
        const ids = new Set<string>(args.where.id.in);
        let count = 0;
        for (const u of users) {
          if (ids.has(u.id)) {
            u.twoFactorEnabled = args.data.twoFactorEnabled;
            count++;
          }
        }
        return { count };
      },
    },
    twoFactor: {
      deleteMany: async (args: any) => {
        calls.push(`twoFactor.deleteMany:${JSON.stringify(args)}`);
        return { count: args.where.userId.in.length };
      },
    },
    $transaction: async (fn) => fn(db),
  };
  return db;
}

describe("politique : durées versionnées", () => {
  test("bornes saines (jamais de purge agressive par défaut)", () => {
    assert.ok(RETENTION.draftCompletedDays >= 30, "convertis : grâce support");
    assert.ok(RETENTION.draftAbandonedRelancedDays >= 90, "abandonnés : relance J+7 intouchable");
    assert.ok(RETENTION.analyticsDays >= 365, "mesures : 13 mois CNIL");
  });

  test("cutoffs cohérents avec now injecté", () => {
    const cut = purgeCutoffs(NOW);
    assert.equal(
      cut.draftsCompletedBefore.getTime(),
      daysAgo(RETENTION.draftCompletedDays).getTime(),
    );
    assert.ok(cut.draftsAbandonedBefore < cut.draftsCompletedBefore);
    assert.ok(cut.eventsBefore < cut.draftsAbandonedBefore);
  });

  test("member : 3 ans d'inactivité", () => {
    assert.equal(RETENTION.memberInactiveDays, 1095);
    assert.equal(
      purgeCutoffs(NOW).membersInactiveBefore.getTime(),
      daysAgo(1095).getTime(),
    );
  });
});

describe("purgeExpired : périmètre strict", () => {
  test("requêtes ciblées (jamais de deleteMany sans where)", async () => {
    const calls: string[] = [];
    const counts = await purgeExpired(fakeDb(calls), NOW);
    assert.deepEqual(counts, {
      drafts: 4,
      analytics: 5,
      emailLogs: 3,
      providerMetrics: 7,
      // Pas de `member` injecté → aucun membre compté ni purgé.
      membersEligible: 0,
      membersPurged: 0,
    });
    assert.equal(calls.length, 5);
    for (const c of calls) {
      assert.ok(c.includes('"where"'), `deleteMany ciblé : ${c}`);
    }
    const draftsCalls = calls.filter((c) => c.startsWith("drafts:"));
    assert.equal(draftsCalls.length, 2, "convertis ET abandonnés-relancés");
    // Abandonnés éligibles relance préservés : completedAt NULL + relanceSentAt NULL exclus.
    assert.ok(
      draftsCalls.some((c) => c.includes('"completedAt":null')),
      "clause abandonnés explicite",
    );
    // Métriques purgées au jour métrique, pas au createdAt (backfills).
    assert.ok(
      calls.some((c) => c.startsWith("metrics:") && c.includes('"date"')),
      "métriques au champ date",
    );
  });

  test("dry-run par défaut : compte mais ne modifie aucun membre", async () => {
    const calls: string[] = [];
    const members: FakeMember[] = [
      { id: "m1", email: "old@example.com", deletedAt: null, updatedAt: daysAgo(1200), lastActivityAt: null },
    ];
    const users: FakeUser[] = [
      { id: "u1", email: "old@example.com", twoFactorEnabled: true },
    ];
    const db = fakeFullDb(calls, members, users);

    const counts = await purgeExpired(db, NOW);

    assert.equal(counts.membersEligible, 1);
    assert.equal(counts.membersPurged, 0);
    assert.equal(members[0].deletedAt, null, "aucun soft-delete en dry-run");
    assert.equal(users[0].twoFactorEnabled, true, "2FA intact en dry-run");
    assert.ok(!calls.some((c) => c.startsWith("session.deleteMany:")));
    assert.ok(!calls.some((c) => c.startsWith("twoFactor.deleteMany:")));
    assert.ok(!calls.some((c) => c.startsWith("member.updateMany:")));
    // Comptage ciblé : actifs seulement, cutoff sur updatedAt.
    const countCall = calls.find((c) => c.startsWith("member.count:"));
    assert.ok(countCall);
    assert.ok(countCall.includes('"deletedAt":null'));
    assert.ok(countCall.includes('"updatedAt"'));
  });

  test("purge réelle : seulement les membres éligibles, déjà supprimés exclus", async () => {
    const calls: string[] = [];
    const members: FakeMember[] = [
      // Éligible : inactif > 3 ans, actif.
      { id: "m1", email: "old@example.com", deletedAt: null, updatedAt: daysAgo(1200), lastActivityAt: null },
      // Récent : protégé.
      { id: "m2", email: "recent@example.com", deletedAt: null, updatedAt: daysAgo(10), lastActivityAt: null },
      // Déjà soft-deleted : exclu même si très ancien.
      { id: "m3", email: "gone@example.com", deletedAt: daysAgo(5), updatedAt: daysAgo(2000), lastActivityAt: null },
    ];
    const users: FakeUser[] = [
      { id: "u1", email: "old@example.com", twoFactorEnabled: true },
      { id: "u2", email: "recent@example.com", twoFactorEnabled: true },
      { id: "u3", email: "gone@example.com", twoFactorEnabled: true },
    ];
    const db = fakeFullDb(calls, members, users);

    const counts = await purgeExpired(db, NOW, { purgeMembers: true });

    assert.equal(counts.membersEligible, 1);
    assert.equal(counts.membersPurged, 1);
    assert.ok(members[0].deletedAt instanceof Date, "éligible soft-deleted");
    assert.equal(members[1].deletedAt, null, "récent intact");
    assert.equal(members[2].deletedAt!.getTime(), daysAgo(5).getTime(), "déjà supprimé inchangé");
    // Sessions révoquées uniquement pour l'email éligible.
    const sessionCall = calls.find((c) => c.startsWith("session.deleteMany:"));
    assert.ok(sessionCall);
    assert.ok(sessionCall.includes("old@example.com"));
    assert.ok(!sessionCall.includes("recent@example.com"));
    // 2FA du user lié supprimé + flag désactivé.
    const twoFactorCall = calls.find((c) => c.startsWith("twoFactor.deleteMany:"));
    assert.ok(twoFactorCall);
    assert.ok(twoFactorCall.includes('"u1"'));
    assert.ok(!twoFactorCall.includes('"u2"'));
    assert.equal(users[0].twoFactorEnabled, false);
    assert.equal(users[1].twoFactorEnabled, true);
    // Jamais de suppression physique : updateMany, pas deleteMany sur member.
    assert.ok(!calls.some((c) => c.startsWith("member.deleteMany:")));
    assert.ok(calls.some((c) => c.startsWith("member.updateMany:")));
  });

  test("l'activité réelle prime sur updatedAt", async () => {
    const calls: string[] = [];
    const members: FakeMember[] = [
      // Ligne Member ancienne mais activité récente → protégé.
      { id: "m4", email: "actif@example.com", deletedAt: null, updatedAt: daysAgo(2000), lastActivityAt: daysAgo(10) },
      // Ligne Member récente (modif admin) mais activité ancienne → éligible.
      { id: "m5", email: "inactif@example.com", deletedAt: null, updatedAt: daysAgo(10), lastActivityAt: daysAgo(2000) },
    ];
    const db = fakeFullDb(calls, members, []);

    const counts = await purgeExpired(db, NOW, { purgeMembers: true });

    assert.equal(counts.membersEligible, 1);
    assert.equal(counts.membersPurged, 1);
    assert.equal(members[0].deletedAt, null, "activité récente protège");
    assert.ok(members[1].deletedAt instanceof Date, "inactivité réelle purge");
  });
});
