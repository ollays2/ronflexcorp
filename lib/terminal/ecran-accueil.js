/* =============================================================================
   Écran d'accueil de la version terminal (défi 2) :
     curl -sL --max-time 10 https://ronflexcorp.vercel.app/

   Règles : aucune balise HTML, au plus 80 colonnes, UTF-8, cadres en
   caractères de boîte, couleurs ANSI de la DA. L'écran est fixe (pas
   d'animation) : il doit être parfait sur une copie enregistrée.
   Toutes les données (salles, pages) viennent de lib/pages.js.
   ============================================================================= */

import { estFutur, pagesDeSalle } from '../pages.js';
import { attenuer, colorer, PALETTE, RESET } from './ansi.js';
import { cadre, largeurUtile } from './cadre.js';
import { commandeCurl, commandeSouvenir, jaugeMemoire, ligneCommande, slugSalle, URL_SITE } from './commun.js';
import { completer } from './largeur.js';
import { titreEnGrand } from './titre.js';

const { cyan, magenta, texte, doux, neutre } = PALETTE;
const pale = (t) => colorer(t, doux);

/** Brouillage fixe (le futur s'efface) : un caractère sur deux devient un glyphe. */
function brouiller(chaine) {
  const glyphes = '§¤¦#%&';
  return Array.from(chaine, (caractere, i) => (i % 2 === 1 ? glyphes[(caractere.codePointAt(0) + i) % glyphes.length] : caractere)).join('');
}

/** Bloc 1 : le grand titre encadré, avec la frise 2006 → 2046. */
function blocTitre(salles) {
  const couleurs = salles.map((salle) => salle.couleur);
  const utile = largeurUtile();
  const [musee, progres] = titreEnGrand(couleurs);

  // Frise : le passé est net, le futur se dissout
  const frise =
    colorer('2006 ', texte, { gras: true }) +
    colorer('━'.repeat(22), neutre) +
    colorer(' 2026 ', cyan, { gras: true }) +
    colorer('━━━━━━', attenuer(magenta, 0.9)) +
    colorer('┅┅┅┅', attenuer(magenta, 0.6)) +
    colorer('╍ ╍', attenuer(magenta, 0.4)) +
    colorer(` ${brouiller('2046')}`, attenuer(magenta, 0.75));

  const lignes = [
    '',
    ...musee.map((l) => completer(l, utile, 'centre')),
    '',
    ...progres.map((l) => completer(l, utile, 'centre')),
    '',
    completer(colorer('A R C H I V E S   D E   2 0 4 6', texte, { gras: true }), utile, 'centre'),
    completer(pale('borne terminal · 7 salles · 40 ans de progrès'), utile, 'centre'),
    '',
    completer(frise, utile, 'centre'),
    completer(colorer('le futur s’efface…', attenuer(magenta, 0.75)), utile, 'centre'),
    '',
  ];
  return cadre(lignes, { couleur: cyan });
}

/** Bloc 2 : le propos, en 3 lignes. */
function blocPropos() {
  return [
    `  ${colorer('Une IA nous a projetés en 2046, puis ramenés en 2026.', texte, { gras: true })}`,
    `  ${colorer('Nos souvenirs du futur s’effacent : ce musée les garde en vie.', texte)}`,
    `  ${colorer('40 ans de réussites humaines, 7 salles, et c’est toi qui choisis la suite.', texte)}`,
  ];
}

/** Bloc 3 : jauge de mémoire collective (magenta, partagée avec le web). */
function blocJauge(memoire) {
  return jaugeMemoire(memoire).map((ligne) => `  ${ligne}`);
}

/** Bloc 4 : les 7 salles, dans leur couleur, avec leur chemin. */
function blocSalles(archives) {
  const lignes = archives.salles.map((salle) => {
    const pages = pagesDeSalle(archives, salle.numero);
    const numero = colorer(String(salle.numero), salle.couleur, { gras: true });
    const nom = completer(colorer(salle.nom, salle.couleur, { gras: true }), 28);
    let infos;
    if (pages.length === 0) {
      infos = colorer('░▒ en restauration', attenuer(doux, 0.7));
    } else {
      const premiere = pages[0].annee;
      const derniere = pages[pages.length - 1].annee;
      const fin = estFutur(derniere) ? colorer(String(derniere), cyan) : pale(String(derniere));
      infos = colorer(`${pages.length} souv.`, texte) + pale(` ${premiere} → `) + fin;
    }
    return `${numero}  ${nom} ${completer(infos, 20)}  ${colorer(`/salle/${slugSalle(salle)}`, cyan)}`;
  });
  return cadre(lignes, { style: 'simple', couleur: neutre, titre: 'LES 7 SALLES' });
}

/** Bloc 5 : les commandes curl disponibles (toutes : /aide). */
function blocCommandes(archives) {
  const utile = largeurUtile();
  const premiere = archives.pages[0];
  const futur = archives.pages.find((p) => estFutur(p.annee)) ?? premiere;
  const salle = archives.salles.find((s) => s.numero === premiere?.salle) ?? archives.salles[0];
  const commandes = [
    ['Le plan du musée', commandeCurl('/plan'), cyan],
    [`Entrer dans la salle ${salle.numero}`, commandeCurl(`/salle/${slugSalle(salle)}`), cyan],
    ['Lire une page du livre', commandeCurl(`/page/${premiere?.id ?? '{id}'}`), cyan],
    ['Restaurer un souvenir (mémoire partagée)', commandeSouvenir(futur?.id ?? '{id}'), magenta],
    ['Toutes les commandes', commandeCurl('/aide'), cyan],
  ];

  const lignes = [];
  commandes.forEach(([role, commande, couleur], index) => {
    if (index > 0) lignes.push('');
    lignes.push(colorer(`› ${role}`, texte, { gras: true }), ligneCommande(commande, utile, { couleur }));
  });
  lignes.push('', pale('Astuce : ajoute « | less -R » pour faire défiler.'));
  return cadre(lignes, { couleur: cyan, titre: 'COMMANDES', couleurTitre: cyan });
}

/** Bloc 6 : pied de page. */
function blocPied() {
  return [
    `  ${pale('Version complète dans un navigateur :')} ${colorer(`${URL_SITE}/`, cyan)}`,
    `  ${pale('Aucun cookie, aucun traceur. Nuit de l’Info 2026 · équipe RonflexCorp')}`,
  ];
}

/**
 * Compose l'écran d'accueil complet.
 * @param {{ salles: object[], pages: object[] }} archives
 * @param {object|null} [memoire]  mémoire collective (null si indisponible)
 * @returns {string} texte UTF-8 avec couleurs ANSI, lignes ≤ 80 colonnes
 */
export function ecranAccueil(archives, memoire = null) {
  const lignes = [
    '',
    ...blocTitre(archives.salles),
    '',
    ...blocPropos(),
    '',
    ...blocJauge(memoire),
    '',
    ...blocSalles(archives),
    '',
    ...blocCommandes(archives),
    '',
    ...blocPied(),
    '',
  ];
  // RESET final : le terminal du visiteur retrouve ses couleurs
  return `${lignes.join('\n')}${RESET}\n`;
}

export { URL_SITE };
