/* =============================================================================
   Écran /{salle}/{id} : une page du livre-jeu, ses choix numérotés et la
   commande curl de chacun. Les pages après 2026 sont « corrompues ».
   ============================================================================= */

import { estFutur } from '../pages.js';
import { attenuer, colorer, RESET } from './ansi.js';
import { cadre, largeurUtile } from './cadre.js';
import {
  commandeCurl, commandeSouvenir, corrompre, cyan, doux, ligneCommande, magenta, neutre,
  pied, restaurationsRestantes, routePage, tauxCorruption, texte, titrePage,
} from './commun.js';
import { envelopper } from './largeur.js';

/** Route d'un choix : « accueil » mène à la racine. */
export function routeDe(archives, vers) {
  if (vers === 'accueil') return '/';
  const cible = archives.pages.find((p) => p.id === vers);
  return cible ? routePage(archives, cible) : `/page/${vers}`;
}

/**
 * @param {{ salles: object[], pages: object[] }} archives
 * @param {object} page
 * @param {object|null} memoire  mémoire collective (ou null si indisponible)
 */
export function ecranPage(archives, page, memoire) {
  const salle = archives.salles.find((s) => s.numero === page.salle);
  const couleur = salle?.couleur ?? neutre;
  const utile = largeurUtile();
  const taux = tauxCorruption(page, memoire);
  const futur = estFutur(page.annee);

  // --- La page elle-même
  const corps = [
    // Les pages de fin n'ont pas d'année : seulement le titre
    (Number.isInteger(page.annee)
      ? colorer(String(page.annee), couleur, { gras: true }) + colorer('  ·  ', neutre)
      : '') +
      colorer(titrePage(page, utile - 9), texte, { gras: true }),
  ];
  if (futur) {
    corps.push(taux > 0
      ? colorer('▒ souvenir du futur · données partiellement corrompues', attenuer(magenta, 0.85))
      : colorer('✓ souvenir du futur · entièrement restauré', cyan));
  }
  page.texte.split(/\n\s*\n/).filter((p) => p.trim()).forEach((paragraphe, i) => {
    corps.push('');
    envelopper(paragraphe.trim(), utile).forEach((ligne, j) => corps.push(corrompre(ligne, taux, `${page.id}-${i}-${j}`)));
  });
  if (page.image?.alt) {
    corps.push('');
    envelopper(`Illustration : ${page.image.alt}`, utile - 2).forEach((ligne, j) =>
      corps.push(colorer(j === 0 ? '▣ ' : '  ', neutre) + colorer(ligne, doux)));
  }

  const lignes = [
    '',
    ...cadre(corps, { couleur, titre: salle
      ? `SALLE ${page.salle} · ${salle.nom.toUpperCase()}`
      : (typeof page.fin === 'number' ? 'FIN DE LA VISITE' : 'HORS SALLE'), couleurTitre: couleur }),
  ];

  // --- Restaurer ce souvenir (pages du futur)
  if (futur) {
    const restant = restaurationsRestantes(page, memoire);
    const fois = memoire?.pages?.[page.id] ?? 0;
    const etat = !memoire
      ? 'Mémoire collective hors ligne : réessaie dans un instant.'
      : restant > 0
        ? `Restauré ${fois} fois par les visiteurs. Encore ${restant} pour le rendre net.`
        : `Restauré ${fois} fois par les visiteurs. Il est net : merci !`;
    lignes.push('', ...cadre([
      colorer(etat, magenta),
      ligneCommande(commandeSouvenir(page.id), utile, { retrait: 0, couleur: magenta }),
    ], { style: 'simple', couleur: attenuer(magenta, 0.8), titre: 'RESTAURER CE SOUVENIR', couleurTitre: magenta }));
  }

  // --- Les choix, numérotés
  const choix = [];
  page.choix.forEach((c, i) => {
    const cible = archives.pages.find((p) => p.id === c.vers);
    const portail = cible && estFutur(cible.annee);
    if (i > 0) choix.push('');
    choix.push(
      colorer(`[${i + 1}] `, portail ? cyan : neutre, { gras: true }) + colorer(c.label, texte, { gras: true }) +
        (portail ? colorer('  ◇ portail temporel', cyan) : ''),
      ligneCommande(commandeCurl(routeDe(archives, c.vers)), utile, { retrait: 4 }),
    );
  });
  lignes.push('', ...cadre(choix, { style: 'simple', couleur: neutre, titre: 'ET MAINTENANT ?' }));

  lignes.push('', ...pied(), '');
  return `${lignes.join('\n')}${RESET}\n`;
}
