/* =============================================================================
   Mémoire collective du musée (défi 2, action partagée).
   -----------------------------------------------------------------------------
   Chaque « restauration » d'un souvenir (POST /souvenir) incrémente :
     - un compteur global       musee:souvenirs:total
     - un compteur par page     musee:souvenirs:pages  (hash id → nombre)
   Stockage : Upstash Redis via son API REST (fetch, aucune dépendance).
   Variables d'environnement (posées par l'intégration Vercel) : voir
   configuration() plus bas.

   Toujours rapide : chaque appel est coupé après DELAI_REDIS_MS. En cas de
   problème, on lève MemoireIndisponible avec un message lisible.
   ============================================================================= */

/** Nombre de restaurations pour remplir la jauge d'un niveau. */
export const PALIER = 10;

/** Délai maximal d'un appel à Redis (la commande curl doit finir sous 10 s). */
export const DELAI_REDIS_MS = 2500;

const CLE_TOTAL = 'musee:souvenirs:total';
const CLE_PAGES = 'musee:souvenirs:pages';

/** Erreur « propre » : son message peut être montré au visiteur. */
export class MemoireIndisponible extends Error {
  constructor(message) {
    super(message);
    this.name = 'MemoireIndisponible';
  }
}

/**
 * Trouve l'accès REST à Upstash dans les variables d'environnement (lues à
 * chaque appel, pratique pour les tests). Formes acceptées :
 *   1. KV_REST_API_URL + KV_REST_API_TOKEN, ou UPSTASH_REDIS_REST_URL + _TOKEN,
 *      éventuellement avec un préfixe (ex. MUSEE_KV_REST_API_URL) ;
 *   2. REDIS_URL ou KV_URL au format rediss://default:JETON@hote.upstash.io:6379
 *      (l'API REST d'Upstash est alors https://hote, avec le même jeton).
 */
export function configuration(env = process.env) {
  const noms = Object.keys(env).sort();
  const nomUrl = noms.find((n) => /(^|_)(KV_REST_API_URL|UPSTASH_REDIS_REST_URL)$/.test(n) && env[n]);
  const nomJeton = nomUrl?.replace(/URL$/, 'TOKEN');
  if (nomUrl && env[nomJeton]) return { url: env[nomUrl].replace(/\/+$/, ''), jeton: env[nomJeton] };

  const nomRedis = noms.find((n) => /(^|_)(REDIS_URL|KV_URL)$/.test(n) && env[n]);
  if (nomRedis) {
    try {
      const adresse = new URL(env[nomRedis]);
      if (adresse.hostname.endsWith('.upstash.io') && adresse.password) {
        return { url: `https://${adresse.hostname}`, jeton: decodeURIComponent(adresse.password) };
      }
    } catch {
      // adresse illisible : on considère Redis comme non configuré
    }
  }
  return null;
}

/**
 * Envoie plusieurs commandes Redis en une seule requête HTTP.
 * @param {Array<Array<string|number>>} commandes  ex. [['INCR', 'cle']]
 * @param {number} delai  en millisecondes
 * @returns {Promise<any[]>} le résultat de chaque commande
 */
export async function pipeline(commandes, delai) {
  const config = configuration();
  if (!config) throw new MemoireIndisponible('la mémoire collective n’est pas configurée (Redis absent)');

  let reponse;
  let resultats;
  try {
    reponse = await fetch(`${config.url}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.jeton}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(commandes),
      signal: AbortSignal.timeout(delai),
    });
    resultats = reponse.ok ? await reponse.json() : null;
  } catch (erreur) {
    const tropLent = erreur.name === 'TimeoutError' || erreur.name === 'AbortError';
    throw new MemoireIndisponible(tropLent ? 'la mémoire collective ne répond pas à temps' : 'la mémoire collective est injoignable');
  }
  if (!reponse.ok || !Array.isArray(resultats)) {
    throw new MemoireIndisponible(`la mémoire collective a refusé la demande (code ${reponse.status})`);
  }
  if (resultats.some((r) => r.error)) throw new MemoireIndisponible('la mémoire collective a renvoyé une erreur');
  return resultats.map((r) => r.result);
}

/** Met en forme l'état de la mémoire (le même objet pour le terminal et le web). */
function etatMemoire(total, listePages) {
  const pages = {};
  for (let i = 0; i + 1 < (listePages ?? []).length; i += 2) pages[listePages[i]] = Number(listePages[i + 1]);
  const nombre = Number(total) || 0;
  const progression = nombre % PALIER;
  return {
    disponible: true,
    total: nombre,                         // restaurations depuis le début
    palier: PALIER,                        // restaurations par niveau
    niveau: Math.floor(nombre / PALIER) + 1,
    progression,                           // 0 à PALIER - 1 dans le niveau en cours
    pourcentage: Math.round((progression / PALIER) * 100),
    pages,                                 // { "espace-2041": 3, … }
  };
}

/** Lit la mémoire collective. */
export async function lireMemoire(delai = DELAI_REDIS_MS) {
  const [total, pages] = await pipeline([['GET', CLE_TOTAL], ['HGETALL', CLE_PAGES]], delai);
  return etatMemoire(total, pages);
}

/**
 * Restaure un souvenir : +1 au total et +1 pour la page.
 * L'identifiant doit avoir été vérifié avant (page existante).
 */
export async function restaurerSouvenir(id, delai = DELAI_REDIS_MS) {
  const [total, , pages] = await pipeline(
    [['INCR', CLE_TOTAL], ['HINCRBY', CLE_PAGES, id, 1], ['HGETALL', CLE_PAGES]],
    delai,
  );
  return etatMemoire(total, pages);
}

/** Version « sans risque » pour l'affichage : null si Redis est indisponible. */
export async function lireMemoireSiPossible(delai = 1500) {
  try {
    return await lireMemoire(delai);
  } catch {
    return null;
  }
}
