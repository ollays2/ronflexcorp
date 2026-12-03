/* =============================================================================
   POST /api/hit : compte une vue (mesure d'audience, étape 4).

     navigator.sendBeacon('/api/hit', JSON.stringify({ vue: 'salle-3' }))
     → 204, sans contenu

   Cette fonction ne lit AUCUN en-tête : ni adresse IP (x-forwarded-for), ni
   User-Agent, ni référent, ni cookie. Elle n'écrit rien dans les journaux.
   Seul le nom de la vue est lu, vérifié (liste fermée), puis compté dans un
   compteur mensuel agrégé (lib/audience.js). Toujours 204 : le visiteur n'a
   rien à savoir, même si Redis est indisponible.
   ============================================================================= */

import { compterVue, vueValide } from '../lib/audience.js';

async function lireVue(requete) {
  let corps = requete.body;
  if (corps === undefined || corps === null) {
    corps = '';
    for await (const morceau of requete) {
      corps += morceau;
      if (corps.length > 512) return null;
    }
  }
  if (Buffer.isBuffer(corps)) corps = corps.toString('utf8');
  if (typeof corps === 'string') {
    try { corps = JSON.parse(corps); } catch { return null; }
  }
  return typeof corps?.vue === 'string' ? corps.vue : null;
}

export default async function hit(requete, reponse) {
  reponse.setHeader('Cache-Control', 'no-store');
  if (requete.method !== 'POST') {
    reponse.setHeader('Allow', 'POST');
    reponse.statusCode = 405;
    return reponse.end();
  }
  try {
    const vue = await lireVue(requete);
    if (vue && (await vueValide(vue))) await compterVue(vue);
  } catch {
    // Redis absent ou lent : la vue n'est pas comptée, et c'est tout
  }
  reponse.statusCode = 204;
  return reponse.end();
}
