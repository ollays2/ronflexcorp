/* =============================================================================
   POST /api/escape/verifier : vérifie une réponse du Cyber Escape (défi 3).

   Navigateur (JSON) :
     fetch('/api/escape/verifier', { method: 'POST',
       headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
       body: JSON.stringify({ enigme: 1, reponse: '…' }) })
     → { "ok": true, "enigme": 1, "souvenir": "it-2027", "message": "…" }
       ou { "ok": false, "enigme": 1, "message": "…" }   (toujours 200)
   Terminal (formulaire) :
     curl -d "enigme=1&reponse=…" https://ronflexcorp.cesilarochelle.fr/api/escape/verifier
     → une ligne de texte.

   Codes : 200 (juste ou faux), 400 (requête invalide), 405 (pas un POST),
   429 (trop d'essais, en-tête Retry-After), 503 (secret non configuré).
   Rien n'est stocké, rien n'est écrit dans les journaux.
   ============================================================================= */

import { ENIGMES, creerLimiteur, verifierReponse } from '../../lib/escape/verifier.js';

/** Limite d'essais partagée par toutes les requêtes de cette instance. */
const limiteur = creerLimiteur();

/** Petit délai fixe à chaque vérification : freine les essais en rafale. */
const DELAI_MS = 250;
const pause = (ms) => new Promise((resoudre) => setTimeout(resoudre, ms));

/** Lit le corps : objet déjà analysé (Vercel), JSON ou formulaire (curl -d). */
async function lireCorps(requete) {
  if (requete.body !== undefined && requete.body !== null) {
    if (typeof requete.body === 'object' && !Buffer.isBuffer(requete.body)) return requete.body;
    return analyser(String(requete.body));
  }
  let brut = '';
  for await (const morceau of requete) {
    brut += morceau;
    if (brut.length > 2048) break; // une réponse fait 100 caractères au plus
  }
  return analyser(brut);
}

function analyser(brut) {
  const texte = brut.trim();
  if (texte.startsWith('{')) {
    try { return JSON.parse(texte); } catch { return {}; }
  }
  return Object.fromEntries(new URLSearchParams(texte));
}

/** Le client veut-il du JSON (navigateur) plutôt que du texte (terminal) ? */
function veutDuJson(requete) {
  const accept = requete.headers?.accept ?? '';
  const type = requete.headers?.['content-type'] ?? '';
  return accept.includes('application/json') || type.includes('application/json');
}

/** Texte pour le terminal (aucun « < », comme le reste de la version terminal). */
function ligne(corps) {
  if (corps.ok) {
    // Le serveur ne garde rien : il ne sait pas quelles énigmes tu as déjà résolues
    const suite = corps.enigme === 3
      ? 'Dernière énigme ! Avec les deux autres, la salle IT est déverrouillée.'
      : `Énigme suivante (${corps.enigme + 1}) : https://ronflexcorp.cesilarochelle.fr/escape/`;
    return `✔ ${corps.message}\n  Souvenir : https://ronflexcorp.cesilarochelle.fr/page/${corps.souvenir}\n  ${suite}\n`;
  }
  return `✘ ${corps.message}\n`;
}

function envoyer(requete, reponse, statut, corps) {
  reponse.statusCode = statut;
  reponse.setHeader('Cache-Control', 'no-store');
  reponse.setHeader('Vary', 'Accept, Content-Type');
  if (veutDuJson(requete)) {
    reponse.setHeader('Content-Type', 'application/json; charset=utf-8');
    reponse.end(JSON.stringify(corps));
  } else {
    reponse.setHeader('Content-Type', 'text/plain; charset=utf-8');
    reponse.end(ligne(corps).replace(/</g, '‹'));
  }
}

export default async function handler(requete, reponse) {
  if (requete.method !== 'POST') {
    reponse.setHeader('Allow', 'POST');
    return envoyer(requete, reponse, 405, {
      ok: false,
      message: 'Utilise POST : curl -d "enigme=1&reponse=…" https://ronflexcorp.cesilarochelle.fr/api/escape/verifier',
    });
  }

  const attente = limiteur.essayer();
  if (attente > 0) {
    reponse.setHeader('Retry-After', String(attente));
    return envoyer(requete, reponse, 429, { ok: false, message: `Trop d'essais. Réessaie dans ${attente} s.`, attente });
  }

  const corps = await lireCorps(requete);
  const resultat = verifierReponse({ enigme: corps.enigme, reponse: corps.reponse });
  await pause(DELAI_MS);

  if (resultat.statut === 'invalide') return envoyer(requete, reponse, 400, { ok: false, ...sans(resultat) });
  if (resultat.statut === 'indisponible') return envoyer(requete, reponse, 503, { ok: false, ...sans(resultat) });

  const ok = resultat.statut === 'juste';
  return envoyer(requete, reponse, 200, {
    ok,
    enigme: resultat.enigme,
    message: resultat.message,
    ...(ok ? { souvenir: ENIGMES[resultat.enigme].souvenir } : {}),
  });
}

/** Retire le champ interne « statut ». */
function sans({ statut, ...reste }) {
  return reste;
}
