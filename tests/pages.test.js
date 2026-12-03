/* =============================================================================
   Pages HTML (défi 1, CNIL/RGPD) : pied de page commun, liens de partage
   sans traceur, aucune ressource chargée depuis un autre site.
   ============================================================================= */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Toutes les pages du site (stats.html est ajouté par l'étape 4 quand il existe). */
const PAGES = [
  'index.html',
  'mentions-legales.html',
  'confidentialite.html',
  'escape/index.html',
  'info-intox/index.html',
  'stats.html',
].filter((page) => existsSync(join(RACINE, page)));

const lire = (page) => readFileSync(join(RACINE, page), 'utf8');
/** Préfixe des liens relatifs : « ../ » dans un sous-dossier. */
const prefixe = (page) => '../'.repeat(page.split('/').length - 1);

test('chaque page a le pied commun : mentions légales, confidentialité, statistiques', () => {
  for (const page of PAGES) {
    const html = lire(page);
    const pied = html.match(/<footer class="pied">[\s\S]*?<\/footer>/)?.[0];
    assert.ok(pied, `${page} : pied de page absent`);
    for (const cible of ['mentions-legales.html', 'confidentialite.html', 'stats.html']) {
      assert.ok(pied.includes(`href="${prefixe(page)}${cible}"`), `${page} : lien vers ${cible} absent`);
    }
  }
});

test('les pages liées par le pied existent', (t) => {
  for (const cible of ['mentions-legales.html', 'confidentialite.html']) {
    assert.ok(existsSync(join(RACINE, cible)), `${cible} manquant`);
  }
  if (!existsSync(join(RACINE, 'stats.html'))) t.diagnostic('stats.html pas encore poussé (étape 4, membre 1)');
});

test('partage : au moins 2 réseaux, simples liens en nouvel onglet, sans referrer', () => {
  for (const page of PAGES) {
    const liens = [...lire(page).matchAll(/<a class="partage-lien"[^>]*>/g)].map((m) => m[0]);
    assert.ok(liens.length >= 2, `${page} : ${liens.length} lien(s) de partage`);
    for (const lien of liens) {
      assert.match(lien, /href="https:\/\//, `${page} : ${lien}`);
      assert.match(lien, /target="_blank"/, `${page} : ${lien}`);
      assert.match(lien, /rel="noopener noreferrer"/, `${page} : ${lien}`);
    }
  }
});

test('aucune ressource chargée depuis un autre site (script, style, image, cadre)', () => {
  for (const page of PAGES) {
    const html = lire(page);
    const externes = [...html.matchAll(/<(script|link|img|iframe|source|video|audio|embed|object)\b[^>]*\b(src|href|data)="(https?:)?\/\/[^"]*"/gi)]
      .map((m) => m[0])
      // <link rel="canonical"> n'est pas chargé par le navigateur
      .filter((balise) => !/rel="canonical"/.test(balise));
    assert.deepEqual(externes, [], `${page} : ressource externe`);
    assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>\s*\S/.test(html), `${page} : script en ligne (bloqué par la CSP)`);
    assert.ok(!/document\.cookie/.test(html), `${page} : cookie`);
  }
});

test('le code du site ne dépose aucun cookie et ne garde rien hors de sessionStorage', () => {
  const fichiers = ['js/app.js', 'js/composants/progression.js', 'js/composants/theme.js', 'js/composants/jauge.js'];
  for (const fichier of fichiers) {
    const code = lire(fichier);
    assert.ok(!/document\.cookie|localStorage|indexedDB/.test(code), `${fichier} : stockage persistant`);
  }
});
