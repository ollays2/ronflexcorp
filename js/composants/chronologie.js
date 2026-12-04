/* =============================================================================
   Parcours chronologique obligatoire (site web uniquement).

   Règle, salle par salle : on commence par la fiche la plus ancienne (2006
   ou 2007), et chaque fiche ouvre la suivante de la frise. Une fiche est
   donc ouverte si :
     - c'est la première de sa salle,
     - ou la fiche précédente de la salle a déjà été vue (et, si une énigme
       garde ce passage, l'énigme est résolue : data/enigmes.json),
     - ou elle a déjà été vue elle-même (ex. souvenirs rendus par le Cyber
       Escape, qui servent alors de raccourci dans la salle IT).
   Les 7 salles sont ouvertes dès le départ : chacune démarre en 2006.

   Rien de nouveau n'est stocké pour le verrou : il se calcule à partir de
   musee-progression (sessionStorage), où les énigmes résolues sont notées
   « enigme:<id> ». La version terminal (curl) n'est PAS verrouillée : elle
   n'a aucune mémoire d'un appel à l'autre, et le jury doit pouvoir tout lire.

   Ce module n'utilise pas le DOM : il est testé par tests/chronologie.test.js.
   ============================================================================= */

import { marqueEnigme } from './enigmes.js';

/**
 * Calcule l'état de chaque fiche d'une salle.
 * @param {object[]} fiches  fiches de la salle, de la plus ancienne à la plus récente
 * @param {Set<string>} visitees  id des pages déjà vues (et énigmes résolues)
 * @param {Map<string, object>} [enigmes]  id de fiche → énigme qui en garde l'entrée
 * @returns {Map<string, { ouverte: boolean, enigme: object | null, cle: object | null }>}
 *   enigme : l'énigme à résoudre pour entrer (précédente déjà vue) ;
 *   cle : la fiche à restaurer d'abord (la précédente), sinon null
 */
export function etatChronologique(fiches, visitees, enigmes = new Map()) {
  const etats = new Map();
  fiches.forEach((fiche, index) => {
    const precedente = index > 0 ? fiches[index - 1] : null;
    if (!precedente || visitees.has(fiche.id)) {
      etats.set(fiche.id, { ouverte: true, enigme: null, cle: null });
    } else if (!visitees.has(precedente.id)) {
      etats.set(fiche.id, { ouverte: false, enigme: null, cle: precedente });
    } else {
      const enigme = enigmes.get(fiche.id);
      const bloquee = enigme && !visitees.has(marqueEnigme(enigme.id));
      etats.set(fiche.id, { ouverte: !bloquee, enigme: bloquee ? enigme : null, cle: null });
    }
  });
  return etats;
}

/**
 * Prochaine fiche à restaurer dans une salle : la première fiche pas encore
 * vue que l'on peut atteindre (ouverte, ou gardée par une énigme).
 * null quand toute la salle est restaurée.
 */
export function prochaineFiche(fiches, visitees, enigmes = new Map()) {
  const etats = etatChronologique(fiches, visitees, enigmes);
  return fiches.find((fiche) => {
    const infos = etats.get(fiche.id);
    return !visitees.has(fiche.id) && (infos.ouverte || infos.enigme);
  }) ?? null;
}
