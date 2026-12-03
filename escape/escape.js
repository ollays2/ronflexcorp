/* =============================================================================
   Cyber Escape Challenge (défi 3) : la porte verrouillée de la salle IT.

   - 3 énigmes, ouvertes l'une après l'autre (cryptographie, forensique, web).
   - Les réponses sont vérifiées par le serveur : POST /api/escape/verifier.
     Aucune réponse ni empreinte n'est présente dans ce fichier.
   - Chaque énigme résolue restaure un souvenir de la salle IT : il est ajouté
     à la progression du musée (la jauge monte, la fiche n'est plus corrompue
     dans le musée) et il se décode ici. Les trois : écran de victoire.
   - Énigmes résolues gardées en sessionStorage (clé « musee-escape », liste de
     numéros, aucun identifiant), comme la progression du musée.

   Réutilise les composants de l'interface (js/composants/).
   ============================================================================= */

import { creerTexteCorrompu, restaurer } from '../js/composants/corruption.js';
import { dire, initialiserGuide } from '../js/composants/guide.js';
import { majJauge } from '../js/composants/jauge.js';
import { $, creer, pluriel } from '../js/composants/outils.js';
import { ecrireProgression, lireProgression } from '../js/composants/progression.js';
import { initialiserTheme } from '../js/composants/theme.js';

/** Énigme → souvenir restauré (id de data/pages.json, mêmes que lib/escape/verifier.js). */
const SOUVENIRS = { 1: 'it-2027', 2: 'it-2026-robots', 3: 'it-2029' };
const NUMEROS = [1, 2, 3];
const CLE = 'musee-escape';

/** Paroles du guide. */
const GUIDE = {
  mission: 'Salle IT, porte blindée. Elle est verrouillée, et 3 souvenirs sont corrompus derrière. Chaque mot de passe que tu trouves en restaure un. On commence par une vieille fiche chiffrée de 2013.',
  reprise: (n) => `Re-bonjour ! Tu as déjà ouvert ${pluriel(n, 'serrure')} sur 3. On continue ?`,
  juste: {
    1: 'Ça revient ! Le souvenir de la cryptographie post-quantique est restauré. Énigme 2 : une photo qui en dit plus qu\'elle n\'en montre.',
    2: 'Bien vu ! Les robots de 2026 sont de retour dans ma mémoire. Dernière porte : la réserve. Le conservateur laissait des notes partout…',
    3: 'La réserve s\'ouvre !',
  },
  faux: [
    'Accès refusé. Pas grave : on réessaie.',
    'Toujours fermé. Relis l\'indice, il aide vraiment.',
    'Hmm. Vérifie l\'orthographe : les accents et les espaces ne comptent pas.',
  ],
  victoire: 'Les trois souvenirs sont restaurés et la salle IT est ouverte. Merci ! Tu as une âme de hackeuse ou de hacker… éthique.',
};

const etat = {
  resolues: lireResolues(),
  pages: new Map(), // id → page
  listePages: [], // pages comptées par la jauge (sans les fins), comme js/app.js
  visitees: lireProgression(),
  blocs: new Map(), // numéro → blocs corrompus du souvenir
  echecs: 0,
};

/* --- Stockage des énigmes résolues (sessionStorage, aucun identifiant) ----- */
function lireResolues() {
  try {
    const donnees = JSON.parse(window.sessionStorage.getItem(CLE) ?? '{}');
    return new Set((donnees.resolues ?? []).filter((n) => NUMEROS.includes(n)));
  } catch {
    return new Set();
  }
}
function ecrireResolues() {
  try {
    window.sessionStorage.setItem(CLE, JSON.stringify({ resolues: [...etat.resolues] }));
  } catch {
    // stockage interdit : le jeu continue, en mémoire seulement
  }
}

/* --- Jauge ------------------------------------------------------------------- */
function majMemoire() {
  majJauge(etat.listePages.filter((page) => etat.visitees.has(page.id)).length, etat.listePages.length);
}

/** Mémoire collective : simple lecture de /api/souvenirs (adresse absolue). */
async function afficherCollective() {
  const zone = $('#jauge-collective');
  try {
    const reponse = await fetch('/api/souvenirs', { cache: 'no-store', headers: { Accept: 'application/json' } });
    const donnees = reponse.ok ? await reponse.json() : null;
    if (!donnees?.disponible) throw new Error('hors ligne');
    zone.classList.remove('est-hors-ligne');
    zone.textContent = `Mémoire collective : niveau ${donnees.niveau} · ${pluriel(donnees.total, 'souvenir')}`;
  } catch {
    zone.textContent = 'Mémoire collective hors ligne';
    zone.classList.add('est-hors-ligne');
  }
}

/* --- Souvenirs à restaurer ---------------------------------------------------- */
function creerSouvenir(numero) {
  const page = etat.pages.get(SOUVENIRS[numero]);
  const item = creer('li', 'souvenir biseau');
  item.id = `souvenir-${numero}`;
  if (!page) {
    item.append(creer('p', '', `Souvenir ${numero} introuvable dans les archives.`));
    return item;
  }
  const resolu = etat.resolues.has(numero);
  item.dataset.etat = resolu ? 'restaure' : 'corrompu';
  const entete = creer('p', 'souvenir-entete');
  entete.append(creer('span', 'date', String(page.annee)), ` · énigme ${numero} · `, creer('span', 'souvenir-statut', resolu ? 'restauré' : 'corrompu'));

  const titre = creer('h3', 'souvenir-titre');
  const premier = String(page.texte).split(/\n\s*\n/)[0];
  const texte = creer('div', 'souvenir-texte');
  if (resolu) {
    titre.append(lienPage(page));
    texte.append(creer('p', '', premier));
  } else {
    const blocTitre = creerTexteCorrompu(page.titre ?? page.id);
    const blocTexte = creerTexteCorrompu(premier, 'p');
    titre.append(blocTitre);
    texte.append(blocTexte);
    etat.blocs.set(numero, [blocTitre, blocTexte]);
  }
  item.append(entete, titre, texte);
  return item;
}

function lienPage(page) {
  const lien = creer('a', '', page.titre ?? page.id);
  lien.href = `../#page=${page.id}`;
  return lien;
}

/** Décode le souvenir d'une énigme (effet de corruption.js). */
function restaurerSouvenir(numero) {
  const item = $(`#souvenir-${numero}`);
  const page = etat.pages.get(SOUVENIRS[numero]);
  if (!item || !page) return;
  item.dataset.etat = 'restaure';
  $('.souvenir-statut', item).textContent = 'restauré';
  for (const bloc of etat.blocs.get(numero) ?? []) restaurer(bloc);
  // Une fois net, le titre devient un lien vers la fiche du musée
  window.setTimeout(() => {
    const titre = $('.souvenir-titre', item);
    titre.replaceChildren(lienPage(page));
  }, 2200);
}

/* --- Énigmes ---------------------------------------------------------------- */
/** Ouvre, scelle ou marque comme résolue chaque énigme selon l'état. */
function majEnigmes() {
  for (const numero of NUMEROS) {
    const section = $(`#enigme-${numero}`);
    const resolue = etat.resolues.has(numero);
    const ouverte = numero === 1 || etat.resolues.has(numero - 1);
    section.dataset.etat = resolue ? 'resolue' : ouverte ? 'ouverte' : 'scellee';
    $('[data-role="etat"]', section).textContent = resolue ? 'résolue ✓' : ouverte ? 'ouverte' : 'scellée';
    const scellee = $('[data-role="scellee"]', section);
    if (scellee) scellee.hidden = ouverte;
    $('.enigme-contenu', section).hidden = !ouverte;
    const formulaire = $('form', section);
    formulaire.hidden = !ouverte;
    for (const champ of formulaire.querySelectorAll('input, button')) champ.disabled = resolue;
    if (resolue) {
      $('input', formulaire).value = '';
      $('input', formulaire).placeholder = 'Porte ouverte';
      const retour = $('.enigme-retour', formulaire);
      if (!retour.textContent) retour.textContent = 'Énigme résolue : souvenir restauré.';
      retour.dataset.ton = 'juste';
    }
  }
  $('#victoire').hidden = etat.resolues.size < NUMEROS.length;
}

/** Envoie une proposition au serveur. */
async function proposer(numero, reponse) {
  try {
    const resultat = await fetch('/api/escape/verifier', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ enigme: numero, reponse }),
    });
    const corps = await resultat.json().catch(() => ({}));
    if (resultat.status === 429) return { ok: false, message: corps.message ?? 'Trop d\'essais : patiente un peu.' };
    return { ok: Boolean(corps.ok), message: corps.message ?? 'Réponse illisible du serveur.' };
  } catch {
    return { ok: false, message: 'Le serveur ne répond pas. Vérifie ta connexion et réessaie.' };
  }
}

function resoudre(numero) {
  etat.resolues.add(numero);
  ecrireResolues();
  // Le souvenir compte aussi dans le musée : la jauge monte
  etat.visitees.add(SOUVENIRS[numero]);
  ecrireProgression(etat.visitees);
  majMemoire();
  restaurerSouvenir(numero);
  majEnigmes();

  if (etat.resolues.size === NUMEROS.length) {
    dire(`${numero === 3 ? GUIDE.juste[3] : ''} ${GUIDE.victoire}`.trim());
    $('#titre-victoire').focus();
  } else {
    dire(GUIDE.juste[numero]);
    const suivante = NUMEROS.find((n) => !etat.resolues.has(n));
    $(`#titre-enigme-${suivante}`)?.focus();
  }
}

function brancherFormulaire(formulaire) {
  const numero = Number(formulaire.dataset.enigme);
  const champ = $('input', formulaire);
  const bouton = $('button', formulaire);
  const retour = $('.enigme-retour', formulaire);

  formulaire.addEventListener('submit', async (evenement) => {
    evenement.preventDefault();
    const reponse = champ.value.trim();
    if (!reponse) {
      retour.dataset.ton = 'faux';
      retour.textContent = 'Écris une réponse avant de proposer.';
      champ.focus();
      return;
    }
    bouton.disabled = true;
    retour.dataset.ton = '';
    retour.textContent = 'Vérification…';
    const { ok, message } = await proposer(numero, reponse);
    if (ok) {
      retour.dataset.ton = 'juste';
      retour.textContent = `✓ ${message}`;
      resoudre(numero);
    } else {
      retour.dataset.ton = 'faux';
      retour.textContent = `✗ ${message}`;
      dire(GUIDE.faux[etat.echecs % GUIDE.faux.length]);
      etat.echecs += 1;
      bouton.disabled = false;
      champ.select();
    }
  });
}

function recommencer() {
  etat.resolues.clear();
  ecrireResolues();
  window.location.reload();
}

/* --- Démarrage --------------------------------------------------------------- */
async function demarrer() {
  initialiserTheme();
  initialiserGuide();
  document.querySelectorAll('.enigme-formulaire').forEach(brancherFormulaire);
  $('#recommencer').addEventListener('click', recommencer);
  majEnigmes();

  const liste = $('#souvenirs-liste');
  try {
    const reponse = await fetch('../data/pages.json', { cache: 'no-cache' });
    if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
    const pages = await reponse.json();
    for (const page of pages) etat.pages.set(page.id, page);
    etat.listePages = pages.filter((page) => typeof page.fin !== 'number');
    liste.replaceChildren(...NUMEROS.map(creerSouvenir));
  } catch {
    liste.replaceChildren(creer('li', 'message', 'Archives illisibles : les souvenirs ne s\'affichent pas, mais les énigmes marchent.'));
  }
  majMemoire();
  afficherCollective();
  dire(etat.resolues.size === 0 || etat.resolues.size === NUMEROS.length
    ? (etat.resolues.size ? GUIDE.victoire : GUIDE.mission)
    : GUIDE.reprise(etat.resolues.size));
}

demarrer();
