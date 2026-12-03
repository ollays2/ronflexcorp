/* =============================================================================
   Génère lib/escape/empreintes.json (Cyber Escape, défi 3).

   Les réponses ne sont JAMAIS écrites dans un fichier : seules leurs
   empreintes HMAC-SHA256(ESCAPE_SECRET, "<enigme>:<réponse normalisée>") le
   sont. Le secret doit être le même que la variable ESCAPE_SECRET de Vercel.

   Utilisation (une variante par « | » : plusieurs réponses acceptées) :
     ESCAPE_SECRET=… ESCAPE_REPONSE_1=… ESCAPE_REPONSE_2='…|…' ESCAPE_REPONSE_3=… \
       node scripts/empreintes.js
   ou simplement :
     npm run empreintes          (le script demande ce qui manque, sans écho)

   Astuce : précéder la commande d'une espace évite de la garder dans
   l'historique de bash (si HISTCONTROL=ignorespace). Les solutions détaillées
   sont dans prive/ (non suivi par git).
   ============================================================================= */

import { writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { ENIGMES, empreinte, normaliser } from '../lib/escape/verifier.js';

const SORTIE = new URL('../lib/escape/empreintes.json', import.meta.url);

/** Pose une question sans afficher la saisie (secret, réponses). */
function demanderCache(question) {
  return new Promise((resoudre) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const ecrireOrigine = rl._writeToOutput.bind(rl);
    rl._writeToOutput = (texte) => ecrireOrigine(texte.startsWith(question) ? texte : '');
    rl.question(question, (valeur) => {
      rl.close();
      process.stdout.write('\n');
      resoudre(valeur);
    });
  });
}

async function valeur(nom, question) {
  if (process.env[nom]) return process.env[nom];
  if (!process.stdin.isTTY) throw new Error(`${nom} manquant (variable d'environnement)`);
  return demanderCache(question);
}

const secret = await valeur('ESCAPE_SECRET', 'ESCAPE_SECRET (identique à Vercel) : ');
if (secret.length < 16) throw new Error('ESCAPE_SECRET trop court (16 caractères au moins)');

const enigmes = {};
for (const numero of Object.keys(ENIGMES)) {
  const brut = await valeur(`ESCAPE_REPONSE_${numero}`, `Réponse(s) de l'énigme ${numero}, séparées par « | » : `);
  const variantes = [...new Set(brut.split('|').map(normaliser).filter(Boolean))];
  if (variantes.length === 0) throw new Error(`Énigme ${numero} : aucune réponse`);
  enigmes[numero] = variantes.map((variante) => empreinte(secret, numero, variante));
}

writeFileSync(SORTIE, `${JSON.stringify({
  algorithme: 'HMAC-SHA256(ESCAPE_SECRET, "<enigme>:<réponse normalisée>")',
  normalisation: 'minuscules, sans accents, sans espaces ni ponctuation',
  enigmes,
}, null, 2)}\n`);

console.log(`Empreintes écrites dans lib/escape/empreintes.json (${Object.values(enigmes).flat().length} au total).`);
console.log('Aucune réponse n\'a été écrite. Pense à committer ce fichier : il doit correspondre au secret de Vercel.');
