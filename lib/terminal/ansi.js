/* =============================================================================
   Couleurs ANSI (24 bits) de la DA « Archives de 2046 ».
   Chaque fragment coloré se termine par RESET : une ligne copiée-collée ne
   « bave » jamais sur la suivante.
   ============================================================================= */

const ESC = '\x1b[';
export const RESET = `${ESC}0m`;

/** Couleurs de la DA (les couleurs des salles viennent de data/salles.json). */
export const PALETTE = {
  cyan: '#66d9e8',     // sélection, commandes, portails temporels
  magenta: '#f06595',  // jauge de mémoire
  texte: '#e6edf7',
  doux: '#a9b6cc',
  neutre: '#8b9bb4',
  fond: '#0b0f1a',
};

/** '#66d9e8' → [102, 217, 232] */
export function hexVersRgb(hex) {
  const valeur = Number.parseInt(hex.replace('#', ''), 16);
  return [(valeur >> 16) & 255, (valeur >> 8) & 255, valeur & 255];
}

/** Mélange une couleur avec le fond (proportion 1 = couleur pure). */
export function attenuer(hex, proportion, fond = PALETTE.fond) {
  const a = hexVersRgb(hex);
  const b = hexVersRgb(fond);
  const canal = (i) => Math.round(a[i] * proportion + b[i] * (1 - proportion));
  return `#${[0, 1, 2].map((i) => canal(i).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Colore un texte.
 * @param {string} texte
 * @param {string} hex            couleur du texte
 * @param {{ gras?: boolean }} [options]
 */
export function colorer(texte, hex, { gras = false } = {}) {
  if (texte === '') return '';
  const [r, g, b] = hexVersRgb(hex);
  return `${gras ? `${ESC}1m` : ''}${ESC}38;2;${r};${g};${b}m${texte}${RESET}`;
}

/** Retire tous les codes ANSI (pour mesurer ou tester). */
export function sansAnsi(texte) {
  // eslint-disable-next-line no-control-regex
  return texte.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');
}
