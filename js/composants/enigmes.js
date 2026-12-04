/* =============================================================================
   Énigmes du parcours chronologique : outils communs (sans DOM).

   Utilisés par le navigateur (js/app.js), par le générateur
   (scripts/generer-enigmes.js) et par les tests.

   Une énigme est une phrase à trou tirée d'une fiche que le visiteur vient
   de lire. data/enigmes.json ne contient JAMAIS la réponse : seulement son
   empreinte SHA-256 de « <id de l'énigme>:<réponse normalisée> ». La réponse,
   elle, se trouve dans la fiche : c'est tout le principe (relire pour avancer).
   ============================================================================= */

/** Une énigme barre le passage tous les PAS souvenirs d'une salle. */
export const PAS = 5;

/** Réponse normalisée : minuscules, sans accents, sans espaces ni tirets. */
export function normaliser(texte) {
  return String(texte ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/** Empreinte SHA-256 (hexadécimal) d'une réponse pour une énigme. */
export async function empreinteReponse(idEnigme, reponse) {
  const octets = new TextEncoder().encode(`${idEnigme}:${normaliser(reponse)}`);
  const resume = await globalThis.crypto.subtle.digest('SHA-256', octets);
  return [...new Uint8Array(resume)].map((o) => o.toString(16).padStart(2, '0')).join('');
}

/** Identifiant gardé dans musee-progression quand une énigme est résolue. */
export const marqueEnigme = (idEnigme) => `enigme:${idEnigme}`;
