/* =============================================================================
   Fiche d'archive : une invention « scannée » par la borne du musée.

   Champs lus dans la page (data/pages.json) :
     titre   (facultatif) nom de l'invention ; à défaut « Salle, année »
     annee   année de la fiche
     image   { src, alt } ou null
     texte   paragraphes séparés par une ligne vide
     source  (facultatif) texte, ou { "texte": "…", "url": "https://…" }
     statut  (facultatif) "verifie" ou "annonce" ; à défaut : « Annoncé »
             après 2026, « Vérifié » jusqu'en 2026
     prevision (fiches futures) type de prévision : remplace « Annoncé »
             dans le badge (« Prévu », « Objectif », « Scénario »…)
     base    (fiches futures) sur quoi repose la date : ligne sous la source

   Une page du futur pas encore ouverte arrive « corrompue » : les blocs à
   décoder sont renvoyés dans aRestaurer (voir corruption.js).
   ============================================================================= */

import { creerDate, creerTexteCorrompu, restaurerImage } from './corruption.js';
import { creer, creerDecoratif, estFutur, separateur } from './outils.js';

/** Libellés des badges. */
const STATUTS = {
  verifie: { libelle: 'Vérifié', explication: 'fait vérifié' },
  annonce: { libelle: 'Annoncé', explication: 'annoncé, pas encore réalisé' },
  'a-verifier': { libelle: 'À vérifier', explication: 'source encore à confirmer' },
};

/** Fiches futures : le badge dit de quel genre de prévision il s'agit (champ "prevision"). */
const PREVISIONS = {
  prevu: 'Prévu',
  objectif: 'Objectif',
  prevision: 'Prévision',
  scenario: 'Scénario',
  incertain: 'Incertain',
  question_ouverte: 'Question ouverte',
  en_cours: 'En cours',
};

/** Statut d'une page : champ "statut", sinon déduit de l'année. */
export const statutDe = (page) =>
  (STATUTS[page.statut] ? page.statut : estFutur(page.annee) ? 'annonce' : 'verifie');

/**
 * @param {object} page
 * @param {{ nomSalle: string, corrompue: boolean }} options
 * @returns {{ element: HTMLElement, aRestaurer: HTMLElement[] }}
 */
export function creerFiche(page, { nomSalle, corrompue }) {
  const aRestaurer = [];
  const fiche = creer('article', 'fiche biseau');
  fiche.dataset.salle = String(page.salle);
  fiche.setAttribute('aria-labelledby', 'page-titre');
  // Balayage du scanner, joué une fois à l'ouverture (décoratif)
  fiche.append(creerDecoratif('div', 'fiche-scan'));

  // --- En-tête : référence d'archive, titre, année, badge
  const entete = creer('header', 'fiche-entete');
  const reference = creer('p', 'fiche-reference');
  reference.append(
    creer('span', '', Number.isInteger(page.salle)
      ? `Fiche d'archive · Salle ${page.salle} · ${nomSalle}`
      : 'Fiche d\'archive · Hors salle'), // accueil, page cachée
  );

  const titre = creer('h1', 'fiche-titre');
  titre.id = 'page-titre';
  titre.tabIndex = -1;
  const nom = page.titre || `${nomSalle}, ${page.annee}`;
  if (corrompue) {
    const bloc = creerTexteCorrompu(nom);
    titre.append(bloc);
    aRestaurer.push(bloc);
  } else {
    titre.append(nom);
  }

  const meta = creer('p', 'fiche-meta');
  const date = creerDate(page.annee, corrompue);
  if (corrompue) aRestaurer.push(date);
  const statut = statutDe(page);
  const badge = creer('span', `badge badge-${statut}`);
  badge.append(creerDecoratif('span', 'badge-icone', { verifie: '✓', 'a-verifier': '?' }[statut] ?? '◇'),
    (statut === 'annonce' && PREVISIONS[page.prevision]) || STATUTS[statut].libelle);
  meta.append(creer('span', 'sr-only', 'Année '), date, separateur(), creer('span', 'sr-only', 'Statut : '), badge);

  entete.append(reference, titre, meta);
  fiche.append(entete);

  // --- Image
  if (page.image && page.image.src) {
    const figure = creer('figure', 'fiche-image page-image');
    const image = creer('img');
    image.src = page.image.src;
    image.alt = page.image.alt ?? '';
    image.decoding = 'async';
    figure.append(image);
    if (corrompue) {
      figure.classList.add('est-corrompu');
      restaurerImage(figure, 400);
    }
    fiche.append(figure);
  }

  // --- Texte
  const texte = creer('div', 'fiche-texte');
  for (const paragraphe of String(page.texte ?? '').split(/\n\s*\n/)) {
    if (!paragraphe.trim()) continue;
    if (corrompue) {
      const bloc = creerTexteCorrompu(paragraphe.trim(), 'p');
      texte.append(bloc);
      aRestaurer.push(bloc);
    } else {
      texte.append(creer('p', '', paragraphe.trim()));
    }
  }
  fiche.append(texte);

  // --- Source
  const source = creerSource(page.source);
  if (source) fiche.append(source);
  // --- Sur quoi repose la date (fiches futures, champ "base")
  if (page.base) {
    const base = creer('p', 'fiche-source');
    base.append(creer('span', 'fiche-source-libelle', 'Sur quoi repose cette date : '), page.base);
    fiche.append(base);
  }

  return { element: fiche, aRestaurer };
}

/** Ligne « Source : … » (lien si une adresse http(s) est fournie). */
function creerSource(source) {
  if (!source) return null;
  const texte = typeof source === 'string' ? source : source.texte;
  const url = typeof source === 'object' ? source.url : null;
  if (!texte && !url) return null;

  const ligne = creer('p', 'fiche-source');
  ligne.append(creer('span', 'fiche-source-libelle', 'Source : '));
  if (url && /^https?:\/\//.test(url)) {
    // Simple lien : rien n'est chargé depuis l'autre site tant qu'on ne clique pas
    const lien = creer('a', '', texte || url);
    lien.href = url;
    lien.rel = 'noopener noreferrer';
    ligne.append(lien);
  } else {
    ligne.append(texte);
  }
  return ligne;
}
