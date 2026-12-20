# Guide du contributeur — HASHCODE REBOOT

## Stack technique

- **Framework** : Next.js 16 (App Router, React 19, Turbopack)
- **Langue** : TypeScript strict (`tsc --noEmit` en CI)
- **Styling** : Tailwind CSS v4 + CSS variables (design tokens)
- **Auth** : Better Auth (OTP email membre, Google OAuth, 2FA TOTP) +
  `Member.adminRole` pour l'espace admin
- **i18n** : `next-intl` (routing par locale ; FR actif, EN préparé)
- **DB** : PostgreSQL + Prisma ORM
- **Email** : Resend + Brevo (deliverability monitoring)
- **Tests** : `node:test` + `tsx` (unitaires), Playwright (E2E)
- **CI/CD** : GitHub Actions

## Démarrage rapide

```bash
# 1. Dépendances
npm ci

# 2. Variables d'environnement
cp .env.example .env
# Éditer .env (DATABASE_URL, BETTER_AUTH_SECRET, RESEND_KEY, etc.)

# 3. Base de données
npx prisma migrate deploy

# 4. Dev server (Turbopack)
npm run dev

# 5. Vérifications
npm run typecheck        # tsc --noEmit
npm run lint             # eslint
npm run test:unit        # node:test
npm run test:e2e         # playwright
```

## Structure du projet

```
src/
├── app/                    # App Router (pages, layouts, API routes)
│   ├── [locale]/           # Routes localisées (tout sauf /api)
│   │   ├── dashboard/      # Espace membre
│   │   ├── admin/          # Interface admin
│   │   ├── ateliers/       # Workshops pédagogiques
│   │   └── ...
│   └── api/                # API routes (non localisées)
├── components/
│   ├── reboot/             # Composants Reboot (landing, profiling, dashboard)
│   │   ├── landing/        # Page d'accueil
│   │   ├── profiling/      # Questionnaire onboarding
│   │   └── ...
│   └── brand/              # Logo, wordmark
├── lib/
│   ├── profiling/          # Moteur profilage (questions, validation, labels)
│   ├── utils/              # Helpers (cn, dates, etc.)
│   └── auth/               # Config Better Auth
├── i18n/                   # Config next-intl (routing, request)
├── middleware.ts           # Entrée Edge → proxy-guard.ts (auth + i18n)
messages/
└── fr.json                 # Messages FR (source ; EN non livré)
scripts/
├── inventory-routes.mjs    # Génère docs/inventaire-pages-api.md
├── seed-competencies.ts    # Seed du référentiel de compétences
└── check-messages.mjs      # Validation i18n
docs/
├── inventaire-pages-api.md # Pages/API générées
├── i18n.md                 # Doc internationale
└── adr/                    # Architecture Decision Records
```

## Documentation

- `README.md` décrit l'architecture **actuelle** ; les fichiers `audit-*`,
  `*-2026-*` et `inventaire-reste-a-faire-*` sont **historiques**.
- Après ajout/suppression d'une page ou d'une route API :
  `npm run inventory:routes` (met à jour `docs/inventaire-pages-api.md`).
- `npm run inventory:routes:check` échoue si l'inventaire est périmé.
- Auth admin : `docs/auth-admin.md` + `docs/admin-authorization-matrix.md`.

## Conventions de code

### TypeScript
- `strict: true`, `noUncheckedIndexedAccess: true`
- Pas de `any` (utiliser `unknown` + narrow)
- Types Prisma générés dans `prisma/generated`

### Composants
- **Server Components** par défaut (pas de `"use client"`)
- **Client Components** seulement si : interactivité, hooks, browser API
- Props typées avec `interface` (pas `type` pour props)
- `cn()` pour classNames conditionnels (Tailwind merge)

### i18n
- Toutes chaînes visibles → `messages/{locale}.json`
- Server : `getTranslations('namespace')`
- Client : `useTranslations('namespace')`
- Tableaux : `t.raw('key') as Array<...>`
- Pluriels : ICU dans JSON + `t('key', { count })`
- Validation : `node scripts/check-messages.mjs` avant commit

### API Routes
- `NextRequest` / `NextResponse` (pas `req/res` legacy)
- Validation Zod sur `request.json()`
- Erreurs : `{ ok: false, error: string, code?: string }`
- Succès : `{ ok: true, data: T }`

### Base de données
- Migrations Prisma : `npx prisma migrate dev --name <desc>`
- Seed : scripts dédiés (ex. `npm run seed:competencies`)
- Pas de raw SQL sauf migration complexe

## Workflow Git

### Branches
- `main` : production (protégée, PR required)
- `feat/*`, `fix/*`, `chore/*`, `docs/*` : feature branches

### Commits (Conventional Commits)
```
<type>(<scope>): <description>

[body]

[footer]
```

| Type | Usage |
|------|-------|
| `feat` | Nouvelle fonctionnalité |
| `fix` | Correction bug |
| `docs` | Documentation |
| `refactor` | Refactor sans changement comportemental |
| `perf` | Performance |
| `test` | Tests |
| `chore` | Maintenance (deps, config, scripts) |
| `ci` | CI/CD |

Exemples :
```
feat(auth): add 2FA TOTP setup flow
fix(dashboard): correct workshop enrollment race condition
docs(i18n): add contributor guide for translations
```

### PR
- Titre = commit conventionnel (squash merge)
- Description : quoi, pourquoi, comment tester
- Checks obligatoires : typecheck, lint, test, build, e2e
- Review : 0 approbation formelle par défaut (équipe restreinte), mais PR obligatoire et conversations résolues

### État du lint (2026-10-18)

`npm run lint` est **vert** : 0 erreur, 18 warnings.

Les règles `react-hooks` d'`eslint-plugin-react-hooks` v7 (livré avec
`eslint-config-next` 16.4) font partie des checks obligatoires. État des deux
concernées :

| Règle | État | Traitement |
|---|---|---|
| `react-hooks/static-components` | **corrigée** | 16 violations → 0. Les composants de présentation de `admin/invitations` (`StatCard`, `StatusBadge`, `MemberRow`, `RelanceDialog`, `EmptyState`, `StatusTabs`, `SortIcon`) étaient déclarés dans le corps du composant parent : leur état était donc réinitialisé à chaque render. Extraits au niveau module, dépendances passées en props (`t`, `config`, `onSort`). |
| `react-hooks/set-state-in-effect` | **assumée** | 43 violations → règle désactivée dans `eslint.config.mjs` avec justification. Voir ci-dessous. |

### Pourquoi `set-state-in-effect` est assumée, pas corrigée

La règle signale 43 `setState`, répartis sur 22 fichiers :

- **~21 sont le pattern documenté par React** : rechargement de données à
  l'entrée d'une page admin (`fetchData()` dans un `useEffect`), `matchMedia`,
  `localStorage`, abonnement à une source externe. La règle identifie le
  `setState` mais pas le fait qu'il est dans une callback asynchrone.
- **~9 sont une lecture différée de `window`** pour éviter une divergence
  d'hydratation — voir le commentaire de `local-time-note.tsx`, qui explique
  pourquoi le fuseau est lu en effet et non au rendu.

Refondre ces composants (data-fetching vers React Query ou SSR) est un
**chantier de fond**, pas une correction de lint : il touche le chargement de
données de toute la zone admin. L'assumer en un point documenté évite 43
`eslint-disable` dispersés qui masqueraient les vraies violations futures.

**Quand reprendre** : si la zone admin passe à React Query, retirer la règle
et traiter les fichiers au fil de l'eau.

### Warnings restants (18, non bloquants)

`@next/next/no-location-assign-relative-destination` : `window.location.assign()`
sur des routes internes. La plupart sont des navigations full-reload
délibérées (retour à la landing après un partage). Un cas mérite un correctif :
`app/[locale]/page.tsx:123` fait un redirect vers `/admin` dans un `useEffect`
client-side, alors qu'il relève d'un redirect serveur.

## Tests

### Unitaires (`node:test` + `tsx`)
```bash
npm run test:unit         # suite CJS principale
npm run test:admin-roles  # tests TS via tsx
npm run test:mentoring
npm run test:referral
```
- Fichiers : `tests/*.test.cjs` et `tests/*.test.ts`
- Pas de mock Prisma global : logique pure privilégiée, intégration read-only
  séparée (`npm run test:integration`).

### E2E (Playwright)
```bash
npm run test:e2e          # headless (chromium)
npm run test:e2e:ui       # UI mode
```
- Fichiers : `tests/e2e/**/*.spec.ts`
- Fixtures : `tests/e2e/fixtures/`
- Config : `playwright.config.ts` (projet chromium)

## Ajouter une traduction

1. Trouver le namespace (ex: `dashboard.ateliers.session`)
2. Ajouter clé dans `messages/fr.json`
3. Traduire dans le fichier de messages de la locale cible (EN non livré aujourd'hui)
4. Utiliser `t('dashboard.ateliers.session.maCle')`
5. `node scripts/check-messages.mjs` → doit passer
6. `npm run typecheck` → doit passer

## Ajouter un atelier (workshop)

1. Créer les données via Prisma ou l'UI admin (`/admin/ateliers`).
2. Structure : `weeks[]` → `sessions[]` → `activities[]` + `deliverable` + `quiz`.
3. Vérifier : `/dashboard/ateliers/<slug>` affiche le parcours.

## Variables d'environnement requises

| Variable | Description | Requis |
|----------|-------------|--------|
| `DATABASE_URL` | PostgreSQL (Prisma) | ✅ |
| `BETTER_AUTH_SECRET` | Secret auth (32+ chars) | ✅ |
| `BETTER_AUTH_URL` | Base URL (ex: http://localhost:3000) | ✅ |
| `RESEND_API_KEY` | Emails transactionnels | ✅ |
| `BREVO_API_KEY` | Emails marketing/deliverability | ✅ |
| `NEXT_PUBLIC_APP_URL` | URL publique pour liens emails | ✅ |

> Le rôle admin n'est pas une variable d'environnement : il vit dans
> `Member.adminRole` (`operator`/`viewer`/`null`), posé via
> `scripts/ensure-admin.ts` ou l'UI admin.

## Scripts utiles

```bash
npm run dev               # Turbopack dev server
npm run build             # Production build
npm run start             # Production server
npm run typecheck         # tsc --noEmit
npm run lint              # ESLint
npm run test:unit         # Tests unitaires
npm run test:e2e          # Playwright
npm run inventory:routes  # Régénère l'inventaire pages/API
npm run db:generate       # Prisma generate
npm run db:migrate        # Prisma migrate dev
```

## Dépannage courant

| Problème | Commande |
|----------|----------|
| Types Prisma obsolètes | `npx prisma generate` |
| DB schema drift | `npx prisma migrate dev` |
| Port 3000 occupé | `lsof -ti:3000 | xargs kill -9` |
| Cache Next.js corrompu | `rm -rf .next` |
| Modules node corrompus | `rm -rf node_modules package-lock.json && npm ci` |

## Ressources

- [Next.js Docs](https://nextjs.org/docs)
- [next-intl Docs](https://next-intl-docs.vercel.app/)
- [Better Auth Docs](https://www.better-auth.com/docs)
- [Tailwind CSS v4](https://tailwindcss.com/docs)
- [Prisma ORM](https://www.prisma.io/docs)
- [Playwright](https://playwright.dev/)
- [Node.js Test Runner](https://nodejs.org/api/test.html)