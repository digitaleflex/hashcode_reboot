# Orientation — boucle comportementale (OBSERVE → RE-SCORE)

> État au 2026-12-19 (#288). Code : `src/lib/orientation/observed.ts`,
> `src/lib/profiling/dynamicProfile.ts`, `src/lib/orientation/resolve.ts`.

## 1. Sources de vérité

| Signal | Source | Nature |
|---|---|---|
| Profil déclaré | réponses de profiling (`ProfileAnswers`) | **déclaré** |
| Atelier démarré / terminé | `WorkshopEnrollment.status` | observé |
| Livrable approuvé | `WorkshopSubmission.status = APPROVED` | **validé** |
| Quiz réussi | `WorkshopQuizAttempt.passed = true` | **validé** |
| Mission approuvée | `MissionSubmission.status = APPROVED` | **validé** |
| RSVP événement | `EventRsvp.status = going` | observé **faible** (pas une présence) |
| Présence vérifiée | *aucun modèle d'assiduité* | indisponible (0) |
| Mentorat demandé | `Mentorship` ou `mentorContactedAt` | observé |
| Invitation cliquée/acceptée | champs `Member` | observé (canal, pas une compétence) |

## 2. Ce que chaque signal peut changer

- **Niveau effectif** : `workshopsCompleted + quizzesPassed + missionsApproved`
  → au moins **2 preuves validées** ⇒ upgrade d'un cran (jamais de downgrade).
- **Affinité de domaine** : domaine dominant des activités **vérifiées**
  (atelier terminé, mission approuvée) + au moins **3 activités vérifiées** ⇒
  déplacement si le domaine diffère du déclaré.
- **Mentorat** : un intérêt déclaré « non » mais un mentorat observé est
  expliqué (`mentoring:observed-overrides-declared`).
- **Compétences** : `competenciesValidated` est une **projection** des mêmes
  sources (livrable, quiz, mission). Elle alimente le domaine dominant mais
  n'est jamais ajoutée au seuil de niveau (`factor:competencies-projection`),
  pour éviter de compter deux fois une seule activité.

Un **RSVP**, un clic d'invitation ou une simple inscription à un atelier ne
produit donc jamais de montée de niveau ni de compétence « validée ».

## 3. Explicabilité et versionnement

- `OrientationResult.engineVersion` = `ORIENTATION_ENGINE_VERSION`.
- `DynamicProfile.version` = `DYNAMIC_PROFILE_VERSION`.
- `DynamicProfile.explanations` porte des codes stables :
  - `observed:empty` / `observed:present`
  - `factor:validated-completions=<n>`
  - `factor:rsvp-unverified=<n>`
  - `factor:domain-activity=<domaine>`
  - `level:upgrade-suggested`
  - `domain:affinity-shift`
  - `mentoring:observed-overrides-declared`

Le score d'orientation est recalculé avec le niveau effectif dans
`resolveOrientation` : l'effet est réel et testé
(`tests/orientation-observed.test.ts`).

## 4. Limites connues

- Pas de modèle de présence vérifiée : `eventsAttended` reste à 0.
- Pas de persistance de l'historique de re-scoring côté membre (le dashboard
  est en lecture seule ; l'historique d'évaluation vit dans `Qualification`).
- Les signaux ne sont pas pondérés individuellement (seuils discrets) : on
  évite ainsi les boucles de rétroaction artificielles.
