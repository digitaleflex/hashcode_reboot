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

## 5. 2FA — état et recommandation

**État actuel** : pas de 2FA sur l'accès admin réel. L'ancienne 2FA TOTP
n'était branchée que sur l'instance nominative ; elle a été retirée de l'UI
pour ne pas donner une fausse assurance.

**Pourquoi ne pas forcer tout de suite** :

1. la 2FA Better Auth (`twoFactor`) devrait être activée sur l'instance
   **membre**, pas sur l'instance legacy ;
2. il faut un parcours de récupération sûr (codes de secours, reset par un
   autre operator, support) avant tout forçage ;
3. il faut une période de transition pour les operators déjà en place.

**Plan recommandé** :

1. Activer le plugin `twoFactor` sur l'auth membre + UI d'enrôlement dans
   `/dashboard/settings`.
2. Fournir les codes de secours et une procédure de reset opérée par un autre
   operator (auditée).
3. Forcer la 2FA pour les `operator` uniquement, après annonce et période de
   grâce ; les `viewer` restent optionnels.
4. Ajouter un test de non-accès si 2FA requise mais absente.

---

## 6. Nettoyage legacy restant

Le code nominatif est supprimé (`/api/admin-auth`, `src/lib/auth/admin*.ts`,
pages 2FA/reset). Les tables Prisma (`AdminUser`, `AdminSession`,
`AdminAccount`, `AdminVerification`, `AdminInvitation`, `AdminKey`) restent
inertes. Leur suppression demande une migration Prisma dédiée :

1. vérifier qu'aucun `AdminSession`/`AdminInvitation` actif ne subsiste ;
2. supprimer les modèles du schéma + migration ;
3. retirer les mentions historiques de ce document.

---

## 7. Tests

```bash
npm run test:admin-roles            # rôles, matrice, garde-fous (pur)
node --test tests/admin-route-guards.test.cjs  # gardes/CSRF/cookies (statique)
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
