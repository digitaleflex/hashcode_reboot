# Politique de branches et de déploiement

> Source : rulesets GitHub dans `ops/github/rulesets/`, appliqués via
> `gh api repos/<owner>/<repo>/rulesets`. État vérifié le 2026-12-19 (#293).

## 1. Branches

| Branche | Rôle | Règles |
|---|---|---|
| `main` | Production | PR obligatoire, checks requis, pas de force-push ni suppression, conversations résolues |
| `development` | Intégration | PR obligatoire, checks requis, pas de force-push ni suppression |

Checks requis sur `main` :
- `Typecheck · Lint · Unit tests`
- `Detect CI secrets`
- `Integration (ephemeral Postgres)`
- `Build production`

Checks requis sur `development` :
- `Typecheck · Lint · Unit tests`
- `Build production`

`strict_required_status_checks_policy` = la branche doit être à jour avec la
base avant merge.

## 2. Reviews

- Une PR est obligatoire, même sans approbation formelle
  (`required_approving_review_count = 0`) pour ne pas bloquer une équipe
  restreinte.
- Les conversations de review doivent être résolues.
- Pour exiger une review indépendante, passer le paramètre à `1` dans les
  rulesets quand l'équipe compte au moins deux relecteurs.

## 3. Bypass

Aucun acteur de bypass n'est configuré. En cas d'urgence, un administrateur
doit modifier temporairement le ruleset (action tracée) puis le rétablir.

## 4. Déploiement production

`deploy.yml` se déclenche après `docker-publish.yml` sur `main` :

1. la PR mergée a passé les checks requis ;
2. l'image GHCR est construite pour le SHA de `main` (`sha-<sha7>`) ;
3. `plan` vérifie que l'image existe et résout le tag immuable ;
4. `deploy` (environment `production`) synchronise le clone prod sur ce SHA,
   sauvegarde la DB, pull + migrate + vérifie le schéma + recreate.

Le tag est immuable : jamais `latest`/`main` mobile. `DEPLOY_DRY_RUN=true`
par défaut ; passer à `false` est un acte volontaire. L'environment
`Production` exige une approbation manuelle (reviewer configuré) avant le job
`deploy`.

## 5. Maintenance

```bash
# Lister
gh api repos/<owner>/<repo>/rulesets

# (Re)appliquer
gh api --method POST repos/<owner>/<repo>/rulesets --input ops/github/rulesets/main.json
gh api --method POST repos/<owner>/<repo>/rulesets --input ops/github/rulesets/development.json
```
