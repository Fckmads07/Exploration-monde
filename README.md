# Explore le Monde

Un globe de verre pour visiter tous les pays, sous leur vrai ciel et à leur vraie heure. Fait avec React, TypeScript et Three.js.

**[Ouvrir le site](https://fckmads07.github.io/Exploration-monde/)**

![Le Japon la nuit, son nom vu à travers le globe de verre](public/capture.jpg)

- **247 pays et territoires** : capitale, population, langues, monnaie, voisins, météo du moment et heure locale
- **808 lieux en photo**, surtout du patrimoine mondial, chacun placé sur le globe
- **Le ciel de la page est celui du pays** : nuit, aube ou plein jour, calculés d'après la position réelle du Soleil
- **Lever du soleil** : va là où le jour se lève en ce moment
- **Creuser** : traverse la Terre et montre où l'on sort de l'autre côté
- **Mon passeport** : un tampon différent pour chaque pays visité, gardé dans votre navigateur
- Chaque pays a son adresse, par exemple [`#JPN`](https://fckmads07.github.io/Exploration-monde/#JPN)

## Lancer le projet

Il faut Node.js 24.

```bash
npm install
npm run dev
```

`npm test` vérifie les calculs du Soleil et des distances. `npm run build` construit le site dans `dist/`.

## Fichiers

- `src/globe.ts` : le globe, avec Three.js
- `src/App.tsx`, `Fiche.tsx`, `Recherche.tsx`, `Passeport.tsx` : l'interface React
- `src/lib/` : le Soleil, les distances, les pays
- `scripts/donnees.mjs` : récupère les données des pays (`npm run donnees`)
- `scripts/terres.mjs` : calcule d'avance le relief des pays (`npm run terres`, à relancer après `donnees`)

Pour montrer le globe dans une autre page, ajoutez `?integre` à l'adresse dans un `<iframe>`.

## Sources

Pays : [mledoze/countries](https://github.com/mledoze/countries) (ODbL). Capitales et lieux : [Wikidata](https://www.wikidata.org) (CC0). Population : [Banque mondiale](https://data.worldbank.org) (CC BY 4.0). Météo : [Open-Meteo](https://open-meteo.com) (CC BY 4.0). Carte : Natural Earth (domaine public). Drapeaux : [Flagcdn](https://flagcdn.com). Photos : Wikimedia Commons, auteur et licence sous chacune.
