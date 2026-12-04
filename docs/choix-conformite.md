# Choix de conformité : partage, audience, stockage local

Défi 1 (CNIL/RGPD). Pour chaque dispositif : est-il dispensé de consentement ou soumis à consentement, pourquoi, et comment le prouver.

Cadre : article 82 de la loi Informatique et Libertés (transposition de la directive ePrivacy). Tout accès ou écriture dans le terminal de l'utilisateur (cookie, `localStorage`, `sessionStorage`, empreinte…) demande son consentement, **sauf** s'il est strictement nécessaire à un service expressément demandé, ou s'il sert exclusivement à permettre la communication. La CNIL l'a précisé dans ses lignes directrices et sa recommandation « cookies et autres traceurs » du 17 septembre 2020.

Pages CNIL de référence (non consultables depuis l'environnement où ce document a été rédigé : citations à revérifier sur place avant le rendu) :

- Mesure d'audience : https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies-solutions-pour-les-outils-de-mesure-daudience
- Règles générales : https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies/que-dit-la-loi

---

## 1. Boutons de partage → **aucun consentement nécessaire**

**Pourquoi.** Les boutons de partage des réseaux (scripts, iframes, images servies par le réseau) déposent ou lisent des traceurs dès l'affichage de la page : ils demanderaient un consentement. Ici, ce sont de **simples liens** `<a href="https://…">` : la page ne charge rien depuis le réseau social, rien n'est lu ni écrit dans le navigateur avant le clic. Le clic est une navigation volontaire vers un autre site, qui applique alors ses propres règles. L'article 82 ne s'applique donc pas à notre site.

**Preuves.**

- Code (pied de page de chaque page, par exemple `index.html`) :

  ```html
  <a class="partage-lien" href="https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fronflexcorp.cesilarochelle.fr%2F"
     target="_blank" rel="noopener noreferrer">Facebook<span class="sr-only"> (nouvel onglet)</span></a>
  ```

  Pas de `<script>`, pas d'`<img>`, pas d'`<iframe>` : le nom du réseau est du texte.
- `rel="noopener noreferrer"` et l'en-tête `Referrer-Policy: no-referrer` (`vercel.json`) : le réseau ne reçoit pas l'adresse de la page quittée (seule l'adresse du musée, mise volontairement dans le lien de partage).
- CSP `default-src 'self'` (`vercel.json`) : même par erreur, un script ou une image d'un réseau serait bloqué par le navigateur.
- Test automatique `tests/pages.test.js` : au moins 2 liens de partage par page, tous en `target="_blank"` et `rel="noopener noreferrer"`, aucune ressource externe dans aucune page.
- **Captures à faire** : outils du navigateur, onglet Réseau, filtre « domaines tiers », page rechargée : aucune requête hors de `ronflexcorp.cesilarochelle.fr` ; onglet Application > Cookies : vide. Puis survol (sans clic) des liens de partage : toujours aucune requête.

## 2. Mesure d'audience → **sans traceur, donc sans consentement**

**Ce que fait le code (étape 4).**

- `js/audience.js` : à chaque vue, une seule requête `POST /api/hit` vers notre propre domaine, avec pour seul contenu `{"vue": "salle-3"}`. Il ne lit ni n'écrit rien dans le navigateur : ni `document.cookie`, ni `localStorage`, ni `sessionStorage`, ni information servant à fabriquer une empreinte (écran, langue, User-Agent, référent). Il n'envoie rien si le navigateur émet Global Privacy Control ou Do Not Track.
- `api/hit.js` : ne lit **aucun en-tête** (ni `x-forwarded-for`, ni `user-agent`), vérifie que la vue fait partie d'une liste fermée (vues fixes et identifiants de `data/pages.json`), puis ajoute 1 au compteur du mois (`lib/audience.js`, Redis `musee:audience:AAAA-MM`). Rien n'est écrit dans les journaux ; réponse toujours `204`.
- Conservation : chaque compteur mensuel expire automatiquement 25 mois après le début de son mois (`EXPIREAT`).
- `stats.html` (et `GET /api/stats`) : accès public en lecture, chiffres agrégés seulement (par mois, par salle, pages les plus vues).

**Pourquoi aucun consentement n'est nécessaire.** L'article 82 de la loi Informatique et Libertés vise la lecture ou l'écriture d'informations dans le terminal de l'utilisateur. Notre script n'en fait aucune : ce n'est pas un traceur. Et aucune donnée personnelle n'est conservée (ni IP, ni identifiant), donc les compteurs ne sont pas des données personnelles. Nous respectons de plus les conditions de la CNIL pour les outils de mesure d'audience dispensés de consentement : finalité limitée à la mesure d'audience du site, pour l'éditeur seul ; statistiques anonymes, sans recoupement ni transmission à des tiers ; aucun suivi sur d'autres sites ; conservation de 25 mois au plus ; information des visiteurs (`confidentialite.html`, point 2).

**Contrôles (faits) :**

- [x] `js/audience.js` : aucun `document.cookie`, `localStorage`, `sessionStorage`, ni lecture d'informations du navigateur (vérifié par `tests/audience.test.js`) ;
- [x] `api/hit.js` et `lib/audience.js` : aucun en-tête lu, aucun `console.` (vérifié par `tests/audience.test.js`) ; seulement des compteurs agrégés ;
- [x] durée de conservation écrite (25 mois) et appliquée par l'expiration des clés Redis (test de `expiration()`) ;
- [x] `stats.html` : n'affiche que des chiffres agrégés ;
- [x] `docs/audience.md` cohérent avec `confidentialite.html`.

**Preuves.** Extraits de `js/audience.js` et `api/hit.js` ; `tests/audience.test.js` ; test dans Chromium : chaque vue produit une seule requête `POST /api/hit` vers `ronflexcorp.cesilarochelle.fr`, de contenu `{"vue":"…"}`, sans en-tête `Cookie` ; après la visite, `document.cookie` est vide et `localStorage` est vide (le `sessionStorage` ne contient que les clés du jeu, point 3).

## 3. Progression, thème et Cyber Escape (sessionStorage) → **dispensés de consentement**

**Pourquoi.** `musee-progression` (pages vues), `musee-theme` (thème choisi) et `musee-escape` (numéros des énigmes résolues du Cyber Escape) sont écrits dans le navigateur, donc soumis à l'article 82, mais ils sont **strictement nécessaires au service expressément demandé** par le visiteur : la jauge de mémoire et la fin du livre-jeu dépendent des pages vues ; le thème n'est enregistré que si le visiteur clique lui-même sur le bouton ; `musee-escape` n'est écrit que si le visiteur résout une énigme. Ils ne contiennent aucun identifiant, ne sont jamais envoyés au serveur et s'effacent à la fermeture de l'onglet (`sessionStorage`, pas `localStorage`).

**Preuves.** `js/composants/progression.js` (une seule clé, `{ visitees: [...] }`) et `js/composants/theme.js` ; test `tests/pages.test.js` (aucun `document.cookie`, `localStorage` ni `indexedDB` dans le code du site). **Capture à faire** : Application > Session Storage après quelques pages.

## 4. Info ou intox → **consentement, au moment de l'action**

Le texte collé peut partir vers une API d'IA extérieure (Anthropic) : ce n'est pas un traceur, mais un envoi de données à un sous-traitant. Choix faits (`info-intox/`, `api/analyse.js`) :

- par défaut, **aucun envoi** : la grille `lib/fiabilite.js` tourne dans le navigateur ;
- une case « Utiliser l'IA », **décochée par défaut**, juste au-dessus du bouton « Analyser », avec une phrase qui dit où part le texte (notre serveur, hébergé par le Numérilab au CESI La Rochelle, puis l'API Claude d'Anthropic, États-Unis) et qu'il n'est stocké nulle part ; refuser est aussi simple qu'accepter (ne pas cocher) ;
- le serveur ne garde ni le texte ni le résultat et n'écrit rien dans les journaux ; clé d'API côté serveur seulement ;
- la page conseille de ne pas coller de données personnelles.

Ce n'est pas un bandeau cookies : la question est posée au moment de l'action.

## Conclusion : pas de bandeau cookies

Aucun dispositif du site n'exige un consentement au chargement des pages. Un bandeau serait donc inutile. L'explication est donnée aux visiteurs dans `confidentialite.html`, section « Pourquoi il n'y a pas de bandeau cookies ».
