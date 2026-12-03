/* =============================================================================
   Cyber Escape (défi 3) : normalisation, empreintes HMAC, limite d'essais,
   API /api/escape/verifier et route cachée /reserve.
   Les tests utilisent un secret et une réponse de test : les vraies réponses
   ne sont écrites nulle part dans le dépôt.
   ============================================================================= */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ENIGMES, chargerEmpreintes, creerLimiteur, empreinte, normaliser, verifierReponse,
} from '../lib/escape/verifier.js';
import reserve from '../api/escape/reserve.js';

const SECRET = 'secret-de-test-0123456789';
const EMPREINTES = { 1: [empreinte(SECRET, 1, 'reponsetest')], 2: [], 3: [] };

test('normalisation : minuscules, sans accents, sans espaces ni ponctuation', () => {
  assert.equal(normaliser('  Réponse Test '), 'reponsetest');
  assert.equal(normaliser("L'Été-2026 !"), 'lete2026');
  assert.equal(normaliser(undefined), '');
});

test('vérification : juste, faux, invalide, indisponible', () => {
  const verifier = (enigme, reponse, secret = SECRET) => verifierReponse({ enigme, reponse, secret, empreintes: EMPREINTES }).statut;
  assert.equal(verifier(1, 'Réponse test'), 'juste');
  assert.equal(verifier('1', 'REPONSE-TEST'), 'juste');
  assert.equal(verifier(1, 'autre chose'), 'faux');
  assert.equal(verifier(2, 'reponse test'), 'faux', 'la réponse d\'une énigme ne marche pas pour une autre');
  assert.equal(verifier(4, 'x'), 'invalide');
  assert.equal(verifier(1, ''), 'invalide');
  assert.equal(verifier(1, 'x'.repeat(101)), 'invalide');
  assert.equal(verifier(1, 'reponse test', ''), 'indisponible');
  assert.equal(verifier(1, 'reponse test', 'mauvais-secret-0123'), 'faux');
});

test('empreintes.json : une liste d\'empreintes SHA-256 par énigme, rien en clair', () => {
  const empreintes = chargerEmpreintes();
  for (const numero of Object.keys(ENIGMES)) {
    assert.ok(Array.isArray(empreintes[numero]) && empreintes[numero].length > 0, `énigme ${numero}`);
    for (const valeur of empreintes[numero]) assert.match(valeur, /^[0-9a-f]{64}$/);
  }
});

test('le navigateur ne reçoit aucune empreinte ni secret', () => {
  const code = readFileSync(new URL('../escape/escape.js', import.meta.url), 'utf8')
    + readFileSync(new URL('../escape/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(code, /[0-9a-f]{64}/);
  assert.doesNotMatch(code, /ESCAPE_SECRET|createHmac/);
});

test('limite d\'essais : bloque au-delà du maximum, puis se libère', () => {
  let t = 0;
  const limiteur = creerLimiteur({ max: 3, fenetre: 10_000, maintenant: () => t });
  assert.deepEqual([limiteur.essayer(), limiteur.essayer(), limiteur.essayer()], [0, 0, 0]);
  assert.equal(limiteur.essayer(), 10);
  t = 10_000;
  assert.equal(limiteur.essayer(), 0);
});

test('/reserve : l\'indice est dans l\'en-tête X-Gardien (base64)', () => {
  const entetes = {};
  let corps = '';
  reserve({ method: 'GET' }, {
    setHeader: (cle, valeur) => { entetes[cle.toLowerCase()] = valeur; },
    end: (texte) => { corps = texte ?? ''; },
  });
  assert.match(entetes['x-gardien'], /^base64:[A-Za-z0-9+/=]+$/);
  const indice = Buffer.from(entetes['x-gardien'].slice(7), 'base64').toString('utf8');
  assert.match(indice, /Mot de passe de la reserve/);
  assert.doesNotMatch(corps, /Mot de passe/, 'l\'indice n\'est pas dans la page');
});
