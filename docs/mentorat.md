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

## 4. Espace mentor et séances (v2)

- Le dashboard affiche aussi les suivis où le membre est **mentor**
  (`data.mentees`).
- Un mentor peut **planifier** une séance et la **marquer terminée**.
- Un mentoré peut **noter** (1-5) une séance terminée.
- Emails best-effort : confirmation de demande, assignation mentor/mentoré,
  séance planifiée.

| Route | Méthode | Acteur | Effet |
|---|---|---|---|
| `/api/account/mentoring/sessions` | POST | mentor du suivi | Planifie une séance (futur, ≤ 6 mois) |
| `/api/account/mentoring/sessions` | PATCH `{action:"complete"}` | mentor du suivi | Clôture la séance |
| `/api/account/mentoring/sessions` | PATCH `{action:"rate"}` | mentoré du suivi | Note la séance terminée |

## 5. Limites restantes

- Le mentor ne peut pas accepter/refuser un suivi : l'assignation est admin.
- Pas de modification/suppression d'une séance, ni de lien visio stocké.
- Pas d'email admin à la réception d'une nouvelle demande.
- Pas de tests d'intégration/E2E mentorat (unitaires : validation des
  préférences et sérialisation des domaines).
