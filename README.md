# mTFT

Interface de compositions Teamfight Tactics inspirée de la page Comps de MetaTFT, sans panneaux latéraux.

## Fonctionnalités présentes

- Tier list des compositions du set actif.
- Tri par placement moyen, taux de top 1 et volume de parties.
- Recherche par composition, champion et trait.
- Portraits, coûts et traits des champions.
- Détails à la demande : fréquence des champions, distribution des étoiles et builds d'objets recommandés par champion.
- Mise en page responsive et états d'erreur explicites.

## Sources de données

- MetaTFT `comps_data` : clusters, compositions et volume de parties.
- MetaTFT `comps_stats` : distribution des placements, taux de top 1 et top 4.
- MetaTFT `comp_details` : statistiques des unités, étoiles et builds d'objets.
- CommunityDragon `/cdragon/tft/en_us.json` : champions, coûts, traits et icônes du set courant.

Les données sont récupérées à la demande depuis les sources publiques. Ces API ne sont pas officielles et peuvent changer ou limiter les requêtes. Le Set 19 introduit aussi un nouveau pipeline Data Dragon ; les identifiants et chemins d'assets devront être vérifiés à chaque patch.

## Développement

```bash
npm install
npm run dev
npm run build
```

## À compléter

- Infobulles riches pour champions, traits et objets.
- Positionnement du board et variantes de composition.
- Cache de données et gestion des limites API.
- Vérification visuelle et build CI sur GitHub Actions.
