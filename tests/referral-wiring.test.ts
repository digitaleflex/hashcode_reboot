/**
 * Tests de câblage QA #290 — invariants de sécurité/idempotence qui ne
 * peuvent pas être prouvés par une fonction pure sans base de données.
 *
 * On lit la source : si quelqu'un retire le verrou, le claim atomique ou la
 * garde RBAC/CSRF, le test casse. Run: npx tsx --test tests/referral-wiring.test.ts
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.join(__dirname, "..");
const read = (file: string) => fs.readFileSync(path.join(ROOT, file), "utf8");
const indexOfOrFail = (src: string, needle: string, label: string) => {
  const index = src.indexOf(needle);
  assert.ok(index >= 0, `${label} : motif introuvable → ${needle}`);
  return index;
};

describe("attribution des points de parrainage", () => {
  const src = read("src/lib/referral.ts");

  test("claim atomique pending → validated (updateMany conditionnel)", () => {
    assert.match(
      src,
      /tx\.referral\.updateMany\(\{\s*where:\s*\{[^}]*status:\s*"pending"/,
      "le passage à validated doit être conditionné au statut pending",
    );
    assert.ok(src.includes("claimed.count === 0"), "le second appel doit être un no-op");
  });

  test("le ledger est écrit dans la MÊME transaction que le claim", () => {
    const txStart = indexOfOrFail(src, "$transaction(async (tx)", "transaction");
    const claim = indexOfOrFail(src, "tx.referral.updateMany", "claim");
    const ledger = indexOfOrFail(src, "tx.pointsLedger.create", "ledger");
    assert.ok(txStart < claim && claim < ledger, "ordre claim → ledger attendu");
  });

  test("les règles passent par canCreditReferral (auto-parrainage, statut, APPROVED)", () => {
    assert.ok(src.includes("canCreditReferral"));
    assert.ok(src.includes("referee: { select: { profileStatus: true } }"));
  });
});

describe("déclencheurs d'attribution", () => {
  test("PATCH /api/members/[id] crédite quand le statut passe à APPROVED", () => {
    const src = read("src/app/api/members/[id]/route.ts");
    assert.ok(src.includes('import { creditReferralPoints } from "@/lib/referral"'));
    const approval = indexOfOrFail(
      src,
      'if (statusTransition?.to === "APPROVED")',
      "garde APPROVED",
    );
    const credit = indexOfOrFail(src, "await creditReferralPoints(id)", "appel crédit");
    assert.ok(approval < credit, "le crédit doit suivre la garde APPROVED");
  });

  test("les autres chemins d'approbation créditent aussi (signup, invite, bulk, complete-profile)", () => {
    for (const file of [
      "src/app/api/members/route.ts",
      "src/app/api/members/[id]/invite/route.ts",
      "src/app/api/members/bulk/route.ts",
      "src/app/api/account/complete-profile/route.ts",
    ]) {
      assert.ok(read(file).includes("creditReferralPoints"), `crédit absent : ${file}`);
    }
  });

  test("capture ?ref= câblée de la landing à l'inscription", () => {
    const landing = read("src/app/[locale]/page.tsx");
    assert.ok(landing.includes("getOrCreateReferralCode()"));
    assert.ok(landing.includes("ref: getReferralCode()"));
    assert.ok(read("src/app/api/members/route.ts").includes("refParsed"));
  });

  test("le lien de parrainage vient de la session (pas d'oracle sur un id arbitraire)", () => {
    const src = read("src/app/api/referral/link/route.ts");
    assert.ok(src.includes("getSession()"));
    assert.ok(src.includes("session.member.id"));
    assert.ok(!src.includes("searchParams"), "aucun memberId fourni par le client");
  });
});

describe("échange de récompenses (atomicité)", () => {
  // La logique métier vit dans le service (testable), la route ne fait que
  // l'appeler : on vérifie les invariants là où ils sont implémentés.
  const route = read("src/app/api/rewards/exchange/route.ts");
  const src = read("src/lib/rewards.ts");

  test("la route délègue au service transactionnel", () => {
    assert.ok(route.includes("exchangeReward"));
  });

  test("verrou de la ligne membre AVANT la lecture du solde", () => {
    const lock = indexOfOrFail(src, "FOR UPDATE", "verrou membre");
    const balance = indexOfOrFail(src, "tx.pointsLedger.aggregate", "lecture solde");
    assert.ok(lock < balance, "le solde doit être lu sous verrou");
    assert.ok(src.includes('"Member"'));
  });

  test("décision centralisée + décrément de stock conditionnel", () => {
    assert.ok(src.includes("canExchangeReward"));
    assert.match(
      src,
      /tx\.reward\.updateMany\(\{\s*where:\s*\{[^}]*stock:\s*\{\s*gt:\s*0\s*/,
      "le stock doit être décrémenté sous condition stock > 0",
    );
  });
});

describe("permissions admin des récompenses", () => {
  const list = read("src/app/api/admin/rewards/route.ts");
  const item = read("src/app/api/admin/rewards/[id]/route.ts");

  test("lecture = viewer, écriture = operator", () => {
    assert.ok(list.includes('requireAdminRole(req, "viewer")'));
    assert.ok(list.includes('requireAdminRole(req, "operator")'));
    assert.equal(
      (item.match(/requireAdminRole\(req, "operator"\)/g) ?? []).length,
      2,
      "PATCH et DELETE doivent exiger operator",
    );
  });

  test("chaque écriture exige le CSRF", () => {
    for (const [label, src] of [
      ["POST catalogue", list],
      ["PATCH [id]", item],
      ["DELETE [id]", item],
    ] as const) {
      const role = src.indexOf('requireAdminRole(req, "operator")');
      const csrf = src.indexOf("if (!checkCSRF(req))");
      assert.ok(role >= 0 && csrf > role, `${label} : CSRF après rôle attendu`);
    }
  });

  test("les actions CRUD sont journalisées (audit)", () => {
    for (const action of ['"reward.create"', '"reward.update"', '"reward.delete"']) {
      assert.ok((list + item).includes(action), `audit manquant : ${action}`);
    }
  });
});

describe("affichage membre", () => {
  test("parrainage et récompenses accessibles depuis la sidebar du dashboard", () => {
    const src = read("src/app/[locale]/dashboard/_components/DashboardSidebar.tsx");
    assert.ok(src.includes('href: "/dashboard/referral"'));
    assert.ok(src.includes('href: "/dashboard/rewards"'));
  });

  test("anti-doublon structurel : un filleul ne peut avoir qu'un parrain", () => {
    const schema = read("prisma/schema.prisma");
    assert.match(schema, /refereeId\s+String\s+@unique/);
  });
});
