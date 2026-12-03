/* =============================================================================
   Validation de data/pages.json (membre 3, contenu).
   Lancer : npm run valider   (code de sortie 1 s'il y a une erreur)

   Vérifie : ids uniques, chaque « vers » mène à une page existante, aucune
   page inaccessible depuis l'accueil, les 3 fins atteignables, une source
   pour chaque page « verifie », textes de 600 caractères au plus.
   Liste enfin les « À VÉRIFIER » à compléter.

   Le moteur web (js/app.js) ajoute à chaque page un choix « Terminer la
   visite » vers #fin : le parcours en tient compte. On n'écrit donc pas de
   « vers »: "fin" dans les données (tests/terminal.test.js le refuse).
   ============================================================================= */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const pages = JSON.parse(readFileSync(join(RACINE, 'data/pages.json'), 'utf8'));

const ACCUEIL = 'le-retour'; // page « Le retour » : point d'entrée du musée
const TEXTE_MAX = 600; // une page tient dans un écran de terminal de 80 colonnes
const STATUTS = ['verifie', 'annonce', 'a-verifier'];
const ANNEE_ACTUELLE = 2026;

const erreurs = [];
const erreur = (id, message) => erreurs.push(`${id} : ${message}`);

// --- 1. Ids uniques ---------------------------------------------------------
const parId = new Map();
for (const page of pages) {
  if (!page.id) erreur('(sans id)', 'id manquant');
  else if (parId.has(page.id)) erreur(page.id, 'id en double');
  else parId.set(page.id, page);
}

const fins = pages.filter((p) => typeof p.fin === 'number');

/** Pages réelles derrière un « vers » (les mots réservés du moteur web compris). */
function cibles(vers) {
  if (vers === 'accueil') return [ACCUEIL];
  if (vers === 'fin') return fins.map((p) => p.id); // la fin dépend de la jauge
  if (vers === 'plan') return [ACCUEIL]; // le plan mène aux mêmes salles que l'accueil
  return parId.has(vers) ? [vers] : [];
}

// --- 2. Champs de chaque page ----------------------------------------------
for (const page of pages) {
  const id = page.id ?? '(sans id)';
  if (typeof page.texte !== 'string' || !page.texte.trim()) erreur(id, 'texte vide');
  else if ([...page.texte].length > TEXTE_MAX) erreur(id, `texte de ${[...page.texte].length} caractères (max ${TEXTE_MAX})`);

  if (!Array.isArray(page.choix) || page.choix.length === 0) erreur(id, 'aucun choix (impasse)');
  for (const choix of page.choix ?? []) {
    if (!choix.label) erreur(id, 'choix sans label');
    if (cibles(choix.vers).length === 0) erreur(id, `« vers » inconnu : ${choix.vers}`);
  }

  if (!('image' in page)) erreur(id, 'champ image absent (mettre null s’il n’y a pas d’image)');
  else if (page.image !== null && !page.image?.alt?.trim()) erreur(id, 'image sans texte alternatif (alt)');

  if (typeof page.fin === 'number') continue; // pages de fin : ni statut ni source

  if (page.statut && !STATUTS.includes(page.statut)) erreur(id, `statut inconnu : ${page.statut}`);
  // Sans "statut", le site déduit le badge de l'année (js/composants/fiche.js)
  const statut = page.statut ?? (page.annee > ANNEE_ACTUELLE ? 'annonce' : 'verifie');
  const source = typeof page.source === 'string' ? page.source : page.source?.texte;
  if (statut === 'verifie' && !source?.trim()) erreur(id, 'page « verifie » sans source');
  if (statut === 'verifie' && page.annee > ANNEE_ACTUELLE) erreur(id, `« verifie » mais datée de ${page.annee}`);
  if (page.type === 'fiche' && page.annee > ANNEE_ACTUELLE && page.statut !== 'annonce') {
    erreur(id, `fiche de ${page.annee} : statut « annonce » attendu`);
  }
}

// --- 3. Aucune page inaccessible (parcours depuis l'accueil) ---------------
if (!parId.has(ACCUEIL)) erreur(ACCUEIL, 'page d’accueil absente');
const vues = new Set([ACCUEIL]);
const file = [ACCUEIL];
while (file.length) {
  const page = parId.get(file.shift());
  // choix automatique « Terminer la visite » (#fin) sur toute page hors fin
  const tousLesChoix = [...(page?.choix ?? []), ...(typeof page?.fin === 'number' ? [] : [{ vers: 'fin' }])];
  for (const choix of tousLesChoix) {
    for (const cible of cibles(choix.vers)) {
      if (!vues.has(cible)) { vues.add(cible); file.push(cible); }
    }
  }
}
for (const page of pages) if (page.id && !vues.has(page.id)) erreur(page.id, 'page inaccessible depuis l’accueil');

// --- 4. Les 3 fins -----------------------------------------------------------
const seuils = fins.map((p) => p.fin);
if (fins.length !== 3) erreur('fins', `${fins.length} page(s) de fin au lieu de 3`);
if (new Set(seuils).size !== seuils.length) erreur('fins', `seuils en double : ${seuils.join(', ')}`);
if (!seuils.includes(0)) erreur('fins', 'aucune fin au seuil 0 (visite sans aucune page vue)');
for (const fin of fins) if (!vues.has(fin.id)) erreur(fin.id, 'fin inatteignable');

// --- Bilan -------------------------------------------------------------------
const aVerifier = pages.flatMap((p) => {
  const source = typeof p.source === 'string' ? p.source : p.source?.texte ?? '';
  return /À VÉRIFIER/.test(p.texte + source) ? [p.id] : [];
});

console.log(`${pages.length} pages, ${fins.length} fins (seuils ${seuils.join(' / ')} %), ${vues.size} atteignables.`);
if (aVerifier.length) console.log(`À VÉRIFIER (${aVerifier.length}) : ${aVerifier.join(', ')}`);
if (erreurs.length) {
  console.error(`\n${erreurs.length} erreur(s) :\n- ${erreurs.join('\n- ')}`);
  process.exit(1);
}
console.log('OK : data/pages.json est valide.');
