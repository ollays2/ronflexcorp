/* =============================================================================
   Serveur de développement : le site ET la version terminal, comme sur Vercel.
     npm run dev            puis   curl -sL http://localhost:3000/
                            ou     ouvrir http://localhost:3000/ dans un navigateur
   Aucune dépendance : Node.js seul.
   ============================================================================= */

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import souvenirs from '../api/souvenirs.js';
import terminal from '../api/terminal.js';
import escapeReserve from '../api/escape/reserve.js';
import escapeVerifier from '../api/escape/verifier.js';
import analyse from '../api/analyse.js';
import hit from '../api/hit.js';
import stats from '../api/stats.js';
import { destination, entetesCommuns } from './routage-vercel.js';

const RACINE = fileURLToPath(new URL('..', import.meta.url));
const FONCTIONS = {
  '/api/terminal': terminal,
  '/api/souvenirs': souvenirs,
  '/api/escape/verifier': escapeVerifier, // Cyber Escape (étape 8)
  '/api/escape/reserve': escapeReserve,
  '/api/analyse': analyse, // Info ou intox (étape 9)
  '/api/hit': hit, // mesure d'audience (étape 4)
  '/api/stats': stats,
};
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
};

/* En production (scripts/serveur.js), seuls ces fichiers sont servis : pages,
   styles, scripts du navigateur, données, polices, images, et les deux modules
   de lib/ que le navigateur importe (Info ou intox). Le reste du dépôt (lib/,
   docs/, scripts/, tests/, package.json…) n'est jamais exposé. */
const PUBLICS = /^\/(?:$|[\w-]+\.html$|favicon\.svg$|(?:css|js|data|fonts|images|escape|info-intox)\/|lib\/fiabilite(?:-exemples)?\.js$)/;
/* Fichiers qui ne changent presque jamais : gardés une semaine par le navigateur. */
const DURABLES = /^\/(?:fonts|images)\//;

/**
 * Crée le serveur (exporté pour les tests).
 * @param {{ production?: boolean }} options  production : liste blanche PUBLICS et en-têtes de cache
 */
export function creerServeur({ production = false } = {}) {
  return createServer(async (requete, reponse) => {
    const adresse = new URL(requete.url, 'http://local');
    const chemin = decodeURIComponent(adresse.pathname);
    for (const { key, value } of entetesCommuns) reponse.setHeader(key, value);

    // 1. Routes de vercel.json (terminal…), puis fonctions appelées directement.
    //    Comme sur Vercel, la fonction reçoit les paramètres de la destination.
    const cible = new URL(destination(chemin, requete.headers) ?? chemin, 'http://local');
    for (const [cle, valeur] of adresse.searchParams) if (!cible.searchParams.has(cle)) cible.searchParams.set(cle, valeur);
    if (FONCTIONS[cible.pathname]) {
      requete.url = cible.pathname + cible.search;
      try {
        return await FONCTIONS[cible.pathname](requete, reponse);
      } catch (erreur) {
        // Une fonction qui plante ne doit pas arrêter tout le serveur.
        console.error(`Erreur dans ${cible.pathname} :`, erreur);
        if (!reponse.headersSent) reponse.statusCode = 500;
        return reponse.end(reponse.headersSent ? undefined : 'Erreur interne\n');
      }
    }
    if (production && !PUBLICS.test(chemin)) {
      reponse.statusCode = 404;
      reponse.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return reponse.end('Introuvable\n');
    }
    if (production) reponse.setHeader('Cache-Control', DURABLES.test(chemin) ? 'public, max-age=604800' : 'no-cache');

    // 2. Fichiers statiques (sans sortir du dossier du projet)
    const fichier = normalize(join(RACINE, chemin.endsWith('/') ? `${chemin}index.html` : chemin));
    if (!fichier.startsWith(RACINE) || fichier.includes(`${sep}.`)) {
      reponse.statusCode = 403;
      return reponse.end('Interdit\n');
    }
    try {
      const contenu = await readFile(fichier);
      reponse.setHeader('Content-Type', TYPES[extname(fichier)] ?? 'application/octet-stream');
      reponse.end(contenu);
    } catch {
      reponse.statusCode = 404;
      reponse.setHeader('Content-Type', 'text/plain; charset=utf-8');
      reponse.end('Introuvable\n');
    }
  });
}

// Lancement direct : node scripts/serveur-dev.js
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number(process.env.PORT) || 3000;
  creerServeur().listen(port, () => {
    console.log(`Musée en local : http://localhost:${port}/  (curl -sL http://localhost:${port}/)`);
  });
}
