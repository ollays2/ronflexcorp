/* =============================================================================
   Génère data/enigmes.json : les énigmes du parcours chronologique.

   Dans chaque salle, tous les 5 souvenirs (js/composants/enigmes.js, PAS),
   une énigme barre le passage à l'année suivante. Elle porte sur l'une des
   5 fiches que le visiteur vient de lire : une phrase de la fiche, avec un
   mot caché (de préférence un nom propre). Rien n'est inventé : tout vient
   de data/pages.json. La réponse n'est pas écrite, seulement son empreinte.

   À relancer après chaque changement de data/pages.json :
     npm run enigmes
   (tests/enigmes.test.js vérifie que le fichier est à jour.)
   ============================================================================= */

import { readFileSync, writeFileSync } from 'node:fs';
import { PAS, empreinteReponse } from '../js/composants/enigmes.js';

const PAGES = new URL('../data/pages.json', import.meta.url);
const SORTIE = new URL('../data/enigmes.json', import.meta.url);

/** Mots à ne jamais cacher (trop vagues pour une énigme). */
const EXCLUS = new Set(['Terre', 'Lune', 'France', 'Europe', 'Français', 'Française', 'Monde', 'Mars', 'États', 'Unis', 'Prix', 'Nobel', 'Pour', 'Mais', 'Avec', 'Dans', 'Elle', 'Elles', 'Ils', 'Cette', 'Comme', 'Depuis', 'Avant', 'Après', 'Selon', 'Encore', 'Chaque', 'Aujourd', 'Confidentialité']);

/** Phrases d'un texte de fiche. */
const phrases = (texte) => texte
  .split(/\n+|(?<=[.!?…])\s+/)
  .map((phrase) => phrase.trim())
  .filter((phrase) => phrase.length >= 30 && phrase.length <= 220);

/** Le meilleur mot à cacher dans une fiche, ou null. */
function choisirTrou(fiche) {
  const candidats = [];
  for (const phrase of phrases(fiche.texte)) {
    const mots = [...phrase.matchAll(/[\p{L}]+/gu)];
    mots.forEach((mot, index) => {
      const texte = mot[0];
      if (index === 0 || texte.length < 5 || EXCLUS.has(texte)) return;
      if (/\d/.test(texte)) return;
      // Le mot doit être seul dans la phrase (sinon le trou se devine)
      if (phrase.split(texte).length !== 2) return;
      const nomPropre = /^\p{Lu}\p{Ll}/u.test(texte);
      if (!nomPropre && texte.length < 9) return;
      candidats.push({ phrase, mot: texte, debut: mot.index, score: (nomPropre ? 100 : 0) + texte.length });
    });
  }
  candidats.sort((a, b) => b.score - a.score);
  return candidats[0] ?? null;
}

const pages = JSON.parse(readFileSync(PAGES, 'utf8'));
const enigmes = [];

for (const salle of [...new Set(pages.filter((p) => p.type === 'fiche').map((p) => p.salle))].sort()) {
  const fiches = pages.filter((p) => p.type === 'fiche' && p.salle === salle).sort((a, b) => a.annee - b.annee);
  for (let index = PAS; index < fiches.length; index += PAS) {
    // Les fiches que le visiteur vient de lire, de la plus récente à la plus ancienne
    const lues = fiches.slice(index - PAS, index).reverse();
    const choix = lues.map((fiche) => ({ fiche, trou: choisirTrou(fiche) })).find(({ trou }) => trou);
    if (!choix) continue; // aucune phrase utilisable : pas d'énigme ici
    const { fiche, trou } = choix;
    const id = `${fiches[index].id}`;
    const masque = '_'.repeat(Math.max(6, trou.mot.length));
    enigmes.push({
      id,
      salle,
      avant: fiches[index].id,
      source: fiche.id,
      phrase: trou.phrase.slice(0, trou.debut) + masque + trou.phrase.slice(trou.debut + trou.mot.length),
      initiale: trou.mot[0].toUpperCase(),
      lettres: trou.mot.length,
      empreinte: await empreinteReponse(id, trou.mot),
    });
  }
}

writeFileSync(SORTIE, `${JSON.stringify(enigmes, null, 2)}\n`);
console.log(`${enigmes.length} énigmes écrites dans data/enigmes.json`);
