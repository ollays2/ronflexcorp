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
import { completer, envelopper, largeurVisible, LARGEUR_MAX } from './largeur.js';
import { titreEnGrand } from './titre.js';

export const URL_SITE = 'https://ronflexcorp.vercel.app';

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

/** Bloc 3 : jauge de mémoire (magenta) = salles déjà restaurées. */
function blocJauge(archives) {
  const total = archives.salles.length;
  const ouvertes = archives.salles.filter((s) => pagesDeSalle(archives, s.numero).length > 0).length;
  const segments = archives.salles
    .map((_, i) => (i < ouvertes ? colorer('██', magenta) : colorer('░░', attenuer(magenta, 0.5))))
    .join(' ');
  return [
    `  ${colorer('MÉMOIRE DU FUTUR', magenta, { gras: true })}  ${segments}  ` +
      colorer(`${ouvertes} salle${ouvertes > 1 ? 's' : ''} sur ${total} restaurée${ouvertes > 1 ? 's' : ''}`, magenta),
  ];
}

/** Bloc 4 : les 7 salles, dans leur couleur. */
function blocSalles(archives) {
  const lignes = archives.salles.map((salle) => {
    const pages = pagesDeSalle(archives, salle.numero);
    const numero = colorer(String(salle.numero), salle.couleur, { gras: true });
    const nom = completer(colorer(salle.nom, salle.couleur, { gras: true }), 30);
    let infos;
    if (pages.length === 0) {
      infos = colorer('░▒ en restauration', attenuer(doux, 0.7));
    } else {
      const premiere = pages[0].annee;
      const derniere = pages[pages.length - 1].annee;
      const fin = estFutur(derniere) ? colorer(String(derniere), cyan) : pale(String(derniere));
      infos =
        colorer(`${pages.length} souvenir${pages.length > 1 ? 's' : ''}`, texte) +
        pale(`  ${premiere} → `) + fin;
    }
    return `${numero}  ${nom} ${infos}`;
  });
  return cadre(lignes, { style: 'simple', couleur: neutre, titre: 'LES 7 SALLES' });
}

/** Bloc 5 : les commandes curl disponibles. */
function blocCommandes(archives) {
  const exemple = archives.pages[0]?.id ?? 'id-de-page';
  const utile = largeurUtile();
  const commandes = [
    ['/', 'Cet accueil', true],
    ['/salles', 'Les 7 salles', false],
    ['/salle/6', 'Une salle et ses souvenirs', false],
    [`/page/${exemple}`, 'Une page du livre', false],
  ];

  const lignes = [];
  commandes.forEach(([route, role, disponible], index) => {
    if (index > 0) lignes.push('');
    const titre = colorer(`› ${role}`, disponible ? cyan : texte, { gras: true });
    const etat = disponible ? colorer('disponible', cyan) : pale('bientôt');
    lignes.push(
      titre + completer(etat, utile - largeurVisible(titre), 'droite'),
      `  ${colorer('$ ', neutre)}${colorer(`curl -sL ${URL_SITE}${route}`, disponible ? cyan : doux)}`,
    );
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
 * @returns {string} texte UTF-8 avec couleurs ANSI, lignes ≤ 80 colonnes
 */
export function ecranAccueil(archives) {
  const lignes = [
    '',
    ...blocTitre(archives.salles),
    '',
    ...blocPropos(),
    '',
    ...blocJauge(archives),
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

export { LARGEUR_MAX, envelopper };
