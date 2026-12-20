# Audit #286 — Gardes d'accès membre / admin

- **Date** : 2026-12-11
- **Branche d'audit** : `audit/286-access-guards` (worktree), base `origin/development` @ `3ba0836`
- **Issue** : `digitaleflex/hashcode_reboot#286` — « [P0][SECURITY] Auditer et unifier les gardes d'accès membre/admin »
- **Nature** : audit en lecture seule. Aucun code applicatif modifié ; seul ce rapport est ajouté.
- **Portée** : routes `/api/admin/**`, pages `/admin/**`, gardes `src/lib/admin-auth.ts`, session/cookies, vecteurs de promotion de rôle, CSRF, rate limit, 2FA, révocation.

---

## 1. Résumé exécutif

**Aucun contournement d'accès admin non authentifié n'a été trouvé.** Toutes les routes `/api/admin/**` qui mutent des données appellent une garde (`requireAdminRole(..., "operator")`) et les pages `/admin/**` sont couvertes par la garde serveur du layout. Il n'y a pas de route admin « nue » ni de ré-export non gardé (le seul ré-export, `/api/admin/stats`, pointe vers `/api/stats` qui vérifie `isAdminAuthed`).

En revanche, **la prémisse de l'issue n'est pas implémentée dans `development`** :

- il n'existe **qu'une seule instance Better Auth** (`src/lib/auth/index.ts`, OTP membre) ;
- `src/lib/auth/admin.ts` et `docs/auth-admin.md` **n'existent pas** ;
- il n'y a **aucun cookie admin séparé** : l'accès admin est le **même cookie de session membre** (`better-auth.session_token`) + la colonne `Member.adminRole` ;
- il n'y a **aucune 2FA** (aucun plugin `twoFactor`, aucun TOTP, aucun code de secours).

Autrement dit, l'item 3 de l'issue (« les anciens cookies membres ne doivent donner aucun accès privilégié ») n'est pas satisfait par séparation : le cookie membre **est** le cookie admin. La séparation est logique (rôle lu en base à chaque requête) et non cryptographique.

Les constats les plus sérieux sont donc des **P1** : cookie unique admin/membre, absence totale de 2FA, garde admin qui ignore `deletedAt`/blacklist, révocation de session non immédiate, un `viewer` qui peut déclencher des envois d'emails, et trois mutations admin sans CSRF.

**Aucun P0 n'a été retenu** : je n'ai pas identifié de chemin permettant d'obtenir un accès admin sans session valide ni de promotion de rôle via une API membre.

---

## 2. Périmètre et méthode

- Inventaire exhaustif des fichiers `src/app/api/admin/**/route.ts` (28 fichiers), des routes hors `/api/admin` utilisant `@/lib/admin-auth` (12 fichiers), et des pages `src/app/[locale]/admin/**` (18 pages + layout).
- Lecture de la garde centrale `src/lib/admin-auth.ts`, de l'auth Better Auth `src/lib/auth/index.ts`, de `src/lib/account-auth.ts`, `src/lib/admin-audit.ts`, `src/lib/rate-limit*.ts`, `src/proxy.ts`, du layout admin et des scripts de provisionnement (`scripts/ensure-admin.ts`).
- Recherche statique des vecteurs d'écriture de `adminRole`, des spreads de payload (`...body`), des créations/mises à jour `Member`, des cookies legacy (`hashcode_session`, `hashcode-admin`), des plugins 2FA.
- Classification : **P0** = accès admin non authentifié ou élévation directe ; **P1** = affaiblissement sérieux (contournement de rôle, CSRF, révocation, 2FA) ; **P2** = durcissement, cohérence, auditabilité, documentation.

---

## 3. Modèle d'authentification réellement en place

```
Cookie unique : better-auth.session_token (HttpOnly, SameSite=Lax, 30 jours)
        │
        ▼
auth.api.getSession()  ──► email
        │
        ▼
db.member.findUnique({ where: { email } }) ──► Member.adminRole
        │
        ├─ "operator" ──► accès admin complet
        ├─ "viewer"   ──► accès admin lecture (selon la route)
        └─ null/inconnu ──► refus (fail-closed)
```

Points confirmés :

- `src/lib/admin-auth.ts:105-112` : `requireAdminRole(req, allowed)` renvoie vrai si `role === "operator" || role === allowed`. Le comportement est correct : `viewer` ne passe pas une garde `"operator"`, mais passe une garde `"viewer"`.
- `src/lib/admin-auth.ts:30-62` : normalisation casse/espaces, fail-closed sur erreur DB/session.
- `src/proxy.ts` : en Edge, seule la **présence** du cookie est vérifiée pour `/admin` ; la vérification du rôle est faite par `src/app/[locale]/admin/layout.tsx` (runtime Node). C'est cohérent.
- `Member.adminRole` est la source unique ; `scripts/ensure-admin.ts` la pose depuis `ADMIN_OPERATORS`.

---

## 4. Matrice des routes `/api/admin/**`

Légende : **RL** = rate limit ; **CSRF** = `checkCSRF` ; **2FA** = vérification d'un second facteur ; « viewer » signifie que la route accepte `isAdminAuthed` ou `requireAdminRole(..., "viewer")`.

| Route | Méthodes | Garde | Rôle | CSRF | RL | 2FA | Constat |
|---|---|---|---|---|---|---|---|
| `/api/admin/activity` | GET | `requireAdminRole` | operator | — | non | non | OK (lecture) |
| `/api/admin/activity-logins` | GET | `isAdminAuthed` | viewer+ | — | non | non | OK lecture, PII de connexion |
| `/api/admin/announce-dashboard` | POST | `requireAdminRole` | operator | oui | oui | non | OK (hors 2FA) |
| `/api/admin/audit-log` | GET | `requireAdminRole` | operator | — | non | non | OK |
| `/api/admin/blacklist` | GET / POST | `requireAdminRole` | operator | POST oui | POST oui | non | OK |
| `/api/admin/blacklist/[id]` | PATCH / DELETE | `requireAdminRole` | operator | oui | **non** | non | P2 : pas de RL |
| `/api/admin/cron-health` | GET | `isAdminAuthed` | viewer+ | — | non | non | OK lecture |
| `/api/admin/dashboard` | GET | `isAdminAuthed` | viewer+ | — | non | non | OK lecture |
| `/api/admin/email-deliverability` | GET | `isAdminAuthed` | viewer+ | — | non | non | OK lecture |
| `/api/admin/email-log` | GET | `isAdminAuthed` | viewer+ | — | non | non | OK lecture |
| `/api/admin/email-ops` | GET | `isAdminAuthed` | viewer+ | — | non | non | OK lecture |
| `/api/admin/email-templates` | GET / POST | `requireAdminRole` | viewer / operator | POST oui | **non** | non | P2 : POST sans RL |
| `/api/admin/email-templates/[key]` | GET / PATCH | `requireAdminRole` | viewer / operator | PATCH oui | PATCH oui (avant auth) | non | P2 : RL avant auth |
| `/api/admin/email-templates/preview` | POST | `requireAdminRole` | viewer | oui | oui (avant auth) | non | P2 : RL avant auth |
| `/api/admin/import-invite` | POST | `requireAdminRole` | operator | oui | oui | non | OK |
| `/api/admin/invitations` | GET | `isAdminAuthed` | viewer+ | — | non | non | OK lecture, PII |
| `/api/admin/logout` | POST | **aucune** | — | oui | non | non | P2 : non authentifié (signOut no-op sans cookie) |
| `/api/admin/member-emails` | GET | `isAdminAuthed` | viewer+ | — | non | non | OK lecture, PII |
| `/api/admin/mentoring` | GET / POST | `requireAdminRole` | operator | **POST non** | oui | non | **P1 : POST sans CSRF** |
| `/api/admin/stats` | GET | ré-export `/api/stats` → `isAdminAuthed` | viewer+ | — | non | non | OK lecture |
| `/api/admin/test-email` | POST | `requireAdminRole` | operator | oui | oui | non | OK |
| `/api/admin/verify` | GET | `isAdminAuthed` | viewer+ | — | non | non | OK (renvoie rôle) |
| `/api/admin/workshops` | GET | `requireAdminRole` | operator | — | oui | non | OK |
| `/api/admin/workshops/[id]` | GET | `requireAdminRole` | operator | — | oui | non | OK |
| `/api/admin/workshops/sessions/[id]` | GET / PATCH | `requireAdminRole` | viewer / operator | PATCH oui | oui | non | P2 : audit `?? "operator"` |
| `/api/admin/workshops/stats` | GET | `requireAdminRole` | operator | — | oui | non | OK |
| `/api/admin/workshops/submissions` | GET | `requireAdminRole` | operator | — | oui | non | OK |
| `/api/admin/workshops/submissions/[id]/review` | POST | `requireAdminRole` | operator | oui | oui | non | OK |

**Aucune route ne vérifie un second facteur.** Aucune route admin ne vérifie la fraîcheur d'authentification (`maxAge`/re-auth) avant une mutation sensible.

---

## 5. Routes hors `/api/admin` protégées par la garde admin

| Route | Méthodes | Garde | Rôle | CSRF | RL | Constat |
|---|---|---|---|---|---|---|
| `/api/export` (CSV) | GET | `isAdminAuthed` | viewer+ | — | oui | P2 : un viewer exporte toute la PII |
| `/api/export/json` | GET | `isAdminAuthed` | viewer+ | — | oui | P2 : idem |
| `/api/analytics` | GET | `isAdminAuthed` | viewer+ | — | oui | OK (POST public = télémétrie membre) |
| `/api/email-stats` | GET | `isAdminAuthed` | viewer+ | — | oui | OK |
| `/api/events` | GET / POST | `requireAdminRole` | viewer / operator | POST oui | POST oui | OK |
| `/api/events/[id]` | GET / PATCH / DELETE | `requireAdminRole` | viewer / operator | PATCH+DELETE oui | PATCH oui, **DELETE non** | P2 : DELETE sans RL ; audit `?? "operator"` |
| `/api/events/notify-count` | GET | `isAdminAuthed` | viewer+ | — | non | OK lecture |
| `/api/invite/relance` | POST | `isAdminAuthed` | **viewer+** | **non** | oui | **P1 : un viewer envoie des emails** |
| `/api/members` | GET | `isAdminAuthed` | viewer+ | — | non | OK lecture, PII |
| `/api/members/[id]` | GET / PATCH / DELETE | `isAdminAuthed` / `requireAdminRole` | viewer / operator | PATCH+DELETE oui | oui | OK (GET = PII viewer) |
| `/api/members/[id]/invite` | POST | `requireAdminRole` | operator | oui | oui | OK |
| `/api/members/bulk` | POST | `requireAdminRole` | operator | **non** | oui | **P1 : mutation sans CSRF** |
| `/api/members/import` | POST | `requireAdminRole` | operator | **non** | oui | **P1 : mutation sans CSRF** |

---

## 6. Pages `/admin/**`

- Toutes les pages sont sous `src/app/[locale]/admin/layout.tsx`, qui appelle `getAdminRoleFromRequestHeaders()` et redirige vers `/login?next=/admin` si le rôle n'est ni `viewer` ni `operator` (fail-closed). **Aucune page ne contient de server action ni d'écriture DB directe** : toutes les pages d'action sont des composants clients qui appellent les API ci-dessus.
- Le layout **ne distingue pas** `viewer` et `operator` : un viewer voit les mêmes écrans et boutons qu'un operator. La restriction est uniquement côté API (403). C'est correct du point de vue sécurité, mais c'est une défense en profondeur perfectible et une source d'erreurs UX (P2).
- Aucun contrôle de page spécifique « operator only » n'existe ; la seule barrière est l'API.

---

## 7. Vecteurs de promotion de rôle

**Aucun vecteur d'auto-promotion via API n'a été trouvé.** Détail des vérifications :

- `adminRole` n'est écrit **nulle part** dans `src/` hors lecture (`admin-auth.ts`, documentaire) et journalisation d'audit. Les seules écritures sont `scripts/ensure-admin.ts` (hors runtime) et la migration.
- `POST /api/members` (inscription) : `answersToCreatePayload()` (`src/lib/profiling/validate.ts:287-313`) sélectionne explicitement des champs ; `adminRole` n'en fait pas partie. La création `db.member.create` ne contient que ces champs + statuts calculés serveur.
- `PATCH /api/account/profile` : schéma Zod strict (`lastName`, `phone`, `city`, `gender`, `threeMonthGoal`) et `db.member.update` n'écrit que ces champs.
- `POST /api/account/complete-profile` : `answersToCreatePayload` + champs serveur ; pas de spread du body.
- `PATCH /api/members/[id]` : liste blanche (`profileStatus`, `communityStatus`, `adminNote`, `accessLane`), **pas** `adminRole`.
- Import CSV (`/api/admin/import-invite`, `/api/members/import`) : les lignes sont validées champ par champ, `adminRole` n'est jamais lu.

**Vecteur opérationnel restant** : `scripts/ensure-admin.ts` accorde `operator` à tout email listé dans `ADMIN_OPERATORS` lors du déploiement. Une erreur de configuration (email existant d'un membre, adresse trop large) accorde un accès complet, sans trace dans `AuditLog` (P2, cf. F-08).

---

## 8. Cookies, sessions, révocation

- **Cookie unique** : `better-auth.session_token` (et `__Secure-` en production). Aucun préfixe admin, aucun cookie admin distinct. `crossSubDomainCookies` désactivé, `useSecureCookies` en production.
- **Cookies legacy** : `hashcode_session` n'est **plus lu** nulle part ; il est seulement effacé à la suppression de compte (`src/app/api/account/route.ts:128`). `hashcode-admin*` n'existe que comme clés `localStorage` d'UI (`AdminSidebar`, `session-reminder`) et dans un commentaire obsolète. **Aucun ancien cookie membre n'ouvre un accès privilégié** : c'est un point positif.
- **Session** : 30 jours, `updateAge` 1 h, `cookieCache` activé (1 h). Le rôle admin est relu en base à chaque requête, donc une **rétrogradation** de `adminRole` est appliquée au prochain appel. En revanche, une **suppression de session** en base peut rester masquée jusqu'à 1 h par le cache de cookie (comportement dépendant de la version de Better Auth).
- `destroySession()` / `destroyAllSessions()` existent dans `src/lib/account-auth.ts` mais **ne sont appelés nulle part** : il n'y a pas de révocation globale sur changement de rôle ou suspicion de compromission.

---

## 9. Écarts classés

### P0

**Aucun.** Pas d'accès admin non authentifié, pas d'élévation directe identifiée.

### P1

| ID | Constat | Preuve | Impact |
|---|---|---|---|
| **F-01** | **Pas de séparation cookie membre/admin.** L'accès admin utilise la session membre Better Auth + `Member.adminRole`. | `src/lib/admin-auth.ts:55-62`, `src/lib/auth/index.ts:25-102` | Un cookie admin volé est un cookie membre ; pas de frontière cryptographique, pas de durée admin distincte, pas de re-auth. |
| **F-02** | **Aucune 2FA** pour `operator` (ni TOTP, ni codes de secours, ni plugin Better Auth). | `grep twoFactor/totp` = 0 résultat ; `src/lib/auth/index.ts` | Les mutations destructrices (suppression membre, blacklist, imports, templates) ne dépendent que de l'OTP email. |
| **F-03** | **La garde admin ignore `deletedAt` et la blacklist.** `getMemberFromRequest` ne filtre pas ; `resolveAdminSession*` ne lit que `adminRole`. | `src/lib/auth/index.ts:112-122`, `src/lib/admin-auth.ts:30-62` | Un admin soft-deleted ou blacklisté conserve son accès admin. À comparer avec `getSession` membre qui vérifie les deux (`account-auth.ts:27,37,76,86`). |
| **F-04** | **Révocation de session non immédiate / non opérable.** `cookieCache` 1 h ; `destroyAllSessions` jamais appelé ; pas d'action « révoquer les sessions » dans l'admin. | `src/lib/auth/index.ts:35-42`, `src/lib/account-auth.ts:105-123` | Après compromission ou rétrogradation, un cookie volé peut rester exploitable (au moins jusqu'à expiration du cache). |
| **F-05** | **Un `viewer` peut écrire** : `POST /api/invite/relance` utilise `isAdminAuthed` au lieu de `requireAdminRole(..., "operator")`, et n'a **pas de CSRF**. | `src/app/api/invite/relance/route.ts:34-43` | Un compte lecture seule déclenche des envois d'emails (magic links) en masse. |
| **F-06** | **CSRF absent sur 3 mutations admin** : `POST /api/admin/mentoring`, `POST /api/members/import`, `POST /api/members/bulk`. | Fichiers cités §4-5 | Atténué par `SameSite=Lax`, mais la défense en profondeur annoncée par le README n'est pas homogène. |

### P2

| ID | Constat | Preuve |
|---|---|---|
| **F-07** | **Politique de rôle incohérente sur les GET admin** : certains GET exigent `operator` (`activity`, `audit-log`, `blacklist`, `workshops*`) alors que d'autres laissent `viewer` lire toute la PII (`dashboard`, `invitations`, `member-emails`, `email-log`, `stats`, `export`, `export/json`). Aucune matrice écrite ne tranche. | §4-5 |
| **F-08** | **Audit non nominatif** : `AuditActor` ne stocke que `admin:<role>` (jamais l'email) ; `updatedBy` des templates stocke le rôle ; `ensure-admin` ne journalise pas les changements de rôle dans `AuditLog`. | `src/lib/admin-audit.ts:3-6,20-26`, `admin/email-templates/[key]/route.ts:196`, `scripts/ensure-admin.ts:70-74` |
| **F-09** | **Rate limit manquant ou mal ordonné** : `blacklist/[id]` PATCH/DELETE, `events/[id]` DELETE, `email-templates` POST sans RL ; `email-templates/preview` et `[key]` PATCH consomment le RL **avant** l'authentification. | §4-5 |
| **F-10** | **Clé de rate limit spoofable hors proxy** : `rateKey` retombe sur `X-Forwarded-For` si `req.ip` est absent ; sans proxy qui écrase l'en-tête, un client peut contourner les quotas. | `src/lib/rate-limit-key.ts:8-28` |
| **F-11** | **Attribution d'audit par défaut à `operator`** : `getAdminRole(req) ?? "operator"` dans `workshops/sessions/[id]` et `events/[id]`. | `admin/workshops/sessions/[id]/route.ts:186`, `events/[id]/route.ts:130` |
| **F-12** | **Aucun test négatif** des gardes admin (membre non admin, viewer en écriture, anonyme, révocation, séparation cookie, auto-promotion). Seuls des tests e2e de redirection existent, dont 3 `fixme`. | `tests/e2e/auth-redirects.spec.ts` |
| **F-13** | **Documentation obsolète** : `announce-dashboard` parle d'un « cookie hashcode-admin » ; le README liste `admin/login` et `admin/keys` qui n'existent pas ; la migration cite `scripts/seed-admin-role.ts` absent ; l'issue cite `docs/auth-admin.md` et `src/lib/auth/admin.ts` absents. | Fichiers cités |
| **F-14** | **UI non différenciée par rôle** : le layout ne transmet pas le rôle, un `viewer` voit tous les écrans/boutons d'écriture (403 seulement à la soumission). | `admin/layout.tsx:23-31` |

---

## 10. Recommandations concrètes

1. **Trancher l'architecture** : soit assumer explicitement « admin = membre + `adminRole` » (et documenter que la séparation est logique), soit créer une instance admin séparée (`src/lib/auth/admin.ts`) avec préfixe de cookie dédié, durée de session courte et re-auth. L'issue décrit la seconde option ; le code fait la première.
2. **Forcer la 2FA pour `operator`** (plugin `twoFactor` Better Auth ou TOTP maison) avec codes de secours, parcours de récupération et plan de migration. À défaut, exiger une re-authentification OTP récente (`maxAge` court) avant les mutations destructrices.
3. **Durcir `admin-auth`** : refuser `deletedAt != null`, vérifier `isEmailBlacklisted`, et refuser une session trop ancienne pour les écritures. Factoriser avec `getSession` pour éviter deux sémantiques d'autorisation.
4. **Révocation** : sur changement de `adminRole` et sur action « révoquer », appeler `destroyAllSessions` ; désactiver ou réduire `cookieCache` pour les sessions admin ; ajouter un bouton de révocation dans `/admin/settings`.
5. **Corriger F-05/F-06** : `invite/relance` → `requireAdminRole(req, "operator")` + `checkCSRF` ; ajouter `checkCSRF` à `admin/mentoring`, `members/import`, `members/bulk`.
6. **Écrire une matrice d'autorisation officielle** (route × rôle × action) et l'appliquer partout, y compris les GET : décider explicitement si `viewer` peut lire/emails/exporter la PII.
7. **Audit nominatif** : stocker l'email de l'admin (pas seulement le rôle) dans `AuditLog`, journaliser les changements de `adminRole`, et supprimer les fallbacks `?? "operator"`.
8. **Tests** : ajouter des tests d'autorisation négatifs (anonyme, membre non admin, viewer en écriture, admin soft-deleted/blacklisté, cookie révoqué, tentative de PATCH `adminRole`).
9. **Nettoyer la documentation** : README (routes inexistantes), commentaire `announce-dashboard`, migration `seed-admin-role`, et créer `docs/auth-admin.md` si la séparation est conservée comme cible.

---

## 11. Limites de l'audit

- **Pas d'accès base de données ni d'environnement d'exécution** : je n'ai pas pu vérifier les valeurs réelles de `adminRole`, l'état des sessions, ni reproduire les scénarios avec des cookies réels. Les conclusions sont issues de la lecture du code.
- **Comportement de `cookieCache`** : l'affirmation « révocation non immédiate » dépend de la version exacte de Better Auth et de la façon dont `getSession` consulte le cache ; elle est à confirmer par un test d'intégration.
- **Dépendances** : je n'ai pas audité le code de Better Auth, Prisma, Upstash ni Next.js eux-mêmes.
- **Hors périmètre** : les routes membres `/api/account/**`, les webhooks, les crons et la surface publique `/api/members/[id]/share` (qui expose des champs de profil par `cuid` sans authentification) n'ont pas été audités en profondeur ; cette dernière mérite un audit séparé.
- **Audit statique** : aucun test dynamique (fuzzing, manipulation de cookies, CSRF réel) n'a été exécuté.
