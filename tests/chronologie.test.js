/* =============================================================================
   Parcours chronologique obligatoire (js/composants/chronologie.js) :
   chaque salle commence par sa première année, chaque fiche ouvre la suivante.
   ============================================================================= */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { etatChronologique, prochaineFiche } from '../js/composants/chronologie.js';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGES = JSON.parse(readFileSync(join(RACINE, 'data/pages.json'), 'utf8'));
const fichesDe = (salle) => PAGES
  .filter((page) => page.salle === salle && page.type === 'fiche')
  .sort((a, b) => a.annee - b.annee);

test('au départ, seule la première fiche de chaque salle est ouverte', () => {
  for (let salle = 1; salle <= 7; salle += 1) {
    const fiches = fichesDe(salle);
    const etats = etatChronologique(fiches, new Set());
    const ouvertes = fiches.filter((fiche) => etats.get(fiche.id).ouverte);
    assert.deepEqual(ouvertes.map((f) => f.id), [fiches[0].id], `salle ${salle}`);
    assert.ok(fiches[0].annee <= 2007, `salle ${salle} : la frise commence en ${fiches[0].annee}`);
    assert.equal(prochaineFiche(fiches, new Set()), fiches[0]);
  }
});

test('restaurer une fiche ouvre la suivante, et seulement elle', () => {
  const fiches = fichesDe(6);
  const vues = new Set([fiches[0].id, fiches[1].id]);
  const etats = etatChronologique(fiches, vues);
  assert.equal(etats.get(fiches[2].id).ouverte, true);
  assert.equal(etats.get(fiches[3].id).ouverte, false);
  assert.equal(etats.get(fiches[3].id).cle, fiches[2]);
  assert.equal(prochaineFiche(fiches, vues), fiches[2]);
});

test('les souvenirs rendus par le Cyber Escape restent ouverts et ouvrent la fiche suivante', () => {
  const fiches = fichesDe(5);
  const index = fiches.findIndex((fiche) => fiche.id === 'it-2029');
  assert.ok(index > 0, 'it-2029 existe dans la salle IT');
  const vues = new Set(['it-2027', 'it-2026-robots', 'it-2029']);
  const etats = etatChronologique(fiches, vues);
  assert.equal(etats.get('it-2029').ouverte, true);
  assert.equal(etats.get(fiches[index + 1].id).ouverte, true);
  assert.equal(prochaineFiche(fiches, vues), fiches[0], 'la frise reprend quand même en 2006');
});

test('chaque « Année suivante » mène à la fiche que le verrou ouvre', () => {
  for (let salle = 1; salle <= 7; salle += 1) {
    const fiches = fichesDe(salle);
    fiches.slice(0, -1).forEach((fiche, index) => {
      const suivante = fiche.choix.find((choix) => /suivante/i.test(choix.label));
      assert.equal(suivante?.vers, fiches[index + 1].id, `${fiche.id} → ${fiches[index + 1].id}`);
    });
  }
});

test('une salle entièrement restaurée n\'a plus de prochaine fiche', () => {
  const fiches = fichesDe(1);
  assert.equal(prochaineFiche(fiches, new Set(fiches.map((f) => f.id))), null);
});
