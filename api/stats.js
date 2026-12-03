/* =============================================================================
   GET /api/stats : les statistiques d'audience, publiques et agrégées.
   Lues par stats.html. Uniquement des compteurs par mois et par vue.

     { "disponible": true, "conservationMois": 25, "total": 120,
       "mois": [{ "mois": "2026-12", "total": 120, "vues": { "accueil": 40 } }],
       "vues": { "accueil": 40 } }
   Redis indisponible : 200 avec { "disponible": false, "message": "…" }.
   ============================================================================= */

import { lireStatistiques } from '../lib/audience.js';
import { MemoireIndisponible } from '../lib/souvenirs.js';

export default async function stats(requete, reponse) {
  reponse.setHeader('Content-Type', 'application/json; charset=utf-8');
  reponse.setHeader('Cache-Control', 'no-store');
  reponse.statusCode = 200;
  try {
    reponse.end(JSON.stringify(await lireStatistiques()));
  } catch (erreur) {
    reponse.end(JSON.stringify({
      disponible: false,
      message: erreur instanceof MemoireIndisponible ? erreur.message : 'statistiques indisponibles',
    }));
  }
}
