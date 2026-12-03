/* =============================================================================
   Cadres en caractères de boîte : ╔═╗ (double) ou ┌─┐ (simple).
   ============================================================================= */

import { colorer, PALETTE } from './ansi.js';
import { completer, largeurVisible, LARGEUR_MAX } from './largeur.js';

const TRAITS = {
  double: { hg: '╔', hd: '╗', bg: '╚', bd: '╝', h: '═', v: '║' },
  simple: { hg: '┌', hd: '┐', bg: '└', bd: '┘', h: '─', v: '│' },
};

/**
 * Encadre des lignes (déjà colorées ou non).
 * Une ligne trop longue déclenche une erreur : mieux vaut casser le test
 * que l'écran du jury.
 * @param {string[]} lignes
 * @param {object} [options]
 * @param {number} [options.largeur]   largeur totale, bordures comprises
 * @param {'double'|'simple'} [options.style]
 * @param {string} [options.couleur]   couleur des bordures
 * @param {string} [options.titre]     titre incrusté dans la bordure du haut
 * @param {string} [options.couleurTitre]
 * @param {number} [options.marge]     espaces entre la bordure et le texte
 * @returns {string[]}
 */
export function cadre(lignes, {
  largeur = LARGEUR_MAX,
  style = 'double',
  couleur = PALETTE.cyan,
  titre = '',
  couleurTitre = PALETTE.texte,
  marge = 2,
} = {}) {
  const t = TRAITS[style];
  const interieur = largeur - 2;
  const utile = interieur - 2 * marge;
  const bord = (texte) => colorer(texte, couleur);

  let haut;
  if (titre) {
    const debut = `${t.h}${t.h} `;
    const fin = ` ${t.h.repeat(Math.max(0, interieur - 4 - largeurVisible(titre)))}`;
    haut = bord(t.hg + debut) + colorer(titre, couleurTitre, { gras: true }) + bord(fin + t.hd);
  } else {
    haut = bord(t.hg + t.h.repeat(interieur) + t.hd);
  }

  const corps = lignes.map((ligne) => {
    if (largeurVisible(ligne) > utile) {
      throw new Error(`Ligne trop longue pour le cadre (${largeurVisible(ligne)} > ${utile}) : ${ligne}`);
    }
    return bord(t.v) + ' '.repeat(marge) + completer(ligne, utile) + ' '.repeat(marge) + bord(t.v);
  });

  return [haut, ...corps, bord(t.bg + t.h.repeat(interieur) + t.bd)];
}

/** Largeur utile à l'intérieur d'un cadre (pour préparer ses lignes). */
export const largeurUtile = (largeur = LARGEUR_MAX, marge = 2) => largeur - 2 - 2 * marge;

/**
 * Place des blocs côte à côte (chaque bloc = tableau de lignes de même largeur).
 * Les blocs plus courts sont complétés par des lignes vides.
 */
export function coteACote(blocs, ecart = 2) {
  const hauteur = Math.max(...blocs.map((b) => b.length));
  const largeurs = blocs.map((b) => Math.max(...b.map(largeurVisible)));
  return Array.from({ length: hauteur }, (_, n) =>
    blocs.map((b, i) => completer(b[n] ?? '', largeurs[i])).join(' '.repeat(ecart)).replace(/\s+$/, ''));
}
