# HASHCODE REBOOT

Plateforme d'onboarding communautaire HASHCODE : landing → profiling guidé →
carte de profil générée → branchement (accès WhatsApp immédiat ou invitation
manuelle) → espace membre (dashboard, ateliers, missions, mentorat) et espace
admin. Déployable sur **Vercel** ou en **Docker/VPS** avec **PostgreSQL**.

> Inventaire complet des pages et API : [`docs/inventaire-pages-api.md`](docs/inventaire-pages-api.md)
> (généré par `npm run inventory:routes`).

## Stack

- **Next.js 16** (App Router) + TypeScript + Tailwind CSS 4 + shadcn/ui
- **Prisma 6** + **PostgreSQL**
- **Resend** (emails transactionnels, API HTTP directe, sans SDK)
- Zustand, TanStack Query/Table, Zod
- **nextjs-toploader** (barre de progression lime)
- Package manager : **Bun** (lockfile `bun.lock`)

## Démarrage rapide

Prérequis : Bun 1.x (ou Node 20+), une base PostgreSQL (branche `dev`
recommandée pour le local).

```bash
bun install
cp .env.example .env   # puis renseigner les valeurs (voir ci-dessous)
bunx prisma migrate deploy   # applique les migrations existantes
bun run dev                 # http://localhost:3000
```

## Variables d'environnement

Voir `.env.example` (jamais de secret commité — `.env` est ignoré).
Noms lus par le code, dans l'ordre d'importance :

| Variable | Usage |
|---|---|
| `DATABASE_URL` | Connexion Postgres (runtime et migrations CLI). Fournie par la stack Docker, à partir de `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` |
| `BETTER_AUTH_SECRET` | Secret de signature des sessions Better Auth (membre + 2FA) |
| `ADMIN_REQUIRE_2FA` | `=1` pour forcer la 2FA TOTP des operators (désactivé par défaut) |
| `NEXT_PUBLIC_WHATSAPP_URL` | Lien communauté WhatsApp côté client (requis, aucune valeur en dur) |
| `WHATSAPP_URL` | Idem, côté serveur (prioritaire sur la précédente, aucune valeur en dur) |
| `RESEND_API_KEY` / `EMAIL_FROM` | Envoi + vérification Resend |
| `BREVO_FALLBACK_ON_429` | `=1` pour activer le fallback Brevo quand Resend retourne 429 |
| `SENTRY_DSN` | DSN Sentry côté serveur (optionnel, monitoring erreurs) |
| `NEXT_PUBLIC_SENTRY_DSN` | DSN Sentry côté client (optionnel) |
| `CRON_SECRET` | Bearer du keepalive (`/api/cron/keepalive`), 32 octets hex |
| `PRISMA_LOG_QUERIES` | `=1` pour réactiver les logs `prisma:query` (silencieux par défaut) |
| `TESTING` | `=1` pour activer le guard anti-écriture (tests d'intégration uniquement) |

> Le rôle admin n'est pas une variable d'environnement : il vit en base dans
> `Member.adminRole` (`operator`, `viewer` ou `null`), posé via
> `scripts/ensure-admin.ts` ou depuis l'UI admin.

## Scripts

| Commande | Effet |
|---|---|
| `bun run dev` | Dev local `:3000` |
| `bun run build` | Build + copie standalone cross-platform |
| `bun run vercel-build` | `prisma generate && prisma migrate deploy && next build` (Vercel) |
| `bun run lint` | ESLint (doit rester vert) |
| `bun run test:unit` | Tests unitaires (auth, rate-limit, OTP, magic-links, open-redirect, AuditLog, gardes admin…) |
| `bun run test:integration` | Tests d'intégration read-only (auth flow, endpoints, audit-log, activity) |
| `bun run test:e2e` | Playwright (voir `playwright.config.ts`) |
| `bun run inventory:routes` | Régénère `docs/inventaire-pages-api.md` |
| `bun run validate` | `typecheck` + `lint` + tests unitaires + rôles admin + mentorat + parrainage |
| `bun run typecheck` | `tsc --noEmit` (0 erreur attendue) |
| `bun run db:generate` | Régénère le client Prisma |
| `bun run db:migrate` | `prisma migrate dev` (jamais en prod) |
| `bun run db:push` / `db:reset` | **Local uniquement** — destructeurs — dev |

## Routes

Inventaire exhaustif (pages par rôle, API par domaine) :
[`docs/inventaire-pages-api.md`](docs/inventaire-pages-api.md).

- `/` — landing + profiling ; `/login` → `/verify-otp` → dashboard.
- `/dashboard/*` — espace membre (profil, agenda, ateliers, missions, mentorat, parrainage, récompenses).
- `/admin/*` — espace admin : session membre + `Member.adminRole` (operator/viewer).
- `/api/health` — public : `{ status: ok|degraded|down, checks: {db, mail, routes} }`, 200 sauf DB down → 503.
- `/api/cron/keepalive` — `SELECT 1`, protégé par `CRON_SECRET`.
Conventions : erreurs FR (`{ error }`), 400/401/404/422/429/503, `Retry-After`
sur 429, exports plafonnés à 2000 lignes (`X-Export-Truncated`).

## Admin

Connexion **par code OTP membre** (Better Auth `emailOTP`, `/login` →
`/verify-otp`), puis cookie de session `better-auth.session_token` HttpOnly.
Accès déterminé par `Member.adminRole` (`operator` = accès complet, `viewer` =
lecture seule, `null` = pas admin), fail-closed. `operator` seul en écriture +
CSRF same-origin sur les mutations. **2FA TOTP** disponible (`/admin/setup-2fa`),
forçable pour les operators via `ADMIN_REQUIRE_2FA=1`, avec récupération par un
autre operator (`/api/admin/admins/reset-2fa`).

Domaines couverts : membres (stats, recherche, filtres, notes, actions
groupées, import/export, blacklist), événements, ateliers, missions, mentorat,
segments, récompenses, templates email, journal d'audit et d'activité. Voir
[`docs/auth-admin.md`](docs/auth-admin.md) et
[`docs/admin-authorization-matrix.md`](docs/admin-authorization-matrix.md).

## Mails (Resend primaire + Brevo fallback)

`src/lib/email/transport.ts` (routage Resend/Brevo) +
`src/lib/email/builders.ts` (templates : welcome, invitation, waitlist,
engagement, vérification, relance, OTP, changement de statut, événements,
mentorat, parrainage…), coquille commune `src/lib/email-templates/shell.ts`
(table 600px, CSS inline, préheader). `sendEmail` ne lève jamais, timeout 8s,
fallback Brevo sur 429 (opt-in `BREVO_FALLBACK_ON_429`).
`POST /api/admin/test-email` (operator, Zod) pour tester.
`POST /api/webhooks/resend` (signature Svix + anti-replay 5min, fail-closed
en prod) : bounces/complaints/suppressions → blacklist + `EmailEvent`,
delivered/opened/clicked → analytics. `GET /api/health` vérifie la clé via
`GET /domains` (cache 30 min).

## Espace membre

Connexion par OTP 6 chiffres (`/login` → `/verify-otp`, anti-énumération),
lien magique 1-clic ou Google OAuth ; session Better Auth
`better-auth.session_token` (30 j, sliding). Pages principales : `/account`
(redirect vers `/dashboard/settings`), `/dashboard` (statut, orientation,
prochaines étapes, agenda), `/dashboard/agenda` (RSVP), `/dashboard/profile`
(vitrine + partage public `/profile/[id]`), `/dashboard/settings`,
`/dashboard/ateliers`, `/dashboard/missions`, `/dashboard/mentoring`,
`/dashboard/referral`, `/dashboard/rewards`. Voir
[`docs/espace-membre.md`](docs/espace-membre.md) et l'inventaire
[`docs/inventaire-pages-api.md`](docs/inventaire-pages-api.md).

Proxy Edge (`src/proxy-guard.ts`) : vérifie la présence du cookie de session,
sans dépendance lourde (pas de Prisma/DB dans le bundle Edge). Validation
réelle via `getSession()` dans les API routes et layouts serveur. Guard
`TESTING=1` sur les routes d'écriture (`src/lib/test-guard.ts`).

## Santé & keepalive

le keepalive ne s'applique qu'aux hébergeurs qui suspendent le compute (Vercel/Neon) — sur VPS natif, il est sans objet
quelle requête le réveille. Le plan **Hobby Vercel interdit les crons < 1/jour**,
donc le keepalive passe par un cron **externe** :

1. `CRON_SECRET` dans `.env` + dashboard Vercel (Production/Preview/Development).
2. Job gratuit **cron-job.org** : toutes les 4 min,
   `GET https://<app>.vercel.app/api/cron/keepalive` avec
   `Authorization: Bearer <CRON_SECRET>`.
3. Au boot, `src/instrumentation.ts` loggue l'état DB/mails/routes (console
   uniquement, ne bloque jamais).

⚠️ Pinger toutes les 4 min ≈ compute toujours allumé ≈ ~180 CU-h/mois, au-delà
des ~100 CU-h gratuites → suspension au quota. Alternative acceptée : vivre
avec les cold starts (~1 s au réveil).

## Déploiement Vercel

1. Lier le projet à la config fournie (variables `POSTGRES_*` tout seul).
2. Poser le rôle admin en base (`Member.adminRole = "operator"`, voir `scripts/ensure-admin.ts`) + renseigner `CRON_SECRET` dans les vars du projet.
3. Push sur `main` : `vercel-build` migre (`migrate deploy`) puis build.
4. Créer le job cron-job.org (section précédente).

## UX & Loading

Barre de progression **nextjs-toploader** (lime `#C5F441`) dans `layout.tsx`.
Fallbacks de chargement : `loading.tsx` global (racine), dashboard et admin
(squelettes animés). Le `ProfilingFlow` utilise un fallback spinner dynamique
(`dynamic(..., { ssr: false })`). Le bouton WhatsApp est **facultatif** pendant
le profiling — un bandeau post-conversion sur l'écran de résultat propose de
remplir le numéro (remplissage unique, via `POST /api/account/phone`).

## Sécurité des tests

**Problème résolu :** les tests d'intégration tournent contre la base de
production (pas de base dev séparée). Pour éviter la pollution :

1. **`src/lib/test-guard.ts`** — guard `blockIfTesting()` sur 14 handlers
   d'écriture (POST/PATCH/DELETE). Retourne 403 quand `TESTING=1`.
2. **Tests intégration read-only** — aucun POST ne crée de données en base.
   Seuls les GET/verify/logout sont testés.
3. **Usage :** `TESTING=1 node --test tests/integration.test.cjs`

Routes protégées : `events` (POST), `events/[id]` (PATCH, DELETE),
`events/[id]/rsvp` (POST, DELETE), `members` (POST), `members/[id]` (PATCH, DELETE),
`members/[id]/invite` (POST), `members/import` (POST), `members/bulk` (POST),
`analytics` (POST), `account/phone` (POST), `account/profile` (PATCH).

## Limites connues (V1)

- Auth admin = code OTP membre (Better Auth `emailOTP`) + `Member.adminRole`
  (`viewer`/`operator`), avec 2FA TOTP optionnelle et forçage operator
  activable (`ADMIN_REQUIRE_2FA=1`). Pas de mot de passe ni de passcode partagé.
- Rate-limit Upstash Redis + fallback mémoire (par isolate en dégradé).
- Exports plafonnés (2000 lignes, `X-Export-Truncated`), sans streaming.
- Notifications événement : email uniquement, ciblage domaine/niveau
  (via `notifyWhere`), compteur pré-envoi, audit trail, sans retry auto.
- Analytics fire-and-forget, sans retry client.
- `reactStrictMode: true`, `typescript.ignoreBuildErrors: false` — le build
  casse sur erreur de type (ESLint + `tsc --noEmit` font foi).

## Structure

```
src/app/            pages (/[locale] : /, /login, /verify-*, /profile/[id],
                    /account, /dashboard/*, /admin/*) + routes /api/*
                    + loading.tsx (fallback global, dashboard, admin)
src/components/     brand/, reboot/ (landing, profiling, dashboard, admin/*),
                    auth/, ui/ (shadcn)
src/lib/            db, admin-auth (+roles/CSRF/audit), account-auth/otp/data,
                    blacklist, email/ (transport + builders), rate-limit,
                    orientation/, profiling/, workshops/, mentoring-*,
                    events-validation, test-guard, analytics, health
prisma/             schema.prisma (Postgres) + migrations/
scripts/            inventory-routes.mjs, ensure-admin.ts, migrate.ts,
                    generate-crontab.ts, import-*.mjs, collect-email-metrics.ts
tests/              unitaires (*.test.cjs/ts), intégration read-only, e2e/ Playwright
```
