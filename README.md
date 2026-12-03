# mTFT

Interface de compositions Teamfight Tactics inspirée de la page Comps de MetaTFT, sans panneaux latéraux.

## État actuel

- Vite + React + TypeScript.
- Page tier list responsive, recherche, tri et cartes dépliables.
- Données MetaTFT : statistiques du patch courant et regroupement des compositions.
- Catalogue champions / coûts / icônes : CommunityDragon TFT.
- Aucun classement ou taux fictif de secours : une indisponibilité de source est affichée explicitement.

## Sources de données

- MetaTFT comps stats : `/tft-comps-api/comps_stats`
- MetaTFT cluster mapping : `/tft-comps-api/latest_cluster_info`
- CommunityDragon : `/cdragon/tft/en_us.json`

Ces interfaces sont publiques et non officielles. Elles peuvent évoluer ou limiter les requêtes. Le Set 19 introduit également un nouveau pipeline Data Dragon ; les identifiants et chemins d'assets doivent être vérifiés à chaque mise à jour.

## Développement

```bash
npm install
npm run dev
npm run build
```

## Suite prévue

1. Détails de composition et objets recommandés via `comp_details` / `comp_builds`.
2. Tooltips champions, traits et objets.
3. Positionnement du board et variantes de composition.
4. États de chargement, cache et adaptation mobile affinés.
