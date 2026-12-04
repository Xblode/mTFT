# Architecture technique

## Principes

mTFT reste une application client React + TypeScript + Vite. Le shell ModLab est une dépendance visuelle à préserver : les fonctionnalités TFT ne doivent pas redéfinir ses tokens ni dupliquer ses composants.

## Responsabilités

| Zone | Responsabilité |
| --- | --- |
| `src/App.tsx` | Orchestration de navigation et état des pages (à découper progressivement par fonctionnalité) |
| `src/components/Layout/` | Shell, barre de titre et structure de fenêtre |
| `src/components/ui/` | Primitives d'interface partagées |
| `src/api/` | Accès aux sources externes, validation et cache |
| `src/shared/utils/` | Fonctions transversales sans dépendance React |
| `src/components/Features/` | Composants métier TFT existants |
| `src/tft.css` | Présentation des fonctionnalités TFT |

## Flux de données

1. Les clients de `src/api/` récupèrent les réponses MetaTFT, CommunityDragon ou Data Dragon.
2. Les enveloppes externes sont contrôlées avant d'être transformées en modèles utilisés par l'interface.
3. Les identifiants sont normalisés par `src/shared/utils/tftIds.ts`, avec des variantes explicites pour les recherches exactes, les alias et les unités.
4. Les composants consomment les modèles normalisés et ne construisent pas directement les URLs des APIs.

## Cache des APIs

`src/api/queryClient.ts` configure le cache partagé TanStack Query. Les durées de validité sont définies par type de ressource dans `src/api/metatft.ts` :

| Ressource | Durée |
| --- | ---: |
| Catalogue Riot / Data Dragon | 12 h |
| Vue d'ensemble unités / objets | 10 min |
| Tier list des augments | 30 min |
| Augments associés à une composition | 10 min |
| Détails d'une composition | 10 min |

Les requêtes rejetées ne sont pas considérées comme des données fraîches. `invalidateMetaTftCache()` invalide le cache lors d'un rafraîchissement manuel.

## Tests et commandes

- `npm test` : tests unitaires Vitest.
- `npm run build` : compilation TypeScript et build Vite.
- `npm run assets:sync` : reconstruction des catalogues et icônes.

## Direction de refactorisation

Les prochaines extractions de `App.tsx` doivent se faire par fonctionnalité (compositions, champions, objets, augments, builder, historique). Les composants de page, leurs hooks et leurs types spécifiques restent dans leur domaine ; seuls les éléments réellement partagés remontent dans `shared/` ou `components/ui/`. Toute extraction doit conserver le rendu du shell ModLab.
