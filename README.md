# mTFT

Interface de compositions Teamfight Tactics basée sur les données publiques de MetaTFT et CommunityDragon.

## Interface

Le shell et les composants visuels sont repris directement de ModLab, sans redesign :

- `src/shell.css` : copie du système de styles `ui/src/shell.css` de [Xblode/Modlab](https://github.com/Xblode/Modlab).
- `src/components/Layout/LayoutShell.tsx` et `Titlebar.tsx) : composants de shell ModLab.
- `src/components/Features/Tabs/TabStrip.tsx` : onglets du shell.
- `src/Ico.tsx`, `src/components/ui/atoms/Button.tsx`, `Badge.tsx` et `Tooltip.tsx` : composants UI ModLab.
- `src/tft.css` : uniquement les règles propres au contenu TFT ; elles utilisent les tokens du shell ModLab.

Les valeurs de design (couleurs, espacements, tailles, rayons, typographie et densité) restent celles de ModLab. Le contenu TFT s'insère dans la feuille du shell, sans modifier son cadre.

## Fonctionnalités

- Tier list des compositions du set actif.
- Tri par placement moyen, taux de top 1 et volume de parties.
- Recherche par composition, champion et trait.
- Portraits, coûts et traits des champions.
- Détails à la demande : fréquence des champions, distribution des étoiles et builds d'objets recommandés.
- Infobulles et navigation du shell.
- Mise en page responsive.

## Sources de données

- MetaTFT `comps_data` : clusters, compositions et volume de parties.
- MetaTFT `comps_stats` : distribution des placements, taux de top 1 et top 4.
- MetaTFT `comp_details` : statistiques des unités, étoiles et builds d'objets.
- CommunityDragon `/cdragon/tft/en_us.json` : champions, coûts, traits et icônes du set courant.

Les données sont récupérées à la demande depuis les sources publiques. Ces API ne sont pas officielles et peuvent changer ou limiter les requêtes.

## Développement

```bash
npm install
npm run dev
npm run build
```
