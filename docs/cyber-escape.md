# Cyber Escape Challenge · défi 3

**Jouer :** https://ronflexcorp.cesilarochelle.fr/escape/ (aussi depuis la salle IT du musée : « Tenter d'ouvrir la porte »).

Ce document est public : il décrit le jeu sans donner les solutions. Les solutions détaillées sont rendues à part.

## La mission

Dans la salle 5 (IT) du Musée du progrès, une porte blindée est verrouillée. Derrière elle, **3 souvenirs sont corrompus**. Le Voyageur, guide revenu de 2046, explique la mission dans son canal en bas de l'écran. Chaque énigme résolue restaure un souvenir : il se décode à l'écran, il redevient net dans le musée et la jauge de mémoire monte. Les trois énigmes résolues ouvrent la salle : écran de victoire.

## Les 3 énigmes (difficulté croissante)

| # | Domaine | Ce qu'on a sous les yeux | Compétence |
| --- | --- | --- | --- |
| 1 | Cryptographie | Une fiche d'archive de 2013 (révélations d'Edward Snowden) chiffrée avec le chiffre de Vigenère. La clé est un nom de famille de 5 lettres, sur une fiche de la salle 1 dont le lien est donné. | Explorer le musée, déchiffrer un Vigenère |
| 2 | Forensique | Un cliché d'exposition (`images/escape-cliche.jpg`). L'indice est dans ses **métadonnées EXIF**, invisibles à l'écran. | Lire des métadonnées, exploiter des coordonnées |
| 3 | Web | La réserve du musée. Un commentaire HTML oublié dans le code de la page mène à une route cachée, qui répond par un **en-tête HTTP**. | Lire le code source, inspecter les en-têtes HTTP, décoder |

Les énigmes s'ouvrent l'une après l'autre. Le jeu est pensé pour un public large : un navigateur suffit.

- **Consignes guidées** : chaque énigme dit en clair *ce que tu cherches*, *où chercher* et *comment faire* (pour l'énigme 3, le chemin en 3 étapes : code source → en-têtes HTTP → base64).
- **3 indices progressifs** par énigme (bouton « Afficher l'indice 1 sur 3 »), du plus léger au plus précis. Aucun ne donne la réponse en clair.
- **Outils du musée** intégrés à la page : décodeur de Vigenère (énigme 1, on saisit la clé), lecteur des métadonnées EXIF du cliché avec conversion des coordonnées en degrés décimaux (énigme 2), décodeur base64 (énigme 3). Les joueurs avancés peuvent toujours passer par `exiftool`, `curl -I` et `base64 -d`.
- Ces outils ne font qu'appliquer une transformation à ce que le joueur saisit ou au fichier public de l'énigme : `escape/escape.js` ne contient toujours ni réponse ni empreinte.

## Proposer une réponse

- **Sur le site** : un champ par énigme, bouton « Proposer » (ou Entrée). Le résultat s'affiche sous le champ et le guide réagit. Une mauvaise réponse est refusée avec un message clair ; on peut réessayer.
- **Depuis un terminal** (bonus) :

  ```bash
  curl -d "enigme=1&reponse=ma-proposition" https://ronflexcorp.cesilarochelle.fr/api/escape/verifier
  ```

  Réponse en une ligne : `✔ Énigme 1 résolue…` ou `✘ Accès refusé…`.

La casse, les accents, les espaces et la ponctuation ne comptent pas (`Ma Réponse` = `ma-reponse`).

## Fonctionnement technique

```
navigateur / curl ──POST {enigme, reponse}──▶ api/escape/verifier.js
                                                │ normalise la réponse
                                                │ HMAC-SHA256(ESCAPE_SECRET, "enigme:réponse")
                                                │ compare (temps constant) à lib/escape/empreintes.json
                                                ▼
                                   { ok, enigme, souvenir, message }  → puis oubli
```

- **Les réponses n'apparaissent jamais en clair**, ni dans le JavaScript du navigateur (`escape/escape.js` ne contient ni réponse ni empreinte), ni dans le dépôt. `lib/escape/empreintes.json` ne contient que des empreintes HMAC-SHA256 calculées avec le secret `ESCAPE_SECRET` (variable d'environnement du serveur, `/etc/ronflexcorp.env`) : sans ce secret, impossible de tester des réponses hors ligne.
- `scripts/empreintes.js` (`npm run empreintes`) produit `empreintes.json` en local. Il lit le secret et les réponses dans des variables d'environnement ou les demande sans écho, et n'écrit jamais les réponses. Plusieurs variantes peuvent être acceptées par énigme (séparées par `|`).
- **Limite d'essais** : 60 vérifications par minute et par instance du serveur, tous visiteurs confondus, plus un délai fixe de 250 ms par vérification. Au-delà : `429 Too Many Requests` avec `Retry-After`. Aucun identifiant n'est utilisé.
- **Codes de réponse** : 200 (juste ou faux), 400 (énigme inconnue, réponse vide ou de plus de 100 caractères), 405 (pas un POST), 429 (trop d'essais), 503 (secret non configuré).
- **Image de l'énigme 2** : `scripts/generer-exif.js` (`npm run exif`) rend `images/escape-cliche.svg` en JPEG (Chromium via Playwright, ou un JPEG passé en argument) et écrit lui-même le segment EXIF (IFD0, Exif, GPS), sans dépendance.
- **Route cachée de l'énigme 3** : `/reserve` (`vercel.json` → `api/escape/reserve.js`), même réponse en `GET` et en `HEAD`.
- **Progression** : énigmes résolues gardées en `sessionStorage` (clé `musee-escape`, numéros seulement) ; les souvenirs restaurés sont ajoutés à la progression du musée (`musee-progression`), ce qui fait monter la jauge.

## Données personnelles (défi 1)

Aucune. La réponse et le numéro d'énigme sont vérifiés puis oubliés : rien n'est enregistré, rien n'est écrit dans les journaux, aucun cookie. Voir `confidentialite.html` (point 5) et `docs/registre-traitements.md` (fiche 3).

## Accessibilité

Tout se joue au clavier (Tab, Entrée) ; un indice dévoilé reçoit le focus et est lu ; les résultats des outils sont annoncés (`aria-live`) ; après une bonne réponse, le focus passe au titre de l'énigme suivante, puis à l'écran de victoire. Les résultats sont annoncés aux lecteurs d'écran (`role="status"`). Le texte corrompu des souvenirs n'est pas lu (le vrai texte l'est). Le décodage respecte `prefers-reduced-motion`. Contrôle axe-core : aucune violation, en thème sombre comme en thème clair.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `escape/index.html`, `escape/escape.js`, `escape/escape.css` | Page du jeu (réutilise `js/composants/` : guide, jauge, corruption, thème, progression) |
| `api/escape/verifier.js` | `POST /api/escape/verifier` |
| `api/escape/reserve.js` | Route cachée `/reserve` (énigme 3) |
| `lib/escape/verifier.js` | Normalisation, HMAC, comparaison, limite d'essais |
| `lib/escape/empreintes.json` | Empreintes des réponses (aucune réponse en clair) |
| `scripts/empreintes.js` | Génère les empreintes en local |
| `scripts/generer-exif.js`, `images/escape-cliche.svg` | Génère l'image de l'énigme 2 et ses métadonnées EXIF |
| `tests/escape.test.js` | Tests (normalisation, HMAC, limite, route cachée) |
