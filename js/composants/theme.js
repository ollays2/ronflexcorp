/* =============================================================================
   Thème clair / sombre.
   - Par défaut : suit prefers-color-scheme du système.
   - Le bouton du bandeau force l'autre thème ; le choix est gardé en
     sessionStorage (onglet courant seulement, aucun identifiant).
   - Les couleurs des deux thèmes sont dans css/style.css (section 2) :
     contrastes recalculés, tous ≥ 4,5:1.
   ============================================================================= */

import { $ } from './outils.js';

const CLE = 'musee-theme';
const systemeClair = window.matchMedia('(prefers-color-scheme: light)');

/** Couleur de la barre du navigateur mobile pour chaque thème. */
const COULEUR_BARRE = { sombre: '#0b0f1a', clair: '#eef2f8' };

function themeChoisi() {
  try {
    const valeur = window.sessionStorage.getItem(CLE);
    if (valeur === 'clair' || valeur === 'sombre') return valeur;
  } catch {
    // stockage interdit : on suit le système
  }
  return null;
}

function appliquer(theme) {
  document.documentElement.dataset.theme = theme;
  $('meta[name="theme-color"]')?.setAttribute('content', COULEUR_BARRE[theme]);
  const bouton = $('#bouton-theme');
  if (bouton) {
    // Bouton bascule : « Thème clair » enfoncé = thème clair actif
    bouton.setAttribute('aria-pressed', String(theme === 'clair'));
  }
}

const themeCourant = () => themeChoisi() ?? (systemeClair.matches ? 'clair' : 'sombre');

/** Branche le bouton et applique le thème de départ. */
export function initialiserTheme() {
  appliquer(themeCourant());

  $('#bouton-theme')?.addEventListener('click', () => {
    const suivant = document.documentElement.dataset.theme === 'clair' ? 'sombre' : 'clair';
    try {
      window.sessionStorage.setItem(CLE, suivant);
    } catch {
      // le choix ne sera pas gardé au rechargement, tant pis
    }
    appliquer(suivant);
  });

  // Le système change de thème (ex. passage en mode nuit) : on suit,
  // sauf si le visiteur a choisi lui-même.
  systemeClair.addEventListener('change', () => {
    if (!themeChoisi()) appliquer(themeCourant());
  });
}
