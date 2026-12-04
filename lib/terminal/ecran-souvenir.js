/* =============================================================================
   Écrans de POST /souvenir : souvenir restauré, mode d'emploi, erreurs.
   ============================================================================= */

import { estFutur } from '../pages.js';
import { attenuer, colorer, RESET } from './ansi.js';
import { cadre, largeurUtile } from './cadre.js';
import {
  commandeCurl, commandeSouvenir, cyan, doux, jaugeMemoire, ligneCommande, magenta, neutre, pied,
  restaurationsRestantes, texte, titrePage, URL_SITE, routePage,
} from './commun.js';
import { envelopper } from './largeur.js';

const fin = (lignes) => `${['', ...lignes, '', ...pied(), ''].join('\n')}${RESET}\n`;

/** Souvenir restauré : la jauge collective mise à jour. */
export function ecranSouvenirRestaure(archives, page, memoire) {
  const utile = largeurUtile();
  const salle = archives.salles.find((s) => s.numero === page.salle);
  const fois = memoire.pages[page.id] ?? 0;
  const restant = restaurationsRestantes(page, memoire);

  const corps = [
    colorer('✓ ', cyan, { gras: true }) + colorer(`${page.annee} · ${titrePage(page, 50)}`, salle?.couleur ?? texte, { gras: true }),
    colorer(`Merci ! Ce souvenir a été restauré ${fois} fois par les visiteurs.`, texte),
  ];
  if (estFutur(page.annee)) {
    corps.push(colorer(restant > 0
      ? `Encore ${restant} restauration${restant > 1 ? 's' : ''} pour qu’il redevienne net.`
      : 'Il est maintenant entièrement net.', doux));
  }
  if (memoire.progression === 0) corps.push('', colorer(`★ Niveau ${memoire.niveau} atteint : la mémoire revient !`, magenta, { gras: true }));
  corps.push('', ...jaugeMemoire(memoire), '',
    colorer('Voir l’effet en terminal :', doux),
    ligneCommande(commandeCurl(routePage(archives, page)), utile, { retrait: 0 }),
    colorer('Et sur le web :', doux),
    `  ${colorer(`${URL_SITE}/#page=${page.id}`, cyan)}`);

  return fin(cadre(corps, { couleur: magenta, titre: 'SOUVENIR RESTAURÉ', couleurTitre: magenta }));
}

/** Mode d'emploi (GET /souvenir, ou POST sans identifiant). */
export function ecranSouvenirAide(archives, memoire) {
  const utile = largeurUtile();
  const exemple = archives.pages.find((p) => estFutur(p.annee)) ?? archives.pages[0];
  return fin(cadre([
    colorer('Restaure un souvenir du futur pour toute la communauté.', texte, { gras: true }),
    colorer('Chaque restauration remplit la jauge de mémoire collective,', doux),
    colorer('visible en terminal et sur le site.', doux),
    '',
    ligneCommande(commandeSouvenir(exemple?.id ?? '{id}'), utile, { retrait: 0, couleur: magenta }),
    '',
    ...jaugeMemoire(memoire),
  ], { couleur: magenta, titre: 'RESTAURER UN SOUVENIR', couleurTitre: magenta }));
}

/** Identifiant absent ou inconnu. */
export function ecranSouvenirInconnu(archives, id) {
  const utile = largeurUtile();
  const ids = archives.pages.map((p) => p.id).slice(0, 8).join(' · ');
  return fin(cadre([
    colorer(`Aucun souvenir « ${String(id).slice(0, 40)} » dans les archives.`, texte, { gras: true }),
    '',
    colorer('Identifiants possibles :', doux),
    ...envelopper(ids, utile).map((l) => colorer(l, cyan)),
    '',
    colorer('Toutes les salles et leurs pages :', doux),
    ligneCommande(commandeCurl('/plan'), utile, { retrait: 0 }),
  ], { couleur: neutre, titre: 'SOUVENIR INTROUVABLE', couleurTitre: magenta }));
}

/** Redis indisponible : message clair, jamais d'erreur brute. */
export function ecranMemoireHorsLigne(raison) {
  const utile = largeurUtile();
  return fin(cadre([
    colorer('La mémoire collective est momentanément hors ligne.', texte, { gras: true }),
    ...envelopper(`Raison : ${raison}.`, utile).map((l) => colorer(l, doux)),
    colorer('Ton souvenir n’a pas pu être enregistré. Réessaie dans un instant :', doux),
    'le reste du musée fonctionne normalement.',
  ], { couleur: attenuer(magenta, 0.7), titre: 'MÉMOIRE HORS LIGNE', couleurTitre: magenta }));
}

/** Méthode HTTP non prise en charge. */
export function ecranMethode() {
  return fin(cadre([
    colorer('Utilise POST pour restaurer un souvenir, par exemple :', texte),
    ligneCommande(commandeSouvenir('{id}'), largeurUtile(), { retrait: 0, couleur: magenta }),
  ], { couleur: neutre, titre: 'MÉTHODE NON PRISE EN CHARGE', couleurTitre: magenta }));
}

export { neutre };
