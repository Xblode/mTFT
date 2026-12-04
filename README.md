# mTFT

Interface de compositions Teamfight Tactics basée sur les statistiques publiques de MetaTFT et les catalogues Riot Data Dragon / CommunityDragon.

## Interface

Le shell et les composants visuels sont repris de ModLab, sans redesign :

- `src/shell.css` conserve le système de styles du shell ModLab.
- `src/components/Layout/` contient le shell et la barre de titre.
- `src/components/ui/` contient les composants UI réutilisables.
- `src/tft.css` contient uniquement les styles du contenu TFT.

Les dimensions, couleurs, espacements, typographies et composants du shell restent la référence visuelle.

## Fonctionnalités

- Tier list et statistiques des compositions.
- Filtres par mode de jeu, patch, période, rang et nombre de parties.
- Sélecteur de champions de début de partie (coûts 1, 2 et 3 PO).
- Détails des compositions : unités, objets, augments, traits et positionnement sur hexagones.
- Boards recommandés par niveau et compositions communautaires.
- Catalogue des champions, objets et augments.
- Constructeur de compositions.
- Historique public des parties via MetaTFT.

## Sources de données

- MetaTFT : compositions, statistiques, détails, augmentations et profils publics.
- CommunityDragon : données du set, champions, coûts, traits et capacités.
- Riot Data Dragon : catalogue de secours et icônes versionnées.
- `public/assets/catalog.json` : catalogue local optionnel généré par le script de synchronisation.

Les endpoints publics MetaTFT et CommunityDragon ne sont pas des API officielles garanties. Les réponses externes sont vérifiées avant d'être normalisées ; les identifiants TFT passent par les helpers communs de `src/shared/utils/tftIds.ts`.

## Architecture et cache

- `src/api/` : clients de données, validation et cache des requêtes.
- `src/components/` : shell et composants d'interface partagés.
- `src/shared/utils/` : utilitaires transversaux.
- `src/App.tsx` : orchestration actuelle des pages et de l'état de navigation.
- `scripts/` : synchronisation reproductible des assets.

TanStack Query déduplique les requêtes simultanées, conserve les données selon une durée de validité propre à chaque ressource et permet une invalidation explicite lors d'un rafraîchissement manuel. Zod contrôle la structure des réponses détaillées de MetaTFT.

## Développement

Prérequis : Node.js >= 22.12 et npm >= 10.9.

```bash
npm install
npm run dev
```

Vérifications :

```bash
npm test
npm run build
```

Synchronisation du catalogue et des icônes :

```bash
npm run assets:sync
```

## CI

GitHub Actions exécute les tests, la vérification TypeScript et le build sur les changements de `main` et les pull requests. La synchronisation manuelle des assets est isolée dans un job disposant seul du droit d'écriture sur le dépôt.
