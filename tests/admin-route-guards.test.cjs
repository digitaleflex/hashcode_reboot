/**
 * Garde-fous statiques de l'espace admin (#286) — assertions sur texte source.
 *
 * Run: node --test tests/admin-route-guards.test.cjs
 *
 * Ce test ne remplace pas des tests d'intégration avec session, mais il
 * verrouille les invariants qui ne doivent jamais régresser :
 *  - toute route /api/admin/** est gardée (sauf liste blanche explicite) ;
 *  - toute mutation admin vérifie le CSRF ;
 *  - l'accès admin ne lit JAMAIS le cookie nominatif déprécié ;
 *  - le rôle est relu en base à chaque requête (révocation immédiate) ;
 *  - Member.adminRole n'est écrit que par des routes gardées.
 */
const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

function walk(dir, predicate, acc = []) {
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(rel, predicate, acc);
    else if (predicate(rel)) acc.push(rel);
  }
  return acc;
}

const adminRoutes = walk(
  "src/app/api/admin",
  (p) => p.endsWith("/route.ts") || p === "src/app/api/admin/route.ts",
).sort();

/**
 * Routes sans garde de session, par design :
 *  - invite/verify : le jeton d'invitation EST l'authentification (public) ;
 *  - logout        : déconnexion, CSRF suffit (aucune donnée lue) ;
 *  - stats         : simple ré-export de /api/stats, qui porte la garde.
 */
const UNGUARDED_BY_DESIGN = new Set([
  "src/app/api/admin/invite/verify/route.ts",
  "src/app/api/admin/logout/route.ts",
  "src/app/api/admin/stats/route.ts",
]);

describe("/api/admin/** — garde de session", () => {
  test("l'inventaire n'est pas vide", () => {
    assert.ok(adminRoutes.length > 30, `routes trouvées: ${adminRoutes.length}`);
  });

  for (const file of adminRoutes) {
    test(`${file} est gardée`, () => {
      if (UNGUARDED_BY_DESIGN.has(file)) return;
      const src = read(file);
      assert.match(
        src,
        /requireAdminRole\(|isAdminAuthed\(/,
        `${file} n'appelle ni requireAdminRole ni isAdminAuthed`,
      );
    });
  }
});

describe("/api/admin/** — CSRF sur les mutations", () => {
  const MUTATION = /export async function (POST|PUT|PATCH|DELETE)/;

  for (const file of adminRoutes) {
    test(`${file} vérifie le CSRF si mutation`, () => {
      const src = read(file);
      if (!MUTATION.test(src)) return;
      assert.match(src, /checkCSRF\(req\)/, `${file} expose une mutation sans checkCSRF`);
    });
  }
});

describe("séparation des cookies admin / membre", () => {
  test("la garde admin ne lit jamais l'auth nominative dépréciée", () => {
    const src = read("src/lib/admin-auth.ts");
    assert.doesNotMatch(src, /@\/lib\/auth\/admin/);
    assert.doesNotMatch(src, /ADMIN_SESSION_COOKIE|hashcode-admin\.session_token/);
  });

  test("le proxy n'accepte pas le cookie nominatif pour /admin", () => {
    const src = read("src/proxy-guard.ts");
    assert.doesNotMatch(src, /hashcode-admin/);
    assert.match(src, /better-auth\.session_token/);
  });

  test("plus aucune instance Better Auth admin nominative", () => {
    const files = walk(
      "src",
      (p) => (p.endsWith(".ts") || p.endsWith(".tsx")) && /cookiePrefix\s*:/.test(read(p)),
    );
    assert.deepEqual(files, []);
    assert.equal(fs.existsSync(path.join(ROOT, "src/lib/auth/admin.ts")), false);
  });
});

describe("rôle admin relu en base (révocation immédiate)", () => {
  const src = read("src/lib/admin-auth.ts");

  test("lit Member.adminRole + deletedAt à chaque requête", () => {
    assert.match(src, /db\.member\.findUnique/);
    assert.match(src, /adminRole:\s*true/);
    assert.match(src, /deletedAt:\s*true/);
  });

  test("fail-closed : membre supprimé, blacklisté ou rôle inconnu ⇒ refus", () => {
    assert.match(src, /member\.deletedAt/);
    assert.match(src, /isEmailBlacklisted\(email\)/);
    assert.match(src, /normalizeAdminRole\(member\.adminRole\)/);
  });

  test("la matrice de permission est centralisée (pure, testée)", () => {
    assert.match(src, /hasAdminPermission\(/);
  });
});

describe("Member.adminRole n'est écrit que par des routes gardées", () => {
  const apiFiles = walk("src/app/api", (p) => p.endsWith("/route.ts"));
  const writers = apiFiles.filter((p) =>
    /adminRole:\s*(nextRole|role|target|null)|data\.adminRole\s*=/.test(read(p)),
  );

  test("liste blanche des écrivains", () => {
    assert.deepEqual(writers.sort(), [
      "src/app/api/admin/admins/route.ts",
      "src/app/api/admin/invite/route.ts",
      "src/app/api/members/[id]/route.ts",
    ]);
  });

  for (const file of writers) {
    test(`${file} est une route admin gardée`, () => {
      const src = read(file);
      assert.match(src, /requireAdminRole\(/);
      assert.match(src, /checkCSRF\(req\)/);
    });
  }
});
