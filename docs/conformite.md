---
lang: fr
pagetitle: "Conformité CNIL/RGPD · RonflexCorp"
---

**Site : <https://ronflexcorp.cesilarochelle.fr/>**\
Mentions légales : <https://ronflexcorp.cesilarochelle.fr/mentions-legales.html> · Politique de confidentialité : <https://ronflexcorp.cesilarochelle.fr/confidentialite.html>

**Conformité CNIL/RGPD · Musée du progrès 2006–2046.** Nuit de l'Info 2026, défi 1. Équipe RonflexCorp, contact : maelhp17@gmail.com. Document établi le 3 décembre 2026 et relu le 4 décembre 2026 d'après le code de `main` (dépôt `ollays2/ronflexcorp`).

## 1. Statistiques : accès public en lecture

- Page des statistiques, ouverte à tous, sans compte : **<https://ronflexcorp.cesilarochelle.fr/stats.html>** (lien « Statistiques » en pied de chaque page).
- Données brutes agrégées en JSON : <https://ronflexcorp.cesilarochelle.fr/api/stats>.
- Contenu : vues par mois, par salle et pages les plus vues, sur les 25 derniers mois. Aucune donnée individuelle.

## 2. Registre des traitements (art. 30 RGPD)

Responsable : équipe RonflexCorp (projet étudiant), maelhp17@gmail.com ; directeur de la publication : Heusicom--Papinot Mael. Pas de DPO (non obligatoire). Registre complet : `docs/registre-traitements.md`.

| Traitement | Finalité et base légale | Données | Sous-traitants, lieu | Conservation |
|---|---|---|---|---|
| **1. Mesure d'audience** | Compter les vues, publier `stats.html`. Intérêt légitime ; aucun traceur, donc pas de consentement (§ 3.2) | Nom de la vue et mois, en compteurs agrégés. Ni IP, ni User-Agent, ni identifiant | Numérilab (serveur au CESI La Rochelle) ; Upstash, Redis à Francfort (`eu-central-1`) | 25 mois, expiration automatique des clés (`EXPIREAT`) |
| **2. Hébergement et journaux** | Servir et protéger le site. Intérêt légitime | IP, User-Agent, URL, date reçues par le serveur. Le serveur web (nginx) ne journalise pas les accès (`access_log off`) et notre code n'écrit aucune donnée de visiteur | Numérilab (club informatique du CESI La Rochelle, 8 rue Isabelle Autissier, 17140 Lagord, France ; numerilab.cesi@gmail.com). Pas de transfert hors UE pour l'hébergement | Aucune conservation des accès |
| **3. Cyber Escape** | Vérifier les réponses aux énigmes. Service demandé par le visiteur | Numéro d'énigme et réponse, vérifiés puis oubliés ; compteur d'essais sans identifiant | Numérilab (CESI La Rochelle) | Aucune |
| **4. Info ou intox** (avec l'IA seulement) | Aider à estimer la fiabilité d'un texte. **Consentement** : case « Utiliser l'IA » décochée par défaut | Texte collé (5 000 caractères au plus) ; conseil de ne pas y mettre de données personnelles | Numérilab (CESI La Rochelle) ; Anthropic (Anthropic Ireland Ltd pour l'EEE ; traitement aux États-Unis, clauses types 2021/914 de son DPA) | Aucune chez nous ; chez Anthropic selon ses conditions, sans entraînement des modèles |

Hors traitement de données personnelles (décrits par transparence dans la politique) : compteurs de la mémoire collective (identifiant de page seulement) ; `sessionStorage` (`musee-progression`, `musee-theme`, `musee-escape`), jamais envoyé, effacé à la fermeture de l'onglet, strictement nécessaire au jeu demandé.

## 3. Choix pour le partage et l'audience, avec preuves

### 3.1 Partage : simples liens, aucun consentement nécessaire

Les boutons des réseaux (scripts, iframes, images) déposent des traceurs dès l'affichage. Nos boutons X, Facebook, LinkedIn et Bluesky sont de **simples liens** : rien n'est chargé ni lu avant le clic, qui est une navigation volontaire.

```html
<a class="partage-lien" target="_blank" rel="noopener noreferrer"
   href="https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fronflexcorp.cesilarochelle.fr%2F">Facebook</a>
```

Preuves :

- **CSP** envoyée par le serveur (`vercel.json`) : `default-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'`. Même par erreur, un script ou une image d'un réseau serait bloqué. `Referrer-Policy: no-referrer` : le réseau ne reçoit pas l'adresse quittée. `Permissions-Policy` ferme caméra, micro, géolocalisation et Topics. Le bloc `headers` de `vercel.json` ne s'applique pas aux « routes » (version terminal, `/reserve`) : les fonctions posent alors les mêmes en-têtes (`lib/securite.js`, vérifié par `tests/pages.test.js`).
- **Contrôle du site déployé** (`scripts/verifier.sh`, section 4) : pour `/`, `/mentions-legales.html`, `/confidentialite.html`, `/stats.html`, `/escape/`, `/info-intox/` : « aucune ressource externe », seuls des liens `<a>` (partage, sources) pointent ailleurs ; « en-tête CSP : default-src 'self' ».
- **Navigateur réel** (Chromium, 3 décembre 2026) : visite de l'accueil, d'une salle, d'une fiche, des statistiques, du Cyber Escape et d'Info ou intox, puis survol de tous les liens de partage : **106 requêtes, toutes vers `ronflexcorp.cesilarochelle.fr`** ; aucun en-tête `Set-Cookie`, aucun cookie envoyé, `localStorage` vide.
- **Tests** (`npm test`, `tests/pages.test.js`) : pied de page commun sur chaque page, liens de partage en `target="_blank"` et `rel="noopener noreferrer"`, aucune ressource externe.

### 3.2 Audience : outil maison sans traceur

```js
// js/audience.js : la seule information envoyée, vers notre propre domaine
const corps = JSON.stringify({ vue });          // ex. {"vue":"salle-6"}
navigator.sendBeacon('/api/hit', corps);        // rien si Global Privacy Control ou Do Not Track
```

`api/hit.js` ne lit **aucun en-tête** (ni `x-forwarded-for`, ni `user-agent`), n'accepte que des noms de vue d'une liste fermée, ajoute 1 au compteur du mois (`musee:audience:AAAA-MM`) et fixe son expiration 25 mois après le début du mois. Rien n'est écrit dans les journaux.

**Pourquoi aucun consentement.** L'article 82 de la loi Informatique et Libertés vise la lecture ou l'écriture dans le terminal : notre script n'en fait aucune (ni cookie, ni stockage, ni empreinte). Ce n'est donc pas un traceur, et aucune donnée personnelle n'est conservée. Nous respectons en plus les conditions de la CNIL pour les mesures d'audience exemptées : finalité limitée à la mesure d'audience, pour l'éditeur seul ; statistiques anonymes, sans recoupement ni transmission ; pas de suivi sur d'autres sites ; conservation ≤ 25 mois ; information des visiteurs (politique, point 2).

Preuves :

- **Navigateur réel** : une seule requête `POST /api/hit` par vue, de contenu `{"vue":"accueil"}`, `{"vue":"salle-6"}`, `{"vue":"espace-2041"}`, `{"vue":"stats"}`… sans cookie ; après la visite, aucun cookie, `localStorage` vide, `sessionStorage` limité à `musee-progression` (progression du jeu).
- **Tests** (`tests/audience.test.js`) : `js/audience.js` n'utilise ni `document.cookie`, ni `localStorage`, ni `sessionStorage`, ni `navigator.userAgent`, `screen`, `document.referrer` ; `api/hit.js` et `lib/audience.js` ne lisent aucun en-tête et n'écrivent rien dans les journaux ; seules des vues connues sont comptées ; expiration à 25 mois (décembre 2026 → 1er janvier 2029).
- **Pas de bandeau cookies** : aucun dispositif ne demande de consentement au chargement. Le seul accord demandé est celui d'Info ou intox, au moment de l'envoi (case décochée par défaut).

Documents complets : `docs/choix-conformite.md`, `docs/audience.md`, `docs/registre-traitements.md`.
