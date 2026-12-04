/* =============================================================================
   Écran /aide : toutes les commandes du musée.
   ============================================================================= */

import { estFutur } from '../pages.js';
import { colorer, RESET } from './ansi.js';
import { cadre, largeurUtile } from './cadre.js';
import {
  commandeCurl, commandeSouvenir, cyan, doux, ligneCommande, magenta, neutre, slugSalle, texte, routePage,
} from './commun.js';
import { envelopper } from './largeur.js';
import { tableau } from './tableau.js';

export function ecranAide(archives) {
  const utile = largeurUtile();
  const premiere = archives.pages[0];
  const futur = archives.pages.find((p) => estFutur(p.annee)) ?? premiere;
  const salleExemple = archives.salles.find((s) => s.numero === premiere?.salle) ?? archives.salles[0];

  const lignes = ['', ...cadre([
    colorer('AIDE · TOUTES LES COMMANDES DU MUSÉE', cyan, { gras: true }),
    colorer('Chaque écran tient en 80 colonnes. Aucune inscription, aucun cookie.', doux),
  ], { couleur: cyan })];

  lignes.push('', ...tableau({
    colonnes: [
      { titre: 'Chemin', largeur: 22 },
      { titre: 'Écran', largeur: 49 },
    ],
    lignes: [
      [{ texte: '/', couleur: cyan }, 'Accueil : le musée, ses salles, la mémoire'],
      [{ texte: '/plan', couleur: cyan }, 'Plan ASCII du musée, salle par salle'],
      [{ texte: '/{salle}', couleur: cyan }, 'Une salle : 3 portails (2006, 2026, 2046) et ses inventions'],
      [{ texte: '/{salle}/dossier', couleur: cyan }, 'Dossier de la salle ; ou une section : notions, frise, situation, jalons, scenographie'],
      [{ texte: '/{salle}/{id}', couleur: cyan }, 'Un module : une page du livre-jeu et ses choix numérotés'],
      [{ texte: 'POST /souvenir', couleur: magenta }, 'Restaure un souvenir : +1 à la mémoire collective, visible ici et sur le web'],
      [{ texte: '/api/souvenirs', couleur: magenta }, 'La mémoire collective en JSON (utilisée par le site)'],
      [{ texte: '/aide', couleur: cyan }, 'Cet écran'],
    ],
  }));

  // Noms de salles acceptés, chacun dans sa couleur
  const noms = archives.salles.map((s) => slugSalle(s));
  const decoupe = envelopper(`Salles : ${noms.join(' · ')}`, 76);
  lignes.push('', ...decoupe.map((ligne) => `  ${ligne.replace(/[a-z]+/g, (mot) => {
    const salle = archives.salles.find((s) => slugSalle(s) === mot);
    return salle ? colorer(mot, salle.couleur, { gras: true }) : colorer(mot, doux);
  }).replace(/·/g, colorer('·', neutre))}`));

  const exemples = [
    ['Accueil', commandeCurl('/')],
    ['Plan', commandeCurl('/plan')],
    [`Salle ${salleExemple.numero}`, commandeCurl(`/${slugSalle(salleExemple)}`)],
    ['Jalons 2026–2046', commandeCurl(`/${slugSalle(salleExemple)}/jalons`)],
    ['Une page', commandeCurl(premiere ? routePage(archives, premiere) : '/{salle}/{id}')],
    ['Restaurer', commandeSouvenir(futur?.id ?? '{id}')],
    ['Mémoire (JSON)', commandeCurl('/api/souvenirs')],
  ];
  const corps = [];
  exemples.forEach(([titre, commande], i) => {
    if (i > 0) corps.push('');
    corps.push(colorer(`› ${titre}`, texte, { gras: true }), ligneCommande(commande, utile, { couleur: titre === 'Restaurer' ? magenta : cyan }));
  });
  corps.push('', colorer('Options : ?couleurs=non pour un texte sans couleurs ;', doux),
    colorer('« | less -R » pour faire défiler un long écran.', doux));
  lignes.push('', ...cadre(corps, { couleur: neutre, titre: 'EXEMPLES', couleurTitre: cyan }), '');
  return `${lignes.join('\n')}${RESET}\n`;
}
