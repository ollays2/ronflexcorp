/* =============================================================================
   Jauge de mémoire (bandeau, en haut de l'écran).

   - Les 10 segments magenta montent avec les pages ouvertes par le visiteur
     (sa mémoire personnelle, en pourcentage des souvenirs du musée).
   - À côté, le compteur de la mémoire collective, lu sur GET /api/souvenirs
     (souvenirs restaurés par tous les visiteurs, web et terminal).
     Réponse : { disponible, total, niveau, progression, pourcentage, pages }
     ou { disponible: false, message } si Redis est indisponible.
   ============================================================================= */

import { $, pluriel } from './outils.js';

const SEGMENTS = 10;

/** Dernier état connu de la mémoire collective (null = hors ligne). */
let collective = null;

/**
 * Met à jour la jauge personnelle.
 * @param {number} restaures  pages ouvertes
 * @param {number} total      pages du musée (hors fins)
 * @returns {number} le pourcentage
 */
export function majJauge(restaures, total) {
  const pourcentage = total === 0 ? 0 : Math.round((restaures / total) * 100);
  const pleins = Math.round((pourcentage / 100) * SEGMENTS);

  const jauge = $('#jauge');
  jauge.setAttribute('aria-valuenow', String(pourcentage));
  jauge.setAttribute(
    'aria-valuetext',
    restaures === 0
      ? 'Aucun souvenir restauré pour l\'instant'
      : `${pourcentage} %, ${pluriel(restaures, 'souvenir')} restauré${restaures > 1 ? 's' : ''} sur ${total}`,
  );
  jauge.querySelectorAll('.segment').forEach((segment, index) => {
    segment.classList.toggle('est-plein', index < pleins);
  });
  $('#jauge-valeur').textContent = `${pourcentage} %`;
  return pourcentage;
}

/** Affiche l'état de la mémoire collective à côté de la jauge. */
function afficherCollective() {
  const zone = $('#jauge-collective');
  if (!collective) {
    zone.textContent = 'Mémoire collective hors ligne';
    zone.classList.add('est-hors-ligne');
    return;
  }
  zone.classList.remove('est-hors-ligne');
  zone.textContent = `Mémoire collective : niveau ${collective.niveau} · ${pluriel(collective.total, 'souvenir')}`;
}

/**
 * Lit la mémoire collective (sans cache). En cas d'échec : « hors ligne »,
 * la jauge personnelle continue de marcher.
 * @returns {Promise<object|null>}
 */
export async function chargerCollective() {
  try {
    const reponse = await fetch('api/souvenirs', { cache: 'no-store', headers: { Accept: 'application/json' } });
    const donnees = reponse.ok ? await reponse.json() : null;
    collective = donnees && donnees.disponible ? donnees : null;
  } catch {
    collective = null;
  }
  afficherCollective();
  return collective;
}

/** Dernier état connu (null si hors ligne ou pas encore chargé). */
export const memoireCollective = () => collective;

/**
 * Restaure un souvenir pour tous : POST /souvenir (le même que la version
 * terminal), puis relit la mémoire collective.
 * @param {string} id
 * @returns {Promise<boolean>} true si la restauration est enregistrée
 */
export async function restaurerPourTous(id) {
  try {
    const reponse = await fetch('souvenir', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/plain' },
      body: JSON.stringify({ id }),
    });
    await chargerCollective();
    return reponse.ok;
  } catch {
    return false;
  }
}
