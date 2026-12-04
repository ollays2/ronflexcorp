/* =============================================================================
   Parcours chronologique obligatoire (js/composants/chronologie.js) :
   chaque salle commence par sa première année, chaque fiche ouvre la suivante.
   ============================================================================= */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { etatChronologique, prochaineFiche } from '../js/composants/chronologie.js';
import { PAS, empreinteReponse, marqueEnigme } from '../js/composants/enigmes.js';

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

/* --- Énigmes du parcours (data/enigmes.json) --------------------------- */

const ENIGMES = JSON.parse(readFileSync(join(RACINE, 'data/enigmes.json'), 'utf8'));
const enigmesDe = (salle) => new Map(ENIGMES.filter((e) => e.salle === salle).map((e) => [e.avant, e]));

test('une énigme garde le passage tous les 5 souvenirs, puis l\'ouvre une fois résolue', () => {
  const fiches = fichesDe(1);
  const enigmes = enigmesDe(1);
  const gardee = fiches[PAS];
  const enigme = enigmes.get(gardee.id);
  assert.ok(enigme, `${gardee.id} est gardée par une énigme`);
  const vues = new Set(fiches.slice(0, PAS).map((f) => f.id));
  let infos = etatChronologique(fiches, vues, enigmes).get(gardee.id);
  assert.equal(infos.ouverte, false);
  assert.equal(infos.enigme, enigme);
  assert.equal(prochaineFiche(fiches, vues, enigmes), gardee, 'la prochaine fiche mène à l\'énigme');
  vues.add(marqueEnigme(enigme.id));
  infos = etatChronologique(fiches, vues, enigmes).get(gardee.id);
  assert.equal(infos.ouverte, true);
});

test('les énigmes sont sur des fiches que le visiteur vient de lire, sans réponse en clair', async () => {
  const brut = readFileSync(join(RACINE, 'data/enigmes.json'), 'utf8');
  assert.ok(ENIGMES.length >= 7 * 3, `${ENIGMES.length} énigmes`);
  for (const enigme of ENIGMES) {
    const fiches = fichesDe(enigme.salle);
    const index = fiches.findIndex((f) => f.id === enigme.avant);
    assert.ok(index > 0 && index % PAS === 0, `${enigme.id} : position ${index}`);
    const lues = fiches.slice(index - PAS, index).map((f) => f.id);
    assert.ok(lues.includes(enigme.source), `${enigme.id} : la source ${enigme.source} vient d'être lue`);
    assert.match(enigme.phrase, /_{6,}/);
    assert.match(enigme.empreinte, /^[0-9a-f]{64}$/);
    assert.equal(Object.hasOwn(enigme, 'reponse'), false);
    // La phrase de la fiche, trou rempli, redonne l'empreinte (énigme soluble)
    const source = PAGES.find((p) => p.id === enigme.source);
    const [avant, apres] = enigme.phrase.split(/_{6,}/);
    const debut = source.texte.indexOf(avant);
    assert.ok(debut >= 0, `${enigme.id} : phrase trouvée dans la fiche`);
    const reste = source.texte.slice(debut + avant.length);
    const mot = reste.slice(0, reste.indexOf(apres === '' ? reste.slice(enigme.lettres) : apres));
    assert.equal(mot.length, enigme.lettres, `${enigme.id} : longueur du mot`);
    assert.equal(await empreinteReponse(enigme.id, mot), enigme.empreinte, `${enigme.id} : empreinte`);
    assert.equal(await empreinteReponse(enigme.id, ` ${mot.toUpperCase()} `), enigme.empreinte, 'casse et espaces ignorés');
    assert.ok(!brut.includes(`"${mot}"`), `${enigme.id} : réponse absente du fichier`);
  }
});

test('data/enigmes.json est à jour avec data/pages.json (npm run enigmes)', () => {
  const avant = readFileSync(join(RACINE, 'data/enigmes.json'), 'utf8');
  execFileSync(process.execPath, [join(RACINE, 'scripts/generer-enigmes.js')], { stdio: 'ignore' });
  const apres = readFileSync(join(RACINE, 'data/enigmes.json'), 'utf8');
  assert.equal(apres, avant, 'relancer npm run enigmes et commiter data/enigmes.json');
});
