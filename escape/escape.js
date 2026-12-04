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
    'Accès refusé. Pas grave : on réessaie. Relis « Ce que tu cherches ».',
    'Toujours fermé. Les indices sont gratuits : clique sur « Afficher l\'indice ».',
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
    const formulaire = $('.enigme-formulaire', section);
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

/* --- Indices progressifs ------------------------------------------------------ */
/** Chaque clic dévoile l'indice suivant ; le focus va sur l'indice dévoilé. */
function brancherIndices(bloc) {
  const indices = [...bloc.querySelectorAll('.indices-liste li')];
  const bouton = $('[data-role="indice-suivant"]', bloc);
  const total = indices.length;
  bouton.addEventListener('click', () => {
    const suivant = indices.find((li) => li.hidden);
    if (!suivant) return;
    suivant.hidden = false;
    suivant.focus();
    const reste = indices.filter((li) => li.hidden).length;
    if (reste === 0) {
      bouton.hidden = true;
    } else {
      bouton.textContent = `Afficher l'indice ${total - reste + 1} sur ${total}`;
    }
  });
}

/* --- Outils du musée ------------------------------------------------------------ */
/* Ils ne font qu'appliquer une transformation à ce que le joueur saisit ou au
   fichier public de l'énigme : aucune réponse n'est écrite dans ce fichier. */

/** Déchiffre un texte Vigenère (lettres A–Z ; le reste est recopié tel quel). */
export function dechiffrerVigenere(texte, cle) {
  const decalages = [...cle.toUpperCase().normalize('NFD').replace(/[^A-Z]/g, '')].map((c) => c.charCodeAt(0) - 65);
  if (!decalages.length) return '';
  let i = 0;
  return [...texte].map((c) => {
    const code = c.charCodeAt(0);
    if (code < 65 || code > 90) return c;
    const lettre = String.fromCharCode(((code - 65 - decalages[i % decalages.length] + 26) % 26) + 65);
    i += 1;
    return lettre;
  }).join('');
}

function brancherVigenere() {
  const formulaire = $('#outil-vigenere');
  const champ = $('#cle-vigenere');
  const sortie = $('#resultat-vigenere');
  formulaire.addEventListener('submit', (evenement) => {
    evenement.preventDefault();
    const texte = dechiffrerVigenere($('#message-chiffre').textContent, champ.value);
    sortie.textContent = texte
      ? `Message avec la clé « ${champ.value.toUpperCase()} » : ${texte}`
      : 'Écris d\'abord une clé (des lettres).';
  });
}

/** Décode du base64 (accepte le préfixe « base64: »). */
export function decoderBase64(texte) {
  const propre = texte.trim().replace(/^base64:/i, '').replace(/\s+/g, '');
  const octets = Uint8Array.from(window.atob(propre), (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(octets);
}

function brancherBase64() {
  const formulaire = $('#outil-base64');
  const champ = $('#texte-base64');
  const sortie = $('#resultat-base64');
  formulaire.addEventListener('submit', (evenement) => {
    evenement.preventDefault();
    if (!champ.value.trim()) {
      sortie.textContent = 'Colle d\'abord la valeur de l\'en-tête.';
      return;
    }
    try {
      sortie.textContent = `Texte décodé : ${decoderBase64(champ.value)}`;
    } catch {
      sortie.textContent = 'Ce n\'est pas du base64 valide. Copie toute la valeur, sans espace ni guillemet.';
    }
  });
}

/** Lit les champs EXIF utiles (IFD0 et GPS) d'un JPEG. */
export function lireExif(tampon) {
  const vue = new DataView(tampon);
  if (vue.getUint16(0) !== 0xffd8) throw new Error('pas un JPEG');
  let pos = 2;
  while (pos + 4 < vue.byteLength) {
    const marqueur = vue.getUint16(pos);
    const longueur = vue.getUint16(pos + 2);
    if (marqueur === 0xffe1 && vue.getUint32(pos + 4) === 0x45786966) {
      return lireTiff(vue, pos + 10);
    }
    if (marqueur === 0xffda) break; // début de l'image : plus de métadonnées
    pos += 2 + longueur;
  }
  throw new Error('aucune métadonnée EXIF');
}

function lireTiff(vue, debut) {
  const petit = vue.getUint16(debut) === 0x4949;
  const u16 = (o) => vue.getUint16(debut + o, petit);
  const u32 = (o) => vue.getUint32(debut + o, petit);
  const TAILLES = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8 };
  function lireIfd(decalage) {
    const champs = {};
    const nombre = u16(decalage);
    for (let n = 0; n < nombre; n += 1) {
      const e = decalage + 2 + n * 12;
      const tag = u16(e);
      const type = u16(e + 2);
      const compte = u32(e + 4);
      const taille = (TAILLES[type] ?? 1) * compte;
      const ou = taille > 4 ? u32(e + 8) : e + 8;
      if (type === 2) {
        let texte = '';
        for (let k = 0; k < compte; k += 1) {
          const c = vue.getUint8(debut + ou + k);
          if (c === 0) break;
          texte += String.fromCharCode(c);
        }
        champs[tag] = texte;
      } else if (type === 5) {
        champs[tag] = Array.from({ length: compte }, (_, k) => u32(ou + k * 8) / u32(ou + k * 8 + 4));
      } else if (type === 4) {
        champs[tag] = u32(ou);
      } else if (type === 3) {
        champs[tag] = u16(ou);
      }
    }
    return champs;
  }
  const ifd0 = lireIfd(u32(4));
  const gps = ifd0[0x8825] ? lireIfd(ifd0[0x8825]) : {};
  return { ifd0, gps };
}

function coordonnee(dms, ref) {
  if (!Array.isArray(dms) || dms.length < 3) return null;
  const decimal = (dms[0] + dms[1] / 60 + dms[2] / 3600) * (ref === 'S' || ref === 'W' ? -1 : 1);
  return { texte: `${dms[0]}° ${dms[1]}′ ${Math.round(dms[2])}″ ${ref}`, decimal: decimal.toFixed(4) };
}

function brancherExif() {
  const bouton = $('#outil-exif');
  const zone = $('#resultat-exif');
  bouton.addEventListener('click', async () => {
    zone.textContent = 'Lecture des métadonnées…';
    try {
      const reponse = await fetch('../images/escape-cliche.jpg', { cache: 'no-cache' });
      if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
      const { ifd0, gps } = lireExif(await reponse.arrayBuffer());
      const lat = coordonnee(gps[2], gps[1]);
      const lon = coordonnee(gps[4], gps[3]);
      const lignes = [
        ['Description', ifd0[0x010e]],
        ['Auteur', ifd0[0x013b]],
        ['Date', ifd0[0x0132]],
        ['Latitude', lat && `${lat.texte} (soit ${lat.decimal})`],
        ['Longitude', lon && `${lon.texte} (soit ${lon.decimal})`],
      ].filter(([, valeur]) => valeur);
      const tableau = creer('table', 'exif-tableau');
      tableau.append(creer('caption', '', 'Métadonnées EXIF de escape-cliche.jpg'));
      const corps = creer('tbody');
      for (const [nom, valeur] of lignes) {
        const ligne = creer('tr');
        const entete = creer('th', '', nom);
        entete.scope = 'row';
        ligne.append(entete, creer('td', '', String(valeur)));
        corps.append(ligne);
      }
      tableau.append(corps);
      const suite = lat && lon
        ? creer('p', '', `À placer sur une carte : ${lat.decimal}, ${lon.decimal}`)
        : creer('p', '', 'Pas de coordonnées GPS dans ce fichier.');
      zone.replaceChildren(tableau, suite);
    } catch {
      zone.textContent = 'Impossible de lire les métadonnées ici. Télécharge le cliché et utilise exiftool.';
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
  document.querySelectorAll('[data-role="indices"]').forEach(brancherIndices);
  brancherVigenere();
  brancherExif();
  brancherBase64();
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
