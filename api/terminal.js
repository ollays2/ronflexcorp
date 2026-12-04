/* =============================================================================
   Fonction Vercel : le musée en texte, pour les terminaux (défi 2).
   -----------------------------------------------------------------------------
   Écrans (routes de vercel.json → cette fonction, avec ?vue=…) :
     /               accueil (seulement pour un client terminal) : les salles
                     et leurs dossiers, présentation reprise de la PR #15
     /plan           plan ASCII du musée
     /{salle}        une salle : portails 2006/2026/2046 et inventions
     /{salle}/{id}   un module : une page de la salle
     /{salle}/dossier        dossier thématique de la salle (ou une section :
                     notions, frise, situation, jalons, scenographie)
     (les anciennes adresses /salle/{nom}… restent acceptées)
     /insolite       collection insolite (page cachée)
     /page/{id}      une page du livre-jeu et ses choix
     /aide           toutes les commandes
     /souvenir       POST id={id} : restaure un souvenir (mémoire partagée)

   Réponse : text/plain; charset=utf-8, couleurs ANSI, lignes ≤ 80 colonnes,
   jamais de HTML. Mêmes données que le site (lib/pages.js). Redis est
   toujours appelé avec un délai court : la réponse arrive sous 10 s.
   ============================================================================= */

import { chargerDossiers, dossierDeSalle } from '../lib/dossiers.js';
import { chargerArchives, pageParId } from '../lib/pages.js';
import { lireMemoireSiPossible, MemoireIndisponible, restaurerSouvenir } from '../lib/souvenirs.js';
import { poserEnTetesSecurite } from '../lib/securite.js';
import { sansAnsi } from '../lib/terminal/ansi.js';
import { trouverSalle } from '../lib/terminal/commun.js';
import { ecranAccueil } from '../lib/terminal/ecran-accueil.js';
import { ecranAide } from '../lib/terminal/ecran-aide.js';
import { ecranDossier, ecranInsolite, ecranSectionInconnue, sectionConnue } from '../lib/terminal/ecran-dossier.js';
import { ecranPage } from '../lib/terminal/ecran-page.js';
import { ecranPlan } from '../lib/terminal/ecran-plan.js';
import { ecranSalle, ecranSalleInconnue } from '../lib/terminal/ecran-salle.js';
import {
  ecranMemoireHorsLigne, ecranMethode, ecranSouvenirAide, ecranSouvenirInconnu, ecranSouvenirRestaure,
} from '../lib/terminal/ecran-souvenir.js';

export const TYPE_TEXTE = 'text/plain; charset=utf-8';

/**
 * Quel écran afficher ? On lit ?vue=… (posé par vercel.json) et, à défaut,
 * le chemin lui-même : la fonction marche avec ou sans réécriture.
 */
export function resoudreVue(requete) {
  const url = new URL(requete.url ?? '/', 'http://musee.local');
  const parametres = { ...Object.fromEntries(url.searchParams), ...(requete.query ?? {}) };
  if (parametres.vue) return parametres;

  const chemin = url.pathname.replace(/\/+$/, '') || '/';
  let morceaux;
  if ((morceaux = chemin.match(/^\/page\/([^/]+)$/))) return { ...parametres, vue: 'page', id: morceaux[1] };
  if ((morceaux = chemin.match(/^\/salle\/([^/]+)$/))) return { ...parametres, vue: 'salle', nom: morceaux[1] };
  if ((morceaux = chemin.match(/^\/salle\/([^/]+)\/([^/]+)$/))) return { ...parametres, vue: 'dossier', nom: morceaux[1], section: morceaux[2] };
  if (chemin === '/plan' || chemin === '/aide' || chemin === '/souvenir' || chemin === '/insolite') return { ...parametres, vue: chemin.slice(1) };
  // Adresses courtes : /{salle} et /{salle}/{section ou id}
  if ((morceaux = chemin.match(/^\/(physique|biologie|politique|culture|it|espace|energie)(?:\/([^/]+))?$/))) {
    const [, nom, section] = morceaux;
    return section ? { ...parametres, vue: 'dossier', nom, section } : { ...parametres, vue: 'salle', nom };
  }
  return { ...parametres, vue: 'accueil' };
}

/** Lit le corps d'une requête POST (formulaire curl -d, JSON ou texte). */
async function lireCorps(requete) {
  if (requete.body !== undefined) {
    // Sur Vercel, le corps est déjà analysé (objet) ou brut (texte/Buffer)
    if (typeof requete.body === 'object' && !Buffer.isBuffer(requete.body)) return requete.body ?? {};
    return analyserTexte(String(requete.body));
  }
  let brut = '';
  for await (const morceau of requete) {
    brut += morceau;
    if (brut.length > 4096) break; // un identifiant ne fait pas 4 Ko
  }
  return analyserTexte(brut);
}

function analyserTexte(brut) {
  const texte = brut.trim();
  if (texte.startsWith('{')) {
    try { return JSON.parse(texte); } catch { return {}; }
  }
  return Object.fromEntries(new URLSearchParams(texte));
}

/** Le client veut-il des couleurs ? (non pour un navigateur ou ?couleurs=non) */
function veutDesCouleurs(requete, parametres) {
  if (parametres.couleurs === 'non') return false;
  const accept = requete.headers?.accept ?? '';
  const agent = requete.headers?.['user-agent'] ?? '';
  return !(accept.includes('text/html') && !/curl|wget|httpie/i.test(agent));
}

/** Envoie un écran en texte. Garantit qu'aucun « < » ne part (jamais de balise). */
function envoyer(reponse, statut, ecran, couleurs) {
  reponse.statusCode = statut;
  poserEnTetesSecurite(reponse); // les routes de vercel.json ne reçoivent pas son bloc « headers »
  reponse.setHeader('Content-Type', TYPE_TEXTE);
  reponse.setHeader('Vary', 'User-Agent, Accept');
  reponse.setHeader('Cache-Control', 'no-store');
  const texte = (couleurs ? ecran : sansAnsi(ecran)).replace(/</g, '‹');
  reponse.end(texte);
}

/** POST /souvenir : restaure un souvenir dans la mémoire collective. */
async function souvenir(requete, archives, parametres) {
  if (requete.method === 'GET' || requete.method === 'HEAD') {
    if (!parametres.id) return [200, ecranSouvenirAide(archives, await lireMemoireSiPossible())];
  } else if (requete.method !== 'POST') {
    return [405, ecranMethode()];
  }

  const corps = requete.method === 'POST' ? await lireCorps(requete) : {};
  const id = String(corps.id ?? parametres.id ?? '').trim();
  if (!id) return [400, ecranSouvenirAide(archives, await lireMemoireSiPossible())];
  const page = pageParId(archives, id);
  if (!page) return [404, ecranSouvenirInconnu(archives, id)];
  if (requete.method !== 'POST') return [405, ecranMethode()];

  try {
    const memoire = await restaurerSouvenir(page.id);
    return [200, ecranSouvenirRestaure(archives, page, memoire)];
  } catch (erreur) {
    if (!(erreur instanceof MemoireIndisponible)) console.error('[souvenir]', erreur);
    return [503, ecranMemoireHorsLigne(erreur instanceof MemoireIndisponible ? erreur.message : 'erreur inattendue')];
  }
}

/**
 * @param {import('node:http').IncomingMessage & { query?: object, body?: any }} requete
 * @param {import('node:http').ServerResponse} reponse
 */
export default async function terminal(requete, reponse) {
  const parametres = resoudreVue(requete);
  const couleurs = veutDesCouleurs(requete, parametres);

  try {
    const archives = await chargerArchives();
    let statut = 200;
    let ecran;

    switch (parametres.vue) {
      case 'page': {
        const page = pageParId(archives, decodeURIComponent(parametres.id ?? ''));
        if (page) ecran = ecranPage(archives, page, await lireMemoireSiPossible());
        else [statut, ecran] = [404, ecranSouvenirInconnu(archives, parametres.id ?? '')];
        break;
      }
      case 'salle': {
        const salle = trouverSalle(archives.salles, parametres.nom);
        if (salle) ecran = ecranSalle(archives, salle, await lireMemoireSiPossible());
        else [statut, ecran] = [404, ecranSalleInconnue(archives, parametres.nom ?? '')];
        break;
      }
      case 'dossier': {
        // Dossier thématique (repris de la pull request curl) : docs/themes-musee.json
        const salle = trouverSalle(archives.salles, parametres.nom);
        const section = decodeURIComponent(String(parametres.section ?? 'dossier')).toLowerCase();
        if (!salle) [statut, ecran] = [404, ecranSalleInconnue(archives, parametres.nom ?? '')];
        else if (!sectionConnue(section)) {
          // Pas une section : peut-être l'identifiant d'un module
          const page = pageParId(archives, section);
          if (page) ecran = ecranPage(archives, page, await lireMemoireSiPossible());
          else [statut, ecran] = [404, ecranSectionInconnue(salle, section)];
        }
        else {
          const dossiers = await chargerDossiers();
          ecran = ecranDossier(archives, dossiers, salle, dossierDeSalle(dossiers, salle.numero), section);
        }
        break;
      }
      case 'insolite': ecran = ecranInsolite(await chargerDossiers()); break;
      case 'plan': ecran = ecranPlan(archives); break;
      case 'aide': ecran = ecranAide(archives); break;
      case 'souvenir': [statut, ecran] = await souvenir(requete, archives, parametres); break;
      default: ecran = ecranAccueil(archives, await lireMemoireSiPossible(), await chargerDossiers());
    }
    envoyer(reponse, statut, ecran, couleurs);
  } catch (erreur) {
    console.error('[terminal]', erreur);
    envoyer(reponse, 500, 'Les archives du musée sont momentanément illisibles. Réessaie dans un instant.\n', false);
  }
}
