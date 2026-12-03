# Musée du progrès 2006–2046 · référence du projet

Nuit de l'Info 2026, sujet « Musée 2026 ». Site : https://ronflexcorp.vercel.app/ (chaque push sur `main` déploie sur Vercel).

Pitch : une IA nous a projetés en 2046 puis ramenés en 2026 ; nos souvenirs du futur s'effacent. Le musée raconte les réussites de l'Humanité de 2006 à 2046, en 7 salles, comme un « livre dont tu es le héros ».

## Étapes

- [x] Étape 1 : site statique de départ (`index.html`, `css/`, `js/app.js`), `data/pages.json` (3 pages d'exemple), `vercel.json`
- [x] Étape 2 : version terminal (défi 2) : `curl -sL --max-time 10 https://ronflexcorp.vercel.app/` renvoie le musée en texte (`api/terminal.js`, `lib/pages.js`, `lib/terminal/`, `npm test`)
- [x] Étape 3 : routes terminal `/page/{id}`, `/salle/{nom}`, `/plan`, `/aide` ; action partagée `POST /souvenir` (compteur Redis) ; `GET /api/souvenirs` (JSON pour le web) ; rendu du défi dans `docs/rendu-defi2.md`

## Organisation

- Données : `data/salles.json` et `data/pages.json` sont la seule source de contenu, lue par le navigateur (`js/app.js`) et par le serveur (`lib/pages.js`). Ne jamais recopier de contenu en dur.
- Contenu source des salles : `docs/themes-musee.json` (notions, frises 2006–2026, situation fin 2026 avec sources, jalons 2026–2046, idées de scénographie, collection insolite). C'est là qu'on puise pour remplir `data/salles.json` et `data/pages.json`, sans inventer de faits. Mode d'emploi : `docs/README.md`.
- Site : HTML, CSS et JavaScript vanilla, sans framework ni build.
- Serveur : fonctions Node.js Vercel dans `api/` (ES modules, `"type": "module"`).
- Routage : `routes` de `vercel.json` (avant les fichiers statiques). `scripts/routage-vercel.js` en reproduit les règles en local.
- Commandes : `npm run dev` (site + terminal en local sur le port 3000), `npm test`.
- Mémoire collective : `lib/souvenirs.js` (Upstash Redis via son API REST, variables `KV_REST_API_URL` et `KV_REST_API_TOKEN` posées par Vercel). Chaque appel est coupé après 2,5 s ; si Redis manque, les écrans l'indiquent clairement.

## Notes pour l'équipe

- **Membre 2 (interface) : afficher la mémoire collective dans la jauge du site.** `GET /api/souvenirs` renvoie, sans cache :
  `{ "disponible": true, "total": 37, "palier": 10, "niveau": 4, "progression": 7, "pourcentage": 70, "pages": { "espace-2041": 5 } }`.
  La jauge a 10 segments : remplir `progression` segments et afficher « niveau N ». Si Redis est indisponible, la réponse est un 503 avec `{ "disponible": false, "message": "…" }` : garder alors la jauge locale. `pages[id]` donne le nombre de restaurations d'une page ; en terminal, une page du futur perd 2 points de brouillage par restauration (12 % au départ, nette après 6) et le web peut faire de même. Une restauration se fait en `POST /souvenir` avec `id=<id>` (formulaire ou JSON).
- **Membre 3 (contenu) :** un champ facultatif `"titre"` par page (ex. « Le robot Curiosity ») sert de nom d'invention dans les tableaux du terminal ; sans lui, le terminal prend le début du texte alternatif de l'image. `docs/rendu-defi2.md` utilise les pages `espace-2041` et la salle `espace` : prévenir si elles changent.

## Règles

- Aucune ressource externe : pas de CDN, pas de Google Fonts, pas de traceur, pas de cookie. Les polices sont dans `fonts/`, et la CSP de `vercel.json` bloque le reste.
- Accessibilité : contraste ≥ 4,5:1, tout au clavier, focus cyan de 3 px, aucun clignotement de plus de 3 fois par seconde, `prefers-reduced-motion` coupe les animations, texte alternatif sur les images, texte brouillé jamais lu par les lecteurs d'écran.
- DA « Archives de 2046 » : fond `#0b0f1a`, panneaux `#121a2b`, texte `#e6edf7`. Cyan `#66d9e8` réservé à la sélection, au focus et aux portails ; magenta `#f06595` réservé à la jauge de mémoire. Grille de 8 px, coins en biseau. Polices : Orbitron, Atkinson Hyperlegible, JetBrains Mono.
- Version terminal : jamais de balise HTML ni de « < », au plus 80 colonnes visibles, UTF-8, cadres ╔═╗, couleurs ANSI de la DA, écran fixe (sans animation).
- Code lisible et commenté en français (3 personnes travaillent en parallèle : serveur, interface, contenu).
