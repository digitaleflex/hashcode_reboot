# Parrainage, points et récompenses

> Réconciliation #290, état au 2026-12-19.

## 1. Parcours

- Lien : `?ref=<memberId>` capturé sur la landing puis transmis à l'inscription.
- À la création du membre : si le parrain existe et est `APPROVED`, un
  `Referral` `pending` est créé (`refereeId` unique).
- Auto-parrainage refusé (`ref !== created.id`).
- À la validation du filleul (`APPROVED`) : `creditReferralPoints` crédite
  `REFERRAL_POINTS` (100) au parrain et envoie l'email (best-effort).
- Solde = agrégat complet du `PointsLedger` (jamais tronqué).
- Badges/classement : `src/lib/referral-badges.ts` + `/api/referral/*`.
- Classement (`/api/referral/leaderboard`) : **cache 60 s, clé agrégat
  seulement, tag `referral-leaderboard`** (`unstable_cache`). Seul l'agrégat
  `Referral` validé par parrain est mis en cache ; les prénoms, le rang du
  membre (`me`) et `total` sont recalculés à chaque requête.

## 2. Garanties

| Risque | Mesure |
|---|---|
| Double attribution des points | `updateMany` conditionnel (`status != validated`) dans une transaction : un seul crédit, même en concurrence |
| Solde négatif / double dépense | Verrou `SELECT … FOR UPDATE` sur le membre dans la transaction d'échange |
| Sur-vente de stock | `updateMany` avec `stock > 0` avant décrément |
| Boucle de parrainage | `Referral.refereeId` unique + refus de l'auto-parrainage |
| Parrain non éligible | parrain `APPROVED` requis à la capture |
| Fuite de données | lien/leaderboard authentifiés, prénom seul exposé publiquement |

## 3. Tests

```bash
npm run test:referral   # seuils et progression des badges
```

- Badges : 0, seuils 1/5/10/25, entrées négatives/NaN, prochain badge.
- Concurrence (base locale uniquement, skip si `DATABASE_URL` non locale) :
  `tests/concurrency.integration.test.ts` — 5 crédits simultanés → un seul
  ledger ; 2 échanges simultanés → un seul succès, stock 0, solde ≥ 0.
- E2E anonyme : `tests/e2e/referral.spec.ts` (parrainage + récompenses
  redirigent vers `/login`).
- Emails : points gagnés, badge débloqué, récompense échangée.

## 4. Reste avant de clôturer les issues de parrainage

1. Preuve de déploiement, puis clôture de #278–#282 et #290.
