/* =============================================================================
   Éléments communs aux écrans terminal : URL et commandes curl, salles,
   titres des pages, effet « le futur s'efface », jauge de mémoire, pied.
   ============================================================================= */

import { estFutur } from '../pages.js';
import { attenuer, colorer, PALETTE } from './ansi.js';
import { largeurVisible } from './largeur.js';

export const URL_SITE = 'https://ronflexcorp.cesilarochelle.fr';
const { cyan, magenta, texte, doux, neutre } = PALETTE;

/* ---------- Commandes ---------- */

/** curl -sL https://ronflexcorp.cesilarochelle.fr/route */
export const commandeCurl = (route = '/') => `curl -sL ${URL_SITE}${route}`;

/** curl -d "id=…" https://ronflexcorp.cesilarochelle.fr/souvenir */
export const commandeSouvenir = (id) => `curl -d "id=${id}" ${URL_SITE}/souvenir`;

/**
 * Ligne « $ commande » colorée qui tient dans `largeur` colonnes
 * (si besoin, on retire « https:// » : curl -L suit la redirection).
 */
export function ligneCommande(commande, largeur, { retrait = 2, couleur = cyan } = {}) {
  let affichee = commande;
  if (retrait + 2 + largeurVisible(affichee) > largeur) affichee = affichee.replace('https://', '');
  return ' '.repeat(retrait) + colorer('$ ', neutre) + colorer(affichee, couleur);
}

/* ---------- Salles ---------- */

/** « Énergie, climat, transport » → « energie » (premier mot, sans accent). */
export function slugSalle(salle) {
  return salle.nom
    .normalize('NFD').replace(/\p{M}/gu, '')
    .toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)[0];
}

/** Retrouve une salle par son slug, son nom complet ou son numéro. */
export function trouverSalle(salles, nom) {
  const cherche = decodeURIComponent(String(nom ?? '')).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const complet = (s) => s.nom.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return salles.find((s) => String(s.numero) === cherche || slugSalle(s) === cherche || complet(s) === cherche);
}

/** Adresse courte d'une page : /{salle}/{id}, ou /page/{id} hors salle. */
export function routePage(archives, page) {
  const salle = archives.salles.find((s) => s.numero === page.salle);
  return salle ? `/${slugSalle(salle)}/${page.id}` : `/page/${page.id}`;
}

/* ---------- Pages ---------- */

/**
 * Titre court d'une page : champ « titre » s'il existe, sinon le début du
 * texte alternatif de l'image, sinon l'identifiant.
 */
export function titrePage(page, longueur = 34) {
  const brut = page.titre || page.image?.alt?.split(/[,.;:]/)[0] || page.id;
  const titre = brut.trim();
  return Array.from(titre).length > longueur ? `${Array.from(titre).slice(0, longueur - 1).join('')}…` : titre;
}

/* ---------- Effet « le futur s'efface » ---------- */

/**
 * Taux de caractères brouillés d'une page : 0 pour le passé, 12 % pour le
 * futur (lisible), 2 points de moins par restauration collective (net après 6).
 */
export function tauxCorruption(page, memoire) {
  if (!estFutur(page.annee)) return 0;
  const restaurations = memoire?.pages?.[page.id] ?? 0;
  return Math.max(0, 0.12 - 0.02 * restaurations);
}

/** Restaurations restantes avant qu'une page du futur soit nette. */
export const restaurationsRestantes = (page, memoire) =>
  estFutur(page.annee) ? Math.max(0, 6 - (memoire?.pages?.[page.id] ?? 0)) : 0;

const GLYPHES = '#%&§¤¦/\\*';

/**
 * Colore une ligne de texte brut en brouillant une part de ses lettres.
 * Déterministe (même graine → même résultat) : l'écran est fixe.
 */
export function corrompre(ligne, taux, graine = '', couleur = texte) {
  if (taux <= 0) return colorer(ligne, couleur);
  let h = 2166136261;
  for (const c of graine) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;

  let resultat = '';
  let morceau = '';
  const vider = () => { resultat += colorer(morceau, couleur); morceau = ''; };
  for (const caractere of ligne) {
    h = Math.imul(h ^ caractere.codePointAt(0), 16777619) >>> 0;
    if (/[\p{L}\p{N}]/u.test(caractere) && (h % 1000) / 1000 < taux) {
      vider();
      resultat += colorer(GLYPHES[h % GLYPHES.length], attenuer(doux, 0.6));
    } else {
      morceau += caractere;
    }
  }
  vider();
  return resultat;
}

/* ---------- Jauge de mémoire collective (magenta) ---------- */

/**
 * Lignes de la jauge collective, ou un message si Redis est indisponible.
 * @param {object|null} memoire  résultat de lireMemoire()
 */
export function jaugeMemoire(memoire) {
  const titre = colorer('MÉMOIRE COLLECTIVE', magenta, { gras: true });
  if (!memoire) {
    return [`${titre}  ${colorer('momentanément hors ligne', attenuer(magenta, 0.7))}`];
  }
  const segments = Array.from({ length: memoire.palier }, (_, i) =>
    (i < memoire.progression ? colorer('█', magenta) : colorer('░', attenuer(magenta, 0.45)))).join('');
  return [
    `${titre}  ${segments}  ${colorer(`niveau ${memoire.niveau} · ${memoire.pourcentage} %`, magenta)}`,
    colorer(`${memoire.total} souvenir${memoire.total > 1 ? 's' : ''} restauré${memoire.total > 1 ? 's' : ''} par les visiteurs`, attenuer(magenta, 0.8)),
  ];
}

/* ---------- Pied de page commun ---------- */

export function pied() {
  return [
    `  ${colorer('↩ accueil', doux)} ${colorer(commandeCurl('/'), cyan)}`,
    `  ${colorer('? aide   ', doux)} ${colorer(commandeCurl('/aide'), cyan)}`,
  ];
}

export { texte, doux, neutre, cyan, magenta };
