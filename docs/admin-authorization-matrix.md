# Matrice d'autorisation admin

> Générée à partir du code au 2026-12-11 (#286). Source de vérité :
> `src/lib/admin-auth.ts` + gardes de chaque route.

## Légende

| Garde | Signification |
|---|---|
| `any` (`isAdminAuthed`) | `viewer` **ou** `operator` |
| `viewer` (`requireAdminRole(req, "viewer")`) | `viewer` **ou** `operator` (lecture) |
| `operator` (`requireAdminRole(req, "operator")`) | `operator` uniquement |
| `public` | aucune session : jeton ou redirecteur |
| `CSRF` | `checkCSRF(req)` sur chaque mutation |

Aucun rôle `null`/inconnu ne passe : `normalizeAdminRole` refuse tout ce qui
n'est pas exactement `operator` ou `viewer` (fail-closed).

---

## 1. `/api/admin/**`

| Route | Méthodes | Garde | CSRF |
|---|---|---|---|
| `activation` | GET | operator | — |
| `activity` | GET | operator | — |
| `activity-logins` | GET | any | — |
| `admins` | GET | operator | — |
| `admins` | POST | operator (délégué à `invite`) | oui |
| `admins` | PATCH, DELETE | operator | oui |
| `announce-dashboard` | POST | operator | oui |
| `audit-log` | GET | operator | — |
| `blacklist` | GET, POST | operator | oui (POST) |
| `blacklist/[id]` | PATCH, DELETE | operator | oui |
| `cron-health` | GET | any | — |
| `dashboard` | GET | any | — |
| `duplicates` | GET | operator | — |
| `duplicates/merge` | POST | operator | oui |
| `email-deliverability` | GET | any | — |
| `email-log` | GET | any | — |
| `email-ops` | GET | any | — |
| `email-templates` | GET | viewer | — |
| `email-templates` | POST | operator | oui |
| `email-templates/[key]` | GET | viewer | — |
| `email-templates/[key]` | PATCH | operator | oui |
| `email-templates/preview` | POST | viewer | oui |
| `import-invite` | POST | operator | oui |
| `invitations` | GET | any | — |
| `invite` | POST, DELETE | operator | oui |
| `invite/verify` | GET | public (jeton) | — |
| `leads/quality` | GET | operator | — |
| `logout` | POST | aucune session requise | oui |
| `member-emails` | GET | any | — |
| `mentoring` | GET, POST | operator | oui (POST) |
| `mission-submissions` | GET | operator | — |
| `mission-submissions/[id]/review` | POST | operator | oui |
| `missions` | GET, POST | operator | oui (POST) |
| `missions/[id]` | GET, PATCH | operator | oui (PATCH) |
| `rewards` | GET | viewer | — |
| `rewards` | POST | operator | oui |
| `rewards/[id]` | PATCH, DELETE | operator | oui |
| `segments` | GET, POST | operator | oui (POST) |
| `segments/[id]` | GET, PATCH, DELETE | operator | oui (PATCH/DELETE) |
| `segments/[id]/preview` | GET | operator | — |
| `stats` | GET | any (ré-export de `/api/stats`, gardé) | — |
| `test-email` | POST | operator | oui |
| `verify` | GET | any | — |
| `workshops` | GET, POST | operator | oui (POST) |
| `workshops/[id]` | GET | operator | — |
| `workshops/sessions/[id]` | GET | viewer | — |
| `workshops/sessions/[id]` | PATCH | operator | oui |
| `workshops/stats` | GET | operator | — |
| `workshops/submissions` | GET | operator | — |
| `workshops/submissions/[id]/review` | POST | operator | oui |

---

## 2. Autres routes portant une garde admin

| Route | Méthodes | Garde | CSRF | Note |
|---|---|---|---|---|
| `/api/members` | GET | any | — | `POST` = inscription publique |
| `/api/members/[id]` | GET | any | — | |
| `/api/members/[id]` | PATCH, DELETE | operator | oui | écrit `Member.adminRole` avec garde-fous |
| `/api/members/bulk` | POST | operator | oui | |
| `/api/members/import` | POST | operator | oui | |
| `/api/events` | GET | viewer (ou membre) | — | `POST` operator + CSRF |
| `/api/events/[id]` | GET | viewer (ou membre) | — | `PATCH`/`DELETE` operator + CSRF |
| `/api/export` | GET | any | — | colonnes sensibles = operator |
| `/api/export/json` | GET | any | — | idem |
| `/api/stats` | GET | any | — | |

---

## 3. Pages

| Page | Garde |
|---|---|
| `/admin/login` | publique (redirecteur vers `/login`) |
| `/admin/**` (tout le reste) | cookie membre + `Member.adminRole` (layout serveur) |

Le proxy Edge ne vérifie que la présence du cookie membre ; la validation du
rôle (et du membre non supprimé/blacklisté) est faite en Node dans le layout et
dans chaque route API.

---

## 4. Points de contrôle #286

- [x] Inventaire des routes `/api/admin/**` et pages `/admin/**`.
- [x] Garde admin nominative ou rôle vérifié sur chaque route (liste blanche
      documentée : jeton public, logout, ré-export).
- [x] Ancien cookie nominatif sans accès privilégié.
- [x] CSRF sur les mutations ; rate-limit Better Auth sur sign-in/OTP et
      rate-limit dédié (20 / 10 min / IP) sur les écritures de rôle.
- [x] Pas de promotion via signup/PATCH utilisateur : `Member.adminRole`
      n'est écrit que par des routes operator gardées.
- [x] Ancienne instance nominative (`/api/admin-auth`, client, pages 2FA)
      retirée du code ; modèles Prisma inertes restants documentés.
- [x] Matrice route × rôle × permission.
- [x] README + docs obsolètes mis à jour (`docs/auth-admin.md`).
- [x] 2FA TOTP sur la session membre, enrôlement, vérification au login et
      récupération par un autre operator. Forçage des operators activable via
      `ADMIN_REQUIRE_2FA=1` (cf. `docs/auth-admin.md` §5).
- [x] Tables legacy supprimées par migration protégée (échec si non vides) :
      `AdminUser`, `AdminSession`, `AdminAccount`, `AdminVerification`,
      `AdminInvitation`, `AdminKey`.
