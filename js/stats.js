/* =============================================================================
   stats.html : affiche les statistiques d'audience publiques (GET /api/stats).
   Seulement des compteurs agrégés. Noms des pages et des salles lus dans
   data/ (jamais de contenu en dur). Construit en DOM (textContent).
   ============================================================================= */

import { initialiserTheme } from './composants/theme.js';

const $ = (selecteur) => document.querySelector(selecteur);
const nombre = (n) => n.toLocaleString('fr-FR');
const NOMS_FIXES = {
  accueil: 'Hall d\'accueil', plan: 'Plan du musée', fin: 'Fin de visite',
  escape: 'Cyber Escape', 'info-intox': 'Vrai souvenir ou faux souvenir ?', stats: 'Statistiques',
  'mentions-legales': 'Mentions légales', confidentialite: 'Confidentialité',
};

function ligne(cellules) {
  const tr = document.createElement('tr');
  cellules.forEach((texte, i) => {
    const cellule = document.createElement(i === 0 ? 'th' : 'td');
    if (i === 0) cellule.scope = 'row';
    else cellule.className = 'date';
    cellule.textContent = texte;
    tr.append(cellule);
  });
  return tr;
}

function nomDuMois(mois) {
  const [annee, m] = mois.split('-').map(Number);
  return new Date(Date.UTC(annee, m - 1, 1)).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

async function lireJson(adresse) {
  const reponse = await fetch(adresse, { cache: 'no-store', headers: { Accept: 'application/json' } });
  if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
  return reponse.json();
}

async function demarrer() {
  initialiserTheme();
  const etat = $('#stats-etat');
  let stats;
  try {
    stats = await lireJson('/api/stats');
  } catch {
    stats = { disponible: false, message: 'le serveur ne répond pas' };
  }
  if (!stats.disponible) {
    etat.textContent = `Statistiques momentanément indisponibles (${stats.message}).`;
    return;
  }
  let pages = [];
  let salles = [];
  try {
    [pages, salles] = await Promise.all([lireJson('/data/pages.json'), lireJson('/data/salles.json')]);
  } catch {
    // on affichera les identifiants bruts
  }
  const parId = new Map(pages.map((p) => [p.id, p]));
  const nomVue = (vue) => {
    if (NOMS_FIXES[vue]) return NOMS_FIXES[vue];
    const salle = /^salle-(\d)$/.exec(vue);
    if (salle) return `Salle ${salle[1]} · ${salles.find((s) => s.numero === Number(salle[1]))?.nom ?? ''} (plan de salle)`;
    const page = parId.get(vue);
    return page ? `${page.titre ?? vue}${page.annee ? ` (${page.annee})` : ''}` : vue;
  };

  etat.textContent = stats.total === 0 ? 'Aucune vue comptée pour l\'instant.' : `${nombre(stats.total)} vues comptées sur les ${stats.conservationMois} derniers mois.`;
  $('#stats-total').textContent = nombre(stats.total);
  $('#stats-nb-mois').textContent = nombre(stats.mois.length);
  $('#stats-conservation').textContent = `${stats.conservationMois} mois, puis effacement automatique`;
  $('#stats-resume').hidden = false;
  if (stats.total === 0) return;

  $('#stats-mois').replaceChildren(...stats.mois.map((m) => ligne([nomDuMois(m.mois), nombre(m.total)])));
  $('#section-mois').hidden = false;

  // Par salle : page d'entrée (salle-N, ou page de type salle) + fiches de la salle
  const parSalle = new Map(salles.map((s) => [s.numero, 0]));
  for (const [vue, n] of Object.entries(stats.vues)) {
    const numero = /^salle-(\d)$/.exec(vue)?.[1] ?? parId.get(vue)?.salle;
    if (parSalle.has(Number(numero))) parSalle.set(Number(numero), parSalle.get(Number(numero)) + n);
  }
  if (salles.length) {
    $('#stats-salles').replaceChildren(...salles.map((s) => ligne([`${s.numero} · ${s.nom}`, nombre(parSalle.get(s.numero))])));
    $('#section-salles').hidden = false;
  }

  const classement = Object.entries(stats.vues).sort((a, b) => b[1] - a[1]).slice(0, 20);
  $('#stats-pages').replaceChildren(...classement.map(([vue, n]) => ligne([nomVue(vue), nombre(n)])));
  $('#section-pages').hidden = false;
}

demarrer();
