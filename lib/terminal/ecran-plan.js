/* =============================================================================
   Écran /plan : le plan ASCII du musée. Le hall au centre, les salles 1 à 4
   au nord, 5 à 7 au sud, chacune dans sa couleur.
   ============================================================================= */

import { pagesDeSalle } from '../pages.js';
import { attenuer, colorer, RESET } from './ansi.js';
import { cadre, largeurUtile } from './cadre.js';
import { commandeCurl, cyan, doux, neutre, pied, slugSalle, texte } from './commun.js';
import { completer, envelopper } from './largeur.js';
import { tableau } from './tableau.js';

const LARGEUR_SALLE = 17; // largeur d'une salle sur le plan (bordures comprises)
const ECART = 2;

/** Dessine une salle (hauteur fixe pour aligner la rangée). */
function boiteSalle(archives, salle, hauteurNom) {
  const nombre = pagesDeSalle(archives, salle.numero).length;
  const nom = envelopper(salle.nom, LARGEUR_SALLE - 4);
  while (nom.length < hauteurNom) nom.push('');
  return cadre([
    colorer(`SALLE ${salle.numero}`, salle.couleur, { gras: true }),
    ...nom.map((l) => colorer(l, texte)),
    nombre ? colorer(`${nombre} souvenir${nombre > 1 ? 's' : ''}`, doux) : colorer('░▒ fermée', attenuer(doux, 0.7)),
  ], { largeur: LARGEUR_SALLE, style: 'simple', marge: 1, couleur: salle.couleur });
}

/** Une rangée de salles, décalée de `retrait` colonnes. */
function rangee(archives, salles, retrait) {
  const hauteurNom = Math.max(...salles.map((s) => envelopper(s.nom, LARGEUR_SALLE - 4).length));
  const boites = salles.map((s) => boiteSalle(archives, s, hauteurNom));
  return boites[0].map((_, n) => ' '.repeat(retrait) + boites.map((b) => b[n]).join(' '.repeat(ECART)));
}

/** Ligne de couloirs « │ » sous (ou sur) le centre de chaque salle. */
function couloirs(nombre, retrait, largeur) {
  const colonnes = Array.from({ length: nombre }, (_, i) => retrait + i * (LARGEUR_SALLE + ECART) + Math.floor(LARGEUR_SALLE / 2));
  const ligne = Array.from({ length: largeur }, (_, c) => (colonnes.includes(c) ? '┃' : ' ')).join('');
  return colorer(ligne.replace(/\s+$/, ''), neutre);
}

export function ecranPlan(archives) {
  const utile = largeurUtile();
  const nord = archives.salles.slice(0, 4);
  const sud = archives.salles.slice(4);
  const largeurRangee = (n) => n * LARGEUR_SALLE + (n - 1) * ECART;
  const retraitNord = Math.floor((utile - largeurRangee(nord.length)) / 2);
  const retraitSud = Math.floor((utile - largeurRangee(sud.length)) / 2);

  const hall = cadre([
    completer(colorer('H A L L   ·   L E   R E T O U R', texte, { gras: true }), utile - 6, 'centre'),
    completer(colorer('le voyageur de 2046 t’accueille ici', doux), utile - 6, 'centre'),
  ], { largeur: utile, couleur: cyan, marge: 2 });

  const plan = [
    completer(colorer('N', doux, { gras: true }), utile, 'centre'),
    ...rangee(archives, nord, retraitNord),
    couloirs(nord.length, retraitNord, utile),
    ...hall,
    couloirs(sud.length, retraitSud, utile),
    ...rangee(archives, sud, retraitSud),
    completer(colorer('▲ entrée', cyan, { gras: true }), utile, 'centre'),
  ];

  const lignes = ['', ...cadre(plan, { couleur: neutre, titre: 'PLAN DU MUSÉE', couleurTitre: cyan })];

  // Légende : comment entrer dans chaque salle
  lignes.push('', ...tableau({
    colonnes: [
      { titre: 'N°', largeur: 2, alignement: 'droite' },
      { titre: 'Salle', largeur: 28 },
      { titre: 'Commande', largeur: 38 },
    ],
    lignes: archives.salles.map((s) => [
      { texte: String(s.numero), couleur: s.couleur, gras: true },
      { texte: s.nom, couleur: s.couleur },
      { texte: `curl -sL …/${slugSalle(s)}`, couleur: cyan },
    ]),
  }));
  lignes.push(`  ${colorer('… = https://ronflexcorp.cesilarochelle.fr', doux)}`, '', ...pied(), '');
  return `${lignes.join('\n')}${RESET}\n`;
}

export { commandeCurl };
