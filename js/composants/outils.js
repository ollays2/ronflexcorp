/* =============================================================================
   Outils DOM partagés par tous les composants.
   Le contenu du JSON est toujours inséré avec textContent (jamais innerHTML) :
   aucun risque d'injection, même si le contenu change.
   ============================================================================= */

/** Année du « présent » : tout ce qui est après est un souvenir du futur. */
export const ANNEE_PRESENT = 2026;

/** Préférence « réduire les animations » (suivie en direct). */
export const mouvementReduit = window.matchMedia('(prefers-reduced-motion: reduce)');

/** Raccourci pour querySelector. */
export const $ = (selecteur, racine = document) => racine.querySelector(selecteur);

/**
 * Crée un élément avec une classe et un texte optionnels.
 * @param {string} balise
 * @param {string} [classe]
 * @param {string} [texte]
 */
export function creer(balise, classe, texte) {
  const element = document.createElement(balise);
  if (classe) element.className = classe;
  if (texte !== undefined) element.textContent = texte;
  return element;
}

/** Crée un élément décoratif, ignoré par les lecteurs d'écran. */
export function creerDecoratif(balise, classe, texte) {
  const element = creer(balise, classe, texte);
  element.setAttribute('aria-hidden', 'true');
  return element;
}

/** Crée un élément SVG. */
export function creerSvg(balise, attributs = {}) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', balise);
  for (const [nom, valeur] of Object.entries(attributs)) element.setAttribute(nom, String(valeur));
  return element;
}

/**
 * Séparateur lu par les lecteurs d'écran seulement (« , »). Dans un conteneur
 * flex, deux éléments accolés seraient sinon lus collés (« 2012Espace »).
 */
export const separateur = () => creer('span', 'sr-only', ', ');

/** Une année est-elle dans le futur (après 2026) ? */
export const estFutur = (annee) => annee > ANNEE_PRESENT;

/** Accord simple : 1 souvenir, 2 souvenirs. */
export const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
