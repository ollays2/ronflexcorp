# Mesure d'audience · sans cookie, sans donnée personnelle

**Statistiques publiques :** https://ronflexcorp.cesilarochelle.fr/stats.html (données brutes : https://ronflexcorp.cesilarochelle.fr/api/stats).

## Fonctionnement

```
navigateur                         serveur (Numérilab)                  Redis (Upstash)
js/audience.js ──POST /api/hit──▶ api/hit.js ──HINCRBY + EXPIREAT──▶ musee:audience:2026-12
  { "vue": "salle-3" }              liste fermée de vues                  { "salle-3": 12, … }
                                    aucun en-tête lu, réponse 204          expire 25 mois après
stats.html ──GET /api/stats──▶ api/stats.js ──HGETALL (25 derniers mois)──▶
```

- **Vue** : nom de l'écran affiché. Musée : `accueil`, `plan`, `fin`, `salle-1` à `salle-7`, ou l'identifiant d'une page de `data/pages.json`. Autres pages : `escape`, `info-intox`, `stats`, `mentions-legales` (`confidentialite` est prévu dans la liste, mais la page Confidentialité ne charge pas le script : elle n'est pas comptée). Tout autre nom est ignoré : aucun texte libre n'est enregistré.
- **Une requête par vue**, et pas deux fois de suite la même vue (le dernier nom envoyé reste en mémoire dans la page, jamais dans un stockage).
- **Global Privacy Control / Do Not Track** : si le navigateur les envoie, rien n'est compté.
- `navigator.sendBeacon`, sinon `fetch` avec `keepalive` et `credentials: 'omit'`.

## Ce qui n'est jamais collecté

Ni cookie, ni `localStorage` ou `sessionStorage`, ni empreinte (écran, langue, User-Agent), ni adresse IP, ni référent, ni heure précise (seulement le mois), ni identifiant de visiteur. `tests/audience.test.js` vérifie que `js/audience.js` n'utilise aucune de ces API et que `api/hit.js` et `lib/audience.js` ne lisent aucun en-tête.

## Conservation

Une clé Redis par mois (`musee:audience:AAAA-MM`), avec une expiration fixée au premier jour du mois, 25 mois plus tard (`EXPIREAT`, `lib/audience.js`). `stats.html` affiche les 25 derniers mois.

## Statut juridique

Pas de lecture ni d'écriture dans le terminal : pas de traceur au sens de l'article 82 de la loi Informatique et Libertés, donc pas de consentement à demander. Aucune donnée personnelle conservée. Les conditions de la CNIL pour les outils de mesure d'audience dispensés de consentement sont en plus respectées. Détails : `docs/choix-conformite.md` (section 2), `docs/registre-traitements.md` (fiche 1), `confidentialite.html` (point 2).

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `js/audience.js` | Envoi de la vue (chargé par toutes les pages HTML) |
| `api/hit.js` | `POST /api/hit` : compte la vue |
| `api/stats.js` | `GET /api/stats` : statistiques agrégées en JSON |
| `lib/audience.js` | Liste des vues, compteurs Redis, expiration |
| `stats.html`, `js/stats.js`, `css/stats.css` | Page publique des statistiques |
| `tests/audience.test.js` | Tests (aucun traceur, aucun en-tête lu, 25 mois) |

Sans Redis (variables `KV_REST_API_URL` et `KV_REST_API_TOKEN` absentes), les vues ne sont pas comptées et `stats.html` l'indique.
