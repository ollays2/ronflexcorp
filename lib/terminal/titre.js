/* =============================================================================
   Titre « MUSÉE DU PROGRÈS » en grandes lettres (police « ANSI Shadow » de
   figlet, accents ajoutés à la main sur la première ligne).

   Hasard heureux : « MUSÉE DU » et « PROGRÈS » ont chacun 7 lettres. Chaque
   lettre prend donc la couleur d'une salle, de 1 à 7.
   Les pleins (█) sont dans la couleur vive, les ombres (╗║═…) atténuées.
   ============================================================================= */

import { attenuer, colorer } from './ansi.js';

/** Lignes du dessin et colonnes [début, fin[ de chaque lettre. */
const MOTS = [
  {
    lignes: [
      '                               ▄▄▀▀                              ',
      '███╗   ███╗██╗   ██╗███████╗███████╗███████╗    ██████╗ ██╗   ██╗',
      '████╗ ████║██║   ██║██╔════╝██╔════╝██╔════╝    ██╔══██╗██║   ██║',
      '██╔████╔██║██║   ██║███████╗█████╗  █████╗      ██║  ██║██║   ██║',
      '██║╚██╔╝██║██║   ██║╚════██║██╔══╝  ██╔══╝      ██║  ██║██║   ██║',
      '██║ ╚═╝ ██║╚██████╔╝███████║███████╗███████╗    ██████╔╝╚██████╔╝',
      '╚═╝     ╚═╝ ╚═════╝ ╚══════╝╚══════╝╚══════╝    ╚═════╝  ╚═════╝ ',
    ],
    lettres: [[0, 11], [11, 20], [20, 28], [28, 36], [36, 44], [48, 56], [56, 65]],
  },
  {
    lignes: [
      '                                           ▀▀▄▄                   ',
      '██████╗ ██████╗  ██████╗  ██████╗ ██████╗ ███████╗███████╗',
      '██╔══██╗██╔══██╗██╔═══██╗██╔════╝ ██╔══██╗██╔════╝██╔════╝',
      '██████╔╝██████╔╝██║   ██║██║  ███╗██████╔╝█████╗  ███████╗',
      '██╔═══╝ ██╔══██╗██║   ██║██║   ██║██╔══██╗██╔══╝  ╚════██║',
      '██║     ██║  ██║╚██████╔╝╚██████╔╝██║  ██║███████╗███████║',
      '╚═╝     ╚═╝  ╚═╝ ╚═════╝  ╚═════╝ ╚═╝  ╚═╝╚══════╝╚══════╝',
    ],
    lettres: [[0, 8], [8, 16], [16, 25], [25, 34], [34, 42], [42, 50], [50, 58]],
  },
];

/** Plein (█ ▀ ▄) ou ombre (traits de boîte) ? */
const estPlein = (caractere) => '█▀▄'.includes(caractere);

/** Colore une ligne du dessin lettre par lettre. */
function colorerLigne(ligne, lettres, couleurs, largeur) {
  const caracteres = Array.from(ligne.padEnd(largeur));
  let resultat = '';
  let morceau = '';
  let couleurMorceau = null;

  const vider = () => {
    resultat += couleurMorceau ? colorer(morceau, couleurMorceau, { gras: true }) : morceau;
    morceau = '';
  };

  caracteres.slice(0, largeur).forEach((caractere, colonne) => {
    const index = lettres.findIndex(([debut, fin]) => colonne >= debut && colonne < fin);
    let couleur = null;
    if (caractere !== ' ' && index !== -1) {
      couleur = estPlein(caractere) ? couleurs[index] : attenuer(couleurs[index], 0.55);
    }
    if (couleur !== couleurMorceau) {
      vider();
      couleurMorceau = couleur;
    }
    morceau += caractere;
  });
  vider();
  return resultat;
}

/**
 * Renvoie les lignes du titre colorées.
 * @param {string[]} couleurs  7 couleurs (celles des salles, dans l'ordre)
 * @returns {string[][]}       un tableau de lignes par mot
 */
export function titreEnGrand(couleurs) {
  return MOTS.map(({ lignes, lettres }) => {
    const largeur = Math.max(...lettres.map(([, fin]) => fin));
    return lignes.map((ligne) => colorerLigne(ligne, lettres, couleurs, largeur));
  });
}
