# Inventaire pages & API

> Généré par `node scripts/inventory-routes.mjs` (`npm run inventory:routes`).
> Ne pas éditer à la main. La colonne « garde » est un indice textuel :
> la source de vérité reste le code de chaque route.

## Pages (56)

| Rôle | Route | Fichier |
|---|---|---|
| Public | `/` | `src/app/[locale]/page.tsx` |
| Catch-all / 404 | `/[...rest]` | `src/app/[locale]/[...rest]/page.tsx` |
| Membre | `/account` | `src/app/[locale]/account/page.tsx` |
| Admin | `/admin` | `src/app/[locale]/admin/page.tsx` |
| Admin | `/admin/activity` | `src/app/[locale]/admin/activity/page.tsx` |
| Admin | `/admin/ateliers` | `src/app/[locale]/admin/ateliers/page.tsx` |
| Admin | `/admin/ateliers/[id]` | `src/app/[locale]/admin/ateliers/[id]/page.tsx` |
| Admin | `/admin/ateliers/submissions` | `src/app/[locale]/admin/ateliers/submissions/page.tsx` |
| Admin | `/admin/audit-log` | `src/app/[locale]/admin/audit-log/page.tsx` |
| Admin | `/admin/blacklist` | `src/app/[locale]/admin/blacklist/page.tsx` |
| Admin | `/admin/dashboard` | `src/app/[locale]/admin/dashboard/page.tsx` |
| Admin | `/admin/email-deliverability` | `src/app/[locale]/admin/email-deliverability/page.tsx` |
| Admin | `/admin/email-templates` | `src/app/[locale]/admin/email-templates/page.tsx` |
| Admin | `/admin/events` | `src/app/[locale]/admin/events/page.tsx` |
| Admin | `/admin/exports` | `src/app/[locale]/admin/exports/page.tsx` |
| Admin | `/admin/invitations` | `src/app/[locale]/admin/invitations/page.tsx` |
| Admin | `/admin/login` | `src/app/[locale]/admin/login/page.tsx` |
| Admin | `/admin/login/reset` | `src/app/[locale]/admin/login/reset/page.tsx` |
| Admin | `/admin/marketing` | `src/app/[locale]/admin/marketing/page.tsx` |
| Admin | `/admin/members` | `src/app/[locale]/admin/members/page.tsx` |
| Admin | `/admin/mentoring` | `src/app/[locale]/admin/mentoring/page.tsx` |
| Admin | `/admin/missions` | `src/app/[locale]/admin/missions/page.tsx` |
| Admin | `/admin/missions/[id]` | `src/app/[locale]/admin/missions/[id]/page.tsx` |
| Admin | `/admin/rewards` | `src/app/[locale]/admin/rewards/page.tsx` |
| Admin | `/admin/settings` | `src/app/[locale]/admin/settings/page.tsx` |
| Admin | `/admin/setup` | `src/app/[locale]/admin/setup/page.tsx` |
| Admin | `/admin/setup-2fa` | `src/app/[locale]/admin/setup-2fa/page.tsx` |
| Admin | `/admin/stats` | `src/app/[locale]/admin/stats/page.tsx` |
| Autre | `/api-docs` | `src/app/[locale]/api-docs/page.tsx` |
| Autre | `/auth/callback` | `src/app/[locale]/auth/callback/page.tsx` |
| Autre | `/cgu` | `src/app/[locale]/cgu/page.tsx` |
| Autre | `/confidentialite` | `src/app/[locale]/confidentialite/page.tsx` |
| Autre | `/cookies` | `src/app/[locale]/cookies/page.tsx` |
| Membre | `/dashboard` | `src/app/[locale]/dashboard/page.tsx` |
| Membre | `/dashboard/agenda` | `src/app/[locale]/dashboard/agenda/page.tsx` |
| Membre | `/dashboard/ateliers` | `src/app/[locale]/dashboard/ateliers/page.tsx` |
| Membre | `/dashboard/ateliers/[slug]` | `src/app/[locale]/dashboard/ateliers/[slug]/page.tsx` |
| Membre | `/dashboard/ateliers/[slug]/sessions/[sessionId]` | `src/app/[locale]/dashboard/ateliers/[slug]/sessions/[sessionId]/page.tsx` |
| Membre | `/dashboard/competences` | `src/app/[locale]/dashboard/competences/page.tsx` |
| Membre | `/dashboard/mentoring` | `src/app/[locale]/dashboard/mentoring/page.tsx` |
| Membre | `/dashboard/mentoring/setup` | `src/app/[locale]/dashboard/mentoring/setup/page.tsx` |
| Membre | `/dashboard/missions` | `src/app/[locale]/dashboard/missions/page.tsx` |
| Membre | `/dashboard/missions/[id]` | `src/app/[locale]/dashboard/missions/[id]/page.tsx` |
| Membre | `/dashboard/profile` | `src/app/[locale]/dashboard/profile/page.tsx` |
| Membre | `/dashboard/profile-complet` | `src/app/[locale]/dashboard/profile-complet/page.tsx` |
| Membre | `/dashboard/referral` | `src/app/[locale]/dashboard/referral/page.tsx` |
| Membre | `/dashboard/rewards` | `src/app/[locale]/dashboard/rewards/page.tsx` |
| Membre | `/dashboard/settings` | `src/app/[locale]/dashboard/settings/page.tsx` |
| Autre | `/evenements` | `src/app/[locale]/evenements/page.tsx` |
| Autre | `/evenements/[id]` | `src/app/[locale]/evenements/[id]/page.tsx` |
| Public / auth | `/login` | `src/app/[locale]/login/page.tsx` |
| Autre | `/mentions-legales` | `src/app/[locale]/mentions-legales/page.tsx` |
| Public | `/profile/[id]` | `src/app/[locale]/profile/[id]/page.tsx` |
| Public / auth | `/verify-2fa` | `src/app/[locale]/verify-2fa/page.tsx` |
| Public / auth | `/verify-email` | `src/app/[locale]/verify-email/page.tsx` |
| Public / auth | `/verify-otp` | `src/app/[locale]/verify-otp/page.tsx` |

## API (121)

| Domaine | Route | Méthodes | Garde (indice) |
|---|---|---|---|
|  | `/api` | GET | public ou mixte (à vérifier) |
| Compte membre | `/api/account` | DELETE | membre |
| Compte membre | `/api/account/competencies` | GET | membre |
| Compte membre | `/api/account/complete-profile` | POST | membre |
| Compte membre | `/api/account/export` | GET | membre |
| Compte membre | `/api/account/me` | GET | membre |
| Compte membre | `/api/account/mentoring` | GET, POST, DELETE | membre |
| Compte membre | `/api/account/mentoring/assignment` | PATCH | membre |
| Compte membre | `/api/account/mentoring/sessions` | POST, PATCH | membre |
| Compte membre | `/api/account/missions` | GET | membre |
| Compte membre | `/api/account/orientation` | GET | membre |
| Compte membre | `/api/account/participation` | GET | membre |
| Compte membre | `/api/account/phone` | POST | public ou mixte (à vérifier) |
| Compte membre | `/api/account/profile` | PATCH | membre |
| Administration | `/api/admin/activation` | GET | admin operator |
| Administration | `/api/admin/activity` | GET | admin operator |
| Administration | `/api/admin/activity-logins` | GET | admin (tout rôle) |
| Administration | `/api/admin/admins` | GET, POST, PATCH, DELETE | admin operator |
| Administration | `/api/admin/admins/reset-2fa` | POST | admin operator |
| Administration | `/api/admin/announce-dashboard` | POST | admin operator |
| Administration | `/api/admin/audit-log` | GET | admin operator |
| Administration | `/api/admin/blacklist` | GET, POST | admin operator |
| Administration | `/api/admin/blacklist/[id]` | PATCH, DELETE | admin operator |
| Administration | `/api/admin/competencies` | GET | admin operator |
| Administration | `/api/admin/cron-health` | GET | admin (tout rôle) |
| Administration | `/api/admin/dashboard` | GET | admin (tout rôle) |
| Administration | `/api/admin/duplicates` | GET | admin operator |
| Administration | `/api/admin/duplicates/merge` | POST | admin operator |
| Administration | `/api/admin/email-deliverability` | GET | admin (tout rôle) |
| Administration | `/api/admin/email-log` | GET | admin (tout rôle) |
| Administration | `/api/admin/email-ops` | GET | admin (tout rôle) |
| Administration | `/api/admin/email-templates` | GET, POST | admin (viewer+/operator selon méthode) |
| Administration | `/api/admin/email-templates/[key]` | GET, PATCH | admin (viewer+/operator selon méthode) |
| Administration | `/api/admin/email-templates/preview` | POST | admin viewer+ |
| Administration | `/api/admin/import-invite` | POST | admin operator |
| Administration | `/api/admin/invitations` | GET | admin (tout rôle) |
| Administration | `/api/admin/invite` | POST | admin operator |
| Administration | `/api/admin/leads/quality` | GET | admin operator |
| Administration | `/api/admin/logout` | POST | public ou mixte (à vérifier) |
| Administration | `/api/admin/member-emails` | GET | admin (tout rôle) |
| Administration | `/api/admin/mentoring` | GET, POST | admin operator |
| Administration | `/api/admin/mission-submissions` | GET | admin operator |
| Administration | `/api/admin/mission-submissions/[id]/review` | POST | admin operator |
| Administration | `/api/admin/missions` | GET, POST | admin operator |
| Administration | `/api/admin/missions/[id]` | GET, PATCH | admin operator |
| Administration | `/api/admin/rewards` | GET, POST | admin (viewer+/operator selon méthode) |
| Administration | `/api/admin/rewards/[id]` | PATCH, DELETE | admin operator |
| Administration | `/api/admin/segments` | GET, POST | admin operator |
| Administration | `/api/admin/segments/[id]` | GET, PATCH, DELETE | admin operator |
| Administration | `/api/admin/segments/[id]/preview` | GET | admin operator |
| Administration | `/api/admin/stats` | ? | public ou mixte (à vérifier) |
| Administration | `/api/admin/test-email` | POST | admin operator |
| Administration | `/api/admin/verify` | GET | admin (tout rôle) |
| Administration | `/api/admin/workshops` | GET, POST | admin operator |
| Administration | `/api/admin/workshops/[id]` | GET | admin operator |
| Administration | `/api/admin/workshops/sessions/[id]` | GET, PATCH | admin (viewer+/operator selon méthode) |
| Administration | `/api/admin/workshops/stats` | GET | admin operator |
| Administration | `/api/admin/workshops/submissions` | GET | admin operator |
| Administration | `/api/admin/workshops/submissions/[id]/review` | POST | admin operator |
| Analytics | `/api/analytics` | POST, GET | admin (tout rôle) |
| Authentification membre | `/api/auth/[...betterAuth]` | GET, POST | public ou mixte (à vérifier) |
| Authentification membre | `/api/auth/logout` | POST | public ou mixte (à vérifier) |
| Authentification membre | `/api/auth/session` | GET | membre |
| check-email | `/api/check-email` | GET | public ou mixte (à vérifier) |
| Communauté | `/api/community/count` | GET | public ou mixte (à vérifier) |
| Communauté | `/api/community/join` | GET | membre |
| Consentements | `/api/consents` | POST, GET | admin (tout rôle) |
| Cron | `/api/cron/activation-relance` | GET | cron secret |
| Cron | `/api/cron/admin-alerts` | GET | cron secret |
| Cron | `/api/cron/collect-metrics` | GET | cron secret |
| Cron | `/api/cron/email-alerts` | GET | cron secret |
| Cron | `/api/cron/engagement-relance` | GET | cron secret |
| Cron | `/api/cron/event-reminders` | GET | cron secret |
| Cron | `/api/cron/health-alert` | GET | cron secret |
| Cron | `/api/cron/invite-waitlist` | GET | cron secret |
| Cron | `/api/cron/keepalive` | GET | cron secret |
| Cron | `/api/cron/purge` | GET | cron secret |
| Cron | `/api/cron/relance` | GET | cron secret |
| email-stats | `/api/email-stats` | GET | admin (tout rôle) |
| Événements | `/api/events` | GET, POST | admin (viewer+/operator selon méthode) |
| Événements | `/api/events/[id]` | GET, PATCH, DELETE | admin (viewer+/operator selon méthode) |
| Événements | `/api/events/[id]/rsvp` | POST, DELETE | membre |
| Événements | `/api/events/notify-count` | GET | admin (tout rôle) |
| Exports | `/api/export` | GET | admin (tout rôle) |
| Exports | `/api/export/json` | GET | admin (tout rôle) |
| Santé | `/api/health` | GET | public ou mixte (à vérifier) |
| Invitations | `/api/invite/refuse` | POST, GET | public ou mixte (à vérifier) |
| Invitations | `/api/invite/relance` | POST | admin (tout rôle) |
| Membres | `/api/members` | POST, GET | admin (tout rôle) |
| Membres | `/api/members/[id]` | GET, PATCH, DELETE | admin operator |
| Membres | `/api/members/[id]/invite` | POST | admin operator |
| Membres | `/api/members/[id]/notes` | GET, POST | admin operator |
| Membres | `/api/members/[id]/notes/[noteId]` | DELETE | admin operator |
| Membres | `/api/members/[id]/share` | GET | public ou mixte (à vérifier) |
| Membres | `/api/members/bulk` | POST | admin operator |
| Membres | `/api/members/import` | POST | admin operator |
| Missions | `/api/missions` | GET | membre |
| Missions | `/api/missions/[id]/abandon` | POST | membre |
| Missions | `/api/missions/[id]/start` | POST | membre |
| Missions | `/api/missions/[id]/submit` | POST | membre |
| Profil public | `/api/profile/[id]` | GET | public ou mixte (à vérifier) |
| Profiling | `/api/profiling/draft` | POST | public ou mixte (à vérifier) |
| Public | `/api/public/activity-counts` | GET | public ou mixte (à vérifier) |
| Public | `/api/public/events` | GET | public ou mixte (à vérifier) |
| Public | `/api/public/roadmap` | GET | public ou mixte (à vérifier) |
| Parrainage | `/api/referral/balance` | GET | membre |
| Parrainage | `/api/referral/leaderboard` | GET | membre |
| Parrainage | `/api/referral/link` | GET | membre |
| Récompenses | `/api/rewards` | GET | membre |
| Récompenses | `/api/rewards/exchange` | POST | membre |
| Statistiques | `/api/stats` | GET | admin (tout rôle) |
| Statistiques | `/api/stats/cohort` | GET | admin (tout rôle) |
| verify-email | `/api/verify-email` | POST, GET | public ou mixte (à vérifier) |
| Webhooks providers | `/api/webhooks/brevo` | POST | cron secret |
| Webhooks providers | `/api/webhooks/resend` | POST | webhook/provider |
| Ateliers | `/api/workshops` | GET | membre |
| Ateliers | `/api/workshops/[slug]` | GET | membre |
| Ateliers | `/api/workshops/[slug]/enroll` | POST | membre |
| Ateliers | `/api/workshops/quizzes/[id]/attempts` | POST | membre |
| Ateliers | `/api/workshops/sessions/[id]` | GET | membre |
| Ateliers | `/api/workshops/sessions/[id]/submissions` | POST | membre |
