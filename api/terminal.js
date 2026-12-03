/* =============================================================================
   Fonction Vercel : le musée en texte, pour les terminaux (défi 2).
   -----------------------------------------------------------------------------
   vercel.json envoie ici la racine « / » quand le client est un terminal
   (User-Agent curl, Wget ou HTTPie, ou en-tête Accept sans text/html).
   Un navigateur, lui, reçoit toujours index.html.

   Réponse : text/plain; charset=utf-8, couleurs ANSI, lignes ≤ 80 colonnes,
   jamais de HTML. Mêmes données que le site (lib/pages.js).
   ============================================================================= */

import { chargerArchives } from '../lib/pages.js';
import { ecranAccueil } from '../lib/terminal/accueil.js';

export const TYPE_TEXTE = 'text/plain; charset=utf-8';

/**
 * @param {import('node:http').IncomingMessage} requete
 * @param {import('node:http').ServerResponse} reponse
 */
export default async function terminal(requete, reponse) {
  reponse.setHeader('Content-Type', TYPE_TEXTE);
  // La même adresse « / » sert du HTML ou du texte selon le client
  reponse.setHeader('Vary', 'User-Agent, Accept');
  reponse.setHeader('Cache-Control', 'no-store');

  try {
    const archives = await chargerArchives();
    reponse.statusCode = 200;
    reponse.end(ecranAccueil(archives));
  } catch (erreur) {
    console.error('[terminal] archives illisibles :', erreur);
    reponse.statusCode = 500;
    reponse.end('Les archives du musée sont momentanément illisibles. Réessaie dans un instant.\n');
  }
}
