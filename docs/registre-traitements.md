# Registre des traitements · Musée du progrès 2006–2046

Registre tenu au titre de l'article 30 du RGPD. Dernière mise à jour : 4 décembre 2026.

- **Responsable de traitement :** équipe RonflexCorp (projet étudiant, Nuit de l'Info 2026). Contact : maelhp17@gmail.com (Heusicom--Papinot Mael, directeur de la publication).
- **Délégué à la protection des données :** aucun (non obligatoire pour ce projet).
- Pages publiques correspondantes : `confidentialite.html` et `mentions-legales.html`.

Tenu d'après le code de `main` au 4 décembre 2026 (étapes 1 à 11, parcours chronologique et énigmes, accueil curl et dossiers thématiques). Relu face au code le 4 décembre 2026 : aucune nouvelle collecte depuis l'étape 9. À mettre à jour à chaque nouvelle collecte de données.

## Inventaire des données (d'après le code de `main`, 4 décembre 2026)

| Où | Donnée | Personnelle ? | Fichiers |
| --- | --- | --- | --- |
| Hébergeur (Vercel) | Requêtes HTTP : adresse IP, User-Agent, adresse demandée, date | Oui | Hors de notre code (plateforme) |
| Fonction terminal (mémoire vive) | En-têtes `User-Agent` et `Accept`, lus seulement pour choisir texte en couleurs ou simple, jamais gardés ni journalisés | Non (non conservé) | `api/terminal.js` (`veutDesCouleurs`) |
| Journaux des fonctions | Messages d'erreur inattendus seulement, et type d'erreur de l'IA (aucune donnée de visiteur écrite) | Non | `api/terminal.js`, `api/souvenirs.js`, `api/analyse.js` (`console.error`) |
| Redis (Upstash) | Compteur total et compteur par identifiant de page (`musee:souvenirs:total`, `musee:souvenirs:pages`) | Non | `lib/souvenirs.js`, `POST /souvenir` dans `api/terminal.js`, `js/composants/jauge.js` |
| Navigateur (sessionStorage) | `musee-progression` (pages vues et énigmes du parcours résolues, `enigme:<id>` ; la réponse saisie est vérifiée dans le navigateur, ni gardée ni envoyée), `musee-theme` (thème choisi) | Non (jamais envoyé, aucun identifiant) | `js/composants/progression.js`, `js/composants/theme.js`, `js/composants/chronologie.js`, `js/app.js` (énigmes ; `data/enigmes.json` ne contient que des empreintes SHA-256 des réponses, aucune donnée de visiteur) |
| Redis (Upstash) | Compteurs d'audience : nombre de vues par mois et par nom de vue (`musee:audience:AAAA-MM`, hash vue → nombre), expiration 25 mois | Non (aucun identifiant, aucune IP, aucun en-tête lu) | `js/audience.js`, `api/hit.js`, `lib/audience.js`, `api/stats.js`, `stats.html` |
| Serveur (mémoire vive) | Réponse proposée au Cyber Escape et numéro d'énigme, vérifiés puis oubliés ; nombre d'essais de la dernière minute (sans identifiant) | Non (aucun identifiant ; ne rien saisir de personnel) | `api/escape/verifier.js`, `lib/escape/verifier.js` |
| Navigateur (sessionStorage) | `musee-escape` (numéros des énigmes résolues) | Non (jamais envoyé, aucun identifiant) | `escape/escape.js` |
| Serveur, puis API d'IA (seulement si « Utiliser l'IA » est cochée) | Texte collé dans Info ou intox, transmis puis oublié | Possible (selon le texte) | `info-intox/info-intox.js`, `api/analyse.js` ; sans la case : `lib/fiabilite.js` dans le navigateur, aucun envoi |

Aucun cookie, aucun `localStorage`, aucune ressource externe (CSP `default-src 'self'` dans `vercel.json`), `Referrer-Policy: no-referrer`, `Permissions-Policy` qui ferme caméra, micro, géolocalisation et Topics. Les réponses des routes de `vercel.json` (version terminal, `/reserve`) reçoivent les mêmes en-têtes depuis `lib/securite.js`. Vérifié par `tests/pages.test.js` (tout le code de `js/`, `escape/`, `info-intox/`, `api/` et `lib/` est parcouru).

Les compteurs de la mémoire collective et le sessionStorage ne sont pas des traitements de données personnelles : ils n'ont pas de fiche, mais ils sont décrits dans `confidentialite.html` par transparence.

---

## Fiche 1 · Mesure d'audience

| Rubrique | Contenu |
| --- | --- |
| Finalité | Compter les pages vues pour savoir quelles salles intéressent, et publier ces chiffres sur `stats.html`. Aucune autre utilisation. |
| Base légale | Intérêt légitime (art. 6.1.f RGPD) à mesurer la fréquentation du site. Dispense de consentement au titre de l'art. 82 de la loi Informatique et Libertés si l'outil remplit les conditions de la CNIL (voir `docs/choix-conformite.md`). |
| Catégories de données | Nom de la vue (liste fermée : `accueil`, `salle-3`, identifiant d'une page…) et mois de la vue, agrégés en compteurs. `api/hit.js` ne lit aucun en-tête : ni adresse IP, ni User-Agent, ni référent. `js/audience.js` ne lit ni n'écrit rien dans le navigateur (pas de cookie, pas de stockage, pas d'empreinte). Rien n'est envoyé si le navigateur émet Global Privacy Control ou Do Not Track. |
| Personnes concernées | Visiteurs du site web. |
| Destinataires | Équipe RonflexCorp ; chiffres agrégés publics sur `stats.html`. |
| Sous-traitants (lieu) | Vercel Inc. : exécution de `api/hit.js` à Paris (région `cdg1`). Upstash, Inc. (société américaine) : base Redis dans la région de Francfort (`eu-central-1`), Union européenne. |
| Transferts hors UE | Vercel : société américaine (Data Privacy Framework, clauses contractuelles types 2021/914 dans son DPA). Upstash : stockage dans l'UE ; société américaine, garanties de son accord de traitement des données. |
| Durée de conservation | 25 mois après le début du mois compté : chaque clé mensuelle reçoit une expiration Redis (`EXPIREAT`, `lib/audience.js`), puis s'efface seule. |
| Mesures de sécurité | HTTPS ; jeton Redis dans les variables d'environnement Vercel, jamais dans le code ; aucune donnée identifiante stockée ; données agrégées seulement. |

## Fiche 2 · Hébergement et journaux techniques

| Rubrique | Contenu |
| --- | --- |
| Finalité | Servir le site (pages, données, version terminal, fonctions) et le protéger (sécurité, diagnostic des erreurs). |
| Base légale | Intérêt légitime (art. 6.1.f RGPD) : faire fonctionner et sécuriser le site. |
| Catégories de données | Adresse IP, User-Agent, adresse demandée, date et heure, code de réponse (journaux de la plateforme). Notre code n'écrit aucune donnée de visiteur dans les journaux : seuls les messages d'erreur inattendus y sont envoyés. |
| Personnes concernées | Toute personne qui visite le site (navigateur ou terminal `curl`). |
| Destinataires | Équipe RonflexCorp (tableau de bord Vercel) ; Vercel. |
| Sous-traitants (lieu) | Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis. Fonctions exécutées à Paris (`cdg1`, `vercel.json`) ; fichiers statiques servis par le réseau de Vercel ; principaux centres de traitement aux États-Unis selon son DPA. |
| Transferts hors UE | Oui (Vercel). Encadrés par le Data Privacy Framework UE–États-Unis (adhésion déclarée dans la politique de confidentialité de Vercel) et les clauses contractuelles types 2021/914 (DPA de Vercel). |
| Durée de conservation | Journaux d'exécution consultables 1 heure : le projet est sur l'offre Hobby (documentation Vercel, « Runtime logs », limites : « Hobby : 1 hour of logs »). Données propres de Vercel : selon sa politique. |
| Mesures de sécurité | HTTPS (HSTS posé par Vercel) ; en-têtes `Content-Security-Policy`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, `Permissions-Policy` (`vercel.json`, et `lib/securite.js` pour les routes) ; accès au tableau de bord Vercel limité à l'équipe. |

## Fiche 3 · Cyber Escape (étape 8)

Ce n'est pas un traitement de données personnelles au sens strict (aucun identifiant, rien n'est conservé). La fiche est gardée par transparence.

| Rubrique | Contenu |
| --- | --- |
| Finalité | Vérifier les réponses du visiteur aux énigmes pour ouvrir la porte de la salle IT. |
| Base légale | Exécution du service demandé par le visiteur (il envoie lui-même sa réponse) ; intérêt légitime pour la limite d'essais. |
| Catégories de données | Numéro d'énigme et réponse saisie. Rien d'autre n'est lu (ni IP, ni User-Agent, ni identifiant). |
| Personnes concernées | Visiteurs qui jouent au Cyber Escape (web ou `curl`). |
| Destinataires | Aucun : la réponse ne quitte pas la fonction du serveur. |
| Sous-traitants (lieu) | Vercel Inc. (fonction exécutée à Paris, `cdg1`). Aucun stockage. |
| Durée de conservation | Aucune : la réponse est normalisée, comparée par empreinte HMAC-SHA256 (`lib/escape/empreintes.json`), puis oubliée à la fin de la requête. Limite d'essais : dates des essais de la dernière minute, en mémoire vive, sans identifiant. Navigateur : `musee-escape` en sessionStorage jusqu'à la fermeture de l'onglet. |
| Mesures de sécurité | HTTPS ; vérification côté serveur, réponses jamais envoyées au navigateur ni écrites en clair dans le dépôt ; secret `ESCAPE_SECRET` dans les variables d'environnement Vercel ; comparaison à temps constant ; aucune réponse écrite dans les journaux ; limite d'essais (60 par minute et par instance) et délai fixe de 250 ms. |

## Fiche 4 · Info ou intox (étape 9)

| Rubrique | Contenu |
| --- | --- |
| Finalité | Aider le visiteur à estimer la fiabilité d'un texte qu'il choisit (grille de critères), avec, s'il le demande, l'aide d'une IA pour repérer les affirmations et le ton. |
| Base légale | Consentement (art. 6.1.a RGPD) : case « Utiliser l'IA », décochée par défaut, placée juste au-dessus du bouton « Analyser », avec une phrase qui dit où part le texte. Sans la case, l'analyse se fait dans le navigateur et rien n'est envoyé. Retrait : décocher la case. |
| Catégories de données | Texte collé par le visiteur (5 000 caractères au plus ; peut contenir des données personnelles si le visiteur en met : la page lui conseille de ne pas le faire). |
| Personnes concernées | Visiteurs qui utilisent l'outil avec l'IA ; personnes éventuellement citées dans le texte. |
| Destinataires | Fonction `api/analyse.js` ; Anthropic (API Claude). |
| Sous-traitants (lieu) | Vercel Inc. (fonction à Paris, `cdg1`). Anthropic : Anthropic Ireland, Limited pour les clients de l'EEE (conditions commerciales d'Anthropic), société mère Anthropic, PBC (San Francisco, États-Unis) ; traitement aux États-Unis. |
| Transferts hors UE | Oui (Anthropic, États-Unis) : clauses contractuelles types 2021/914 (modules 2 et 3) intégrées à l'accord de traitement des données d'Anthropic (https://www.anthropic.com/legal/data-processing-addendum). |
| Durée de conservation | Chez nous : aucune (texte gardé en mémoire le temps de la requête, jamais enregistré ni journalisé ; résultat non stocké, même dans le navigateur). Chez Anthropic : selon ses conditions ; pas d'entraînement des modèles sur les données de l'API (« Anthropic may not train models on Customer Content from Services », conditions commerciales). |
| Mesures de sécurité | HTTPS ; clé `ANTHROPIC_API_KEY` dans les variables d'environnement Vercel, jamais dans le dépôt ni dans le navigateur ; texte jamais écrit dans les journaux (en cas d'erreur, seul le type d'erreur est noté) ; texte limité à 5 000 caractères ; l'IA ne reçoit que le texte, sans aucune donnée sur le visiteur. |
