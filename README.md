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

Pour tester aussi la version terminal en local (Node.js 20 ou plus, aucune dépendance) :

```bash
npm run dev
```

```bash
curl -sL http://localhost:3000/
```

Le même serveur sert le site à un navigateur sur http://localhost:3000/. Il applique les mêmes règles que `vercel.json`. `vercel dev` ne convient pas ici : il n'applique pas encore les conditions `has` et `missing` en local.

Tests de la version terminal :

```bash
npm test
```

Après avoir modifié `data/pages.json`, ouvre la console du navigateur : le moteur y signale les erreurs de contenu (champ manquant, choix qui mène vers une page inexistante…).

## Organisation des fichiers

| Fichier | Rôle |
| --- | --- |
| `index.html` | Page unique : bandeau (jauge de mémoire, thème), zone des vues, canal du guide en bas |
| `css/style.css` | Direction artistique « Archives de 2046 » (variables des deux thèmes, biseaux, effet « le futur s'efface », accessibilité) |
| `css/composants.css` | Guide, menu à sélecteur, fiche d'archive, plan, porte, fin |
| `js/app.js` | Le moteur et le routeur : `#accueil`, `#plan`, `#salle=N`, `#page=id`, `#fin` |
| `js/composants/` | Composants : guide, menu, fiche, jauge, plan, corruption, thème, progression |
| `mentions-legales.html`, `confidentialite.html` | Informations légales et politique de confidentialité (défi 1) |
| `docs/registre-traitements.md`, `docs/choix-conformite.md` | Registre des traitements et justification des choix (partage, audience, stockage) |
| `escape/`, `api/escape/`, `lib/escape/` | Cyber Escape Challenge (défi 3) : jeu, vérification serveur, empreintes (voir `docs/cyber-escape.md`) |
| `info-intox/` | Emplacement du défi « Vrai ou faux souvenir ? » |
| `data/pages.json` | Le contenu du livre-jeu (3 pages d'exemple dans la salle Espace) |
| `images/` | Illustrations des pages (SVG locaux) |
| `fonts/` | Polices woff2 hébergées dans le dépôt, avec leurs licences OFL |
| `data/salles.json` | Les 7 salles (numéro, nom, couleur), lues par le site et par le serveur |
| `api/terminal.js` | Fonction Vercel : le musée en texte pour `curl`, `wget` et HTTPie (défi 2) |
| `lib/pages.js` | Lecture de `data/` côté serveur, partagée par toutes les fonctions |
| `lib/souvenirs.js` | Mémoire collective (compteur Upstash Redis, délai court) |
| `api/souvenirs.js` | `GET /api/souvenirs` : la mémoire collective en JSON |
| `docs/rendu-defi2.md` | Rendu du défi 2 : URL et commandes pour le jury |
| `lib/terminal/` | Mise en forme terminal : couleurs ANSI, largeur visible, cadres, titre, écrans |
| `scripts/` | Serveur de développement et reproduction locale des routes de `vercel.json` |
| `tests/` | Tests `npm test` (aucune balise, 80 colonnes, Content-Type, routage) |
| `vercel.json` | Configuration Vercel : routage terminal/navigateur, en-têtes de sécurité |

## Version terminal (défi 2)

```bash
curl -sL --max-time 10 https://ronflexcorp.vercel.app/
```

La même adresse sert deux versions. La racine `/` est envoyée vers `api/terminal.js` quand le client est un terminal : son User-Agent contient curl, Wget ou HTTPie (sans tenir compte de la casse), ou son en-tête `Accept` ne contient pas `text/html`. Un navigateur reçoit toujours `index.html`.

Ce routage utilise `routes` et non `rewrites` : sur Vercel, les fichiers statiques passent avant les `rewrites`, et `index.html` gagnerait toujours sur `/`.

La réponse est en `text/plain; charset=utf-8` avec des couleurs ANSI 24 bits. Elle ne contient jamais de balise HTML et aucune ligne ne dépasse 80 colonnes : `npm test` le vérifie pour toutes les routes.

| Chemin | Écran |
| --- | --- |
| `/` | Accueil (pour un terminal) |
| `/plan` | Plan ASCII du musée |
| `/salle/{nom}` | Une salle (`physique`, `biologie`, `politique`, `culture`, `it`, `espace`, `energie`, ou son numéro) : 3 portails et tableau des inventions |
| `/page/{id}` | Une page du livre-jeu et ses choix, avec la commande de chacun |
| `/aide` | Toutes les commandes |
| `POST /souvenir` | Restaure un souvenir (`curl -d "id=espace-2041" …/souvenir`) : +1 à la mémoire collective (Redis) |
| `/api/souvenirs` | La mémoire collective en JSON, pour le site |

Commandes à donner au jury : voir `docs/rendu-defi2.md`.

En local, sans les variables Redis, la mémoire collective s'affiche « hors ligne ». Pour la brancher, récupérer les variables avec `npx vercel env pull .env.local` (compte Vercel du projet), puis lancer `node --env-file=.env.local scripts/serveur-dev.js`.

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

Champs facultatifs : `titre`, `statut` (`verifie` ou `annonce`), `source` (texte ou `{ "texte", "url" }`). Une page avec `"fin": 40` est une fin, affichée si la jauge atteint 40 % (voir CLAUDE.md).

Chaque salle a 3 portails : « Remonter en 2006 » (sa page la plus ancienne), « Voir 2026 », « Portail vers 2046 » (sa première page après 2026). Une salle sans page s'affiche « En restauration ».
Chaque page a sa propre adresse : `/#page=espace-2012`. La progression reste dans `sessionStorage` (onglet courant, aucun identifiant).

## Règles du projet

- **Aucune ressource externe** : pas de CDN, pas de Google Fonts, pas de script de suivi, pas de widget social, pas de cookie. Les polices sont dans `fonts/`. L'en-tête `Content-Security-Policy` de `vercel.json` bloque tout ce qui ne vient pas du site.
- **Accessibilité** : contraste d'au moins 4,5:1, tout utilisable au clavier, focus cyan de 3 px, aucun clignotement de plus de 3 fois par seconde, animations coupées avec `prefers-reduced-motion`, texte alternatif sur les images. Un texte brouillé n'est jamais lu tel quel par un lecteur d'écran (le vrai texte est fourni en `.sr-only`).
- **Couleurs réservées** : le cyan `#66d9e8` sert uniquement à la sélection, au focus et aux portails temporels ; le magenta `#f06595` uniquement à la jauge de mémoire.
- Code commenté en français.

## Polices

Orbitron (titres), Atkinson Hyperlegible (texte) et JetBrains Mono (dates), en woff2 (sous-ensemble latin), issues des paquets Fontsource. Toutes sous licence SIL Open Font License 1.1 (voir `fonts/OFL-*.txt`).
