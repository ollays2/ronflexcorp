/* =============================================================================
   Dossiers thématiques des salles, côté serveur (version terminal).
   -----------------------------------------------------------------------------
   Repris de la pull request « curl » (application Flask services/musee.py),
   portée en Node pour tourner dans la même fonction Vercel que le terminal.
   Source : docs/themes-musee.json (notions, frise 2006–2026, situation fin
   2026, jalons 2026–2046, idées de scénographie, collection insolite).
   Aucun contenu recopié ici : tout est lu dans ce fichier.
   ============================================================================= */

import { readFile } from 'node:fs/promises';

// Embarqué avec la fonction par vercel.json (includeFiles)
const FICHIER_DOSSIERS = new URL('../docs/themes-musee.json', import.meta.url);

/** Sections d'un dossier, dans l'ordre d'affichage (clé = morceau d'adresse). */
export const SECTIONS = {
  notions: 'Notions',
  frise: 'Frise 2006–2026',
  situation: 'Situation fin 2026',
  jalons: 'Jalons 2026–2046',
  scenographie: 'Idées de scénographie',
};

let dossiersEnCache = null;

/** Charge docs/themes-musee.json (gardé en mémoire tant que la fonction est chaude). */
export function chargerDossiers() {
  if (!dossiersEnCache) {
    dossiersEnCache = readFile(FICHIER_DOSSIERS, 'utf8')
      .then(JSON.parse)
      .catch((erreur) => {
        dossiersEnCache = null;
        throw erreur;
      });
  }
  return dossiersEnCache;
}

/** Le dossier d'une salle du musée (même numéro que data/salles.json). */
export const dossierDeSalle = (dossiers, numero) => dossiers.salles.find((s) => s.numero === numero);

/**
 * Clé de tri d'un jalon : sa première année ; « 2026–2046 » et les jalons
 * sans date vont à la fin (même règle que la pull request).
 */
export function ordreJalon(jalon) {
  const annee = String(jalon.date).match(/20\d\d/);
  if (!annee || jalon.date === '2026–2046') return 9999;
  return Number(annee[0]);
}
