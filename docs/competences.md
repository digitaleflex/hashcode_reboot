# Compétences vérifiables

> Implémentation v1 (#289), 2026-12-20.

## 1. Référentiel

`Competency` : `key` stable, `domain` (web/cybersecurity/ai), `skill`, `label`,
`level` (foundation/intermediate/advanced), `evidenceCriteria`, `status`.

Seed : `npm run seed:competencies` (9 compétences socles + mapping des ateliers
et missions existants sur `domain.fundamentals`).

## 2. Mapping activités → compétences

`CompetencyActivity` relie une cible pédagogique à une compétence :

| `activityType` | `activityId` |
|---|---|
| `WORKSHOP` | id d'atelier |
| `SESSION` | id de séance |
| `QUIZ` | id de quiz |
| `MISSION` | id de mission |

Chaque mapping porte un `weight` (1-3) et une `criterionVersion`.

## 3. Preuves

`CompetencyEvidence` est créée/mise à jour automatiquement :

| Résultat | `sourceType` | Statut |
|---|---|---|
| Livrable d'atelier approuvé / rejeté | `WORKSHOP_SUBMISSION` | `VALIDATED` / `REJECTED` |
| Quiz réussi / échoué | `QUIZ_ATTEMPT` | `VALIDATED` / `REJECTED` |
| Mission approuvée / rejetée | `MISSION_SUBMISSION` | `VALIDATED` / `REJECTED` |

Chaque preuve conserve l'évaluateur, le feedback, la date d'évaluation et la
version du critère. Les preuves sont **append-only** : une re-review ajoute une
nouvelle ligne, l'historique des décisions reste consultable. La maîtrise
déduplique par source et une validation historique reste acquise.

## 4. Règles de maîtrise

`src/lib/competencies.ts` (pur, testé) :

- seules les preuves `VALIDATED` comptent ;
- une source (`sourceType:sourceId`) compte au plus une fois, avec son
  meilleur poids borné 1-3 ;
- une validation historique reste acquise malgré une tentative ultérieure
  rejetée (récidive) ;
- score = somme plafonnée à 10 ;
- niveaux : 0 `none`, ≥1 `discovered`, ≥2 `practiced`, ≥3 `validated`,
  ≥5 `mastered` ;
- une simple participation ou un RSVP ne crée aucune preuve.

## 5. Orientation

`loadObservedSignals` lit les compétences validées :
`competenciesValidated` et leurs domaines alimentent le re-score de
l'orientation (niveau effectif + affinité de domaine), au même titre que les
quiz et missions validés.

## 6. Espace membre

- `GET /api/account/competencies` : acquis + historique des preuves.
- `/dashboard/competences` : affichage privé (niveau, score, historique,
  feedback). Aucune compétence n'est exposée publiquement en v1.

## 7. Admin

- `GET /api/admin/competencies[?memberId=…]` (operator) : référentiel,
  mappings, preuves et maîtrise d'un membre.

## 8. Limites v1

- Pas d'UI admin de création/édition du référentiel (seed + Prisma).
- Pas de visibilité publique/partage contrôlé des acquis.
- Pas de test d'intégration DB du flux complet preuve → maîtrise.
