# Musée du progrès 2006–2046

Projet de l'équipe pour la **Nuit de l'Info 2026** (sujet 1 « Musée 2026 »).

Un musée virtuel des réussites de l'Humanité de 2006 à 2046, visitable comme un livre-jeu, avec une DA futuriste « Archives de 2046 ».
Il intègre 4 défis : conformité CNIL/RGPD, version terminal (curl), Cyber Escape Challenge et Info ou intox ?

- URL publique : https://ronflexcorp.vercel.app/
- Démonstration du défi 4 : à venir

> L'ancien site RonflexCorp est conservé dans la branche `archive-ronflexcorp`.

## Lancer le site en local

Le site est 100 % statique (HTML, CSS, JavaScript vanilla, aucun outil à installer).
Il faut quand même passer par un petit serveur web : ouvert directement en `file://`, le navigateur refuse de charger `data/pages.json`.

Depuis la racine du dépôt :

```bash
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000/ dans le navigateur.

Autre possibilité si Node.js est installé :

```bash
npx serve .
```

Après avoir modifié `data/pages.json`, ouvre la console du navigateur : le moteur y signale les erreurs de contenu (champ manquant, choix qui mène vers une page inexistante…).

## Organisation des fichiers

| Fichier | Rôle |
| --- | --- |
| `index.html` | Page unique : bandeau avec la jauge de mémoire, accueil « Le retour » (le guide + les 7 salles), lecteur de pages |
| `css/style.css` | Direction artistique « Archives de 2046 » (variables, biseaux, effet « le futur s'efface », accessibilité) |
| `js/app.js` | Le moteur : charge `data/pages.json`, affiche n'importe quelle page, gère l'historique et le bouton Retour |
| `data/pages.json` | Le contenu du livre-jeu (3 pages d'exemple dans la salle Espace) |
| `images/` | Illustrations des pages (SVG locaux) |
| `fonts/` | Polices woff2 hébergées dans le dépôt, avec leurs licences OFL |
| `vercel.json` | Configuration Vercel : site statique servi depuis la racine, en-têtes de sécurité |

## Ajouter une page

Chaque page de `data/pages.json` suit ce format :

```json
{
  "id": "espace-2012",
  "salle": 6,
  "annee": 2012,
  "texte": "Premier paragraphe.\n\nDeuxième paragraphe.",
  "image": { "src": "images/espace-2012.svg", "alt": "Description de l'image" },
  "choix": [
    { "label": "Regarder plus loin", "vers": "espace-2021" },
    { "label": "Revenir au hall du musée", "vers": "accueil" }
  ]
}
```

- `id` : unique, en minuscules avec des tirets. `accueil` est réservé au hall.
- `salle` : de 1 à 7 (1 Physique et maths, 2 Biologie, santé, agriculture, 3 Politique, 4 Culture, 5 IT, 6 Espace, 7 Énergie, climat, transport).
- `annee` : après 2026, la page s'affiche d'abord comme une donnée corrompue, puis se décode à l'ouverture.
- `texte` : paragraphes séparés par une ligne vide (`\n\n`). Texte brut, pas de HTML.
- `image` : `null` si pas d'image. Le texte alternatif `alt` est obligatoire.
- `choix` : `vers` contient l'`id` de la page cible, ou `accueil`.

La page d'entrée d'une salle est sa page la plus ancienne. Une salle sans page s'affiche « En restauration ».
Chaque page a sa propre adresse : `/#page=espace-2012`.

## Règles du projet

- **Aucune ressource externe** : pas de CDN, pas de Google Fonts, pas de script de suivi, pas de widget social, pas de cookie. Les polices sont dans `fonts/`. L'en-tête `Content-Security-Policy` de `vercel.json` bloque tout ce qui ne vient pas du site.
- **Accessibilité** : contraste d'au moins 4,5:1, tout utilisable au clavier, focus cyan de 3 px, aucun clignotement de plus de 3 fois par seconde, animations coupées avec `prefers-reduced-motion`, texte alternatif sur les images. Un texte brouillé n'est jamais lu tel quel par un lecteur d'écran (le vrai texte est fourni en `.sr-only`).
- **Couleurs réservées** : le cyan `#66d9e8` sert uniquement à la sélection, au focus et aux portails temporels ; le magenta `#f06595` uniquement à la jauge de mémoire.
- Code commenté en français.

## Polices

Orbitron (titres), Atkinson Hyperlegible (texte) et JetBrains Mono (dates), en woff2 (sous-ensemble latin), issues des paquets Fontsource. Toutes sous licence SIL Open Font License 1.1 (voir `fonts/OFL-*.txt`).
