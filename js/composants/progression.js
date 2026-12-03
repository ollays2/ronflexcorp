/* =============================================================================
   Progression du visiteur : pages déjà ouvertes (souvenirs restaurés).

   Rangée en sessionStorage UNIQUEMENT, sous une seule clé, sans aucun
   identifiant (ni de visiteur, ni de session, ni horodatage) : juste la
   liste des pages vues. Elle disparaît à la fermeture de l'onglet et n'est
   jamais envoyée au serveur. À mentionner dans la politique de confidentialité.
   ============================================================================= */

const CLE = 'musee-progression';

/** Lit la progression (liste d'id de pages). Tolère un stockage bloqué. */
export function lireProgression() {
  try {
    const donnees = JSON.parse(window.sessionStorage.getItem(CLE) ?? '{}');
    return new Set(Array.isArray(donnees.visitees) ? donnees.visitees.filter((id) => typeof id === 'string') : []);
  } catch {
    return new Set(); // stockage désactivé ou contenu illisible : on repart de zéro
  }
}

/** Enregistre la progression. */
export function ecrireProgression(visitees) {
  try {
    window.sessionStorage.setItem(CLE, JSON.stringify({ visitees: [...visitees] }));
  } catch {
    // stockage plein ou interdit : la visite continue, en mémoire seulement
  }
}

/** Efface la progression (« Recommencer la visite »). */
export function effacerProgression() {
  try {
    window.sessionStorage.removeItem(CLE);
  } catch {
    // rien à faire
  }
}
