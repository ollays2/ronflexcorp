# Musée du progrès 2006–2046 · référence du projet

Nuit de l'Info 2026, sujet « Musée 2026 ». Site : https://ronflexcorp.vercel.app/ (chaque push sur `main` déploie sur Vercel).

Pitch : une IA nous a projetés en 2046 puis ramenés en 2026 ; nos souvenirs du futur s'effacent. Le musée raconte les réussites de l'Humanité de 2006 à 2046, en 7 salles, comme un « livre dont tu es le héros ».

## Étapes

- [x] Étape 1 : site statique de départ (`index.html`, `css/`, `js/app.js`), `data/pages.json` (3 pages d'exemple), `vercel.json`
- [x] Étape 2 : version terminal (défi 2) : `curl -sL --max-time 10 https://ronflexcorp.vercel.app/` renvoie le musée en texte (`api/terminal.js`, `lib/pages.js`, `lib/terminal/`, `npm test`)
- [x] Étape 3 : routes terminal `/page/{id}`, `/salle/{nom}`, `/plan`, `/aide` ; action partagée `POST /souvenir` (compteur Redis) ; `GET /api/souvenirs` (JSON pour le web) ; rendu du défi dans `docs/rendu-defi2.md`
- [x] Étape 4 : mesure d'audience sans cookie (défi 1) : `js/audience.js` (une requête `POST /api/hit` par vue, aucun stockage, GPC/DNT respectés), `api/hit.js` (aucun en-tête lu), `lib/audience.js` (compteurs mensuels Redis, expiration 25 mois), `api/stats.js` + `stats.html` (accès public en lecture), `docs/audience.md`, `tests/audience.test.js`
- [x] Étape 5 : interface complète (`js/composants/`, `css/composants.css`) : canal du guide, menu à sélecteur, fiche d'archive, jauge personnelle + collective, plan SVG, salles à 3 portails, fins multiples (`#fin`), thème clair, progression en sessionStorage, emplacements `escape/` et `info-intox/`
- [x] Étape 6 : conformité CNIL/RGPD (défi 1) : `mentions-legales.html`, `confidentialite.html`, pied de page commun (liens légaux + partage X, Facebook, LinkedIn, Bluesky en simples liens), `docs/registre-traitements.md`, `docs/choix-conformite.md`, `tests/pages.test.js` ; fonctions Vercel à Paris (`"regions": ["cdg1"]`). Audience, Cyber Escape et Info ou intox marqués « À CONFIRMER »
- [x] Étape 7 : contenu complet de `data/pages.json` (49 pages : « Le retour », 7 pages de salle, 37 fiches, la page cachée des hasards heureux, 3 fins), tiré de `docs/themes-musee.json` ; `npm run valider` (`scripts/valider-pages.js`) ; « À VÉRIFIER » restants listés par le validateur
- [x] Étape 8 : Cyber Escape Challenge (défi 3) : `escape/` (3 énigmes : Vigenère, EXIF, commentaire HTML → `/reserve` → en-tête HTTP), `POST /api/escape/verifier` (HMAC-SHA256 avec `ESCAPE_SECRET`, empreintes dans `lib/escape/empreintes.json`, limite d'essais, aussi avec `curl -d`), `npm run empreintes`, `npm run exif` ; documentation `docs/cyber-escape.md` ; solutions dans `prive/` (non suivi)
- [x] Étape 9 : Info ou intox (défi 4) : `info-intox/` (« Vrai souvenir ou faux souvenir ? »), grille déterministe `lib/fiabilite.js` (8 critères, total 100, navigateur et serveur), 3 textes de démonstration `lib/fiabilite-exemples.js`, `POST /api/analyse` (IA facultative, case décochée par défaut, jamais de score donné par l'IA, repli sur la grille seule), `tests/fiabilite.test.js` ; section « Défi 4 » du README
- [x] Étape 10 : finalisation : `scripts/verifier.sh` (contrôle du site déployé), audit axe de toutes les pages (aucune violation, deux thèmes), RGPD relu face au code (plus aucun « À CONFIRMER »), `docs/conformite.md` → `conformite-RonflexCorp.pdf` et PDF des solutions du Cyber Escape (dans `rendus/`, ignoré par git), README final, `docs/rendus.md`

## Organisation

- Données : `data/salles.json` et `data/pages.json` sont la seule source de contenu, lue par le navigateur (`js/app.js`) et par le serveur (`lib/pages.js`). Ne jamais recopier de contenu en dur.
- Contenu source des salles : `docs/themes-musee.json` (notions, frises 2006–2026, situation fin 2026 avec sources, jalons 2026–2046, idées de scénographie, collection insolite, non reprise dans le musée). C'est là qu'on puise pour remplir `data/salles.json` et `data/pages.json`, sans inventer de faits. Mode d'emploi : `docs/README.md`.
- Site : HTML, CSS et JavaScript vanilla, sans framework ni build.
- Serveur : fonctions Node.js Vercel dans `api/` (ES modules, `"type": "module"`).
- Routage : `routes` de `vercel.json` (avant les fichiers statiques). `scripts/routage-vercel.js` en reproduit les règles en local.
- Commandes : `npm run dev` (site + terminal en local sur le port 3000), `npm test`, `npm run valider` (contrôle de `data/pages.json`), `npm run empreintes` et `npm run exif` (Cyber Escape, voir `docs/cyber-escape.md`). Variables d'environnement Vercel : `KV_REST_API_URL`, `KV_REST_API_TOKEN` (Redis), `ESCAPE_SECRET` (Cyber Escape), `ANTHROPIC_API_KEY` (IA d'Info ou intox).
- Interface : routes `#accueil`, `#plan`, `#salle=N`, `#page=id`, `#fin` (`js/app.js`) ; composants dans `js/composants/` (guide, menu, fiche, jauge, plan, corruption, theme, progression) et `css/composants.css`. Progression du visiteur en `sessionStorage` (clé `musee-progression`, liste des pages vues, aucun identifiant) et thème choisi (`musee-theme`) : à citer dans la politique de confidentialité.
- Mémoire collective : `lib/souvenirs.js` (Upstash Redis via son API REST, variables `KV_REST_API_URL` et `KV_REST_API_TOKEN` posées par Vercel). Chaque appel est coupé après 2,5 s ; si Redis manque, les écrans l'indiquent clairement.

## Notes pour l'équipe

- **Membre 2 (interface) : afficher la mémoire collective dans la jauge du site.** `GET /api/souvenirs` renvoie, sans cache :
  `{ "disponible": true, "total": 37, "palier": 10, "niveau": 4, "progression": 7, "pourcentage": 70, "pages": { "espace-2041": 5 } }`.
  La jauge a 10 segments : remplir `progression` segments et afficher « niveau N ». Si Redis est indisponible, la réponse est un 200 avec `{ "disponible": false, "message": "…" }` (pas de 503, pour garder la console du navigateur propre) : le site garde alors la jauge locale et affiche « hors ligne ». `pages[id]` donne le nombre de restaurations d'une page ; en terminal, une page du futur perd 2 points de brouillage par restauration (12 % au départ, nette après 6) et le web peut faire de même. Une restauration se fait en `POST /souvenir` avec `id=<id>` (formulaire ou JSON).
- **Membre 3 (contenu) :** un champ facultatif `"titre"` par page (ex. « Le robot Curiosity ») sert de nom d'invention dans les tableaux du terminal ; sans lui, le terminal prend le début du texte alternatif de l'image. `docs/rendu-defi2.md` utilise les pages `espace-2041` et la salle `espace` : prévenir si elles changent.
- **Membre 3 (contenu) : champs facultatifs lus par l'interface (étape 5)** dans `data/pages.json` :
  - `"statut": "verifie"` ou `"annonce"` : badge de la fiche d'archive (à défaut : « Annoncé » après 2026, « Vérifié » sinon) ;
  - `"source": "…"` ou `{ "texte": "…", "url": "https://…" }` : ligne « Source » de la fiche ;
  - **pages de fin** : une page avec `"fin": <seuil en %>` (ex. 0, 40, 80), `"titre"`, `"texte"`, `"image"` facultative, sans `salle` ni `annee` ; la fin affichée est celle au seuil le plus haut atteint par la jauge. Tant qu'il n'y en a aucune, `js/app.js` affiche 3 fins provisoires ;
  - dans `"vers"`, `"plan"` et `"fin"` sont aussi acceptés (en plus de `"accueil"`) ;
  - dans `data/salles.json`, `"resume"` facultatif par salle (affiché sous son nom).
  Le portail « Voir 2026 » prend la page de 2026 de la salle, sinon la plus récente avant 2026.
- **Membre 1 (serveur) :** pages de fin (champ `fin`, sans `salle`) et `"vers": "plan" | "fin"` ne sont pas encore gérés par la version terminal.
- **Contenu de l'étape 7 (membre 3) : ce que les moteurs doivent encore gérer.** Champ `"type"` ajouté à chaque page : `accueil` (`le-retour`), `salle` (`salle-<slug>`, page d'entrée d'une salle, avec ses 3 portails en choix), `fiche`, `cachee` (`hasards-heureux`), `fin`.
  - Membres 1 et 2 : `le-retour` et la page `cachee` ont `"salle": null` (affiché « SALLE null » en terminal et sur le web, et `console.warn` dans `js/app.js`) ; les pages de fin affichent « SALLE undefined » en terminal. Masquer la salle quand elle est absente.
  - Membres 1 et 2 : les pages `type: "salle"` ne sont pas des inventions : les retirer des listes (« Toutes les archives », tableau du terminal) et de la jauge si possible.
  - Membre 2 : statut `"a-verifier"` (`hasards-heureux`, sources manquantes) : le badge affiche aujourd'hui « Vérifié » par défaut, il faut un badge « À vérifier ». Le hall `#accueil` peut reprendre le texte de `le-retour`.
  - Membre 1 : `tests/terminal.test.js` refuse `"vers": "fin"` et `"plan"` ; les données n'en contiennent donc pas (le web ajoute déjà « Terminer la visite » sur chaque page). À accepter quand le terminal gérera ces routes.
  - L'id `espace-2041` est gardé pour `docs/rendu-defi2.md`, mais la fiche porte l'année 2030 (scénario de base lunaire « années 2030 » du dossier).
- **Vérification du 4 décembre 2026 :** `lib/escape/empreintes.json` régénéré avec un nouveau secret (transmis à Maël, jamais dans le dépôt) : `ESCAPE_SECRET` doit avoir cette valeur sur Vercel. Sur le site en ligne, Redis (`KV_REST_API_URL`, `KV_REST_API_TOKEN`), `ESCAPE_SECRET` et `ANTHROPIC_API_KEY` manquaient : sans eux, mémoire collective, `POST /souvenir`, statistiques, Cyber Escape et IA d'Info ou intox ne marchent pas. Corrigés aussi : « Salle null / undefined » (web et terminal), page d'entrée de salle comptée comme archive, porte de la salle IT qui reste fermée après le Cyber Escape, badge « À vérifier », sources manquantes de 8 fiches, salle des hasards heureux.
- **Cyber Escape (étape 8) :** jamais de réponse en clair dans le dépôt ni dans le navigateur ; `prive/` est ignoré par git (solutions). Si `ESCAPE_SECRET` change sur Vercel, régénérer `lib/escape/empreintes.json` avec `npm run empreintes` (sinon toutes les réponses sont refusées). Les souvenirs restaurés (`it-2027`, `it-2026-robots`, `it-2029`) sont ajoutés à `musee-progression` ; `musee-escape` (sessionStorage) garde les énigmes résolues. Membre 2 : la porte de la salle IT (`js/app.js`) peut afficher « ouverte » quand `musee-escape` contient les 3 énigmes.
- **Info ou intox (étape 9) :** l'IA est appelée seulement par `api/analyse.js`, avec la clé `ANTHROPIC_API_KEY` (variable d'environnement Vercel, jamais dans le dépôt ni dans le navigateur ; sans elle, le module affiche « grille seule »). Modèle `claude-opus-5-5`. L'IA ne donne jamais le score : elle fournit des extraits que `lib/fiabilite.js` revérifie et compte. Le texte n'est stocké nulle part (ni serveur, ni journaux, ni sessionStorage).
  - Le fournisseur d'IA (Anthropic : Anthropic Ireland, Limited pour l'EEE, société mère Anthropic, PBC aux États-Unis) est déclaré comme sous-traitant dans `confidentialite.html` (point 6 et tableau des prestataires) et dans `docs/registre-traitements.md` (fiche 4).
- **Défi 1 (RGPD) : toute nouvelle collecte de données doit être décrite dans `confidentialite.html` et `docs/registre-traitements.md` (relus face au code à l'étape 10 : plus aucun « À CONFIRMER »).** Équipe : RonflexCorp ; contact public : maelhp17@gmail.com ; offre Vercel Hobby ; Redis Upstash à Francfort (`eu-central-1`).
  - Audience (étape 4) : faite et vérifiée avec la liste de `docs/choix-conformite.md` (section 2) ; `tests/audience.test.js` empêche tout retour en arrière (cookie, stockage, en-têtes lus). Toute nouvelle page HTML doit charger `js/audience.js` et, si c'est un nouvel écran, ajouter son nom à `VUES_FIXES` (`lib/audience.js`).
  - Cyber Escape (étape 8) : réponse vérifiée puis oubliée, `confidentialite.html` (point 5), registre (fiche 3). Info ou intox (étape 9) : case « Utiliser l'IA » décochée par défaut (accord au moment de l'envoi), clé d'API côté serveur, conseil de ne pas coller de données personnelles, `confidentialite.html` (point 6), registre (fiche 4).
  - Toute nouvelle page HTML reprend le pied de page commun (`tests/pages.test.js` le vérifie si elle est ajoutée à sa liste `PAGES`).

## Règles

- Aucune ressource externe : pas de CDN, pas de Google Fonts, pas de traceur, pas de cookie. Les polices sont dans `fonts/`, et la CSP de `vercel.json` bloque le reste.
- Accessibilité : contraste ≥ 4,5:1, tout au clavier, focus cyan de 3 px, aucun clignotement de plus de 3 fois par seconde, `prefers-reduced-motion` coupe les animations, texte alternatif sur les images, texte brouillé jamais lu par les lecteurs d'écran.
- DA « Archives de 2046 » : fond `#0b0f1a`, panneaux `#121a2b`, texte `#e6edf7`. Cyan `#66d9e8` réservé à la sélection, au focus et aux portails ; magenta `#f06595` réservé à la jauge de mémoire. Grille de 8 px, coins en biseau. Polices : Orbitron, Atkinson Hyperlegible, JetBrains Mono.
- Version terminal : jamais de balise HTML ni de « < », au plus 80 colonnes visibles, UTF-8, cadres ╔═╗, couleurs ANSI de la DA, écran fixe (sans animation).
- Code lisible et commenté en français (3 personnes travaillent en parallèle : serveur, interface, contenu).
