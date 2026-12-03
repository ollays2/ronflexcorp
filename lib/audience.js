/* =============================================================================
   Mesure d'audience du musée (étape 4, défi 1) : compteurs agrégés, rien d'autre.

   Ce qui est enregistré : pour chaque mois, le nombre de vues de chaque
   « vue » du site (accueil, plan, salle-3, une page du livre-jeu, escape…).
     Redis : musee:audience:<AAAA-MM>  (hash vue → nombre)
   Ce qui n'est JAMAIS enregistré : adresse IP, User-Agent, référent, heure
   précise, identifiant, cookie. api/hit.js ne lit aucun en-tête.

   Conservation : chaque clé mensuelle expire automatiquement 25 mois après
   le début de son mois (EXPIREAT), conformément à la recommandation de la
   CNIL pour les outils de mesure d'audience dispensés de consentement.
   ============================================================================= */

import { chargerArchives } from './pages.js';
import { DELAI_REDIS_MS, pipeline } from './souvenirs.js';

/** Durée de conservation des compteurs, en mois. */
export const CONSERVATION_MOIS = 25;

const PREFIXE = 'musee:audience:';

/** Vues fixes du site (en plus des identifiants de data/pages.json). */
export const VUES_FIXES = [
  'accueil', 'plan', 'fin',
  'salle-1', 'salle-2', 'salle-3', 'salle-4', 'salle-5', 'salle-6', 'salle-7',
  'escape', 'info-intox', 'stats', 'mentions-legales', 'confidentialite',
];

/** Mois « AAAA-MM » (UTC) d'une date. */
export function moisDe(date = new Date()) {
  return date.toISOString().slice(0, 7);
}

/** Date d'expiration (secondes Unix) : début du mois + CONSERVATION_MOIS. */
export function expiration(mois) {
  const [annee, m] = mois.split('-').map(Number);
  return Math.floor(Date.UTC(annee, m - 1 + CONSERVATION_MOIS, 1) / 1000);
}

/** Les CONSERVATION_MOIS derniers mois, du plus récent au plus ancien. */
export function moisConserves(date = new Date()) {
  const liste = [];
  for (let i = 0; i < CONSERVATION_MOIS; i += 1) {
    liste.push(moisDe(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - i, 1))));
  }
  return liste;
}

/** La vue est-elle connue ? (on ne compte que des noms prévus : aucun texte libre) */
export async function vueValide(vue) {
  if (typeof vue !== 'string' || !/^[a-z0-9-]{1,60}$/.test(vue)) return false;
  if (VUES_FIXES.includes(vue)) return true;
  const { pages } = await chargerArchives();
  return pages.some((page) => page.id === vue);
}

/** +1 pour une vue, ce mois-ci. */
export async function compterVue(vue, { date = new Date(), delai = DELAI_REDIS_MS } = {}) {
  const mois = moisDe(date);
  const cle = PREFIXE + mois;
  await pipeline([['HINCRBY', cle, vue, 1], ['EXPIREAT', cle, expiration(mois)]], delai);
}

/** Statistiques agrégées des mois conservés. */
export async function lireStatistiques({ date = new Date(), delai = DELAI_REDIS_MS } = {}) {
  const mois = moisConserves(date);
  const resultats = await pipeline(mois.map((m) => ['HGETALL', PREFIXE + m]), delai);
  const parMois = [];
  const cumul = {};
  mois.forEach((m, i) => {
    const liste = resultats[i] ?? [];
    if (liste.length === 0) return;
    const vues = {};
    let total = 0;
    for (let j = 0; j + 1 < liste.length; j += 2) {
      const n = Number(liste[j + 1]) || 0;
      vues[liste[j]] = n;
      cumul[liste[j]] = (cumul[liste[j]] ?? 0) + n;
      total += n;
    }
    parMois.push({ mois: m, total, vues });
  });
  return {
    disponible: true,
    conservationMois: CONSERVATION_MOIS,
    total: parMois.reduce((s, m) => s + m.total, 0),
    mois: parMois,
    vues: cumul,
  };
}
