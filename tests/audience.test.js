/* =============================================================================
   Mesure d'audience (étape 4) : aucun traceur dans le navigateur, aucune
   donnée personnelle côté serveur, conservation de 25 mois au plus.
   ============================================================================= */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONSERVATION_MOIS, expiration, moisConserves, moisDe, vueValide } from '../lib/audience.js';
import { vueDepuis } from '../js/audience.js';
import hit from '../api/hit.js';
import stats from '../api/stats.js';

const lire = (fichier) => readFileSync(new URL(`../${fichier}`, import.meta.url), 'utf8');
const sansCommentaires = (code) => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test('js/audience.js : ni cookie, ni stockage, ni empreinte', () => {
  const code = sansCommentaires(lire('js/audience.js'));
  for (const interdit of ['document.cookie', 'localStorage', 'sessionStorage', 'indexedDB', 'screen.', 'navigator.userAgent', 'navigator.language', 'document.referrer', 'canvas']) {
    assert.ok(!code.includes(interdit), `js/audience.js utilise ${interdit}`);
  }
  // Une seule information envoyée : le nom de la vue
  assert.match(code, /JSON\.stringify\(\{ vue \}\)/);
});

test('api/hit.js et lib/audience.js : aucun en-tête lu (ni IP, ni User-Agent)', () => {
  for (const fichier of ['api/hit.js', 'lib/audience.js']) {
    const code = sansCommentaires(lire(fichier));
    for (const interdit of ['headers', 'x-forwarded-for', 'user-agent', 'remoteAddress', 'console.']) {
      assert.ok(!code.toLowerCase().includes(interdit.toLowerCase()), `${fichier} contient ${interdit}`);
    }
  }
});

test('nom de la vue d\'après l\'adresse', () => {
  assert.equal(vueDepuis('/', ''), 'accueil');
  assert.equal(vueDepuis('/', '#accueil'), 'accueil');
  assert.equal(vueDepuis('/', '#salle=3'), 'salle-3');
  assert.equal(vueDepuis('/', '#page=espace-2041'), 'espace-2041');
  assert.equal(vueDepuis('/index.html', '#plan'), 'plan');
  assert.equal(vueDepuis('/escape/', ''), 'escape');
  assert.equal(vueDepuis('/info-intox/index.html', ''), 'info-intox');
  assert.equal(vueDepuis('/stats.html', ''), 'stats');
});

test('seules des vues connues sont comptées (pas de texte libre)', async () => {
  assert.equal(await vueValide('salle-3'), true);
  assert.equal(await vueValide('espace-2041'), true);
  assert.equal(await vueValide('inconnue'), false);
  assert.equal(await vueValide('<script>'), false);
  assert.equal(await vueValide(42), false);
});

test('conservation : 25 mois au plus, effacement automatique', () => {
  assert.equal(CONSERVATION_MOIS, 25);
  assert.equal(moisDe(new Date('2026-12-03T10:00:00Z')), '2026-12');
  assert.equal(new Date(expiration('2026-12') * 1000).toISOString(), '2029-01-01T00:00:00.000Z');
  const mois = moisConserves(new Date('2026-12-03T10:00:00Z'));
  assert.equal(mois.length, 25);
  assert.equal(mois.at(-1), '2024-12');
});

function appeler(fonction, requete) {
  return new Promise((resoudre) => {
    const reponse = {
      statusCode: 200, entetes: {},
      setHeader(nom, valeur) { this.entetes[nom.toLowerCase()] = valeur; },
      end(contenu) { resoudre({ statut: this.statusCode, entetes: this.entetes, contenu }); },
    };
    fonction(requete, reponse);
  });
}

test('API sans Redis : /api/hit répond 204, /api/stats indique l\'indisponibilité', async () => {
  const sauvegarde = { ...process.env };
  for (const nom of Object.keys(process.env)) if (/KV_|REDIS|UPSTASH/.test(nom)) delete process.env[nom];
  try {
    const r = await appeler(hit, { method: 'POST', body: JSON.stringify({ vue: 'accueil' }) });
    assert.equal(r.statut, 204);
    assert.equal((await appeler(hit, { method: 'GET' })).statut, 405);
    const s = await appeler(stats, { method: 'GET' });
    assert.equal(JSON.parse(s.contenu).disponible, false);
    assert.equal(s.entetes['cache-control'], 'no-store');
  } finally {
    Object.assign(process.env, sauvegarde);
  }
});
