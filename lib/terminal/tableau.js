/* =============================================================================
   Tableaux en caractères de boîte (┌─┬─┐ │ ├─┼─┤ └─┴─┘).
   Les cellules sont du texte brut, découpé à la largeur de la colonne, puis
   coloré ligne par ligne (une cellule peut aussi être « corrompue »).
   ============================================================================= */

import { colorer, PALETTE } from './ansi.js';
import { completer, envelopper, largeurVisible, LARGEUR_MAX } from './largeur.js';

/**
 * @typedef {object} Colonne
 * @property {string} titre
 * @property {number} largeur   largeur du texte (sans les bordures)
 * @property {'gauche'|'centre'|'droite'} [alignement]
 *
 * @typedef {string | { texte: string, couleur?: string, gras?: boolean,
 *            rendu?: (ligne: string, index: number) => string }} Cellule
 *   rendu : fonction optionnelle qui colore une ligne déjà découpée.
 */

/**
 * Dessine un tableau.
 * @param {{ colonnes: Colonne[], lignes: Cellule[][], couleurBord?: string, couleurTitres?: string }} options
 * @returns {string[]}
 */
export function tableau({ colonnes, lignes, couleurBord = PALETTE.neutre, couleurTitres = PALETTE.texte }) {
  const largeurTotale = colonnes.reduce((somme, c) => somme + c.largeur + 3, 1);
  if (largeurTotale > LARGEUR_MAX) throw new Error(`Tableau trop large : ${largeurTotale} colonnes`);

  const bord = (t) => colorer(t, couleurBord);
  const trait = (gauche, milieu, droite) =>
    bord(gauche + colonnes.map((c) => '─'.repeat(c.largeur + 2)).join(milieu) + droite);

  /** Une rangée (une ou plusieurs lignes d'écran selon le découpage). */
  const rangee = (cellules, enTete = false) => {
    const morceaux = colonnes.map((colonne, i) => {
      const cellule = typeof cellules[i] === 'object' ? cellules[i] : { texte: String(cellules[i] ?? '') };
      const decoupe = envelopper(cellule.texte, colonne.largeur);
      return decoupe.map((ligne, index) => {
        const coloree = enTete
          ? colorer(ligne, couleurTitres, { gras: true })
          : cellule.rendu
            ? cellule.rendu(ligne, index)
            : colorer(ligne, cellule.couleur ?? PALETTE.texte, { gras: cellule.gras });
        return completer(coloree, colonne.largeur, colonne.alignement);
      });
    });
    const hauteur = Math.max(...morceaux.map((m) => m.length));
    return Array.from({ length: hauteur }, (_, n) =>
      bord('│ ') +
      morceaux.map((m, i) => m[n] ?? ' '.repeat(colonnes[i].largeur)).join(bord(' │ ')) +
      bord(' │'));
  };

  const resultat = [trait('┌', '┬', '┐'), ...rangee(colonnes.map((c) => c.titre), true), trait('├', '┼', '┤')];
  for (const cellules of lignes) resultat.push(...rangee(cellules));
  resultat.push(trait('└', '┴', '┘'));
  for (const ligne of resultat) {
    if (largeurVisible(ligne) > LARGEUR_MAX) throw new Error('Ligne de tableau trop longue');
  }
  return resultat;
}
