/* =============================================================================
   En-têtes de sécurité (défi 1, « Conforme by design »).

   vercel.json les pose sur toutes les réponses… sauf celles des « routes »
   (/, /plan, /page/{id}, /salle/{nom}, /reserve…) : Vercel ne leur applique
   pas le bloc « headers ». Les fonctions concernées les posent donc
   elles-mêmes, avec exactement les mêmes valeurs (tests/pages.test.js
   vérifie que ce fichier et vercel.json disent la même chose).
   ============================================================================= */

export const EN_TETES_SECURITE = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  // Aucune API sensible du navigateur n'est utilisée : on les ferme toutes
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
};

/** Pose les en-têtes de sécurité sur une réponse. */
export function poserEnTetesSecurite(reponse) {
  for (const [cle, valeur] of Object.entries(EN_TETES_SECURITE)) reponse.setHeader(cle, valeur);
}
