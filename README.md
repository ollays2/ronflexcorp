# Musée du progrès 2006–2046

**Équipe RonflexCorp · Nuit de l'Info 2026 · sujet « Musée 2026 »**

**Site : https://ronflexcorp.vercel.app/** (en ligne au moins jusqu'au 11 décembre 2026)

Une IA nous a projetés en 2046, puis ramenés en 2026 : nos souvenirs du futur s'effacent. Le musée raconte les réussites de l'Humanité de 2006 à 2046, en 7 salles (physique et maths, biologie, politique, culture, IT, espace, énergie), comme un livre dont tu es le héros. Le Voyageur, guide revenu de 2046, accompagne la visite ; chaque souvenir consulté fait monter la jauge de mémoire, et la mémoire collective grandit avec les visiteurs. Interface « Archives de 2046 » en HTML, CSS et JavaScript vanilla, sans ressource externe ni cookie ; fonctions Node.js sur Vercel (Paris).

## Les 4 défis

| Défi | Où le voir | Documentation |
| --- | --- | --- |
| **1 · Conformité CNIL/RGPD** | [Mentions légales](https://ronflexcorp.vercel.app/mentions-legales.html), [confidentialité](https://ronflexcorp.vercel.app/confidentialite.html), [statistiques publiques](https://ronflexcorp.vercel.app/stats.html) ; pied de page commun avec partage en simples liens | `docs/registre-traitements.md`, `docs/choix-conformite.md`, `docs/audience.md`, `docs/conformite.md` (source du PDF) |
| **2 · Le musée en terminal** | `curl -sL --max-time 10 https://ronflexcorp.vercel.app/` | `docs/rendu-defi2.md`, section « Version terminal » ci-dessous |
| **3 · Cyber Escape Challenge** | https://ronflexcorp.vercel.app/escape/ (porte de la salle IT) | `docs/cyber-escape.md` (solutions rendues à part) |
| **4 · Info ou intox** | https://ronflexcorp.vercel.app/info-intox/ (« Vrai souvenir ou faux souvenir ? ») | section « Défi 4 » ci-dessous |

Ce qu'il faut déposer pour chaque défi : `docs/rendus.md`. Contrôle du site déployé : `bash scripts/verifier.sh`.

> L'ancien site RonflexCorp est conservé dans la branche `archive-ronflexcorp`.

## L'équipe

**RonflexCorp** · contact : maelhp17@gmail.com

| Rôle | Travail |
| --- | --- |
| Membre 1 · serveur | Version terminal, mémoire collective (Redis), mesure d'audience |
| Membre 2 · interface | Composants, jauge, guide, accessibilité, thèmes |
| Membre 3 · contenu | Contenu des 7 salles, Cyber Escape, Info ou intox, conformité |

## Lancer le site en local

Node.js 20 ou plus :

```bash
npm install
```

```bash
npm run dev
```

Le site s'ouvre sur http://localhost:3000/ dans un navigateur, et la version terminal répond à `curl -sL http://localhost:3000/`. Le serveur de développement applique les mêmes règles que `vercel.json` (`vercel dev` n'applique pas les conditions `has` et `missing` en local).

Variables d'environnement facultatives (même noms que sur Vercel) : `KV_REST_API_URL` et `KV_REST_API_TOKEN` (Redis : mémoire collective et audience, sinon « hors ligne »), `ESCAPE_SECRET` (Cyber Escape), `ANTHROPIC_API_KEY` (IA d'Info ou intox, sinon grille seule). Pour les récupérer : `npx vercel env pull .env.local`, puis `node --env-file=.env.local scripts/serveur-dev.js`.

| Commande | Rôle |
| --- | --- |
| `npm test` | Tests (terminal, pages, audience, Cyber Escape, grille de fiabilité) |
| `npm run valider` | Contrôle de `data/pages.json` |
| `npm run enigmes` | Régénère `data/enigmes.json` (à lancer après toute modification de `data/pages.json`) |
| `bash scripts/verifier.sh [URL]` | Contrôle du site déployé (terminal, navigateur, mémoire collective, ressources externes) |

Après avoir modifié `data/pages.json`, ouvre la console du navigateur : le moteur y signale les erreurs de contenu.

## Organisation des fichiers

| Fichier | Rôle |
| --- | --- |
| `index.html` | Page unique : bandeau (jauge de mémoire, thème), zone des vues, canal du guide en bas |
| `css/style.css` | Direction artistique « Archives de 2046 » (variables des deux thèmes, biseaux, effet « le futur s'efface », accessibilité) |
| `css/composants.css` | Guide, menu à sélecteur, fiche d'archive, plan, porte, fin |
| `js/app.js` | Le moteur et le routeur : `#accueil`, `#plan`, `#salle=N`, `#page=id`, `#fin` |
| `js/composants/` | Composants : guide, menu, fiche, jauge, plan, corruption, thème, progression, parcours chronologique (`chronologie.js`), énigmes (`enigmes.js`) |
| `data/enigmes.json` | Énigmes du parcours (empreintes SHA-256 des réponses, jamais les réponses), produit par `npm run enigmes` |
| `mentions-legales.html`, `confidentialite.html` | Informations légales et politique de confidentialité (défi 1) |
| `docs/registre-traitements.md`, `docs/choix-conformite.md` | Registre des traitements et justification des choix (partage, audience, stockage) |
| `escape/`, `api/escape/`, `lib/escape/` | Cyber Escape Challenge (défi 3) : jeu, vérification serveur, empreintes (voir `docs/cyber-escape.md`) |
| `info-intox/`, `api/analyse.js`, `lib/fiabilite.js` | « Vrai souvenir ou faux souvenir ? » (défi 4) : grille de fiabilité, aide facultative de l'IA |
| `data/pages.json` | Le contenu du livre-jeu (218 pages, frises 2006–2046 de 7 salles, voir `npm run valider`) |
| `images/` | Illustrations des pages (SVG locaux) |
| `fonts/` | Polices woff2 hébergées dans le dépôt, avec leurs licences OFL |
| `data/salles.json` | Les 7 salles (numéro, nom, couleur), lues par le site et par le serveur |
| `api/terminal.js` | Fonction Vercel : le musée en texte pour `curl`, `wget` et HTTPie (défi 2) |
| `lib/pages.js` | Lecture de `data/` côté serveur, partagée par toutes les fonctions |
| `lib/dossiers.js`, `docs/themes-musee.json` | Dossiers thématiques des salles lus en terminal (`/{salle}/dossier`) |
| `lib/securite.js` | En-têtes de sécurité posés par les fonctions (CSP, `Referrer-Policy`…) |
| `lib/souvenirs.js` | Mémoire collective (compteur Upstash Redis, délai court) |
| `api/souvenirs.js` | `GET /api/souvenirs` : la mémoire collective en JSON |
| `docs/rendu-defi2.md` | Rendu du défi 2 : URL et commandes pour le jury |
| `lib/terminal/` | Mise en forme terminal : couleurs ANSI, largeur visible, cadres, titre, écrans |
| `scripts/` | Serveur de développement, reproduction locale des routes de `vercel.json`, validateur, générateurs (énigmes, empreintes du Cyber Escape, EXIF) |
| `tests/` | Tests `npm test` (aucune balise, 80 colonnes, Content-Type, routage, audience, Cyber Escape, fiabilité) |
| `js/audience.js`, `api/hit.js`, `api/stats.js`, `lib/audience.js`, `stats.html` | Mesure d'audience sans cookie et statistiques publiques (voir `docs/audience.md`) |
| `scripts/verifier.sh` | Contrôle du site déployé |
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
| `/{salle}` | Une salle (`physique`, `biologie`, `politique`, `culture`, `it`, `espace`, `energie`, ou son numéro) : 3 portails et tableau des inventions |
| `/{salle}/{id}` | Un module : une page du livre-jeu et ses choix, avec la commande de chacun (`/page/{id}` pour les pages hors salle) |
| `/{salle}/dossier` | Dossier thématique, ou une section : `notions`, `frise`, `situation`, `jalons`, `scenographie` |
| `/aide` | Toutes les commandes |
| `POST /souvenir` | Restaure un souvenir (`curl -d "id=espace-2041" …/souvenir`) : +1 à la mémoire collective (Redis) |
| `/api/souvenirs` | La mémoire collective en JSON, pour le site |

Commandes à donner au jury : voir `docs/rendu-defi2.md`.

En local, sans les variables Redis, la mémoire collective s'affiche « hors ligne ». Pour la brancher, récupérer les variables avec `npx vercel env pull .env.local` (compte Vercel du projet), puis lancer `node --env-file=.env.local scripts/serveur-dev.js`.

## Défi 4 · Info ou intox : « Vrai souvenir ou faux souvenir ? »

**Adresse publique :** https://ronflexcorp.vercel.app/info-intox/ (aussi depuis le hall du musée).

Le Voyageur, revenu de 2046, ne sait plus trier ses souvenirs. Le visiteur colle un texte (5 000 caractères au plus) et clique sur « Analyser ». Le module :

- place le texte sur une **jauge à 3 niveaux** : *douteux* (0–39), *à vérifier* (40–64), *plutôt fiable* (65–100). Il ne dit jamais « vrai » ni « faux » : il estime une fiabilité apparente ;
- **surligne les indices** dans le texte (fond vert et soulignement plein pour un indice rassurant, fond rouge et soulignement ondulé pour un signal d'alerte ; le nom du critère est aussi annoncé aux lecteurs d'écran) ;
- détaille chaque **critère** dans un tableau : points obtenus sur le poids, explication, extraits du texte ;
- liste **ce qui reste incertain** : les affirmations qu'aucune grille ne peut vérifier (sans source précise, ou seulement « annoncées » : *aurait*, *pas encore*, *selon ses auteurs*…) ;
- donne des **conseils concrets** pour vérifier soi-même, choisis selon les critères faibles.

### Démonstration : 3 textes d'exemple

Trois boutons chargent des textes **écrits par l'équipe pour la démonstration** (ce ne sont pas de vrais articles ; `lib/fiabilite-exemples.js`) :

| Exemple | Résultat de la grille | Ce qui l'explique |
| --- | --- | --- |
| 1 · Une information sourcée (bilan démographique Insee 2025) | **plutôt fiable**, 100 / 100 | lien vers l'Insee, auteur, date précise, chiffres sourcés, ton neutre, nuance (« provisoires ») |
| 2 · Une rumeur alarmiste (« vaccin anticancer ») | **douteux**, 9 / 100 | « URGENT !!! », MAJUSCULES, « PROUVÉ à 100 % », source vague (« d'autres témoins »), 3 000 puis 12 000 patients |
| 3 · Une annonce non vérifiée (preuve de l'hypothèse de Riemann) | **à vérifier**, 59 / 100 | ton mesuré et date précise, mais annonce « sur un forum », pas encore relue, pas d'auteur ni de source indépendante |

Captures (site déployé, mode grille seule) :

| Exemple 1 · plutôt fiable | Exemple 2 · douteux | Exemple 3 · à vérifier |
| --- | --- | --- |
| ![Résultat de l'exemple 1](docs/captures/intox-fiable.png) | ![Résultat de l'exemple 2](docs/captures/intox-trompeuse.png) | ![Résultat de l'exemple 3](docs/captures/intox-incertaine.png) |

### La méthode : une grille déterministe et explicable

`lib/fiabilite.js` est un module JavaScript sans dépendance, utilisé tel quel par le navigateur et par le serveur. Le même texte donne toujours le même score : somme des points des 8 critères (sur 100).

| Critère | Poids | Comment les points sont donnés |
| --- | --- | --- |
| Source citée ou lien | 20 | lien : 20 ; source précise nommée (« selon l'Insee », « source : ») : 12 ; source vague (« selon certains », « sur un forum ») : 4 ; aucune : 0 |
| Auteur identifiable | 10 | « Par Prénom Nom », « Auteur : … » : 10 ; sinon 0 |
| Date précise | 10 | jour, mois et année : 10 ; mois ou année seuls : 5 ; « récemment » ou rien : 0 |
| Chiffres avec unité et origine | 10 | par chiffre (hors années) : unité et source dans la phrase = 1, unité seule = ½, nombre nu = ¼ ; moyenne × 10 ; aucun chiffre : 5 (neutre) |
| Ton mesuré | 20 | 20 − 4 par signal : mot-choc (« urgent », « scandale », « partagez »…), « ! » (2 pour « !! »), mot en MAJUSCULES (hors sigles connus) |
| Pas d'affirmations absolues | 10 | 10 − 4 par « toujours », « jamais », « 100 % », « prouvé », « sans exception »… |
| Cohérence interne | 10 | 0 si date impossible (30 février), même chose comptée deux fois avec des valeurs différentes, ou plus de 100 % d'un groupe ; sinon 10 |
| Affirmations rattachées à une source | 10 | part des affirmations (phrases avec chiffre ou verbe d'affirmation) qui ont une source précise dans leur phrase et aucune marque d'incertitude ; aucune affirmation : 5 |

Chaque critère renvoie son poids, ses points, une explication en une phrase et les extraits du texte (positions de début et de fin) qui la justifient.

### Rôle exact de l'IA

- **Facultative** : la case « Utiliser l'IA » est **décochée par défaut**. Décochée, tout se passe dans le navigateur, sans aucun appel réseau. Cochée, la page dit où part le texte : notre serveur (Vercel, Paris) puis l'API d'**Anthropic (États-Unis)**, pour cette seule analyse.
- **Ce qu'elle fait** (`api/analyse.js`, modèle d'Anthropic, sortie JSON imposée par un schéma) : extraire les affirmations vérifiables (extrait, type, ce qu'il faudrait vérifier) et qualifier le ton (catégorie et mots qui jouent sur l'émotion).
- **Ce qu'elle ne fait jamais** : donner un score ou un verdict. Ses extraits sont revérifiés (ils doivent figurer mot pour mot dans le texte, sinon ils sont ignorés), puis comptés par la grille avec les mêmes règles : ils remplacent la liste d'affirmations du critère « affirmations » et ajoutent des signaux au critère « ton ». Les critères concernés portent l'étiquette « avec l'IA ».
- **Repli** : sans clé (`ANTHROPIC_API_KEY`), en cas d'erreur, de délai dépassé (25 s) ou de refus, le serveur renvoie la grille seule, et la page affiche « Mode : grille seule » avec la raison. Si le modèle est surchargé, l'API d'Anthropic bascule d'elle-même sur un modèle de secours (option `fallbacks: "default"`).
- **Données** : le texte n'est ni stocké ni journalisé, ni par notre serveur ni dans le navigateur (pas de sessionStorage). Il est conseillé de ne pas coller de données personnelles.

### Limites de la méthode

- La grille juge la **forme**, pas le fond : un faux texte bien présenté (faux auteur, lien vers un site trompeur) peut obtenir un bon score, et une vraie information mal écrite un mauvais.
- Elle ne vérifie pas que la source citée existe ni qu'elle dit la même chose : c'est au lecteur de cliquer.
- Les lexiques sont en français et ne couvrent pas tout (ironie, satire, sous-entendus) ; l'IA aide sur le ton, sans décider.
- Les seuils (65 et 40) et les poids sont des choix de l'équipe, assumés et affichés.
- Textes très courts (moins de 80 caractères) : le résultat est signalé comme peu significatif.

Tests : `tests/fiabilite.test.js` (les 3 exemples au bon niveau, un test par critère, revérification des extraits de l'IA, repli de l'API sans clé).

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

Champs facultatifs : `titre`, `type` (`accueil`, `salle`, `fiche`, `cachee`, `fin`), `statut` (`verifie`, `annonce` ou `a-verifier`), `source` (texte ou `{ "texte", "url" }`). Fiches après 2026 : `prevision` (`prevu`, `objectif`, `prevision`, `scenario`, `incertain`, `question_ouverte`, `en_cours`, affiché dans le badge) et `base` (sur quoi repose la date). Une page avec `"fin": 40` est une fin, affichée si la jauge atteint 40 % (voir `docs/notes-equipe.md`).

Chaque salle a 3 portails : « Remonter en 2006 » (sa page la plus ancienne), « Voir 2026 », « Portail vers 2046 » (sa première page après 2026). Une salle sans page s'affiche « En restauration ».
Chaque page a sa propre adresse : `/#page=espace-2012`. La progression reste dans `sessionStorage` (onglet courant, aucun identifiant).

**Parcours chronologique (site web).** Dans chaque salle, la visite part de 2006 : chaque fiche ouvre la suivante de la frise (`js/composants/chronologie.js`). Tous les 5 souvenirs, une énigme (une phrase d'une fiche lue, avec un mot caché) garde le passage à l'année suivante ; la réponse est vérifiée dans le navigateur par empreinte. La version terminal n'est pas verrouillée : le jury peut tout lire.

## Règles du projet

- **Aucune ressource externe** : pas de CDN, pas de Google Fonts, pas de script de suivi, pas de widget social, pas de cookie. Les polices sont dans `fonts/`. L'en-tête `Content-Security-Policy` de `vercel.json` bloque tout ce qui ne vient pas du site.
- **Accessibilité** : contraste d'au moins 4,5:1, tout utilisable au clavier, focus cyan de 3 px, aucun clignotement de plus de 3 fois par seconde, animations coupées avec `prefers-reduced-motion`, texte alternatif sur les images. Un texte brouillé n'est jamais lu tel quel par un lecteur d'écran (le vrai texte est fourni en `.sr-only`).
- **Couleurs réservées** : le cyan `#66d9e8` sert uniquement à la sélection, au focus et aux portails temporels ; le magenta `#f06595` uniquement à la jauge de mémoire.
- Code commenté en français.

## Polices

Orbitron (titres), Atkinson Hyperlegible (texte) et JetBrains Mono (dates), en woff2 (sous-ensemble latin), issues des paquets Fontsource. Toutes sous licence SIL Open Font License 1.1 (voir `fonts/OFL-*.txt`).
