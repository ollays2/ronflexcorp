/* =============================================================================
   Reproduit, en local, les « routes » de vercel.json (src + has + missing).
   Sert au serveur de développement et aux tests : la règle « terminal ou
   navigateur » n'est écrite qu'à un seul endroit, vercel.json.
   (vercel dev ne sait pas encore appliquer has/missing en local.)
   ============================================================================= */

import { readFileSync } from 'node:fs';

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));

/** Une condition has/missing est-elle remplie ? (valeur = regex complète) */
function conditionRemplie({ type, key, value }, entetes) {
  if (type !== 'header') return false;
  const valeur = entetes[key.toLowerCase()];
  if (valeur === undefined) return false;
  if (value === undefined) return true;
  return new RegExp(`^(?:${value})$`).test(valeur);
}

/**
 * Destination d'une requête selon vercel.json, ou null (fichier statique).
 * Les groupes capturés ($1, $2…) sont remplacés dans la destination.
 * @param {string} chemin            ex. « /page/espace-2012 »
 * @param {Record<string,string>} entetes  en-têtes en minuscules
 */
export function destination(chemin, entetes) {
  for (const route of config.routes ?? []) {
    const correspondance = chemin.match(new RegExp(route.src));
    if (!correspondance) continue;
    const has = (route.has ?? []).every((c) => conditionRemplie(c, entetes));
    const missing = (route.missing ?? []).every((c) => !conditionRemplie(c, entetes));
    if (has && missing) {
      return route.dest.replace(/\$(\d+)/g, (_, n) => encodeURIComponent(correspondance[Number(n)] ?? ''));
    }
  }
  return null;
}

/** En-têtes communs déclarés dans vercel.json (CSP…). */
export const entetesCommuns = (config.headers ?? []).flatMap((bloc) => bloc.headers);
