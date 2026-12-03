/* =============================================================================
   Cyber Escape (défi 3) : vérification des réponses côté serveur.

   Aucune réponse n'est écrite en clair, ni ici, ni dans le navigateur, ni dans
   le dépôt. On compare des empreintes :
     empreinte = HMAC-SHA256(ESCAPE_SECRET, "<enigme>:<réponse normalisée>")
   lib/escape/empreintes.json contient les empreintes attendues ; il est
   produit en local par scripts/empreintes.js. Sans le secret (variable
   d'environnement Vercel), impossible de tester des réponses hors ligne.

   Données personnelles : aucune. La réponse est vérifiée puis oubliée ; rien
   n'est stocké ni écrit dans les journaux. La limite d'essais est un compteur
   global en mémoire (par instance du serveur), sans adresse IP ni identifiant.
   ============================================================================= */

import { createHmac, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';

/** Les 3 énigmes, et le souvenir que chacune restaure (id de data/pages.json). */
export const ENIGMES = {
  1: { nom: 'Cryptographie', souvenir: 'it-2027' },
  2: { nom: 'Forensique', souvenir: 'it-2026-robots' },
  3: { nom: 'Web', souvenir: 'it-2029' },
};

/** Une réponse ne fait jamais plus de 100 caractères. */
export const LONGUEUR_MAX = 100;

/**
 * Normalise une réponse : minuscules, sans accents, sans espaces ni
 * ponctuation (« Ma Réponse ! » → « mareponse »).
 * @param {unknown} reponse
 */
export function normaliser(reponse) {
  return String(reponse ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // accents
    .toLowerCase()
    .replace(/[^a-z0-9]/g, ''); // espaces, tirets, apostrophes…
}

/**
 * Empreinte d'une réponse pour une énigme (hexadécimal).
 * @param {string} secret
 * @param {number|string} enigme
 * @param {string} reponseNormalisee
 */
export function empreinte(secret, enigme, reponseNormalisee) {
  return createHmac('sha256', secret).update(`${enigme}:${reponseNormalisee}`).digest('hex');
}

/** Lit lib/escape/empreintes.json (une liste d'empreintes par énigme). */
export function chargerEmpreintes(fichier = new URL('./empreintes.json', import.meta.url)) {
  const donnees = JSON.parse(readFileSync(fichier, 'utf8'));
  return donnees.enigmes ?? {};
}

/** Comparaison à temps constant (ne révèle pas où les empreintes diffèrent). */
function egales(a, b) {
  const x = Buffer.from(a, 'hex');
  const y = Buffer.from(b, 'hex');
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}

/**
 * Vérifie une réponse.
 * @param {{ enigme: unknown, reponse: unknown, secret?: string, empreintes?: object }} options
 * @returns {{ statut: 'juste'|'faux'|'invalide'|'indisponible', enigme?: number, message: string }}
 */
export function verifierReponse({ enigme, reponse, secret = process.env.ESCAPE_SECRET, empreintes }) {
  const numero = Number(enigme);
  if (!ENIGMES[numero]) return { statut: 'invalide', message: 'Énigme inconnue : choisis 1, 2 ou 3.' };
  if (typeof reponse !== 'string' && typeof reponse !== 'number') {
    return { statut: 'invalide', enigme: numero, message: 'Réponse manquante.' };
  }
  if (String(reponse).length > LONGUEUR_MAX) {
    return { statut: 'invalide', enigme: numero, message: `Réponse trop longue (${LONGUEUR_MAX} caractères au plus).` };
  }
  const propre = normaliser(reponse);
  if (!propre) return { statut: 'invalide', enigme: numero, message: 'Réponse vide.' };
  if (!secret) return { statut: 'indisponible', enigme: numero, message: 'Vérification indisponible : le secret du serveur n\'est pas configuré.' };

  let attendues;
  try {
    attendues = (empreintes ?? chargerEmpreintes())[numero] ?? [];
  } catch {
    return { statut: 'indisponible', enigme: numero, message: 'Vérification indisponible : empreintes absentes.' };
  }
  const calculee = empreinte(secret, numero, propre);
  // On compare à toutes les empreintes (pas d'arrêt anticipé)
  const juste = attendues.reduce((trouve, attendue) => egales(calculee, attendue) || trouve, false);
  return juste
    ? { statut: 'juste', enigme: numero, message: `Énigme ${numero} résolue : souvenir restauré.` }
    : { statut: 'faux', enigme: numero, message: 'Accès refusé : ce n\'est pas la bonne réponse.' };
}

/* -----------------------------------------------------------------------------
   Limite d'essais : au plus ESSAIS_MAX vérifications par fenêtre de
   FENETRE_MS, toutes énigmes et tous visiteurs confondus, par instance.
   Aucun identifiant : on ne compte que des dates d'essai, oubliées après la
   fenêtre. Assez large pour jouer, assez serrée pour décourager l'essai de
   milliers de mots.
   ----------------------------------------------------------------------------- */
export const ESSAIS_MAX = 60;
export const FENETRE_MS = 60_000;

/** Crée un limiteur (une instance par serveur ; injectable pour les tests). */
export function creerLimiteur({ max = ESSAIS_MAX, fenetre = FENETRE_MS, maintenant = () => Date.now() } = {}) {
  let essais = [];
  return {
    /** @returns {number} 0 si l'essai est permis, sinon les secondes à attendre */
    essayer() {
      const t = maintenant();
      essais = essais.filter((date) => t - date < fenetre);
      if (essais.length >= max) return Math.ceil((fenetre - (t - essais[0])) / 1000);
      essais.push(t);
      return 0;
    },
  };
}
