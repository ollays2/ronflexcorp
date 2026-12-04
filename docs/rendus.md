# Rendus · Nuit de l'Info 2026 · équipe RonflexCorp

**Le site doit rester en ligne jusqu'au 11 décembre 2026 au moins** : https://ronflexcorp.vercel.app/. Pas de suppression du projet Vercel, pas de changement de domaine. Après chaque push sur `main`, relancer `bash scripts/verifier.sh` (tout doit être ✔).

Les PDF ne sont jamais commités : ils sont produits en local dans `rendus/` (ignoré par git, comme `prive/`), avec les commandes ci-dessous.

Preuves relevées le 4 décembre 2026, sur le site en production, après le dernier déploiement.

## Contrôles communs

| Contrôle | Commande | Résultat |
| --- | --- | --- |
| Tests | `npm test` | 65 réussis, 0 échec |
| Contenu | `npm run valider` | « OK : data/pages.json est valide. » (218 pages, dont 206 fiches) |
| Site déployé | `bash scripts/verifier.sh` | « Tout est bon. » (terminal, navigateur, mémoire collective, aucune ressource externe, CSP `default-src 'self'`) |
| Aucun cookie | `curl -sI` sur `/`, `/escape/`, `/info-intox/`, `/stats.html`, `/api/souvenirs` | aucun `Set-Cookie` |
| Accessibilité | axe-core (WCAG 2.1 AA et bonnes pratiques), 12 vues, thèmes sombre et clair | 0 violation |
| Fichiers privés | `git status --ignored` | `prive/` et `rendus/` ignorés, jamais suivis |
| Secrets | recherche de clés et jetons dans tout l'historique (`git log -p --all`) | aucun |

## Défi principal · Musée 2026

- **Quoi :** l'URL du site, le lien du dépôt, le nom de l'équipe et ses membres, le texte de présentation ci-dessous.
  - Site : https://ronflexcorp.vercel.app/
  - Dépôt : https://github.com/ollays2/ronflexcorp
  - Équipe : RonflexCorp (Heusicom--Papinot Mael, Thomas Vinet, Moreau Chloé) · contact : maelhp17@gmail.com
- **Où :** l'espace de rendu du sujet national de l'équipe, sur la plateforme de la Nuit de l'Info (adresse donnée par les organisateurs).
- **Texte de présentation :**

  > Musée du progrès 2006–2046. Une IA nous a projetés en 2046, puis ramenés en 2026 : nos souvenirs du futur s'effacent.
  > Le musée raconte les réussites de l'Humanité en 7 salles (physique et maths, biologie, politique, culture, IT, espace, énergie), comme un livre dont tu es le héros.
  > Chaque salle est une frise de 2006 à 2046 (206 fiches) : passé vérifié et sourcé, futur présenté pour ce qu'il est (prévu, objectif, scénario…), avec ce sur quoi repose chaque date.
  > La visite suit la chronologie, avec des énigmes tirées des fiches lues ; la jauge de mémoire monte à chaque souvenir et mène à l'une des fins.
  > La mémoire collective grandit avec tous les visiteurs, sur le web comme en terminal.
  > Interface « Archives de 2046 » en HTML, CSS et JavaScript, sans ressource externe ni cookie, accessible au clavier et aux lecteurs d'écran, en thème sombre ou clair.

- **Avant de déposer :**
  - [x] Le site répond en navigateur et en terminal : `bash scripts/verifier.sh` → « Tout est bon. »
  - [x] Contenu valide : `npm run valider` → OK (218 pages)
  - [x] Tests : `npm test` → 65 / 65
  - [x] Accessibilité : axe-core → 0 violation, 2 thèmes
  - [x] Dépôt public : https://github.com/ollays2/ronflexcorp
  - [ ] Membres et directeur de la publication confirmés par l'équipe (voir « À faire de votre côté »)

## Défi 1 · Conformité CNIL/RGPD

- **Quoi :** `conformite-RonflexCorp.pdf` (2 pages ; 4 au plus) : URL du site, liens vers les mentions légales et la politique de confidentialité, accès en lecture aux statistiques, registre des traitements, choix pour le partage et l'audience avec leurs preuves.
- **Où :** https://nuage.univ-pau.fr/s/poi8F5LsG8YCbQ
- **Produire le PDF** (pandoc + WeasyPrint) :

  ```bash
  pandoc docs/conformite.md -s -o rendus/conformite-RonflexCorp.pdf --pdf-engine=weasyprint --css docs/pdf/style.css
  ```

- **Texte de présentation :**

  > Le musée ne pose aucun cookie et ne charge aucune ressource d'un autre site (CSP `default-src 'self'`).
  > L'audience est mesurée par un compteur fait maison : un nom de page par vue, sans IP ni identifiant, gardé 25 mois ; les chiffres sont publics sur stats.html.
  > Le partage passe par de simples liens, sans widget.
  > Les seules données traitées sont listées dans le registre (docs/registre-traitements.md) ; l'IA d'Info ou intox est facultative, décochée par défaut, et son fournisseur (Anthropic) est déclaré comme sous-traitant.
  > Mentions légales : https://ronflexcorp.vercel.app/mentions-legales.html · Confidentialité : https://ronflexcorp.vercel.app/confidentialite.html

- **Avant de déposer :**
  - [x] PDF produit : 2 pages (`rendus/conformite-RonflexCorp.pdf`, régénéré le 4 décembre)
  - [x] Aucun cookie : `curl -sI` → aucun `Set-Cookie` sur 5 adresses
  - [x] Aucune ressource externe et CSP : `bash scripts/verifier.sh`, partie 4 → ✔ sur les 6 pages
  - [x] Statistiques en lecture : `curl -s https://ronflexcorp.vercel.app/api/stats` → `"disponible":true`, conservation 25 mois
  - [x] Politique de confidentialité et registre relus contre le code : clés `musee-progression` (dont `enigme:<id>`), `musee-theme`, `musee-escape` ; Redis `musee:souvenirs:*` et `musee:audience:AAAA-MM`
  - [ ] PDF déposé sur nuage.univ-pau.fr

## Défi 2 · Le musée en terminal

- **Quoi, dans cet ordre :**
  - URL racine : https://ronflexcorp.vercel.app/
  - Les 3 commandes curl, dans l'ordre :
    1. `curl -sL --max-time 10 https://ronflexcorp.vercel.app/`
    2. `curl -sL --max-time 10 https://ronflexcorp.vercel.app/espace`
    3. `curl -d "id=espace-2041" --max-time 10 https://ronflexcorp.vercel.app/souvenir`
  - Nom d'équipe : RonflexCorp
  - Contact : maelhp17@gmail.com
- **Où :** le formulaire du défi, sur la plateforme de la Nuit de l'Info.
- **Texte de présentation :**

  > La même adresse sert deux musées : un navigateur reçoit le site, un terminal (curl, wget, HTTPie) reçoit le musée en texte.
  > Chaque écran tient en 80 colonnes, en couleurs ANSI, sans aucune balise HTML.
  > /plan dessine le plan, /espace ouvre une salle et sa frise, /espace/dossier son dossier thématique, /aide liste tout.
  > POST /souvenir restaure un souvenir pour tous : la mémoire collective, partagée avec le site web, monte de 1.

- **Avant de déposer :**
  - [x] Commande 1 : `verifier.sh` → 200, aucun HTML, 80 colonnes au plus
  - [x] Commande 2 : `verifier.sh` → 200, aucun HTML, 80 colonnes au plus
  - [x] Commande 3 : `verifier.sh` → 200, et le total de la mémoire collective passe de 3 à 4
  - [x] Toutes les routes : `npm test` (aucune balise, 80 colonnes, Content-Type) → 65 / 65

Détails et captures : `docs/rendu-defi2.md`.

## Défi 3 · Cyber Escape Challenge

- **Quoi :**
  - Lien du jeu : https://ronflexcorp.vercel.app/escape/
  - Documentation : https://github.com/ollays2/ronflexcorp/blob/main/docs/cyber-escape.md
  - Solutions : `solutions-cyber-escape-RonflexCorp.pdf`, **rendu à part, jamais commité** (source : `prive/solutions-cyber-escape.md`, ignoré par git) :

    ```bash
    pandoc prive/solutions-cyber-escape.md -s -o rendus/solutions-cyber-escape-RonflexCorp.pdf --pdf-engine=weasyprint --css docs/pdf/style.css --metadata pagetitle="Cyber Escape · solutions"
    ```

- **Où :** le formulaire du défi ; le PDF des solutions uniquement là où les organisateurs le demandent, jamais dans le dépôt.
- **Texte de présentation :**

  > La salle IT cache une porte : trois énigmes de cybersécurité pour rendre au musée trois souvenirs volés.
  > Difficulté croissante : un chiffre de Vigenère (cryptographie), les métadonnées EXIF d'une photo (forensique), un commentaire oublié qui mène à un en-tête HTTP (web).
  > Des outils intégrés à la page (décodeurs, lecteur EXIF) guident les débutants ; les avancés peuvent utiliser exiftool, curl -I et base64.
  > Les réponses ne sont jamais dans le navigateur ni dans le dépôt : le serveur les compare par empreinte HMAC-SHA256, puis les oublie.
  > Trois indices progressifs par énigme aident sans donner la réponse ; le jeu marche aussi depuis un terminal.

- **Avant de déposer :**
  - [x] Les 3 réponses acceptées en production : `curl --data-urlencode "enigme=N" --data-urlencode "reponse=…" …/api/escape/verifier` → « ✔ Énigme N résolue » pour N = 1, 2, 3
  - [x] Aucune réponse en clair : `lib/escape/empreintes.json` ne contient que des empreintes ; solutions dans `prive/` (ignoré)
  - [x] PDF des solutions produit : 3 pages (`rendus/solutions-cyber-escape-RonflexCorp.pdf`, régénéré le 4 décembre)
  - [ ] PDF des solutions rendu à part

## Défi 4 · Info ou intox

- **Quoi :** un seul lien, celui du dépôt GitHub : https://github.com/ollays2/ronflexcorp (le README présente le module, section « Défi 4 », avec l'URL publique https://ronflexcorp.vercel.app/info-intox/).
- **Où :** le formulaire du défi. Le dépôt doit être public au moment du rendu (il l'est).
- **Texte de présentation :**

  > « Vrai souvenir ou faux souvenir ? » : le Voyageur ne sait plus trier ses souvenirs, le visiteur l'aide.
  > On colle un texte ; une grille de 8 critères, déterministe et expliquée, le place sur une jauge : douteux, à vérifier, plutôt fiable. Jamais « vrai » ni « faux ».
  > Les indices sont surlignés dans le texte, chaque critère est détaillé, ce qui reste incertain est listé, avec des conseils pour vérifier soi-même.
  > Une IA facultative (décochée par défaut) repère les affirmations et le ton ; ses extraits sont revérifiés, et elle ne donne jamais le score.
  > Trois textes d'exemple montrent les trois niveaux.

- **Avant de déposer :**
  - [x] La page répond : `bash scripts/verifier.sh` → `/info-intox/` sans ressource externe
  - [x] L'IA répond en production : `POST /api/analyse` avec `"ia":true` → `"utilisee":true`
  - [x] Grille testée : `tests/fiabilite.test.js` (3 exemples au bon niveau, un test par critère) dans `npm test` → 65 / 65
  - [x] Dépôt public

## À faire de votre côté

- Confirmer les noms des membres et le directeur de la publication (Heusicom--Papinot Mael) dans `mentions-legales.html`.
- Déposer le PDF du défi 1 sur nuage.univ-pau.fr et rendre le PDF des solutions du défi 3 à part.
- Remplir les formulaires du défi principal et des défis 2, 3 et 4 avec les textes ci-dessus.
- Vérifier ce que le règlement dit de l'usage d'outils d'IA pendant la nuit.
- Garder le site, le projet Vercel et ses variables (`KV_REST_API_URL`, `KV_REST_API_TOKEN`, `ESCAPE_SECRET`, `ANTHROPIC_API_KEY`) jusqu'au 11 décembre 2026.
- Décider des seuils des fins (40 % et 80 % de la jauge, soit environ 83 et 165 fiches vues avec le parcours chronologique).
