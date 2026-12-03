/* =============================================================================
   Info ou intox (défi 4) : grille de fiabilité (lib/fiabilite.js) et
   POST /api/analyse (sans clé d'IA, et avec une fausse IA injectée).
   ============================================================================= */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CRITERES, LONGUEUR_MAX, analyser, localiser, phrases } from '../lib/fiabilite.js';
import { EXEMPLES } from '../lib/fiabilite-exemples.js';
import handler, { demanderIa } from '../api/analyse.js';

const critere = (texte, id, options) => analyser(texte, options).criteres.find((c) => c.id === id);

test('les poids des critères font 100', () => {
  assert.equal(CRITERES.reduce((s, c) => s + c.poids, 0), 100);
});

test('les 3 exemples de démonstration sont classés au bon niveau', () => {
  for (const exemple of EXEMPLES) {
    const r = analyser(exemple.texte);
    assert.equal(r.niveau, exemple.attendu, `${exemple.id} : score ${r.score}`);
  }
  const [fiable, trompeuse, incertaine] = EXEMPLES.map((e) => analyser(e.texte).score);
  assert.ok(fiable > incertaine && incertaine > trompeuse);
});

test('jamais de verdict « vrai » ou « faux »', () => {
  for (const exemple of EXEMPLES) {
    const r = analyser(exemple.texte);
    assert.doesNotMatch(`${r.niveau} ${r.niveauNom}`, /\b(vrai|faux)\b/i);
  }
});

test('chaque critère donne poids, points, explication et extraits situés dans le texte', () => {
  for (const exemple of EXEMPLES) {
    const r = analyser(exemple.texte);
    assert.equal(r.score, r.criteres.reduce((s, c) => s + c.points, 0));
    for (const c of r.criteres) {
      assert.ok(c.points >= 0 && c.points <= c.poids, `${c.id} hors bornes`);
      assert.ok(c.explication.length > 10);
      for (const e of c.extraits) assert.equal(exemple.texte.slice(e.debut, e.fin), e.texte);
    }
  }
});

test('critère source : lien > source nommée > source vague > rien', () => {
  assert.equal(critere('Les chiffres sont sur https://www.insee.fr/fr/statistiques.', 'source').points, 20);
  assert.equal(critere('Selon l\'Insee, la population augmente.', 'source').points, 12);
  assert.equal(critere('Selon certains, la population augmente.', 'source').points, 4);
  assert.equal(critere('La population augmente.', 'source').points, 0);
});

test('critère auteur : « Par Prénom Nom »', () => {
  assert.equal(critere('Par Camille Martin. La population augmente.', 'auteur').points, 10);
  assert.equal(critere('La population augmente, par endroits.', 'auteur').points, 0);
});

test('critère date : précise, partielle, absente', () => {
  assert.equal(critere('Le 3 décembre 2026, rien ne s\'est passé.', 'date').points, 10);
  assert.equal(critere('En mars 2026, rien ne s\'est passé.', 'date').points, 5);
  assert.equal(critere('Récemment, rien ne s\'est passé.', 'date').points, 0);
});

test('critère chiffres : unité et origine dans la même phrase', () => {
  assert.equal(critere('Selon l\'Insee, 645 000 naissances ont eu lieu.', 'chiffres').points, 10);
  assert.equal(critere('645 000 naissances ont eu lieu.', 'chiffres').points, 5);
  assert.equal(critere('Il y a eu 645 000.', 'chiffres').points, 3);
  assert.equal(critere('Aucun nombre ici.', 'chiffres').points, 5); // neutre
  // Les années ne sont pas des chiffres à sourcer
  assert.equal(critere('En 2025, la France a changé.', 'chiffres').extraits.length, 0);
});

test('critère ton : mots-chocs, « ! » et MAJUSCULES retirent des points', () => {
  assert.equal(critere('La population augmente doucement.', 'ton').points, 20);
  const r = critere('URGENT : un scandale incroyable !!!', 'ton');
  assert.ok(r.points <= 4, `points : ${r.points}`);
  // Un sigle connu n'est pas un cri
  assert.equal(critere('Selon l\'INSEE et la NASA, tout va bien.', 'ton').points, 20);
});

test('critère absolu : « toujours », « 100 % », « prouvé »', () => {
  assert.equal(critere('Le traitement aide certains patients.', 'absolu').points, 10);
  assert.equal(critere('C\'est prouvé, ça marche toujours.', 'absolu').points, 2);
  assert.equal(critere('Efficace à 100 %, sans exception, prouvé.', 'absolu').points, 0);
});

test('critère cohérence : date impossible, valeurs contradictoires, plus de 100 %', () => {
  assert.equal(critere('Le 3 mars 2026, 300 patients ont été soignés.', 'coherence').points, 10);
  assert.equal(critere('Le 30 février 2026, il a neigé.', 'coherence').points, 0);
  assert.equal(critere('3 000 patients sont guéris. Non, 12 000 patients !', 'coherence').points, 0);
  assert.equal(critere('150 % des Français sont d\'accord.', 'coherence').points, 0);
});

test('critère affirmations : part des affirmations rattachées à une source', () => {
  assert.equal(critere('Selon l\'Insee, 645 000 naissances ont été enregistrées.', 'affirmations').points, 10);
  const r = analyser('Un chercheur a découvert un remède. Selon l\'Insee, 645 000 naissances ont été enregistrées.');
  assert.equal(r.criteres.find((c) => c.id === 'affirmations').points, 5);
  assert.equal(r.incertain.length, 1);
  // « aurait », « annoncé » : affirmation annoncée, pas établie
  const annonce = analyser('Selon l\'Insee, 645 000 naissances auraient été enregistrées.');
  assert.match(annonce.incertain[0].raison, /annoncée/);
});

test('les extraits de l\'IA sont revérifiés mot pour mot, et l\'IA ne fixe pas le score', () => {
  const texte = EXEMPLES[2].texte;
  const ia = {
    affirmations: [
      { extrait: 'avoir démontré l\'hypothèse de Riemann', type: 'scientifique', verifiable: true, pourquoi: 'Chercher une publication relue.' },
      { extrait: 'une phrase qui n\'est pas dans le texte', type: 'autre', verifiable: false, pourquoi: '' },
    ],
    ton: { qualification: 'informatif', indices: ['inventé par l\'IA'] },
    score: 100, // ignoré : la grille ne lit pas ce champ
  };
  const r = analyser(texte, { ia });
  const affirmations = r.criteres.find((c) => c.id === 'affirmations');
  assert.equal(affirmations.extraits.length, 1);
  assert.ok(affirmations.source_ia);
  assert.equal(r.criteres.find((c) => c.id === 'ton').points, 20);
  assert.ok(r.score < 65);
  assert.equal(r.tonIa, 'informatif');
  assert.equal(localiser(texte, 'absent du texte'), null);
});

test('texte court : avertissement ; texte trop long : tronqué', () => {
  assert.ok(analyser('Trop court.').avertissement);
  assert.ok(analyser('a'.repeat(LONGUEUR_MAX + 10)).tronque);
});

test('découpage en phrases : un lien ne coupe pas la phrase', () => {
  const liste = phrases('Voir https://www.insee.fr/fr/stat. Fin.');
  assert.equal(liste.length, 2);
});

/* --- API --------------------------------------------------------------------- */
function appeler(corps, methode = 'POST') {
  return new Promise((resoudre) => {
    const reponse = {
      statusCode: 200, entetes: {},
      setHeader(nom, valeur) { this.entetes[nom.toLowerCase()] = valeur; },
      end(contenu) { resoudre({ statut: this.statusCode, entetes: this.entetes, corps: JSON.parse(contenu) }); },
    };
    handler({ method: methode, headers: {}, body: corps }, reponse);
  });
}

test('API sans clé : grille seule, et le message le dit', async () => {
  const cle = process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  try {
    const { statut, corps, entetes } = await appeler({ texte: EXEMPLES[0].texte });
    assert.equal(statut, 200);
    assert.equal(entetes['cache-control'], 'no-store');
    assert.equal(corps.ia.utilisee, false);
    assert.match(corps.ia.message, /grille seule/);
    assert.equal(corps.analyse.niveau, 'plutot-fiable');
  } finally {
    if (cle) process.env.ANTHROPIC_API_KEY = cle;
  }
});

test('API : requêtes invalides', async () => {
  assert.equal((await appeler({}, 'GET')).statut, 405);
  assert.equal((await appeler({})).statut, 400);
  assert.equal((await appeler({ texte: 'x'.repeat(LONGUEUR_MAX + 1) })).statut, 400);
});

test('IA : réponse structurée lue, refus et erreurs basculent sur la grille', async () => {
  const fausse = (reponse) => ({ beta: { messages: { create: async () => reponse } } });
  const ok = await demanderIa('texte', { client: fausse({ stop_reason: 'end_turn', model: 'm', content: [{ type: 'text', text: JSON.stringify({ affirmations: [{ extrait: 'a', type: 'autre', verifiable: true, pourquoi: 'p' }], ton: { qualification: 'neutre', indices: [] } }) }] }) });
  assert.equal(ok.ok, true);
  assert.equal(ok.resultats.affirmations.length, 1);
  const refus = await demanderIa('texte', { client: fausse({ stop_reason: 'refusal', content: [] }) });
  assert.equal(refus.ok, false);
  const panne = await demanderIa('texte', { client: { beta: { messages: { create: async () => { throw new Error('panne'); } } } } });
  assert.equal(panne.ok, false);
  assert.match(panne.message, /grille seule/);
});
