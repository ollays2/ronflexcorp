/* =============================================================================
   Écran d'accueil de la version terminal (défi 2) :
     curl -sL --max-time 10 https://ronflexcorp.cesilarochelle.fr/

   Présentation reprise de la pull request « curl » (#15) : le nom du musée,
   puis « Choisissez une salle » avec, pour chacune, la commande de son
   dossier thématique (docs/themes-musee.json) et celle de sa visite
   (portails et inventions, data/pages.json). Viennent ensuite la mémoire
   collective et les autres commandes (/plan, /page, POST /souvenir, /aide).

   Règles : aucune balise HTML, au plus 80 colonnes, UTF-8, cadres en
   caractères de boîte, couleurs ANSI de la DA, écran fixe (sans animation).
   ============================================================================= */

import { estFutur, pagesDeSalle } from '../pages.js';
import { colorer, PALETTE, RESET } from './ansi.js';
import { cadre, largeurUtile } from './cadre.js';
import { commandeCurl, commandeSouvenir, jaugeMemoire, ligneCommande, slugSalle, URL_SITE, routePage } from './commun.js';
import { completer } from './largeur.js';

const { cyan, magenta, texte, doux } = PALETTE;
const pale = (t) => colorer(t, doux);

/** En-tête : nom du projet et propos, encadrés. */
function blocTitre(dossiers) {
  const utile = largeurUtile();
  return cadre([
    '',
    completer(colorer(dossiers.projet.toUpperCase(), texte, { gras: true }), utile, 'centre'),
    completer(pale('archives de 2046 · borne terminal · 7 salles'), utile, 'centre'),
    '',
    completer(colorer('Une IA nous a projetés en 2046, puis ramenés en 2026.', texte), utile, 'centre'),
    completer(colorer('Nos souvenirs du futur s’effacent : ce musée les garde en vie.', texte), utile, 'centre'),
    '',
  ], { couleur: cyan });
}

/**
 * « Choisissez une salle » : pour chaque salle, son nom dans sa couleur,
 * le nombre de souvenirs, puis les commandes du dossier et de la visite.
 */
function blocSalles(archives) {
  const lignes = [`  ${colorer('Choisissez une salle :', texte, { gras: true })}`, ''];
  for (const salle of archives.salles) {
    const pages = pagesDeSalle(archives, salle.numero);
    const nom = colorer(`[${salle.numero}] ${salle.nom}`, salle.couleur, { gras: true });
    const infos = pages.length
      ? pale(`${pages.length} souvenirs · ${pages[0].annee} → ${pages[pages.length - 1].annee}`)
      : pale('en restauration');
    lignes.push(
      `  ${completer(nom, 44)}${infos}`,
      `      ${pale(completer('dossier', 9))}${ligneCommande(commandeCurl(`/${slugSalle(salle)}/dossier`), 80 - 15, { retrait: 0 })}`,
      `      ${pale(completer('visite', 9))}${ligneCommande(commandeCurl(`/${slugSalle(salle)}`), 80 - 15, { retrait: 0 })}`,
      '',
    );
  }
  return lignes;
}

/** Les autres commandes du musée (toutes : /aide). */
function blocCommandes(archives) {
  const utile = largeurUtile();
  const premiere = archives.pages[0];
  const futur = archives.pages.find((p) => estFutur(p.annee)) ?? premiere;
  const commandes = [
    ['Le plan du musée', commandeCurl('/plan'), cyan],
    ['Lire une page du livre', commandeCurl(premiere ? routePage(archives, premiere) : '/{salle}/{id}'), cyan],
    ['Restaurer un souvenir (mémoire partagée)', commandeSouvenir(futur?.id ?? '{id}'), magenta],
    ['Toutes les commandes', commandeCurl('/aide'), cyan],
  ];
  const lignes = [];
  commandes.forEach(([role, commande, couleur], index) => {
    if (index > 0) lignes.push('');
    lignes.push(colorer(`› ${role}`, texte, { gras: true }), ligneCommande(commande, utile, { couleur }));
  });
  lignes.push('', pale('Astuce : ajoute « | less -R » pour faire défiler.'));
  return cadre(lignes, { couleur: cyan, titre: 'AUTRES COMMANDES', couleurTitre: cyan });
}

/** Pied : version du contenu, site web, vie privée. */
function blocPied(dossiers) {
  return [
    `  ${pale(`Version du contenu : ${dossiers.version}`)}`,
    `  ${pale('Version complète dans un navigateur :')} ${colorer(`${URL_SITE}/`, cyan)}`,
    `  ${pale('Aucun cookie, aucun traceur. Nuit de l’Info 2026 · équipe RonflexCorp')}`,
  ];
}

/**
 * Compose l'écran d'accueil complet.
 * @param {{ salles: object[], pages: object[] }} archives
 * @param {object|null} memoire   mémoire collective (null si indisponible)
 * @param {object} dossiers       docs/themes-musee.json (lib/dossiers.js)
 * @returns {string} texte UTF-8 avec couleurs ANSI, lignes ≤ 80 colonnes
 */
export function ecranAccueil(archives, memoire, dossiers) {
  const lignes = [
    '',
    ...blocTitre(dossiers),
    '',
    ...blocSalles(archives),
    ...jaugeMemoire(memoire).map((ligne) => `  ${ligne}`),
    '',
    ...blocCommandes(archives),
    '',
    ...blocPied(dossiers),
    '',
  ];
  // RESET final : le terminal du visiteur retrouve ses couleurs
  return `${lignes.join('\n')}${RESET}\n`;
}

export { URL_SITE };
