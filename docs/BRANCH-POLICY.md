# Politique de Branches — hashcode_reboot

> **Source de vérité des protections** : [`docs/politique-branches.md`](./politique-branches.md)
> (rulesets GitHub). Ce document décrit le workflow quotidien.

## État au 20 décembre 2026

- **`main`** est la branche de production **et** d'intégration réelle.
- **`development` est gelée** (arbitrage C1 : `Qualification` conservée,
  `ProfileSnapshot` écarté). Aucun nouveau travail n'y est intégré.
- Toute réactivation de `development` exige une décision écrite explicite
  (portée, plan de synchronisation avec `main`, date).

## Règles

| Branche | Rôle | Deploy | Force-push |
|---------|------|--------|------------|
| `main` | Production + intégration | Workflow après merge d'une PR validée | ❌ INTERDIT |
| `development` | Gelée / archive | — | ❌ INTERDIT |
| `feature/*`, `fix/*`, `docs/*` | Travaux isolés, courte durée | — | ❌ INTERDIT |

## Workflow

1. **Branche courte** : `git checkout -b fix/xxx origin/main`
2. **Travail** : commits réguliers, `npm run validate` avant chaque commit
3. **PR** : ouvrir vers `main` (jamais vers `development`)
4. **Merge** : squash ou merge commit, jamais force-push
5. **Nettoyage** : supprimer la branche après fusion

## Temps de vie des branches

| Type | Durée max | Action |
|------|-----------|--------|
| `feature/*` | 5 jours | Merge dans `main` |
| `hotfix/*` | 24h | Merge dans `main` |
| `fix/*`, `docs/*`, `chore/*` | 3 jours | Merge dans `main` |

## Merge strategy

- **Feature → main** : Squash and merge (commit log propre)
- **JAMAIS** : Rebase sur `main` (évite de réécrire l'historique partagé)

## Conflits

1. Ne jamais résoudre un conflit avec `--theirs` ou `--ours` sans vérifier
2. Toujours compiler (`npm run validate`) après résolution
3. Si le conflit est complexe → ouvrir une PR de discussion

## Protection des branches

Voir l'issue #293 : PR obligatoire sur `main`, checks CI requis, force-push et
suppression bloqués, résolution des conversations exigée.

---

*Dernière mise à jour : 2026-12-20*
