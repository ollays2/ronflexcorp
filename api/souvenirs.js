/* =============================================================================
   GET /api/souvenirs : la mémoire collective en JSON, pour le site web.
   -----------------------------------------------------------------------------
   Réponse (200) :
     { "disponible": true, "total": 37, "palier": 10, "niveau": 4,
       "progression": 7, "pourcentage": 70, "pages": { "espace-2041": 5 } }
   Si Redis est indisponible (200 aussi, pour ne pas remplir la console du
   navigateur d'erreurs réseau) :
     { "disponible": false, "message": "…" }
   Toujours sous 10 s : Redis est coupé après un délai court.
   ============================================================================= */

import { lireMemoire, MemoireIndisponible } from '../lib/souvenirs.js';

export default async function souvenirs(requete, reponse) {
  reponse.setHeader('Content-Type', 'application/json; charset=utf-8');
  reponse.setHeader('Cache-Control', 'no-store');
  try {
    const memoire = await lireMemoire();
    reponse.statusCode = 200;
    reponse.end(JSON.stringify(memoire));
  } catch (erreur) {
    if (!(erreur instanceof MemoireIndisponible)) console.error('[api/souvenirs]', erreur);
    reponse.statusCode = 200;
    reponse.end(JSON.stringify({
      disponible: false,
      message: erreur instanceof MemoireIndisponible ? erreur.message : 'mémoire collective indisponible',
    }));
  }
}
