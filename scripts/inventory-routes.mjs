#!/usr/bin/env node
/**
 * Génère docs/inventaire-pages-api.md à partir du filesystem.
 *
 *   node scripts/inventory-routes.mjs           # écrit le fichier
 *   node scripts/inventory-routes.mjs --check   # échoue si le fichier est périmé
 *
 * Aucune dépendance : les rôles/domaines sont déduits des préfixes de chemin,
 * et la garde API est un INDICE textuel (à vérifier dans le code).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "docs", "inventaire-pages-api.md");

function walk(dir, predicate, acc = []) {
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(rel, predicate, acc);
    else if (predicate(rel)) acc.push(rel);
  }
  return acc;
}

const toPosix = (p) => p.split(path.sep).join("/");

function pageRoute(file) {
  const rel = toPosix(file).replace("src/app/[locale]", "").replace(/\/page\.tsx$/, "");
  return rel || "/";
}

function pageRole(route) {
  if (route.includes("[...rest]")) return "Catch-all / 404";
  if (route.startsWith("/admin")) return "Admin";
  if (route.startsWith("/dashboard") || route.startsWith("/account")) return "Membre";
  if (route.startsWith("/login") || route.startsWith("/verify-")) return "Public / auth";
  if (route.startsWith("/profile") || route === "/") return "Public";
  return "Autre";
}

function apiRoute(file) {
  return toPosix(file).replace(/^src\/app\/api/, "/api").replace(/\/route\.ts$/, "");
}

function apiDomain(route) {
  const first = route.split("/")[2] ?? "";
  const labels = {
    account: "Compte membre",
    admin: "Administration",
    auth: "Authentification membre",
    cron: "Cron",
    webhooks: "Webhooks providers",
    public: "Public",
    health: "Santé",
    events: "Événements",
    members: "Membres",
    workshops: "Ateliers",
    missions: "Missions",
    referral: "Parrainage",
    rewards: "Récompenses",
    stats: "Statistiques",
    export: "Exports",
    profiling: "Profiling",
    profile: "Profil public",
    community: "Communauté",
    consents: "Consentements",
    analytics: "Analytics",
    invite: "Invitations",
  };
  return labels[first] ?? first ?? "(racine)";
}

function methods(file) {
  const src = fs.readFileSync(path.join(ROOT, file), "utf8");
  return [...src.matchAll(/export async function (GET|POST|PUT|PATCH|DELETE)/g)]
    .map((m) => m[1])
    .filter((m, i, all) => all.indexOf(m) === i);
}

function guardHint(file) {
  const src = fs.readFileSync(path.join(ROOT, file), "utf8");
  const roles = [...src.matchAll(/requireAdminRole\([^,]+,\s*"(viewer|operator)"\)/g)].map(
    (m) => m[1],
  );
  if (roles.includes("operator") && roles.includes("viewer")) {
    return "admin (viewer+/operator selon méthode)";
  }
  if (roles.includes("operator")) return "admin operator";
  if (roles.includes("viewer")) return "admin viewer+";
  if (/isAdminAuthed\(/.test(src)) return "admin (tout rôle)";
  if (/CRON_SECRET/.test(src)) return "cron secret";
  if (/verify.*signature|svix|webhook/i.test(src)) return "webhook/provider";
  if (/getSession\(/.test(src)) return "membre";
  return "public ou mixte (à vérifier)";
}

const pages = walk("src/app/[locale]", (p) => p.endsWith("/page.tsx"))
  .map((file) => ({ route: pageRoute(file), role: pageRole(pageRoute(file)), file: toPosix(file) }))
  .sort((a, b) => a.route.localeCompare(b.route));

const apis = walk("src/app/api", (p) => p.endsWith("/route.ts"))
  .map((file) => ({
    route: apiRoute(file),
    domain: apiDomain(apiRoute(file)),
    methods: methods(file).join(", ") || "?",
    guard: guardHint(file),
  }))
  .sort((a, b) => a.route.localeCompare(b.route));

const lines = [
  "# Inventaire pages & API",
  "",
  "> Généré par `node scripts/inventory-routes.mjs` (`npm run inventory:routes`).",
  "> Ne pas éditer à la main. La colonne « garde » est un indice textuel :",
  "> la source de vérité reste le code de chaque route.",
  "",
  `## Pages (${pages.length})`,
  "",
  "| Rôle | Route | Fichier |",
  "|---|---|---|",
  ...pages.map((p) => `| ${p.role} | \`${p.route}\` | \`${p.file}\` |`),
  "",
  `## API (${apis.length})`,
  "",
  "| Domaine | Route | Méthodes | Garde (indice) |",
  "|---|---|---|---|",
  ...apis.map(
    (a) => `| ${a.domain} | \`${a.route}\` | ${a.methods} | ${a.guard} |`,
  ),
  "",
];

const content = lines.join("\n");
if (process.argv.includes("--check")) {
  const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
  if (current !== content) {
    console.error("docs/inventaire-pages-api.md est périmé : relance `npm run inventory:routes`.");
    process.exit(1);
  }
  console.log("Inventaire à jour.");
} else {
  fs.writeFileSync(OUT, content);
  console.log(
    `docs/inventaire-pages-api.md écrit : ${pages.length} pages, ${apis.length} routes API.`,
  );
}
