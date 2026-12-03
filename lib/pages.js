/* =============================================================================
   Accès aux archives du musée, côté serveur (fonctions Vercel, tests).
   -----------------------------------------------------------------------------
   Source unique de vérité : data/salles.json et data/pages.json, les mêmes
   fichiers que le site lit dans le navigateur. Aucun contenu n'est recopié ici.
   Le format d'une page est décrit dans le README et en tête de js/app.js.
   ============================================================================= */

import { readFile } from 'node:fs/promises';

/** Année du « présent » : tout ce qui est après est un souvenir du futur. */
export const ANNEE_PRESENT = 2026;

// Chemins relatifs à ce fichier : ils marchent en local comme sur Vercel
// (vercel.json embarque data/** avec la fonction).
const FICHIER_SALLES = new URL('../data/salles.json', import.meta.url);
const FICHIER_PAGES = new URL('../data/pages.json', import.meta.url);

/** Archives gardées en mémoire tant que la fonction reste « chaude ». */
let archivesEnCache = null;

async function lireJson(fichier) {
  return JSON.parse(await readFile(fichier, 'utf8'));
}

/**
 * Charge les salles et les pages.
 * @returns {Promise<{ salles: object[], pages: object[] }>}
 */
export function chargerArchives() {
  if (!archivesEnCache) {
    archivesEnCache = Promise.all([lireJson(FICHIER_SALLES), lireJson(FICHIER_PAGES)])
      .then(([salles, pages]) => ({ salles, pages }))
      .catch((erreur) => {
        archivesEnCache = null; // on réessaiera à la prochaine requête
        throw erreur;
      });
  }
  return archivesEnCache;
}

/** Une année est-elle dans le futur (après 2026) ? */
export const estFutur = (annee) => annee > ANNEE_PRESENT;

/** Pages d'une salle, de la plus ancienne à la plus récente. */
export function pagesDeSalle(archives, numero) {
  return archives.pages
    .filter((page) => page.salle === numero && page.type !== 'salle') // la page d'entrée n'est pas une archive
    .sort((a, b) => a.annee - b.annee);
}

/** Page par identifiant (ou undefined). */
export function pageParId(archives, id) {
  return archives.pages.find((page) => page.id === id);
}
