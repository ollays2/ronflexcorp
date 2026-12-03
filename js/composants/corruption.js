/* =============================================================================
   Effet « le futur s'efface »

   Principe accessible :
     <p class="est-corrompu">
       <span class="sr-only">Le vrai texte</span>          ← lu par le lecteur d'écran
       <span class="corrompu" aria-hidden="true">L# v§a¤ t%x!e</span>  ← vu à l'écran
     </p>
   restaurer() décode le texte de gauche à droite puis remplace le tout par le
   vrai texte. Avec prefers-reduced-motion, c'est immédiat.
   Aucun clignotement : le brouillage est fixe (déterministe) ; pendant le
   décodage, chaque caractère change une seule fois.
   ============================================================================= */

import { creer, creerDecoratif, mouvementReduit } from './outils.js';

/** Caractères utilisés pour brouiller (tous présents dans les polices du site). */
const GLYPHES = '#%&@$*+=<>/\\|§¤¦?!~^';

/**
 * Brouille un texte en gardant sa longueur, ses espaces et sa ponctuation.
 * Déterministe (même texte → même bruit) : rien ne scintille au redessin.
 * @param {string} texte
 */
export function brouiller(texte) {
  let graine = 7;
  for (const caractere of texte) graine = (graine * 31 + caractere.codePointAt(0)) >>> 0;
  const aleatoire = () => {
    graine = (graine * 1664525 + 1013904223) >>> 0;
    return graine / 2 ** 32;
  };

  return Array.from(texte, (caractere) => {
    if (!/[\p{L}\p{N}]/u.test(caractere)) return caractere; // espaces, ponctuation
    if (aleatoire() < 0.2) return caractere; // quelques lettres survivent
    return GLYPHES[Math.floor(aleatoire() * GLYPHES.length)];
  }).join('');
}

/**
 * Crée un bloc « donnée corrompue » accessible.
 * @param {string} texteReel  le vrai texte
 * @param {string} [balise]   'span' (dans une ligne) ou 'p' (paragraphe)
 * @returns {HTMLElement}     à restaurer plus tard avec restaurer()
 */
export function creerTexteCorrompu(texteReel, balise = 'span') {
  const bloc = creer(balise, 'est-corrompu');
  bloc.dataset.vrai = texteReel;
  bloc.append(
    creer('span', 'sr-only', texteReel),
    creerDecoratif('span', 'corrompu', brouiller(texteReel)),
  );
  return bloc;
}

/**
 * Décode un bloc créé par creerTexteCorrompu() et le rend net.
 * @param {HTMLElement} bloc
 * @param {{ delai?: number }} [options]  attente avant le décodage (ms)
 */
export function restaurer(bloc, { delai = 0 } = {}) {
  const texteReel = bloc.dataset.vrai ?? '';
  const visuel = bloc.querySelector('.corrompu');

  const terminer = () => {
    bloc.replaceChildren(texteReel);
    bloc.classList.remove('est-corrompu');
    bloc.classList.add('est-restaure');
    delete bloc.dataset.vrai;
  };

  if (!visuel || mouvementReduit.matches) {
    terminer();
    return;
  }

  // Décodage progressif : les caractères déjà décodés restent fixes,
  // les autres gardent leur brouillage fixe.
  const reel = Array.from(texteReel);
  const bruit = Array.from(visuel.textContent);
  const duree = Math.min(1800, 500 + reel.length * 6);
  let debut = null;

  const etape = (instant) => {
    if (!bloc.isConnected) return; // le visiteur a déjà changé de page
    if (debut === null) debut = instant;
    const progression = Math.min(1, (instant - debut - delai) / duree);
    if (progression > 0) {
      const n = Math.floor(progression * reel.length);
      visuel.textContent = reel.slice(0, n).join('') + bruit.slice(n).join('');
    }
    if (progression < 1) requestAnimationFrame(etape);
    else terminer();
  };
  requestAnimationFrame(etape);
}

/**
 * Rend nette une image corrompue (transition CSS, coupée en mouvement réduit).
 * @param {HTMLElement} figure
 * @param {number} delai
 */
export function restaurerImage(figure, delai) {
  const attente = mouvementReduit.matches ? 0 : delai;
  window.setTimeout(() => figure.classList.remove('est-corrompu'), attente);
}

/** Date « corrompue » (inline) ou nette selon le cas. */
export function creerDate(annee, corrompue) {
  if (corrompue) {
    const date = creerTexteCorrompu(String(annee));
    date.classList.add('date');
    return date;
  }
  const date = creer('time', 'date', String(annee));
  date.dateTime = String(annee);
  return date;
}
