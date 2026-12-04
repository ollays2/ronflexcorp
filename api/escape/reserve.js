/* =============================================================================
   GET /reserve (route de vercel.json → /api/escape/reserve)
   Cyber Escape, énigme 3 (Web) : la « réserve de maintenance » oubliée.

   On y arrive par un commentaire HTML laissé dans escape/index.html. La page
   ne dit rien d'utile : l'indice est dans un en-tête HTTP de la réponse
   (X-Gardien), encodé en base64. Il décrit la réponse sans la donner : la
   réponse n'est écrite nulle part en clair (voir lib/escape/verifier.js).

   Aucune donnée lue ni stockée. Même réponse pour GET et HEAD (curl -I).
   ============================================================================= */

import { poserEnTetesSecurite } from '../../lib/securite.js';

/** Indice de l'énigme 3, en base64 (ASCII : un en-tête HTTP n'accepte pas d'accents). */
const INDICE =
  'TW90IGRlIHBhc3NlIGRlIGxhIHJlc2VydmUgOiBsZSBub20gZHUgY2FsY3VsYXRldXIgZWxlY3Ryb25pcXVlIGNvbnN0cnVpdCBwZW5kYW50IGxhIGd1ZXJyZSwgbGEgb3UgdGEgcGhvdG8gYSBldGUgcHJpc2UsIHBvdXIgY2Fzc2VyIGxlcyBjb2RlcyBhbGxlbWFuZHMu';

const PAGE = `RÉSERVE DU MUSÉE · accès de maintenance

La porte de la réserve reste fermée.
Le gardien t'a pourtant répondu… mais pas dans cette page.
Les gardiens de 2046 ne parlent qu'en en-têtes.
`;

export default function handler(requete, reponse) {
  poserEnTetesSecurite(reponse); // route de vercel.json : pas de bloc « headers »
  reponse.setHeader('X-Gardien', `base64:${INDICE}`);
  reponse.setHeader('Cache-Control', 'no-store');
  if (requete.method !== 'GET' && requete.method !== 'HEAD') {
    reponse.statusCode = 405;
    reponse.setHeader('Allow', 'GET, HEAD');
    return reponse.end('Méthode non permise.\n');
  }
  reponse.statusCode = 200;
  reponse.setHeader('Content-Type', 'text/plain; charset=utf-8');
  reponse.end(requete.method === 'HEAD' ? undefined : PAGE);
}
