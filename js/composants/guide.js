/* =============================================================================
   Canal du guide : panneau holographique fixé en bas de l'écran.

   dire(texte) écrit le message du Voyageur caractère par caractère.
   - Le texte complet est annoncé d'un coup aux lecteurs d'écran (zone
     aria-live), le texte qui s'écrit est aria-hidden.
   - Entrée, Échap ou le bouton « Passer » affichent tout le texte d'un coup.
   - Avec prefers-reduced-motion : texte affiché instantanément.
   - Aucun curseur clignotant (règle : pas de clignotement).
   ============================================================================= */

import { $, mouvementReduit } from './outils.js';

/** Vitesse d'écriture : 1 caractère toutes les 22 ms (≈ 45 caractères/s). */
const INTERVALLE_MS = 22;

let minuteur = null;
let texteComplet = '';

/**
 * Le message contient deux couches superposées : le texte complet invisible
 * (il réserve la hauteur, rien ne saute pendant l'écriture) et le texte écrit.
 */
function couches(message) {
  let ecrit = message.querySelector('.guide-ecrit');
  if (!ecrit) {
    message.replaceChildren(document.createElement('span'), document.createElement('span'));
    message.firstChild.className = 'guide-fantome';
    ecrit = message.lastChild;
    ecrit.className = 'guide-ecrit';
  }
  return { fantome: message.querySelector('.guide-fantome'), ecrit };
}

const elements = () => ({
  canal: $('#guide'),
  message: $('#guide-message'),
  annonce: $('#guide-annonce'),
  passer: $('#guide-passer'),
  replier: $('#guide-replier'),
});

/** Le guide est-il en train d'écrire ? */
export const ecritEnCours = () => minuteur !== null;

/** Affiche tout le texte immédiatement. */
export function passer() {
  const { message, passer: bouton } = elements();
  if (minuteur !== null) window.clearInterval(minuteur);
  minuteur = null;
  couches(message).ecrit.textContent = texteComplet;
  message.classList.remove('est-en-cours');
  bouton.hidden = true;
}

/**
 * Fait parler le guide.
 * @param {string} texte
 */
export function dire(texte) {
  const { message, annonce, passer: bouton } = elements();
  if (minuteur !== null) window.clearInterval(minuteur);
  minuteur = null;
  texteComplet = texte;

  // Lecteurs d'écran : le texte entier, une seule fois
  annonce.textContent = texte;

  couches(message).fantome.textContent = texte;
  if (mouvementReduit.matches) {
    passer();
    return;
  }

  const caracteres = Array.from(texte);
  let n = 0;
  const { fantome, ecrit } = couches(message);
  fantome.textContent = texte;
  ecrit.textContent = '';
  message.classList.add('est-en-cours');
  bouton.hidden = false;
  minuteur = window.setInterval(() => {
    n += 1;
    ecrit.textContent = caracteres.slice(0, n).join('');
    if (n >= caracteres.length) passer();
  }, INTERVALLE_MS);
}

/** Tient à jour la hauteur du canal (le contenu de la page s'arrête au-dessus). */
function suivreHauteur(canal) {
  const maj = () => {
    document.documentElement.style.setProperty('--hauteur-guide', `${Math.ceil(canal.getBoundingClientRect().height)}px`);
  };
  new ResizeObserver(maj).observe(canal);
  maj();
}

/** Branche les boutons et les touches du guide. */
export function initialiserGuide() {
  const { canal, passer: bouton, replier } = elements();
  bouton.hidden = true;
  bouton.addEventListener('click', () => {
    passer();
    // Le bouton disparaît : on rend le focus au titre de la vue
    $('#page-titre')?.focus();
  });

  // Réduire / déplier le canal (utile sur petit écran)
  replier.addEventListener('click', () => {
    const replie = canal.classList.toggle('est-replie');
    replier.setAttribute('aria-expanded', String(!replie));
    replier.textContent = replie ? 'Déplier' : 'Réduire';
  });

  // Entrée ou Échap pendant l'écriture : tout afficher. Si le focus est sur un
  // lien ou un bouton, Entrée garde aussi son action normale.
  document.addEventListener('keydown', (evenement) => {
    if (!ecritEnCours()) return;
    if (evenement.key === 'Enter' || evenement.key === 'Escape') passer();
  });

  suivreHauteur(canal);
}
