/* =============================================================================
   Tests de toutes les routes terminal et de la mémoire collective (Redis
   simulé en mémoire) : npm test
   ============================================================================= */

import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import souvenirs from '../api/souvenirs.js';
import terminal from '../api/terminal.js';
import { chargerArchives } from '../lib/pages.js';
import { configuration } from '../lib/souvenirs.js';
import { sansAnsi } from '../lib/terminal/ansi.js';
import { slugSalle } from '../lib/terminal/commun.js';
import { largeurVisible, LARGEUR_MAX } from '../lib/terminal/largeur.js';
import { destination } from '../scripts/routage-vercel.js';

/* ---------- Faux Redis (API REST Upstash, /pipeline) ---------- */
const fetchReel = globalThis.fetch;
let redis = { mode: 'ok', cles: new Map() };

globalThis.fetch = async (url, options = {}) => {
  if (!String(url).startsWith('https://redis.test')) return fetchReel(url, options);
  if (redis.mode === 'lent') {
    // Ne répond jamais : seul le délai (AbortSignal) peut couper
    return new Promise((_, rejeter) => options.signal?.addEventListener('abort', () => rejeter(options.signal.reason)));
  }
  if (redis.mode === 'panne') return new Response('erreur', { status: 500 });
  const resultats = JSON.parse(options.body).map(([commande, cle, champ]) => {
    const valeur = redis.cles.get(cle);
    if (commande === 'GET') return { result: valeur ?? null };
    if (commande === 'INCR') { redis.cles.set(cle, String(Number(valeur ?? 0) + 1)); return { result: Number(redis.cles.get(cle)) }; }
    if (commande === 'HINCRBY') {
      const hash = valeur ?? {}; hash[champ] = (hash[champ] ?? 0) + 1; redis.cles.set(cle, hash); return { result: hash[champ] };
    }
    if (commande === 'HGETALL') return { result: Object.entries(valeur ?? {}).flatMap(([k, v]) => [k, String(v)]) };
    return { error: 'commande inconnue' };
  });
  return new Response(JSON.stringify(resultats), { status: 200 });
};
process.env.KV_REST_API_URL = 'https://redis.test';
process.env.KV_REST_API_TOKEN = 'jeton-de-test';
after(() => { globalThis.fetch = fetchReel; });
beforeEach(() => { redis = { mode: 'ok', cles: new Map() }; });

/* ---------- Appel d'une route comme sur Vercel ---------- */
const UA_CURL = { 'user-agent': 'curl/8.5.0', accept: '*/*' };

async function appeler(chemin, { methode = 'GET', corps, entetes = UA_CURL } = {}) {
  const cible = destination(chemin.split('?')[0], entetes) ?? chemin;
  const reponse = {
    statusCode: 0, entetes: {}, corps: '',
    setHeader(cle, valeur) { this.entetes[cle.toLowerCase()] = valeur; },
    end(texte = '') { this.corps += texte; },
  };
  const requete = { method: methode, url: cible, headers: entetes, body: corps };
  await (cible.startsWith('/api/souvenirs') ? souvenirs : terminal)(requete, reponse);
  return reponse;
}

/** Vérifications communes à tout écran terminal. */
function verifierEcran(reponse, route) {
  assert.equal(reponse.entetes['content-type'], 'text/plain; charset=utf-8', `${route} : Content-Type`);
  assert.ok(!reponse.corps.includes('<'), `${route} : « < » présent`);
  reponse.corps.split('\n').forEach((ligne, i) => {
    assert.ok(largeurVisible(ligne) <= LARGEUR_MAX, `${route} ligne ${i + 1} : ${largeurVisible(ligne)} colonnes`);
  });
}

/* ---------- Tests ---------- */

test('toutes les routes : 80 colonnes, aucune balise, Content-Type texte', async () => {
  const { salles, pages } = await chargerArchives();
  const routes = ['/', '/plan', '/aide', '/souvenir', '/salle/inconnue', '/page/inconnue',
    ...salles.flatMap((s) => [`/salle/${slugSalle(s)}`, `/salle/${s.numero}`]),
    // Dossiers thématiques (repris de la pull request curl) et page cachée
    ...salles.flatMap((s) => ['dossier', 'notions', 'frise', 'situation', 'jalons', 'scenographie', 'inconnue']
      .map((section) => `/salle/${slugSalle(s)}/${section}`)),
    '/salle/inconnue/dossier', '/insolite',
    ...pages.map((p) => `/page/${p.id}`)];
  for (const route of routes) {
    const reponse = await appeler(route);
    verifierEcran(reponse, route);
    assert.ok([200, 404].includes(reponse.statusCode), `${route} : statut ${reponse.statusCode}`);
  }
  // Même vérification quand Redis est en panne
  redis.mode = 'panne';
  for (const route of ['/', '/page/espace-2041', '/salle/espace']) verifierEcran(await appeler(route), `${route} (panne)`);
});

test('parcours : vrai contenu sur chaque écran', async () => {
  const { pages } = await chargerArchives();
  const page = sansAnsi((await appeler(`/page/${pages[0].id}`)).corps);
  assert.ok(page.includes(pages[0].choix[0].label), 'choix affiché');
  assert.ok(page.includes(`[1]`) && page.includes(pages[0].choix[0].vers), 'choix numéroté avec sa commande');
  const salle = sansAnsi((await appeler('/salle/espace')).corps);
  for (const annee of ['PORTAIL 2006', 'PORTAIL 2026', 'PORTAIL 2046']) assert.ok(salle.includes(annee));
  assert.ok(salle.includes('┬') && pages.filter((p) => p.salle === 6 && p.type !== 'salle').every((p) => salle.includes(p.id)) && !salle.includes('salle-espace'), 'tableau des inventions (sans la page d\'entrée de la salle)');
  const plan = (await appeler('/plan')).corps;
  assert.ok(plan.includes('\x1b[38;2;116;143;252m') && plan.includes('\x1b[38;2;255;169;77m'), 'couleurs des salles');
  assert.equal((await appeler('/salle/inconnue')).statusCode, 404);
  assert.equal((await appeler('/page/inconnue')).statusCode, 404);
});

test('dossier d\'une salle : contenu de docs/themes-musee.json et adresses du site', async () => {
  const dossiers = JSON.parse(readFileSync(new URL('../docs/themes-musee.json', import.meta.url), 'utf8'));
  const it = dossiers.salles.find((s) => s.numero === 5);
  const jalons = sansAnsi((await appeler('/salle/it/jalons')).corps);
  assert.ok(it.jalons_2026_2046.every((j) => jalons.includes(j.date)), 'toutes les dates de jalons');
  assert.ok(jalons.includes('◇ ') && jalons.includes('Légende'));
  const complet = sansAnsi((await appeler('/salle/it/dossier')).corps);
  for (const titre of ['NOTIONS', 'FRISE 2006–2026', 'SITUATION FIN 2026', 'JALONS 2026–2046', 'IDÉES DE SCÉNOGRAPHIE']) assert.ok(complet.includes(titre), titre);
  // Toutes les commandes pointent vers le site, en curl -sL (« https:// »
  // peut être retiré pour tenir en 80 colonnes : curl -L suit la redirection)
  const commandes = complet.match(/curl [^\n]*/g);
  assert.ok(commandes.length > 5 && commandes.every((c) => /^curl -sL (https:\/\/)?ronflexcorp.cesilarochelle.fr\//.test(c)), 'adresses du site');
  assert.ok(sansAnsi((await appeler('/salle/it')).corps).includes('.fr/it/dossier'), 'lien depuis la salle');
  assert.ok(sansAnsi((await appeler('/insolite')).corps).includes(dossiers.collection_insolite.objets[0].nom));
  assert.equal((await appeler('/salle/it/inconnue')).statusCode, 404);
  assert.equal((await appeler('/salle/inconnue/jalons')).statusCode, 404);
});

test('adresses courtes : /{salle} et /{salle}/{module}', async () => {
  const { salles, pages } = await chargerArchives();
  for (const salle of salles) {
    const slug = slugSalle(salle);
    assert.equal(destination(`/${slug}`, {}), `/api/terminal?vue=salle&nom=${slug}`);
    assert.equal((await appeler(`/${slug}`)).statusCode, 200, slug);
  }
  for (const page of pages) {
    const salle = salles.find((s) => s.numero === page.salle);
    if (!salle) continue;
    const reponse = await appeler(`/${slugSalle(salle)}/${page.id}`);
    verifierEcran(reponse, page.id);
    assert.equal(reponse.statusCode, 200, page.id);
  }
  assert.ok(sansAnsi((await appeler('/espace')).corps).includes('.fr/espace/{identifiant}'));
  assert.equal((await appeler('/espace/inconnue')).statusCode, 404);
  // Les dossiers du site restent servis en fichiers
  for (const chemin of ['/escape/', '/info-intox/', '/css/style.css', '/js/app.js']) assert.equal(destination(chemin, {}), null, chemin);
});

test('page du futur : corrompue mais lisible, puis plus nette après restaurations', async () => {
  const avant = sansAnsi((await appeler('/page/espace-2041')).corps);
  assert.ok(/[#%&§¤¦]/.test(avant), 'quelques caractères brouillés');
  assert.ok(avant.includes('Lune') || avant.includes('Terre'), 'reste lisible');
  assert.ok(!sansAnsi((await appeler('/page/espace-2012')).corps).match(/[§¤¦]/), 'le passé est net');
  for (let i = 0; i < 6; i += 1) await appeler('/souvenir', { methode: 'POST', corps: { id: 'espace-2041' } });
  const apres = sansAnsi((await appeler('/page/espace-2041')).corps);
  assert.ok(apres.includes('entièrement restauré'));
});

test('POST /souvenir : incrémente la mémoire, visible en terminal et sur /api/souvenirs', async () => {
  const premier = await appeler('/souvenir', { methode: 'POST', corps: 'id=espace-2041' });
  verifierEcran(premier, 'POST /souvenir');
  assert.equal(premier.statusCode, 200);
  assert.ok(sansAnsi(premier.corps).includes('SOUVENIR RESTAURÉ'));
  assert.ok(sansAnsi(premier.corps).includes('1 souvenir restauré'));

  await appeler('/souvenir', { methode: 'POST', corps: { id: 'espace-2012' } });
  const json = await appeler('/api/souvenirs');
  assert.equal(json.entetes['content-type'], 'application/json; charset=utf-8');
  const memoire = JSON.parse(json.corps);
  assert.equal(memoire.total, 2);
  assert.deepEqual(memoire.pages, { 'espace-2041': 1, 'espace-2012': 1 });
  assert.equal(memoire.progression, 2);

  const accueil = sansAnsi((await appeler('/')).corps);
  assert.ok(accueil.includes('2 souvenirs restaurés'), 'jauge collective sur l’accueil');
});

test('POST /souvenir : identifiant inconnu ou absent, mauvaise méthode', async () => {
  assert.equal((await appeler('/souvenir', { methode: 'POST', corps: 'id=nimporte-quoi' })).statusCode, 404);
  assert.equal((await appeler('/souvenir', { methode: 'POST', corps: '' })).statusCode, 400);
  assert.equal((await appeler('/souvenir', { methode: 'DELETE' })).statusCode, 405);
  assert.equal(redis.cles.size, 0, 'rien n’est écrit dans Redis');
});

test('Redis indisponible : message clair, jamais d’erreur brute, sous 10 s', async (t) => {
  // Le minuteur de AbortSignal.timeout ne garde pas Node en vie à lui seul
  // (sur Vercel, le serveur HTTP s'en charge) : on maintient la boucle active.
  const garde = setInterval(() => {}, 1000);
  t.after(() => clearInterval(garde));
  for (const mode of ['panne', 'lent']) {
    redis.mode = mode;
    const debut = Date.now();
    const reponse = await appeler('/souvenir', { methode: 'POST', corps: 'id=espace-2041' });
    const duree = Date.now() - debut;
    verifierEcran(reponse, `souvenir (${mode})`);
    assert.equal(reponse.statusCode, 503);
    assert.ok(sansAnsi(reponse.corps).includes('momentanément hors ligne'));
    assert.ok(!/Error|at .*\.js/.test(reponse.corps), 'pas de trace d’erreur');
    assert.ok(duree < 4000, `${mode} : ${duree} ms`);

    const json = await appeler('/api/souvenirs');
    assert.equal(json.statusCode, 200);
    assert.equal(JSON.parse(json.corps).disponible, false);
  }
  // Sans configuration du tout
  const url = process.env.KV_REST_API_URL;
  delete process.env.KV_REST_API_URL;
  const reponse = await appeler('/souvenir', { methode: 'POST', corps: 'id=espace-2041' });
  process.env.KV_REST_API_URL = url;
  assert.equal(reponse.statusCode, 503);
});

test('vercel.json : chaque chemin terminal mène à la bonne vue', () => {
  assert.equal(destination('/plan', {}), '/api/terminal?vue=plan');
  assert.equal(destination('/aide/', {}), '/api/terminal?vue=aide');
  assert.equal(destination('/salle/espace', {}), '/api/terminal?vue=salle&nom=espace');
  assert.equal(destination('/salle/espace/jalons/', {}), '/api/terminal?vue=dossier&nom=espace&section=jalons');
  assert.equal(destination('/insolite', {}), '/api/terminal?vue=insolite');
  assert.equal(destination('/page/espace-2012', {}), '/api/terminal?vue=page&id=espace-2012');
  assert.equal(destination('/souvenir', {}), '/api/terminal?vue=souvenir');
});

test('navigateur sur une route terminal : texte sans codes ANSI', async () => {
  const reponse = await appeler('/plan', { entetes: { 'user-agent': 'Mozilla/5.0 Chrome/131', accept: 'text/html,*/*' } });
  assert.ok(!reponse.corps.includes('\x1b['));
});

test('configuration Redis : noms de variables possibles', () => {
  assert.deepEqual(configuration({ KV_REST_API_URL: 'https://a.upstash.io/', KV_REST_API_TOKEN: 't' }), { url: 'https://a.upstash.io', jeton: 't' });
  assert.deepEqual(configuration({ MUSEE_UPSTASH_REDIS_REST_URL: 'https://b', MUSEE_UPSTASH_REDIS_REST_TOKEN: 'u' }), { url: 'https://b', jeton: 'u' });
  assert.deepEqual(configuration({ REDIS_URL: 'rediss://default:abc%3D@eu1-x.upstash.io:6379' }), { url: 'https://eu1-x.upstash.io', jeton: 'abc=' });
  assert.equal(configuration({ REDIS_URL: 'redis://localhost:6379' }), null);
  assert.equal(configuration({}), null);
});
