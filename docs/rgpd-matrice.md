# RGPD — matrice des droits et cycle de vie

> Audit #291, état au 2026-12-19. Source de vérité : le code ci-dessous,
> pas les anciens documents d'audit.

## 1. Droits des personnes

| Droit | Endpoint / UI | Données | Effet / délai |
|---|---|---|---|
| Accès + portabilité | `GET /api/account/export` (dashboard → paramètres) | membre, RSVP, ateliers, livrables, quiz, emails, sessions, brouillon, analytics, consentements, qualifications, notes, missions, mentorats/demandes/séances, parrainages, points, blacklist, état 2FA | JSON `hashcode-reboot-export-v1` immédiat ; analytics plafonnées à 500 (`analyticsTruncated`) |
| Rectification | `PATCH /api/account/profile`, `POST /api/account/phone` | identité modifiable, coordonnées, préférences | immédiat ; Tier2 soumis au quota 3 / 30 j |
| Effacement | `DELETE /api/account` `{ confirm: "SUPPRIMER" }` | compte membre | immédiat : soft-delete, blacklist anti-relance, sessions + secret 2FA supprimés, brouillon supprimé, cookies purgés |
| Opposition / retrait | `POST /api/consents`, bandeau cookies, modale privacy | consentements | append-only : la dernière ligne `(email, purpose)` fait foi |
| Preuve du consentement | `Consent` (export inclus) | finalité, choix, version du texte, date | conservé comme preuve |

L'export exclut volontairement `adminNote` et `adminRole` (internes), et
n'exporte jamais le secret 2FA ni le token de session.

## 2. Rétention

| Donnée | Durée | Mécanisme |
|---|---|---|
| Brouillon converti | 30 j après conversion | `cron/purge` (`purgeExpired`) |
| Brouillon abandonné relancé | 90 j | `cron/purge` |
| Événements analytics bruts | 395 j (13 mois) | `cron/purge` |
| Logs emails unitaires | 395 j | `cron/purge` |
| Métriques fournisseur | 395 j | `cron/purge` |
| `Member` inactif (3 ans sans activité, `lastActivityAt` ; repli `updatedAt`) | 1095 j | `cron/purge` : **comptage seul par défaut** ; soft-delete (`deletedAt`) + révocation sessions/2FA uniquement si `MEMBER_RETENTION_PURGE=1` (hors test) |
| `Member` déjà soft-deleted | conservé | jamais supprimé physiquement (droits, preuves) |
| `AuditLog`, `Consent`, `Qualification` | non purgés | preuve légale / historique |
| Sauvegardes PostgreSQL | 14 j locaux (`BACKUP_RETENTION_DAYS`) + copie off-site B2 | `scripts/backup.sh` |

Chaque purge écrit un heartbeat `cron_purge` **et** une ligne `AuditLog`
`retention.purge` avec les volumes supprimés (`membersEligible`,
`membersPurged`, `memberPurgeEnabled`).

**Limite « sauvegardes non réécrites »** : la purge des `Member` (comme toute
suppression) ne réécrit pas les sauvegardes existantes. Un backup antérieur
peut encore contenir les données jusqu'à expiration de leur rétention (§3).

Le cron de purge est observable via l'événement `cron_purge` (heartbeat) et
protégé par `CRON_SECRET`.

## 3. Sauvegardes

Une suppression dans la base **ne réécrit pas** les sauvegardes existantes :
un backup antérieur peut contenir les données supprimées jusqu'à expiration
de la rétention de sauvegarde. Toute restauration doit donc être réservée à
un incident, tracée, puis suivie d'une re-application des suppressions.

## 4. Sous-traitants / destinataires (à confirmer par DPA)

| Service | Usage |
|---|---|
| Hébergeur (VPS/Docker ou Vercel) + PostgreSQL | exécution et base |
| Resend / Brevo | emails transactionnels et marketing |
| Backblaze B2 | sauvegardes off-site |
| Upstash Redis | rate-limit |
| Sentry | monitoring erreurs |
| Discord | alertes internes (jamais de donnée membre en masse) |
| Google | OAuth optionnel |

## 5. Sécurité et preuve

- Session Better Auth + 2FA TOTP optionnelle/forçable pour les operators.
- Accès admin nominatif via `Member.adminRole`, audit des changements de rôle.
- `AuditLog` pour les actions admin, `Consent` pour les choix RGPD.
- Tests : `tests/account-rgpd.test.cjs`, `tests/retention.test.ts`,
  `tests/security-audit.test.cjs`.

## 6. Points ouverts

1. ~~Décider et automatiser la purge/anonymisation des `Member`~~ : règle
   3 ans d'inactivité implémentée (#291), purge réelle sous opt-in
   `MEMBER_RETENTION_PURGE=1`. Reste à décider du sort des `Member` déjà
   soft-deleted et des exceptions légales.
2. Aligner la rétention des sauvegardes sur la politique de suppression
   (les sauvegardes ne sont pas réécrites par une purge).
3. Vérifier les DPA et localisations des sous-traitants ci-dessus.
4. Mettre à jour la page publique de confidentialité si un délai change.
5. Ajouter un test d'intégration « fin de traitement » (export/suppression)
   sur base de test.
