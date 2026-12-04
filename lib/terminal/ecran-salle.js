/* =============================================================================
   Écran /{salle} : la salle, ses 3 portails (2006 / 2026 / 2046) et le
   tableau de ses inventions.
   ============================================================================= */

import { ANNEE_PRESENT, estFutur, pagesDeSalle } from '../pages.js';
import { attenuer, colorer, RESET } from './ansi.js';
import { cadre, coteACote, largeurUtile } from './cadre.js';
import {
  commandeCurl, corrompre, cyan, doux, ligneCommande, magenta, neutre, pied, routePage, slugSalle,
  tauxCorruption, texte, titrePage,
} from './commun.js';
import { completer } from './largeur.js';
import { tableau } from './tableau.js';

/** Les 3 portails temporels d'une salle. */
const PORTAILS = [
  { annee: 2006, epoque: 'le passé', garde: (a) => a < ANNEE_PRESENT },
  { annee: 2026, epoque: 'le présent', garde: (a) => a === ANNEE_PRESENT },
  { annee: 2046, epoque: 'le futur', garde: (a) => a > ANNEE_PRESENT },
];

export function ecranSalle(archives, salle, memoire) {
  const pages = pagesDeSalle(archives, salle.numero);
  const couleur = salle.couleur;
  const utile = largeurUtile();
  const lignes = [''];

  // --- En-tête
  const infos = pages.length === 0
    ? 'en cours de restauration'
    : `${pages.length} souvenir${pages.length > 1 ? 's' : ''} · de ${pages[0].annee} à ${pages[pages.length - 1].annee}`;
  lignes.push(...cadre([
    '',
    completer(colorer(`S A L L E   ${salle.numero}`, couleur, { gras: true }), utile, 'centre'),
    completer(colorer(salle.nom.toUpperCase(), texte, { gras: true }), utile, 'centre'),
    completer(colorer(infos, doux), utile, 'centre'),
    '',
  ], { couleur }));

  // --- Les 3 portails, côte à côte
  const boites = PORTAILS.map((portail) => {
    const ouvertes = pages.filter((p) => portail.garde(p.annee));
    const contenu = [
      colorer(`PORTAIL ${portail.annee}`, ouvertes.length ? cyan : neutre, { gras: true }),
      colorer(portail.epoque, doux),
      ouvertes.length
        ? colorer(`${ouvertes.length} souvenir${ouvertes.length > 1 ? 's' : ''}`, texte)
        : colorer('░▒ scellé', attenuer(doux, 0.7)),
      ouvertes.length ? colorer(`entrée : ${ouvertes[0].annee}`, doux) : '',
    ];
    return { portail, ouvertes, boite: cadre(contenu, { largeur: 24, style: 'simple', marge: 1, couleur: ouvertes.length ? cyan : neutre }) };
  });
  lignes.push('', `  ${colorer('LES 3 PORTAILS', cyan, { gras: true })}`, ...coteACote(boites.map((b) => b.boite), 3));
  for (const { portail, ouvertes } of boites) {
    if (!ouvertes.length) continue;
    lignes.push(colorer(`  ${portail.annee} ›`, cyan) + ligneCommande(commandeCurl(routePage(archives, ouvertes[0])), 72, { retrait: 1 }));
  }

  // --- Tableau des inventions
  lignes.push('', `  ${colorer('LES INVENTIONS', couleur, { gras: true })}`);
  if (pages.length === 0) {
    lignes.push(`  ${colorer('Les archives de cette salle se reconstituent. Reviens bientôt !', doux)}`);
  } else {
    lignes.push(...tableau({
      couleurBord: attenuer(couleur, 0.7),
      colonnes: [
        { titre: 'Année', largeur: 5 },
        { titre: 'Invention', largeur: 34 },
        { titre: 'Identifiant', largeur: 18 },
        { titre: 'État', largeur: 8 },
      ],
      lignes: pages.map((page) => {
        const taux = tauxCorruption(page, memoire);
        const etat = !estFutur(page.annee) ? ['net', texte] : taux > 0 ? ['corrompu', attenuer(magenta, 0.85)] : ['restauré', cyan];
        return [
          { texte: String(page.annee), couleur },
          { texte: titrePage(page, 34), rendu: (l, i) => corrompre(l, taux, `${page.id}-t${i}`) },
          { texte: page.id, couleur: doux },
          { texte: etat[0], couleur: etat[1] },
        ];
      }),
    }));
    lignes.push(`  ${colorer('Lire une invention :', doux)}`, ligneCommande(commandeCurl(`/${slugSalle(salle)}/{identifiant}`), 78, { retrait: 2 }));
  }

  // Dossier thématique de la salle (notions, situation 2026, jalons…)
  lignes.push('', `  ${colorer('Dossier de la salle (notions, situation 2026, jalons 2026–2046) :', doux)}`,
    ligneCommande(commandeCurl(`/${slugSalle(salle)}/dossier`), 78, { retrait: 2 }));
  lignes.push('', `  ${colorer('Plan du musée :', doux)} ${colorer(commandeCurl('/plan'), cyan)}`);
  lignes.push(...pied(), '');
  return `${lignes.join('\n')}${RESET}\n`;
}

/** Écran d'erreur quand la salle n'existe pas. */
export function ecranSalleInconnue(archives, nom) {
  const noms = archives.salles.map((s) => colorer(slugSalle(s), s.couleur)).join(colorer(' · ', neutre));
  return [
    '',
    ...cadre([
      colorer(`Aucune salle « ${String(nom).slice(0, 30)} » dans les archives.`, texte, { gras: true }),
      '',
      colorer('Salles disponibles :', doux),
      noms,
      '',
      ligneCommande(commandeCurl('/espace'), largeurUtile(), { retrait: 0 }),
    ], { couleur: magenta, titre: 'SALLE INTROUVABLE', couleurTitre: magenta }),
    '',
    ...pied(),
    '',
  ].join('\n') + `${RESET}\n`;
}
