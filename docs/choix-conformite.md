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
  <a class="partage-lien" href="https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fronflexcorp.vercel.app%2F"
     target="_blank" rel="noopener noreferrer">Facebook<span class="sr-only"> (nouvel onglet)</span></a>
  ```

  Pas de `<script>`, pas d'`<img>`, pas d'`<iframe>` : le nom du réseau est du texte.
- `rel="noopener noreferrer"` et l'en-tête `Referrer-Policy: no-referrer` (`vercel.json`) : le réseau ne reçoit pas l'adresse de la page quittée (seule l'adresse du musée, mise volontairement dans le lien de partage).
- CSP `default-src 'self'` (`vercel.json`) : même par erreur, un script ou une image d'un réseau serait bloqué par le navigateur.
- Test automatique `tests/pages.test.js` : au moins 2 liens de partage par page, tous en `target="_blank"` et `rel="noopener noreferrer"`, aucune ressource externe dans aucune page.
- **Captures à faire** : outils du navigateur, onglet Réseau, filtre « domaines tiers », page rechargée : aucune requête hors de `ronflexcorp.vercel.app` ; onglet Application > Cookies : vide. Puis survol (sans clic) des liens de partage : toujours aucune requête.

## 2. Mesure d'audience → **dispensée de consentement** (**À CONFIRMER** sur le code de l'étape 4)

**Pourquoi.** Deux cas, selon le code de `js/audience.js` :

1. Si le script se contente d'envoyer la page vue au serveur, **sans rien lire ni écrire dans le navigateur** (ni cookie, ni stockage, ni calcul d'empreinte), il n'y a aucun traceur : l'article 82 ne s'applique pas. Il reste un traitement au sens du RGPD seulement si une donnée personnelle (adresse IP par exemple) est conservée, ce qui ne doit pas être le cas.
2. S'il utilise un stockage local (par exemple pour ne pas compter deux fois la même visite), c'est un traceur, dispensé de consentement **à condition** de respecter les conditions de la CNIL pour les outils de mesure d'audience (à revérifier sur la page citée) :
   - finalité strictement limitée à la mesure d'audience du site, pour le compte de l'éditeur seul ;
   - production de statistiques anonymes uniquement, sans recoupement avec d'autres données ni transmission à des tiers ;
   - pas de suivi de la navigation sur d'autres sites ;
   - durée de vie des traceurs limitée à 13 mois, conservation des informations collectées 25 mois au plus ;
   - information des visiteurs (page `confidentialite.html`).

**À vérifier dans le code de l'étape 4** (puis retirer les « À CONFIRMER » de `confidentialite.html` et de `docs/registre-traitements.md`) :

- [ ] `js/audience.js` : aucun `document.cookie`, `localStorage`, `sessionStorage`, ni lecture d'informations du navigateur pour fabriquer un identifiant ;
- [ ] `api/hit.js` : n'enregistre ni l'adresse IP (`x-forwarded-for`), ni le User-Agent, ni un identifiant ; seulement des compteurs agrégés ;
- [ ] durée de conservation des compteurs écrite et ≤ 25 mois (expiration des clés Redis ou purge) ;
- [ ] `stats.html` : n'affiche que des chiffres agrégés ;
- [ ] `docs/audience.md` cohérent avec `confidentialite.html`.

**Preuves à rassembler.** Extraits de `js/audience.js` et `api/hit.js` montrant ce qui est envoyé et stocké ; capture de l'onglet Réseau (une seule requête vers `ronflexcorp.vercel.app`, aucun cookie dans la requête ni dans la réponse) ; capture d'Application > Stockage.

## 3. Progression, thème et Cyber Escape (sessionStorage) → **dispensés de consentement**

**Pourquoi.** `musee-progression` (pages vues), `musee-theme` (thème choisi) et `musee-escape` (numéros des énigmes résolues du Cyber Escape) sont écrits dans le navigateur, donc soumis à l'article 82, mais ils sont **strictement nécessaires au service expressément demandé** par le visiteur : la jauge de mémoire et la fin du livre-jeu dépendent des pages vues ; le thème n'est enregistré que si le visiteur clique lui-même sur le bouton ; `musee-escape` n'est écrit que si le visiteur résout une énigme. Ils ne contiennent aucun identifiant, ne sont jamais envoyés au serveur et s'effacent à la fermeture de l'onglet (`sessionStorage`, pas `localStorage`).

**Preuves.** `js/composants/progression.js` (une seule clé, `{ visitees: [...] }`) et `js/composants/theme.js` ; test `tests/pages.test.js` (aucun `document.cookie`, `localStorage` ni `indexedDB` dans le code du site). **Capture à faire** : Application > Session Storage après quelques pages.

## 4. Info ou intox → **consentement** (**À CONFIRMER**, étape 9)

Le texte collé part vers une API d'IA extérieure : ce n'est pas un traceur, mais un envoi de données à un tiers. Le site doit demander l'accord juste avant chaque envoi (case ou bouton explicite, refus aussi simple que l'accord), et ne rien envoyer sans lui. Ce n'est pas un bandeau cookies : la question est posée au moment de l'action.

## Conclusion : pas de bandeau cookies

Aucun dispositif du site n'exige un consentement au chargement des pages. Un bandeau serait donc inutile. L'explication est donnée aux visiteurs dans `confidentialite.html`, section « Pourquoi il n'y a pas de bandeau cookies ».
