/* =============================================================================
   Écrans « dossier » de la version terminal, repris de la pull request curl :
     /salle/{nom}/dossier     tout le dossier thématique de la salle
     /salle/{nom}/{section}   une section : notions, frise, situation,
                              jalons, scenographie
     /insolite                la collection insolite (page cachée)

   Mêmes règles que les autres écrans : au plus 80 colonnes, aucun « < »,
   cadres ╔═╗, couleurs de la DA, écran fixe. Contenu : lib/dossiers.js.
   ============================================================================= */

import { ANNEE_PRESENT } from '../pages.js';
import { attenuer, colorer, RESET } from './ansi.js';
import { cadre, largeurUtile } from './cadre.js';
import { commandeCurl, cyan, doux, ligneCommande, magenta, pied, slugSalle, texte } from './commun.js';
import { completer, envelopper } from './largeur.js';
import { ordreJalon, SECTIONS } from '../dossiers.js';

/** Largeur du texte hors cadre (marge de sécurité sous les 80 colonnes). */
const LARGEUR = 78;

/** Libellés des types de jalon (les mêmes que les badges du site). */
const LIBELLES = {
  prevu: 'Prévu',
  objectif: 'Objectif',
  prevision: 'Prévision',
  scenario: 'Scénario',
  incertain: 'Incertain',
  question_ouverte: 'Question ouverte',
  en_cours: 'En cours',
};

/**
 * Coupe un texte brut en lignes de LARGEUR colonnes, avec un préfixe sur la
 * première ligne et un retrait de même largeur sur les suivantes.
 */
function bloc(texteBrut, { retrait = 2, premier = null, couleur = texte } = {}) {
  const debut = premier ?? ' '.repeat(retrait);
  const marge = ' '.repeat(Array.from(debut).length);
  return envelopper(String(texteBrut), LARGEUR - marge.length)
    .map((ligne, i) => (i === 0 ? debut : marge) + colorer(ligne, couleur));
}

/** Intertitre de section : ── NOTIONS ─────── */
function intertitre(titre, couleur) {
  const tete = `── ${titre.toUpperCase()} `;
  return colorer(tete, couleur, { gras: true }) + colorer('─'.repeat(LARGEUR - Array.from(tete).length), attenuer(couleur, 0.6));
}

/** Une source : titre, puis l'adresse (coupée seulement si elle dépasse). */
function source(src, retrait) {
  return [
    ...bloc(`Source : ${src.titre}`, { retrait, couleur: doux }),
    ...bloc(src.url, { retrait: retrait + 2, couleur: attenuer(doux, 0.8) }),
  ];
}

/** « Voir aussi » vers le dossier d'une autre salle. */
function renvoi(element, contexte) {
  if (!element.voir_salle) return [];
  const cible = contexte.dossiers.salles.find((s) => s.id === element.voir_salle);
  const salle = cible && contexte.archives.salles.find((s) => s.numero === cible.numero);
  if (!salle) return [];
  return [`    ${colorer('↗ voir aussi', doux)} ${colorer(commandeCurl(`/salle/${slugSalle(salle)}/dossier`), cyan)}`];
}

/* ---------- Les 5 sections ---------- */

function notions(dossier, contexte) {
  const lignes = [];
  let categorie;
  for (const n of dossier.notions) {
    if (n.categorie && n.categorie !== categorie) {
      lignes.push(`  ${colorer(n.categorie.toUpperCase(), doux, { gras: true })}`, '');
    }
    categorie = n.categorie;
    lignes.push(`  ${colorer('▸', contexte.couleur)} ${colorer(n.titre, texte, { gras: true })}`,
      ...bloc(n.texte, { retrait: 4 }), ...renvoi(n, contexte), '');
  }
  return lignes;
}

function frise(dossier, contexte) {
  const lignes = [];
  for (const e of [...dossier.frise_2006_2026].sort((a, b) => Number(a.annee) - Number(b.annee))) {
    const prefixe = `  ${e.annee} │ `;
    const [premiere, ...suite] = bloc(e.etape, { premier: prefixe });
    lignes.push(premiere.replace(String(e.annee), colorer(String(e.annee), contexte.couleur, { gras: true })), ...suite);
    if (e.source) lignes.push(...source(e.source, 9));
  }
  return [...lignes, ''];
}

function situation(dossier, contexte) {
  const lignes = [];
  for (const s of dossier.situation_fin_2026) {
    const marque = s.a_verifier ? colorer('  [À VÉRIFIER]', attenuer(magenta, 0.85)) : '';
    lignes.push(`  ${colorer('▸', contexte.couleur)} ${colorer(s.sujet, texte, { gras: true })}${marque}`,
      ...bloc(s.texte, { retrait: 4 }), ...renvoi(s, contexte));
    for (const src of s.sources ?? []) lignes.push(...source(src, 4));
    lignes.push('');
  }
  return lignes;
}

function jalons(dossier, contexte) {
  const lignes = [];
  for (const j of [...dossier.jalons_2026_2046].sort((a, b) => ordreJalon(a) - ordreJalon(b))) {
    // Le futur (après 2026) est en magenta atténué : « le futur s'efface »
    const futur = ordreJalon(j) > ANNEE_PRESENT;
    const date = colorer(j.date, futur ? attenuer(magenta, 0.9) : contexte.couleur, { gras: true });
    lignes.push(`  ${date}  ${colorer(`◇ ${LIBELLES[j.type] ?? j.type}`, cyan)}`,
      ...bloc(j.jalon, { retrait: 4 }),
      ...bloc(`Statut : ${j.statut}`, { retrait: 4, couleur: doux }));
    // « base » et « source » sont facultatifs (« source » peut valoir null)
    if (j.base) lignes.push(...bloc(`Sur quoi repose cette date : ${j.base}`, { retrait: 4, couleur: doux }));
    if (j.source) lignes.push(...source(j.source, 4));
    lignes.push(...renvoi(j, contexte), '');
  }
  // Légende des seuls types présents dans la salle
  const presents = new Set(dossier.jalons_2026_2046.map((j) => j.type));
  lignes.push(`  ${colorer('Légende', doux, { gras: true })}`);
  for (const [cle, sens] of Object.entries(contexte.dossiers.conventions.types_de_jalon)) {
    if (presents.has(cle)) lignes.push(...bloc(sens, { premier: `    ${completer(LIBELLES[cle] ?? cle, 17)} `, couleur: doux }));
  }
  return [...lignes, ''];
}

function scenographie(dossier) {
  return [...dossier.idees_scenographie.flatMap((idee) => bloc(idee, { premier: '  - ' })), ''];
}

const RENDUS = { notions, frise, situation, jalons, scenographie };

/** La section existe-t-elle ? (« dossier » = toutes les sections) */
export const sectionConnue = (section) => section === 'dossier' || section in RENDUS;

/* ---------- Écrans complets ---------- */

/**
 * /salle/{nom}/dossier ou /salle/{nom}/{section}
 * @param {{ salles: object[] }} archives   data/salles.json
 * @param {object} dossiers                  docs/themes-musee.json
 * @param {object} salle                     salle de data/salles.json
 * @param {object} dossier                   salle de docs/themes-musee.json
 * @param {string} section                   « dossier » ou une clé de SECTIONS
 */
export function ecranDossier(archives, dossiers, salle, dossier, section) {
  const couleur = salle.couleur;
  const utile = largeurUtile();
  const slug = slugSalle(salle);
  const contexte = { archives, dossiers, couleur };
  const sous = section === 'dossier' ? 'dossier thématique complet' : SECTIONS[section].toLowerCase();

  const lignes = ['', ...cadre([
    '',
    completer(colorer(`D O S S I E R   ·   S A L L E   ${salle.numero}`, couleur, { gras: true }), utile, 'centre'),
    completer(colorer(salle.nom.toUpperCase(), texte, { gras: true }), utile, 'centre'),
    completer(colorer(sous, doux), utile, 'centre'),
    '',
  ], { couleur }), '', ...bloc(dossier.resume, { retrait: 2, couleur: doux }), ''];

  for (const cle of section === 'dossier' ? Object.keys(RENDUS) : [section]) {
    lignes.push(intertitre(SECTIONS[cle], couleur), '', ...RENDUS[cle](dossier, contexte));
  }

  // Navigation : chaque section a sa commande
  lignes.push(intertitre('Navigation', cyan), '');
  for (const cle of ['dossier', ...Object.keys(SECTIONS)]) {
    lignes.push(`  ${colorer(completer(cle, 14), cle === section ? cyan : doux)}${ligneCommande(commandeCurl(`/salle/${slug}/${cle}`), LARGEUR - 16, { retrait: 0 })}`);
  }
  lignes.push(`  ${colorer(completer('salle', 14), doux)}${ligneCommande(commandeCurl(`/salle/${slug}`), LARGEUR - 16, { retrait: 0 })}`);
  lignes.push('', ...pied(), '');
  return `${lignes.join('\n')}${RESET}\n`;
}

/** Section inconnue dans /salle/{nom}/{section}. */
export function ecranSectionInconnue(salle, section) {
  const slug = slugSalle(salle);
  return ['', ...cadre([
    colorer(`Aucune section « ${String(section).slice(0, 30)} » dans ce dossier.`, texte, { gras: true }),
    '',
    colorer('Sections : dossier · notions · frise · situation · jalons · scenographie', doux),
    '',
    ligneCommande(commandeCurl(`/salle/${slug}/dossier`), largeurUtile(), { retrait: 0 }),
  ], { couleur: magenta, titre: 'SECTION INTROUVABLE', couleurTitre: magenta }), '', ...pied(), ''].join('\n') + `${RESET}\n`;
}

/** /insolite : la collection insolite (page cachée, absente des menus). */
export function ecranInsolite(dossiers) {
  const c = dossiers.collection_insolite;
  const utile = largeurUtile();
  const lignes = ['', ...cadre([
    '',
    completer(colorer('C O L L E C T I O N   I N S O L I T E', cyan, { gras: true }), utile, 'centre'),
    completer(colorer('page cachée · inventions réelles de 2026', doux), utile, 'centre'),
    '',
  ], { couleur: cyan }), ''];
  lignes.push(...bloc(c.description, { retrait: 2, couleur: doux }));
  if (c.a_verifier) lignes.push(`  ${colorer('[À VÉRIFIER] détails et sources à compléter', attenuer(magenta, 0.85))}`);
  lignes.push('');
  for (const o of c.objets) {
    lignes.push(`  ${colorer('▸', cyan)} ${colorer(o.nom, texte, { gras: true })}`, ...bloc(o.description, { retrait: 4, couleur: doux }), '');
  }
  lignes.push(`  ${colorer('Plan du musée :', doux)} ${colorer(commandeCurl('/plan'), cyan)}`, ...pied(), '');
  return `${lignes.join('\n')}${RESET}\n`;
}
