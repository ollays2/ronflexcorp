/* =============================================================================
   Tests de la version terminal (défi 2) : npm test
   ============================================================================= */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slugSalle, routePage } from '../lib/terminal/commun.js';
import terminal, { TYPE_TEXTE } from '../api/terminal.js';
import { chargerArchives } from '../lib/pages.js';
import { sansAnsi } from '../lib/terminal/ansi.js';
import { cadre } from '../lib/terminal/cadre.js';
import { envelopper, largeurVisible, LARGEUR_MAX } from '../lib/terminal/largeur.js';
import { destination } from '../scripts/routage-vercel.js';
import { creerServeur } from '../scripts/serveur-dev.js';

// Ces tests n'utilisent pas Redis : on s'assure qu'aucune configuration ne traîne
delete process.env.KV_REST_API_URL;
delete process.env.UPSTASH_REDIS_REST_URL;

/** Appelle la fonction comme Vercel, avec une fausse réponse. */
async function appelerTerminal(entetes = { 'user-agent': 'curl/8.5.0', accept: '*/*' }) {
  const reponse = {
    statusCode: 0, entetes: {}, corps: '',
    setHeader(cle, valeur) { this.entetes[cle.toLowerCase()] = valeur; },
    end(corps = '') { this.corps += corps; },
  };
  await terminal({ method: 'GET', url: '/', headers: entetes }, reponse);
  return reponse;
}

const UA_CHROME = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const ACCEPT_NAVIGATEUR = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';

test('accueil terminal : Content-Type text/plain; charset=utf-8 et statut 200', async () => {
  const reponse = await appelerTerminal();
  assert.equal(reponse.statusCode, 200);
  assert.equal(reponse.entetes['content-type'], 'text/plain; charset=utf-8');
  assert.equal(TYPE_TEXTE, 'text/plain; charset=utf-8');
});

test('accueil terminal : aucun « < » (donc aucune balise HTML)', async () => {
  const { corps } = await appelerTerminal();
  assert.ok(!/<[a-zA-Z!/?]/.test(corps), 'balise HTML détectée');
  assert.ok(!corps.includes('<'), 'caractère « < » présent');
});

test('accueil terminal : aucune ligne ne dépasse 80 colonnes visibles', async () => {
  const { corps } = await appelerTerminal();
  corps.split('\n').forEach((ligne, i) => {
    assert.ok(largeurVisible(ligne) <= LARGEUR_MAX, `ligne ${i + 1} : ${largeurVisible(ligne)} colonnes`);
  });
});

test('accueil terminal : contenu issu des données (7 salles, commandes, couleurs)', async () => {
  const { corps } = await appelerTerminal();
  const texte = sansAnsi(corps);
  const { salles, pages } = await chargerArchives();
  for (const salle of salles) assert.ok(texte.includes(salle.nom), `salle absente : ${salle.nom}`);
  assert.ok(texte.includes(routePage({ salles, pages }, pages[0])));
  // Présentation de la PR #15 : chaque salle mène à son dossier et à sa visite
  assert.ok(texte.includes('Choisissez une salle'));
  for (const salle of salles) {
    assert.ok(texte.includes(`[${salle.numero}] ${salle.nom}`), `salle ${salle.numero} numérotée`);
    assert.ok(texte.includes(`.fr/${slugSalle(salle)}/dossier`) && texte.includes(`.fr/${slugSalle(salle)}\n`), `commandes de la salle ${salle.numero}`);
  }
  assert.ok(texte.includes('/plan') && texte.includes('/souvenir') && texte.includes('/aide'), 'autres commandes');
  assert.ok(texte.includes('curl -sL https://ronflexcorp.cesilarochelle.fr/'));
  assert.ok(/[╔═╗║╚╝]/.test(texte), 'cadres en caractères de boîte');
  assert.ok(corps.includes('\x1b[38;2;102;217;232m'), 'cyan de la DA');
  assert.ok(corps.includes('\x1b[38;2;240;101;149m'), 'magenta de la DA');
  assert.ok(corps.endsWith('\x1b[0m\n'), 'les couleurs sont réinitialisées à la fin');
  assert.ok(Buffer.from(corps, 'utf8').toString('utf8') === corps, 'UTF-8 valide');
});

test('vercel.json : les terminaux vont vers /api/terminal', () => {
  for (const ua of ['curl/8.5.0', 'Wget/1.21.4', 'HTTPie/3.2.2', 'CURL/7.0', 'wget', 'httpie/1']) {
    assert.equal(destination('/', { 'user-agent': ua, accept: '*/*' }), '/api/terminal', ua);
  }
  // Accept sans text/html (ou absent), quel que soit le User-Agent
  assert.equal(destination('/', { 'user-agent': 'MonClient/1.0', accept: 'text/plain' }), '/api/terminal');
  assert.equal(destination('/', {}), '/api/terminal');
});

test('vercel.json : un navigateur reçoit toujours index.html', () => {
  assert.equal(destination('/', { 'user-agent': UA_CHROME, accept: ACCEPT_NAVIGATEUR }), null);
  assert.equal(destination('/', { 'user-agent': 'Mozilla/5.0 Firefox/133.0', accept: 'text/html,*/*;q=0.8' }), null);
  // Seule la racine est concernée
  assert.equal(destination('/index.html', { 'user-agent': 'curl/8.5.0' }), null);
  assert.equal(destination('/css/style.css', { 'user-agent': 'curl/8.5.0' }), null);
});

test('serveur local : même adresse, texte pour curl et HTML pour un navigateur', async (t) => {
  const serveur = creerServeur().listen(0);
  t.after(() => serveur.close());
  await new Promise((ok) => serveur.once('listening', ok));
  const url = `http://127.0.0.1:${serveur.address().port}/`;

  const texte = await fetch(url, { headers: { 'user-agent': 'curl/8.5.0', accept: '*/*' } });
  assert.equal(texte.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.ok(!(await texte.text()).includes('<'));

  const html = await fetch(url, { headers: { 'user-agent': UA_CHROME, accept: ACCEPT_NAVIGATEUR } });
  assert.equal(html.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.ok((await html.text()).startsWith('<!DOCTYPE html>'));
});

test('outils : largeur visible, retour à la ligne, cadre', () => {
  assert.equal(largeurVisible('\x1b[1m\x1b[38;2;1;2;3mÉté\x1b[0m'), 3);
  assert.equal(largeurVisible('é'), 1);
  assert.equal(largeurVisible('漢字'), 4);
  const lignes = envelopper('un texte assez long pour être coupé en plusieurs lignes', 12);
  assert.ok(lignes.every((l) => largeurVisible(l) <= 12));
  assert.ok(cadre(['ok']).every((l) => largeurVisible(l) === LARGEUR_MAX));
  assert.throws(() => cadre(['x'.repeat(100)]));
});

test('données : salles et pages cohérentes', async () => {
  const { salles, pages } = await chargerArchives();
  assert.equal(salles.length, 7);
  const ids = new Set(pages.map((p) => p.id));
  assert.equal(ids.size, pages.length, 'id en double');
  for (const page of pages) {
    for (const choix of page.choix) assert.ok(choix.vers === 'accueil' || ids.has(choix.vers), `${page.id} → ${choix.vers}`);
  }
});
