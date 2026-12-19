# Mentorat

> Implémentation v1 (#287), 2026-12-18.

## 1. Parcours membre

1. `/dashboard/mentoring` affiche l'état réel : mentor actif, demande en
   attente, historique des suivis terminés.
2. `/dashboard/mentoring/setup` configure la demande :
   - domaines d'intérêt (1 à 3 : web, cybersécurité, IA) ;
   - objectif de progression (10 à 500 caractères) ;
   - disponibilité hebdomadaire ;
   - fréquence des séances ;
   - format préféré (visio, chat, hybride).
3. La demande part en `PENDING`. Le membre peut la modifier (même formulaire,
   mise à jour) ou l'annuler tant qu'elle n'est pas assignée.
4. Un admin `operator` suggère un mentor (score de matching) puis assigne.
   La demande passe alors `MATCHED` dans la même transaction que la création
   du `Mentorship`.

## 2. Données

| Modèle | Rôle |
|---|---|
| `MentorshipRequest` | Demande + préférences (`domains` JSON, `goals`, `availability`, `frequency`, `format`, statut) |
| `Mentorship` | Lien mentor/mentoré (`ACTIVE`, `PAUSED`, `ENDED`) |
| `MentorshipSession` | Séances planifiées, notes, note 1-5 |

Champs historiques de `Member` maintenus à jour lors d'une demande :
`mentoringInterest = "yes"`, `mentoringFrequency`, `mentoringDomain`
(premier domaine choisi). Ils alimentent les vues admin et le matching.

## 3. API

### Membre (session requise)

| Route | Méthode | Effet |
|---|---|---|
| `/api/account/mentoring` | GET | Mentor actif + séances, dernière demande, historique |
| `/api/account/mentoring` | POST | Crée/met à jour la demande `PENDING` (rate-limit 5 / 10 min) |
| `/api/account/mentoring` | DELETE | Annule la demande `PENDING` |

Validation : `src/lib/mentoring-request.ts` (Zod strict). Options partagées
UI/API : `src/lib/mentoring-options.ts`.

### Admin (`operator`)

| Route | Méthode | Effet |
|---|---|---|
| `/api/admin/mentoring?view=requests` | GET | Demandes `PENDING` + profil membre |
| `/api/admin/mentoring?view=match&menteeId=…` | GET | Top 5 mentors suggérés |
| `/api/admin/mentoring` | POST `{action:"assign"}` | Crée le `Mentorship` + clôt la demande |
| `/api/admin/mentoring` | POST `{action:"end"}` | Termine un suivi |

## 4. Limites de la v1

- Pas encore de notifications email à la soumission/assignation.
- Pas d'espace mentor : le mentor ne peut pas accepter/refuser, planifier une
  séance ni la clôturer lui-même.
- Pas d'interface de planification des séances (les `MentorshipSession`
  existent en base mais ne sont créées par aucune route).
- Pas de tests d'intégration/E2E mentorat (unitaires : validation des
  préférences et sérialisation des domaines).
