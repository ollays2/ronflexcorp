/* =============================================================================
   « Vrai souvenir ou faux souvenir ? » (défi 4, Info ou intox).

   - Sans la case « Utiliser l'IA » (décochée par défaut) : la grille de
     lib/fiabilite.js tourne ici, dans le navigateur. Aucun appel réseau.
   - Avec la case : POST /api/analyse. Le serveur demande à l'IA les
     affirmations et le ton, puis applique la même grille. Si l'IA est
     indisponible, il renvoie la grille seule et le dit (affiché ici).
   - Rien n'est stocké : ni le texte, ni le résultat (pas de sessionStorage).

   Affichage : jauge à 3 niveaux, texte surligné, tableau des critères,
   « Ce qui reste incertain », conseils. Construit en DOM (textContent) :
   le texte collé n'est jamais interprété comme du HTML.
   ============================================================================= */

import { LONGUEUR_MAX, analyser } from '../lib/fiabilite.js';
import { EXEMPLES } from '../lib/fiabilite-exemples.js';
import { dire, initialiserGuide } from '../js/composants/guide.js';
import { majJauge } from '../js/composants/jauge.js';
import { $, creer, pluriel } from '../js/composants/outils.js';
import { lireProgression } from '../js/composants/progression.js';
import { initialiserTheme } from '../js/composants/theme.js';

/** Paroles du guide. */
const GUIDE = {
  accueil: 'Depuis mon retour de 2046, je ne sais plus quels souvenirs sont vrais. J\'ai lu tant de choses… Colle-moi un texte, ou charge un exemple : on va chercher les indices ensemble.',
  attente: 'J\'examine les indices…',
  niveaux: {
    'plutot-fiable': 'Ce texte a l\'air solide : source, auteur, date… Mais « plutôt fiable » ne veut pas dire « vrai » : un dernier coup d\'œil à la source ne fait jamais de mal.',
    'a-verifier': 'Hmm, je ne peux pas trancher. Certains indices sont bons, d\'autres manquent. Regarde « Ce qui reste incertain » avant d\'y croire.',
    douteux: 'Attention, ce souvenir sent la rumeur : ton alarmiste, pas de source sérieuse. Avant de le partager, vérifie-le ailleurs.',
  },
  ia: 'L\'IA m\'a aidé à repérer les affirmations et le ton. Mais le score, c\'est la grille qui le calcule, critère par critère.',
  secours: 'L\'IA ne répond pas : j\'ai fait l\'analyse avec la grille seule.',
};

const NOMS_TYPES = { chiffre: 'chiffre', date: 'date', evenement: 'événement', citation: 'citation', scientifique: 'résultat scientifique', autre: 'affirmation' };

/* --- Jauge de mémoire du bandeau (comme le musée) ----------------------------- */
async function afficherMemoire() {
  try {
    const reponse = await fetch('/data/pages.json', { cache: 'no-cache' });
    const pages = (await reponse.json()).filter((page) => typeof page.fin !== 'number');
    const vues = lireProgression();
    majJauge(pages.filter((page) => vues.has(page.id)).length, pages.length);
  } catch {
    // jauge laissée à zéro
  }
  const zone = $('#jauge-collective');
  try {
    const reponse = await fetch('/api/souvenirs', { cache: 'no-store', headers: { Accept: 'application/json' } });
    const donnees = reponse.ok ? await reponse.json() : null;
    if (!donnees?.disponible) throw new Error('hors ligne');
    zone.textContent = `Mémoire collective : niveau ${donnees.niveau} · ${pluriel(donnees.total, 'souvenir')}`;
  } catch {
    zone.textContent = 'Mémoire collective hors ligne';
    zone.classList.add('est-hors-ligne');
  }
}

/* --- Analyse ------------------------------------------------------------------ */

/** Grille seule (navigateur) ou grille + IA (serveur). */
async function lancerAnalyse(texte, avecIa) {
  if (!avecIa) {
    return { analyse: analyser(texte), ia: { utilisee: false, demandee: false, message: 'Grille seule : analyse faite dans ton navigateur, rien n\'a été envoyé.' } };
  }
  try {
    const reponse = await fetch('/api/analyse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ texte }),
    });
    const corps = await reponse.json();
    if (!reponse.ok || !corps.analyse) throw new Error(corps.erreur ?? `HTTP ${reponse.status}`);
    return { analyse: corps.analyse, ia: { ...corps.ia, demandee: true } };
  } catch {
    // Serveur injoignable : la grille marche aussi ici
    return { analyse: analyser(texte), ia: { utilisee: false, demandee: true, message: 'Serveur injoignable : analyse faite par la grille seule, dans ton navigateur.' } };
  }
}

/* --- Affichage ---------------------------------------------------------------- */

/** Extraits à surligner : un par indice, sans chevauchement. */
function indicesASurligner(analyse) {
  const zones = [];
  for (const critere of analyse.criteres) {
    if (critere.id === 'affirmations') continue; // phrases entières : listées dans « incertain »
    for (const e of critere.extraits) {
      let signe = critere.signe;
      if (critere.id === 'chiffres') signe = e.origine ? '+' : '-';
      if (!signe) continue;
      zones.push({ debut: e.debut, fin: e.fin, signe, critere: critere.nom });
    }
  }
  zones.sort((a, b) => a.debut - b.debut || b.fin - a.fin);
  const gardees = [];
  for (const z of zones) if (!gardees.length || z.debut >= gardees[gardees.length - 1].fin) gardees.push(z);
  return gardees;
}

function afficherTexte(texte, analyse) {
  const zone = $('#texte-surligne');
  zone.replaceChildren();
  let position = 0;
  for (const z of indicesASurligner(analyse)) {
    if (z.debut > position) zone.append(texte.slice(position, z.debut));
    const marque = creer('mark', `indice ${z.signe === '+' ? 'indice-plus' : 'indice-moins'}`, texte.slice(z.debut, z.fin));
    marque.title = `${z.signe === '+' ? 'Indice rassurant' : 'Signal d\'alerte'} · critère : ${z.critere}`;
    // Pour les lecteurs d'écran : la nature de l'indice, juste après l'extrait
    zone.append(marque, creer('span', 'sr-only', ` [${z.signe === '+' ? 'indice rassurant' : 'signal d\'alerte'}, critère : ${z.critere}] `));
    position = z.fin;
  }
  zone.append(texte.slice(position));
}

function afficherCriteres(analyse) {
  const lignes = analyse.criteres.map((c) => {
    const ligne = creer('tr');
    ligne.dataset.etat = c.points >= c.poids * 0.6 ? 'bon' : 'faible';
    const nom = creer('th', '', c.nom);
    nom.scope = 'row';
    if (c.source_ia) nom.append(creer('span', 'intox-etiquette', 'avec l\'IA'));
    const points = creer('td', 'date intox-points', `${c.points} / ${c.poids}`);
    const detail = creer('td');
    detail.append(creer('p', '', c.explication));
    const extraits = c.extraits.filter((e) => c.id !== 'affirmations').slice(0, 8);
    if (extraits.length) {
      const liste = creer('ul', 'intox-extraits');
      for (const e of extraits) liste.append(creer('li', '', `« ${e.texte} »${e.ia ? ' (repéré par l\'IA)' : ''}${e.raison ? ` : ${e.raison}` : ''}`));
      detail.append(liste);
    }
    ligne.append(nom, points, detail);
    return ligne;
  });
  $('#criteres').replaceChildren(...lignes);
  $('#total').textContent = `${analyse.score} / 100`;
}

function afficherIncertain(analyse) {
  const liste = $('#incertain');
  if (analyse.incertain.length === 0) {
    liste.replaceChildren(creer('li', '', 'Rien de particulier : chaque affirmation repérée est rattachée à une source précise. Vérifie quand même que la source dit bien la même chose.'));
    return;
  }
  liste.replaceChildren(...analyse.incertain.map((i) => {
    const item = creer('li');
    item.append(creer('q', '', i.texte));
    const raison = creer('p', 'intox-note', `${i.type ? `${NOMS_TYPES[i.type] ?? 'affirmation'} · ` : ''}${i.raison}`);
    item.append(raison);
    if (i.pourquoi) item.append(creer('p', 'intox-note', `À vérifier (suggestion de l'IA) : ${i.pourquoi}`));
    return item;
  }));
}

function afficherResultat(texte, { analyse, ia }) {
  const niveau = analyse.niveau;
  $('#mode-analyse').textContent = ia.utilisee ? 'Mode : grille + IA' : 'Mode : grille seule';
  $('#titre-resultat').textContent = `Estimation : ${analyse.niveauNom.toLowerCase()}`;
  for (const li of $('#fiabilite').children) {
    const actif = li.dataset.niveau === niveau;
    li.classList.toggle('est-actif', actif);
    if (actif) li.setAttribute('aria-current', 'true');
    else li.removeAttribute('aria-current');
  }
  $('#fiabilite').dataset.niveau = niveau;
  const tonIa = analyse.tonIa ? ` Ton général selon l'IA : ${analyse.tonIa}.` : '';
  $('#score').textContent = `Score de la grille : ${analyse.score} / 100. ${ia.message}${tonIa}`;

  const avertissements = [analyse.avertissement, analyse.tronque ? `Seuls les ${LONGUEUR_MAX} premiers caractères ont été analysés.` : null].filter(Boolean);
  $('#avertissement').hidden = avertissements.length === 0;
  $('#avertissement').textContent = avertissements.join(' ');

  afficherTexte(texte.slice(0, LONGUEUR_MAX), analyse);
  afficherCriteres(analyse);
  afficherIncertain(analyse);
  $('#conseils').replaceChildren(...analyse.conseils.map((c) => creer('li', '', c)));

  $('#resultat').hidden = false;
  $('#titre-resultat').focus();
  dire(`${GUIDE.niveaux[niveau]} ${ia.utilisee ? GUIDE.ia : ia.demandee ? GUIDE.secours : ''}`.trim());
}

/* --- Formulaire --------------------------------------------------------------- */
function majCompteur() {
  const n = $('#texte').value.length;
  $('#compteur').textContent = `${n.toLocaleString('fr-FR')} / ${LONGUEUR_MAX.toLocaleString('fr-FR')} caractères`;
}

async function soumettre(evenement) {
  evenement.preventDefault();
  const texte = $('#texte').value.trim();
  const statut = $('#statut');
  if (!texte) {
    statut.textContent = 'Colle d\'abord un texte, ou charge un exemple.';
    $('#texte').focus();
    return;
  }
  const avecIa = $('#utiliser-ia').checked;
  const bouton = $('#analyser');
  bouton.disabled = true;
  statut.textContent = avecIa ? 'Analyse en cours (grille + IA, quelques secondes)…' : 'Analyse en cours…';
  if (avecIa) dire(GUIDE.attente);
  const resultat = await lancerAnalyse(texte, avecIa);
  bouton.disabled = false;
  statut.textContent = `Analyse terminée : ${resultat.analyse.niveauNom.toLowerCase()} (${resultat.analyse.score} / 100).`;
  afficherResultat(texte, resultat);
}

function chargerExemple(exemple) {
  $('#texte').value = exemple.texte;
  majCompteur();
  $('#statut').textContent = `Texte de démonstration chargé : « ${exemple.nom} ». Clique sur Analyser.`;
  $('#analyser').focus();
}

function demarrer() {
  initialiserTheme();
  initialiserGuide();
  $('#exemples').replaceChildren(...EXEMPLES.map((exemple, i) => {
    const bouton = creer('button', 'bouton bouton-secondaire biseau', `Exemple ${i + 1} : ${exemple.nom}`);
    bouton.type = 'button';
    bouton.addEventListener('click', () => chargerExemple(exemple));
    return bouton;
  }));
  $('#formulaire').addEventListener('submit', soumettre);
  $('#texte').addEventListener('input', majCompteur);
  $('#effacer').addEventListener('click', () => {
    $('#texte').value = '';
    majCompteur();
    $('#resultat').hidden = true;
    $('#statut').textContent = 'Texte effacé.';
    $('#texte').focus();
  });
  majCompteur();
  afficherMemoire();
  dire(GUIDE.accueil);
}

demarrer();
