/* =============================================================================
   Parcours chronologique obligatoire (site web uniquement).

   Règle, salle par salle : on commence par la fiche la plus ancienne (2006
   ou 2007), et chaque fiche ouvre la suivante de la frise. Une fiche est
   donc ouverte si :
     - c'est la première de sa salle,
     - ou la fiche précédente de la salle a déjà été vue,
     - ou elle a déjà été vue elle-même (ex. souvenirs rendus par le Cyber
       Escape, qui servent alors de raccourci dans la salle IT).
   Les 7 salles sont ouvertes dès le départ : chacune démarre en 2006.

   Rien de nouveau n'est stocké : la règle se calcule à partir de la liste
   des pages vues (musee-progression, sessionStorage), déjà existante.
   La version terminal (curl) n'est PAS verrouillée : elle n'a aucune
   mémoire d'un appel à l'autre, et le jury doit pouvoir tout lire.

   Ce module n'utilise pas le DOM : il est testé par tests/chronologie.test.js.
   ============================================================================= */

/**
 * Calcule l'état de chaque fiche d'une salle.
 * @param {object[]} fiches  fiches de la salle, de la plus ancienne à la plus récente
 * @param {Set<string>} visitees  id des pages déjà vues
 * @returns {Map<string, { ouverte: boolean, cle: object | null }>}
 *   cle : la fiche à restaurer pour ouvrir celle-ci (la précédente), ou null
 */
export function etatChronologique(fiches, visitees) {
  const etats = new Map();
  fiches.forEach((fiche, index) => {
    const precedente = index > 0 ? fiches[index - 1] : null;
    const ouverte = !precedente || visitees.has(precedente.id) || visitees.has(fiche.id);
    etats.set(fiche.id, { ouverte, cle: ouverte ? null : precedente });
  });
  return etats;
}

/**
 * Prochaine fiche à restaurer dans une salle : la première fiche ouverte
 * pas encore vue (null quand toute la salle est restaurée).
 */
export function prochaineFiche(fiches, visitees) {
  const etats = etatChronologique(fiches, visitees);
  return fiches.find((fiche) => etats.get(fiche.id).ouverte && !visitees.has(fiche.id)) ?? null;
}
