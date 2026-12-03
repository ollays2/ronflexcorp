# Registre des traitements · Musée du progrès 2006–2046

Registre tenu au titre de l'article 30 du RGPD. Dernière mise à jour : 3 décembre 2026.

- **Responsable de traitement :** équipe <NOM-EQUIPE> (projet étudiant, Nuit de l'Info 2026). Contact : **À COMPLÉTER**.
- **Délégué à la protection des données :** aucun (non obligatoire pour ce projet).
- Pages publiques correspondantes : `confidentialite.html` et `mentions-legales.html`.

« **À CONFIRMER** » : point qui dépend de code pas encore poussé sur `main` (étape 4 : audience ; étape 9 : Info ou intox). Le Cyber Escape (étape 8) est décrit d'après son code. À relire face au code avant la mise en ligne de chaque partie.

## Inventaire des données (d'après le code de `main`, 3 décembre 2026)

| Où | Donnée | Personnelle ? | Fichiers |
| --- | --- | --- | --- |
| Hébergeur (Vercel) | Requêtes HTTP : adresse IP, User-Agent, adresse demandée, date | Oui | Hors de notre code (plateforme) |
| Journaux des fonctions | Messages d'erreur inattendus seulement (aucune donnée de visiteur écrite) | Non | `api/terminal.js`, `api/souvenirs.js` (`console.error`) |
| Redis (Upstash) | Compteur total et compteur par identifiant de page (`musee:souvenirs:total`, `musee:souvenirs:pages`) | Non | `lib/souvenirs.js`, `POST /souvenir` dans `api/terminal.js`, `js/composants/jauge.js` |
| Navigateur (sessionStorage) | `musee-progression` (pages vues), `musee-theme` (thème choisi) | Non (jamais envoyé, aucun identifiant) | `js/composants/progression.js`, `js/composants/theme.js` |
| Redis (Upstash) | Compteurs d'audience : nombre de vues par mois et par nom de vue (`musee:audience:AAAA-MM`, hash vue → nombre), expiration 25 mois | Non (aucun identifiant, aucune IP, aucun en-tête lu) | `js/audience.js`, `api/hit.js`, `lib/audience.js`, `api/stats.js`, `stats.html` |
| Serveur (mémoire vive) | Réponse proposée au Cyber Escape et numéro d'énigme, vérifiés puis oubliés ; nombre d'essais de la dernière minute (sans identifiant) | Non (aucun identifiant ; ne rien saisir de personnel) | `api/escape/verifier.js`, `lib/escape/verifier.js` |
| Navigateur (sessionStorage) | `musee-escape` (numéros des énigmes résolues) | Non (jamais envoyé, aucun identifiant) | `escape/escape.js` |
| Serveur, puis API d'IA | Texte collé dans Info ou intox | Possible (selon le texte) | étape 9 |

Aucun cookie, aucun `localStorage`, aucune ressource externe (CSP `default-src 'self'` dans `vercel.json`), `Referrer-Policy: no-referrer`. Vérifié par `tests/pages.test.js`.

Les compteurs de la mémoire collective et le sessionStorage ne sont pas des traitements de données personnelles : ils n'ont pas de fiche, mais ils sont décrits dans `confidentialite.html` par transparence.

---

## Fiche 1 · Mesure d'audience

| Rubrique | Contenu |
| --- | --- |
| Finalité | Compter les pages vues pour savoir quelles salles intéressent, et publier ces chiffres sur `stats.html`. Aucune autre utilisation. |
| Base légale | Intérêt légitime (art. 6.1.f RGPD) à mesurer la fréquentation du site. Dispense de consentement au titre de l'art. 82 de la loi Informatique et Libertés si l'outil remplit les conditions de la CNIL (voir `docs/choix-conformite.md`). |
| Catégories de données | Nom de la vue (liste fermée : `accueil`, `salle-3`, identifiant d'une page…) et mois de la vue, agrégés en compteurs. `api/hit.js` ne lit aucun en-tête : ni adresse IP, ni User-Agent, ni référent. `js/audience.js` ne lit ni n'écrit rien dans le navigateur (pas de cookie, pas de stockage, pas d'empreinte). Rien n'est envoyé si le navigateur émet Global Privacy Control ou Do Not Track. |
| Personnes concernées | Visiteurs du site web. |
| Destinataires | Équipe <NOM-EQUIPE> ; chiffres agrégés publics sur `stats.html`. |
| Sous-traitants (lieu) | Vercel Inc. : exécution de `api/hit.js` à Paris (région `cdg1`). Upstash, Inc. : base Redis, région Europe **À CONFIRMER (région exacte)**. |
| Transferts hors UE | Vercel : société américaine (Data Privacy Framework, clauses contractuelles types 2021/914 dans son DPA). Upstash : **À CONFIRMER**. |
| Durée de conservation | 25 mois après le début du mois compté : chaque clé mensuelle reçoit une expiration Redis (`EXPIREAT`, `lib/audience.js`), puis s'efface seule. |
| Mesures de sécurité | HTTPS ; jeton Redis dans les variables d'environnement Vercel, jamais dans le code ; aucune donnée identifiante stockée ; données agrégées seulement. |

## Fiche 2 · Hébergement et journaux techniques

| Rubrique | Contenu |
| --- | --- |
| Finalité | Servir le site (pages, données, version terminal, fonctions) et le protéger (sécurité, diagnostic des erreurs). |
| Base légale | Intérêt légitime (art. 6.1.f RGPD) : faire fonctionner et sécuriser le site. |
| Catégories de données | Adresse IP, User-Agent, adresse demandée, date et heure, code de réponse (journaux de la plateforme). Notre code n'écrit aucune donnée de visiteur dans les journaux : seuls les messages d'erreur inattendus y sont envoyés. |
| Personnes concernées | Toute personne qui visite le site (navigateur ou terminal `curl`). |
| Destinataires | Équipe <NOM-EQUIPE> (tableau de bord Vercel) ; Vercel. |
| Sous-traitants (lieu) | Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis. Fonctions exécutées à Paris (`cdg1`, `vercel.json`) ; fichiers statiques servis par le réseau de Vercel ; principaux centres de traitement aux États-Unis selon son DPA. |
| Transferts hors UE | Oui (Vercel). Encadrés par le Data Privacy Framework UE–États-Unis (adhésion déclarée dans la politique de confidentialité de Vercel) et les clauses contractuelles types 2021/914 (DPA de Vercel). |
| Durée de conservation | Journaux d'exécution consultables 1 heure sur l'offre Hobby (documentation Vercel, « Runtime logs ») **À CONFIRMER : offre du projet**. Données propres de Vercel : selon sa politique. |
| Mesures de sécurité | HTTPS ; en-têtes `Content-Security-Policy`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff` (`vercel.json`) ; accès au tableau de bord Vercel limité à l'équipe. |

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

## Fiche 4 · Info ou intox — **À CONFIRMER (étape 9)**

| Rubrique | Contenu |
| --- | --- |
| Finalité | Analyser un texte choisi par le visiteur pour l'aider à distinguer une information vraie d'une fausse. |
| Base légale | Consentement (art. 6.1.a RGPD), recueilli juste avant l'envoi, à chaque envoi ; rien n'est envoyé sans accord. |
| Catégories de données | Texte collé par le visiteur (peut contenir des données personnelles si le visiteur en met : la page lui conseille de ne pas le faire). |
| Personnes concernées | Visiteurs qui utilisent l'outil ; personnes éventuellement citées dans le texte. |
| Destinataires | Serveur du site, fournisseur de l'API d'IA **À CONFIRMER**. |
| Sous-traitants (lieu) | Vercel Inc. (fonction à Paris, `cdg1`) ; fournisseur d'IA : nom et lieu **À CONFIRMER**. |
| Transferts hors UE | **À CONFIRMER** (selon le fournisseur). |
| Durée de conservation | Chez nous : **À CONFIRMER** (recommandé : aucune). Chez le fournisseur : **À CONFIRMER** (selon ses conditions d'API). |
| Mesures de sécurité | HTTPS ; clé d'API dans les variables d'environnement Vercel, jamais dans le navigateur **À CONFIRMER** ; texte jamais écrit dans les journaux **À CONFIRMER** ; consentement explicite avant l'envoi. |
