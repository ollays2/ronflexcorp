/* =============================================================================
   Plan holographique : vue de dessus des 7 salles, en SVG.

   Chaque salle est un bouton (role="button", tabindex="0") qui porte son nom :
   clic, Entrée ou Espace ouvrent la salle. Les flèches passent d'une salle à
   l'autre. La couleur de chaque salle vient de css/style.css ([data-salle]).

         ┌──── 1 ────┬──── 2 ────┬──── 3 ────┐
         │           │           │           │
         ├─── 7 ──┬──┴── HALL ───┴─┬─── 4 ───┤
         ├────── 6 ──────┬──────── 5 ────────┤
   ============================================================================= */

import { creerSvg } from './outils.js';

/** Emplacement de chaque salle (unités du viewBox 840 × 560). */
const DISPOSITION = {
  1: { x: 16, y: 16, l: 256, h: 160 },
  2: { x: 292, y: 16, l: 256, h: 160 },
  3: { x: 568, y: 16, l: 256, h: 160 },
  4: { x: 624, y: 200, l: 200, h: 160 },
  5: { x: 432, y: 384, l: 392, h: 160 },
  6: { x: 16, y: 384, l: 396, h: 160 },
  7: { x: 16, y: 200, l: 200, h: 160 },
};
const HALL = { x: 240, y: 200, l: 360, h: 160 };

/** Polygone à coins biseautés (haut-gauche et bas-droit). */
function biseau({ x, y, l, h }, b = 18) {
  return [
    [x + b, y], [x + l, y], [x + l, y + h - b], [x + l - b, y + h], [x, y + h], [x, y + b],
  ].map((p) => p.join(',')).join(' ');
}

/** Nom court affiché sur le plan (le nom complet est dans aria-label). */
const nomCourt = (nom) => nom.split(/[ ,]/)[0];

/**
 * @param {{ salles: object[], infos: (numero: number) => string, ouvrir: (numero: number) => void }} options
 *   infos(numero) : texte complémentaire (ex. « 2 souvenirs sur 3 »)
 * @returns {SVGSVGElement}
 */
export function creerPlan({ salles, infos, ouvrir }) {
  const svg = creerSvg('svg', {
    viewBox: '0 0 840 560',
    class: 'plan',
    role: 'group',
    'aria-label': 'Plan holographique du musée, vue de dessus',
  });

  // Couloirs et hall central (décor)
  const decor = creerSvg('g', { class: 'plan-decor', 'aria-hidden': 'true' });
  decor.append(
    creerSvg('polygon', { points: biseau(HALL, 24), class: 'plan-hall' }),
    ...[[420, 176, 420, 200], [144, 176, 300, 200], [696, 176, 540, 200], [216, 280, 240, 280],
      [600, 280, 624, 280], [330, 360, 214, 384], [510, 360, 628, 384]]
      .map(([x1, y1, x2, y2]) => creerSvg('line', { x1, y1, x2, y2, class: 'plan-couloir' })),
  );
  const texteHall = creerSvg('text', { x: 420, y: 274, class: 'plan-hall-texte', 'text-anchor': 'middle' });
  texteHall.textContent = 'HALL';
  const sousHall = creerSvg('text', { x: 420, y: 306, class: 'plan-hall-sous', 'text-anchor': 'middle' });
  sousHall.textContent = 'Tu es ici';
  decor.append(texteHall, sousHall);
  svg.append(decor);

  const boutons = [];
  for (const salle of salles) {
    const zone = DISPOSITION[salle.numero];
    if (!zone) continue;

    const bouton = creerSvg('g', {
      class: 'plan-salle',
      role: 'button',
      tabindex: 0,
      'data-salle': salle.numero,
      'aria-label': `Salle ${salle.numero} : ${salle.nom}. ${infos(salle.numero)}`,
    });
    bouton.append(
      creerSvg('polygon', { points: biseau({ x: zone.x - 6, y: zone.y - 6, l: zone.l + 12, h: zone.h + 12 }, 22), class: 'plan-focus' }),
      creerSvg('polygon', { points: biseau(zone), class: 'plan-contour' }),
    );
    const numero = creerSvg('text', { x: zone.x + 24, y: zone.y + 48, class: 'plan-numero' });
    numero.textContent = `Salle ${salle.numero}`;
    const nom = creerSvg('text', { x: zone.x + 24, y: zone.y + 96, class: 'plan-nom' });
    nom.textContent = nomCourt(salle.nom);
    const detail = creerSvg('text', { x: zone.x + 24, y: zone.y + 132, class: 'plan-detail' });
    detail.textContent = infos(salle.numero);
    // Textes visuels seulement, posés par-dessus le bouton (hors du bouton, et
    // transparents à la souris) : le nom complet est dans aria-label.
    const textes = creerSvg('g', { class: 'plan-textes', 'data-salle': salle.numero, 'aria-hidden': 'true' });
    textes.append(numero, nom, detail);

    bouton.addEventListener('click', () => ouvrir(salle.numero));
    bouton.addEventListener('keydown', (evenement) => {
      if (evenement.key === 'Enter' || evenement.key === ' ') {
        evenement.preventDefault();
        ouvrir(salle.numero);
      }
    });
    boutons.push(bouton);
    svg.append(bouton, textes);
  }

  // Flèches : passer d'une salle à l'autre (dans l'ordre des numéros)
  svg.addEventListener('keydown', (evenement) => {
    const index = boutons.indexOf(document.activeElement);
    if (index === -1) return;
    const pas = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[evenement.key];
    if (!pas) return;
    evenement.preventDefault();
    boutons[(index + pas + boutons.length) % boutons.length].focus();
  });

  return svg;
}
