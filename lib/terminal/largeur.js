/* =============================================================================
   Largeur visible d'un texte dans un terminal, alignement et retour à la ligne.
   La largeur ignore les codes ANSI, compte 0 pour les accents combinants et
   2 pour les caractères « larges » (idéogrammes, émojis).
   ============================================================================= */

import { sansAnsi } from './ansi.js';

/** Largeur maximale d'une ligne (exigence du défi). */
export const LARGEUR_MAX = 80;

/** Le caractère occupe-t-il 2 colonnes ? (plages principales Unicode « W/F ») */
function estLarge(code) {
  return (
    (code >= 0x1100 && code <= 0x115f) ||
    (code >= 0x2e80 && code <= 0xa4cf) ||
    (code >= 0xac00 && code <= 0xd7a3) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xfe30 && code <= 0xfe4f) ||
    (code >= 0xff00 && code <= 0xff60) ||
    (code >= 0xffe0 && code <= 0xffe6) ||
    (code >= 0x1f300 && code <= 0x1faff) ||
    (code >= 0x20000 && code <= 0x3fffd)
  );
}

/** Nombre de colonnes occupées à l'écran. */
export function largeurVisible(texte) {
  let largeur = 0;
  for (const caractere of sansAnsi(texte).normalize('NFC')) {
    const code = caractere.codePointAt(0);
    if (code < 0x20 || (code >= 0x7f && code < 0xa0)) continue; // contrôle
    if (/\p{M}/u.test(caractere) || code === 0x200b) continue;   // combinant
    largeur += estLarge(code) ? 2 : 1;
  }
  return largeur;
}

/**
 * Complète un texte (coloré ou non) avec des espaces jusqu'à `largeur`.
 * @param {'gauche'|'centre'|'droite'} [alignement]
 */
export function completer(texte, largeur, alignement = 'gauche') {
  const manque = Math.max(0, largeur - largeurVisible(texte));
  if (alignement === 'droite') return ' '.repeat(manque) + texte;
  if (alignement === 'centre') {
    const gauche = Math.floor(manque / 2);
    return ' '.repeat(gauche) + texte + ' '.repeat(manque - gauche);
  }
  return texte + ' '.repeat(manque);
}

/**
 * Découpe un texte SANS couleur en lignes d'au plus `largeur` colonnes,
 * en coupant entre les mots (un mot trop long est coupé de force).
 * Colorer les lignes APRÈS le découpage.
 * @returns {string[]}
 */
export function envelopper(texte, largeur = LARGEUR_MAX) {
  const lignes = [];
  for (const paragraphe of texte.split('\n')) {
    let ligne = '';
    for (let mot of paragraphe.split(/\s+/).filter(Boolean)) {
      while (largeurVisible(mot) > largeur) {
        if (ligne) { lignes.push(ligne); ligne = ''; }
        const morceau = Array.from(mot).slice(0, largeur).join('');
        lignes.push(morceau);
        mot = mot.slice(morceau.length);
      }
      const essai = ligne ? `${ligne} ${mot}` : mot;
      if (largeurVisible(essai) <= largeur) ligne = essai;
      else { lignes.push(ligne); ligne = mot; }
    }
    lignes.push(ligne);
  }
  return lignes;
}
