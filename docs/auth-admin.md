# Auth Admin — session membre + `Member.adminRole`

> **Statut (2026-12-11)** : source de vérité unique = session **membre**
> Better Auth (`better-auth.session_token`, OTP email) + `Member.adminRole`
> (`operator` / `viewer`). L'ancienne instance nominative (`AdminUser`,
> cookie `hashcode-admin.session_token`) a été **retirée du code** : plus de
> route `/api/admin-auth`, plus de client ni de pages 2FA/reset. Seuls les
> modèles Prisma inertes restent à supprimer par migration.

---

## 1. Modèle d'accès

| Élément | Valeur |
|---|---|
| Authentification | Session membre Better Auth, OTP email |
| Autorisation | `Member.adminRole` : `operator`, `viewer` ou `null` |
| Cookie | `better-auth.session_token` (préfixe `__Secure-` en HTTPS) |
| Résolution | À **chaque requête** : session → email → member (DB) → rôle |
| Fail-closed | Membre absent/supprimé, email blacklisté, rôle inconnu ⇒ refus |

`src/lib/admin-auth.ts` ne lit que ce chemin. Un cookie membre ne suffit pas :
il faut aussi un `Member.adminRole` valide. Un membre non-admin authentifié
est redirigé vers `/login` par le layout admin.

### Rôles

| Rôle | Lecture | Écriture / opérations sensibles |
|---|---|---|
| `viewer` | oui (ressources `viewer`) | non |
| `operator` | oui | oui |
| `null` / inconnu | non | non |

La matrice de permission est pure et testée :
`hasAdminPermission(role, required)` dans `src/lib/admin-roles.ts`.

Un changement de rôle, une révocation d'accès ou un reset 2FA **révoque les
sessions** de la personne concernée : l'effet est immédiat, elle se reconnecte
par OTP.

---

## 2. Pages `/admin/**`

- `src/proxy-guard.ts` (Edge) exige le cookie membre pour toute page
  `/admin/*`, sauf le redirecteur public `/admin/login`.
- `src/app/[locale]/admin/layout.tsx` (Node) résout le rôle en base et
  redirige si absent. Le proxy ne peut pas lire la DB en Edge.
- `/admin/login` → redirection vers `/login?next=/admin`.
- `/admin/login/reset` et `/admin/setup-2fa` → redirigent (parcours nominatif
  déprécié).

---

## 3. Routes API

Voir la matrice complète : [`docs/admin-authorization-matrix.md`](./admin-authorization-matrix.md).

Invariants vérifiés par `tests/admin-route-guards.test.cjs` :

- toute route `/api/admin/**` porte une garde (`requireAdminRole` /
  `isAdminAuthed`), sauf liste blanche explicite (jeton public, logout,
  ré-export) ;
- toute mutation admin vérifie le CSRF (`checkCSRF`) ;
- `Member.adminRole` n'est écrit que par des routes gardées ;
- les changements de rôle sont **transactionnels avec leur audit**
  (`AuditLog`), jamais un update suivi d'un audit best-effort.

Garde-fous métier (`src/lib/admin-roles.ts`) :

- auto-révocation / auto-rétrogradation interdite ;
- dernier `operator` protégé ;
- changement de rôle tracé (`admin.role-change`, `admin.invite`,
  `admin.revoke`).

---

## 4. Séparation des cookies

| Cookie | Instance | Ouvre l'espace admin ? |
|---|---|---|
| `better-auth.session_token` | membre (`src/lib/auth/index.ts`) | oui, **si** `Member.adminRole` valide |
| `hashcode-admin.session_token` | nominative legacy (code supprimé) | **non** |

Aucune route admin n'importe la session nominative pour autoriser. Le cookie
legacy n'est plus lu nulle part ; `/api/admin/logout` l'efface simplement des
navigateurs qui l'ont encore.

---

## 5. 2FA

**Implémentée sur la session membre** (plugin Better Auth `twoFactor`,
`allowPasswordless: true` car les membres n'ont pas de mot de passe).

| Élément | Détail |
|---|---|
| Enrôlement | `/admin/setup-2fa` : QR TOTP local + codes de secours + validation d'un premier code |
| Connexion | après l'OTP, `twoFactorRedirect` → `/verify-2fa` (code TOTP ou code de secours) |
| Données | `User.twoFactorEnabled` + table `TwoFactor` (secret chiffré, codes hashés) |
| Forçage operators | `ADMIN_REQUIRE_2FA=1` → un operator sans 2FA est redirigé vers l'enrôlement |
| Récupération | un autre operator réinitialise depuis `/admin/settings` → `POST /api/admin/admins/reset-2fa` (audité) |
| Auto-reset | interdit : on utilise ses codes de secours |

Le forçage est **opt-in** par variable d'environnement : le temps de la
transition, on peut activer la 2FA sans risquer de verrouiller les operators
existants. `viewer` n'est jamais forcé.

> ⚠️ `ADMIN_REQUIRE_2FA=1` suppose qu'au moins deux operators ont la 2FA (ou
> des codes de secours sauvegardés) pour éviter un verrouillage collectif.

---

## 6. Nettoyage legacy

Le code nominatif est supprimé (`/api/admin-auth`, `src/lib/auth/admin*.ts`,
client, pages 2FA/reset, emails d'invitation admin).

La migration `20261219010000_drop_legacy_admin_auth` supprime les tables
`AdminUser`, `AdminSession`, `AdminAccount`, `AdminVerification`,
`AdminInvitation` et `AdminKey`. Elle est **protégée** : elle échoue avec une
exception si l'une de ces tables contient encore des lignes, plutôt que de
supprimer des données. En cas d'échec en production : archiver/vérifier le
contenu, puis relancer `prisma migrate deploy`.

`TwoFactor` est conservée : elle porte la 2FA des membres.

---

## 7. Tests

```bash
npm run test:admin-roles            # rôles, matrice, garde-fous (pur)
node --test tests/admin-route-guards.test.cjs  # gardes/CSRF/cookies (statique)
node --env-file=.env --test --test-name-pattern "RBAC admin" tests/integration.test.cjs
                                   # négatif réel : viewer, anonyme, révocation, cookie legacy
npm run validate                   # typecheck + lint + unit
```

---

## 8. Fichiers

| Fichier | Rôle |
|---|---|
| `src/lib/admin-auth.ts` | Résolution session membre + rôle, CSRF, gardes |
| `src/lib/admin-roles.ts` | Logique pure : normalisation, permissions, garde-fous |
| `src/lib/auth/index.ts` | Auth membre Better Auth (OTP) |
| `src/proxy-guard.ts` | Garde Edge des pages `/admin` |
| `src/app/[locale]/admin/layout.tsx` | Garde serveur (rôle en DB) |
| `src/app/api/admin/admins/route.ts` | Rôles admin (PATCH/DELETE) + audit |
| `src/app/api/admin/invite/route.ts` | Attribution de rôle à un membre |
| `tests/admin-roles.test.ts` | Tests unitaires de la matrice |
| `tests/admin-route-guards.test.cjs` | Invariants statiques des routes |
