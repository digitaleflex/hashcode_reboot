/**
 * Tests unitaires — capture du paramètre `?ref=` (attribution du parrain).
 *
 * On simule le navigateur (window.location + localStorage) : aucun serveur,
 * aucun DOM réel. Run: npx tsx --test tests/referral-capture.test.ts
 */

import { test, describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

import { getOrCreateReferralCode, getReferralCode } from "../src/lib/analytics";

const REF_KEY = "hashcode:reboot:ref";

function uninstallBrowser(): void {
  delete (globalThis as { window?: unknown }).window;
  delete (globalThis as { localStorage?: unknown }).localStorage;
}

function installBrowser(options: {
  search?: string;
  stored?: Record<string, string>;
  throwOnGet?: boolean;
}): Map<string, string> {
  const store = new Map(Object.entries(options.stored ?? {}));
  (globalThis as { window?: unknown }).window = {
    location: { search: options.search ?? "" },
  };
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem(key: string) {
      if (options.throwOnGet) throw new Error("Storage denied");
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
  };
  return store;
}

describe("capture ?ref= (referral)", () => {
  beforeEach(uninstallBrowser);
  afterEach(uninstallBrowser);

  test("hors navigateur (SSR) : null, sans crash", () => {
    assert.equal(getOrCreateReferralCode(), null);
    assert.equal(getReferralCode(), null);
  });

  test("capture et persiste le code de la première visite", () => {
    const store = installBrowser({ search: "?ref=member_abc123" });
    assert.equal(getOrCreateReferralCode(), "member_abc123");
    assert.equal(store.get(REF_KEY), "member_abc123");
    assert.equal(getReferralCode(), "member_abc123");
  });

  test("premier toucher gagne : un code déjà stocké n'est pas écrasé", () => {
    installBrowser({
      search: "?ref=nouveau_parrain",
      stored: { [REF_KEY]: "premier_parrain" },
    });
    assert.equal(getOrCreateReferralCode(), "premier_parrain");
    assert.equal(getReferralCode(), "premier_parrain");
  });

  test("ref vide ou absent → null et rien n'est stocké", () => {
    for (const search of ["", "?ref=", "?utm_source=x"]) {
      uninstallBrowser();
      const store = installBrowser({ search });
      assert.equal(getOrCreateReferralCode(), null, `search=${search}`);
      assert.equal(store.has(REF_KEY), false);
    }
  });

  test("ref trop long (> 64) ignoré (contrat serveur z.string().max(64))", () => {
    const store = installBrowser({ search: `?ref=${"a".repeat(65)}` });
    assert.equal(getOrCreateReferralCode(), null);
    assert.equal(store.has(REF_KEY), false);
  });

  test("ref exactement 64 caractères accepté", () => {
    const code = "b".repeat(64);
    const store = installBrowser({ search: `?ref=${code}` });
    assert.equal(getOrCreateReferralCode(), code);
    assert.equal(store.get(REF_KEY), code);
  });

  test("localStorage indisponible (mode privé strict) : null, sans crash", () => {
    installBrowser({ search: "?ref=member_abc123", throwOnGet: true });
    assert.equal(getOrCreateReferralCode(), null);
    assert.equal(getReferralCode(), null);
  });
});
