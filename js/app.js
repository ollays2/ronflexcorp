/* =============================================================================
   Musée du progrès 2006–2046 · Moteur du « livre dont tu es le héros »
   -----------------------------------------------------------------------------
   Une seule page (index.html) ; l'adresse dit quelle vue afficher :
     #accueil          le hall : le guide et le menu principal
     #plan             le plan holographique des 7 salles
     #salle=6          une salle : 3 portails (2006, 2026, 2046) et ses archives
     #page=espace-2012 une page du livre (fiche d'archive + choix)
     #fin              la fin de la visite (dépend de la jauge de mémoire)

   Données : data/salles.json et data/pages.json (seule source de contenu,
   aussi lue par la version terminal). Format d'une page : voir le README.
   Dans "vers", trois identifiants spéciaux : "accueil", "plan" et "fin".

   Progression : sessionStorage uniquement, sans identifiant
   (js/composants/progression.js). Aucun cookie.

   Composants (js/composants/) :
     guide.js        canal du guide (texte qui s'écrit, Entrée pour passer)
     menu.js         menu à sélecteur lumineux (flèches + Entrée)
     fiche.js        fiche d'archive (titre, année, image, texte, source, badge)
     jauge.js        jauge de mémoire (personnelle + collective /api/souvenirs)
     plan.js         plan holographique SVG
     corruption.js   effet « le futur s'efface »
     theme.js        thème clair / sombre
     progression.js  pages déjà ouvertes (sessionStorage)
     chronologie.js  parcours chronologique obligatoire (2006 → 2046)
     enigmes.js      énigmes qui gardent l'année suivante (data/enigmes.json)

   Sommaire
     1. Configuration et état
     2. Chargement et vérification des données
     3. Outils de navigation
     4. Vue accueil
     5. Vue plan
     6. Vue salle
     7. Vue page
     8. Vue fin
     9. Routeur et historique
    10. Démarrage
   ============================================================================= */

import { creerDate, restaurer } from './composants/corruption.js';
import { creerFiche } from './composants/fiche.js';
import { dire, initialiserGuide } from './composants/guide.js';
import { chargerCollective, majJauge, memoireCollective, restaurerPourTous } from './composants/jauge.js';
import { creerMenu } from './composants/menu.js';
import { $, creer, creerDecoratif, estFutur, pluriel, separateur, ANNEE_PRESENT } from './composants/outils.js';
import { etatChronologique, prochaineFiche } from './composants/chronologie.js';
import { empreinteReponse, marqueEnigme } from './composants/enigmes.js';
import { creerPlan } from './composants/plan.js';
import { ecrireProgression, effacerProgression, lireProgression } from './composants/progression.js';
import { initialiserTheme } from './composants/theme.js';


/* -----------------------------------------------------------------------------
   1. Configuration et état
   ----------------------------------------------------------------------------- */
const CHEMIN_PAGES = 'data/pages.json';
const CHEMIN_SALLES = 'data/salles.json';
const CHEMIN_ENIGMES = 'data/enigmes.json';
const NOM_SITE = 'Musée du progrès 2006–2046';

/** Identifiants spéciaux utilisables dans "vers". */
const SPECIAUX = ['accueil', 'plan', 'fin'];

/** Numéro de la salle IT (porte verrouillée du Cyber Escape). */
const SALLE_IT = 5;

/** Emplacements des défis 8 et 9 (autres membres de l'équipe). */
const ADRESSE_ESCAPE = 'escape/';
const ADRESSE_INTOX = 'info-intox/';

/** Fins de secours, tant que data/pages.json n'a pas de page "fin". */
const FINS_PROVISOIRES = [
  {
    fin: 0,
    titre: 'Mémoire fragile',
    texte: 'La plupart de tes souvenirs de 2046 se sont dissous dans le voyage. Il reste des éclats : une date, une image, une promesse.\n\nLe futur n\'est pas écrit. Reviens dans les salles : chaque archive restaurée le rend un peu plus net.',
  },
  {
    fin: 40,
    titre: 'Mémoire partielle',
    texte: 'Tu as sauvé une partie des archives. Certaines salles sont nettes, d\'autres encore brouillées.\n\nCe que tu as retrouvé, tu peux le raconter : c\'est comme ça qu\'un souvenir du futur devient un projet.',
  },
  {
    fin: 80,
    titre: 'Mémoire restaurée',
    texte: 'Les archives de 2046 sont presque intactes. Tu sais d\'où vient le progrès, et ce qu\'il a coûté d\'efforts.\n\nLe Voyageur peut se taire : désormais, c\'est toi qui gardes la mémoire du musée.',
  },
];

let SALLES = [];

const etat = {
  /** @type {Map<string, object>} id → page (toutes, fins comprises) */
  pages: new Map(),
  /** Pages des salles (sans les fins), dans l'ordre du fichier. */
  listePages: [],
  /** Pages de fin (champ "fin" = seuil de mémoire en %). */
  fins: [],
  /** Pages déjà ouvertes (gardées en sessionStorage). */
  visitees: lireProgression(),
  /** Énigmes du parcours : id de la fiche gardée → énigme. */
  enigmes: new Map(),
  /** Chemin suivi dans le livre (liste d'id), rangé dans history.state. */
  parcours: [],
};

const salleNumero = (numero) => SALLES.find((salle) => salle.numero === numero);
const nomDeSalle = (numero) => salleNumero(numero)?.nom ?? `Salle ${numero}`;

/** Pages d'une salle, de la plus ancienne à la plus récente. */
const pagesDeSalle = (numero) =>
  etat.listePages
    .filter((page) => page.salle === numero && page.type !== 'salle') // la page d'entrée n'est pas une archive
    .sort((a, b) => a.annee - b.annee);

/**
 * Parcours chronologique : la fiche est-elle verrouillée ?
 * Renvoie null si elle est ouverte (ou hors frise : hall, page cachée,
 * entrée de salle), sinon { cle, enigme, prochaine } : la fiche à restaurer
 * juste avant celle-ci (ou null), l'énigme qui garde son entrée (ou null),
 * et la prochaine fiche à restaurer de la salle.
 * Une fiche gardée par une énigme reste cliquable : la vue pose l'énigme.
 */
function verrou(page) {
  if (!page || page.type === 'salle' || !salleNumero(page.salle)) return null;
  const fiches = pagesDeSalle(page.salle);
  const infos = etatChronologique(fiches, etat.visitees, etat.enigmes).get(page.id);
  if (!infos || infos.ouverte) return null;
  return { cle: infos.cle, enigme: infos.enigme, prochaine: prochaineFiche(fiches, etat.visitees, etat.enigmes) };
}

/** Texte court expliquant un verrou (lu tel quel par les lecteurs d'écran). */
const ENIGME = 'Énigme à résoudre pour entrer';
const raisonVerrou = (infos) =>
  `Verrouillé : restaure d'abord le souvenir précédent (${infos.cle.annee})`;

/** Pourcentage de mémoire du visiteur. */
const pourcentage = () => majJauge(
  etat.listePages.filter((page) => etat.visitees.has(page.id)).length,
  etat.listePages.length,
);


/* -----------------------------------------------------------------------------
   2. Chargement et vérification des données
   ----------------------------------------------------------------------------- */
async function chargerListe(chemin) {
  const reponse = await fetch(chemin, { cache: 'no-cache' });
  if (!reponse.ok) throw new Error(`${chemin} : erreur HTTP ${reponse.status}`);
  const donnees = await reponse.json();
  if (!Array.isArray(donnees)) throw new Error(`${chemin} doit contenir une liste`);
  return donnees;
}

async function chargerDonnees() {
  const [salles, pages] = await Promise.all([chargerListe(CHEMIN_SALLES), chargerListe(CHEMIN_PAGES)]);
  SALLES = salles;
  etat.pages = new Map(pages.map((page) => [page.id, page]));
  etat.fins = pages.filter((page) => typeof page.fin === 'number').sort((a, b) => a.fin - b.fin);
  etat.listePages = pages.filter((page) => typeof page.fin !== 'number');
  verifierPages(pages);
  // Énigmes : facultatives (sans elles, le parcours reste seulement chronologique)
  try {
    const enigmes = await chargerListe(CHEMIN_ENIGMES);
    etat.enigmes = new Map(enigmes.map((enigme) => [enigme.avant, enigme]));
  } catch (erreur) {
    console.warn('[musée] Énigmes indisponibles :', erreur);
  }
}

/**
 * Signale dans la console (avertissement) les erreurs de contenu.
 * Pratique pour l'équipe contenu : ouvrir la console après chaque ajout.
 */
function verifierPages(pages) {
  const problemes = [];
  const ids = new Set();

  for (const page of pages) {
    const nom = `Page « ${page.id ?? '(sans id)'} »`;
    if (typeof page.id !== 'string' || page.id === '') problemes.push(`${nom} : "id" manquant`);
    else if (ids.has(page.id)) problemes.push(`${nom} : "id" en double`);
    else if (SPECIAUX.includes(page.id)) problemes.push(`${nom} : "${page.id}" est un identifiant réservé`);
    ids.add(page.id);

    const estFin = typeof page.fin === 'number';
    if (estFin && (page.fin < 0 || page.fin > 100)) problemes.push(`${nom} : "fin" doit être un seuil de 0 à 100`);
    const sansSalle = page.type === 'accueil' || page.type === 'cachee'; // pages hors salle
    if (!estFin && !sansSalle && !salleNumero(page.salle)) problemes.push(`${nom} : "salle" doit être un nombre de 1 à 7`);
    if (!estFin && !Number.isInteger(page.annee)) problemes.push(`${nom} : "annee" doit être un nombre entier`);
    if (typeof page.texte !== 'string') problemes.push(`${nom} : "texte" manquant`);
    if (page.statut && !['verifie', 'annonce', 'a-verifier'].includes(page.statut)) {
      problemes.push(`${nom} : "statut" doit valoir "verifie", "annonce" ou "a-verifier"`);
    }
    if (page.image && (!page.image.src || typeof page.image.alt !== 'string')) {
      problemes.push(`${nom} : "image" doit avoir "src" et "alt" (texte alternatif)`);
    }
    if (!Array.isArray(page.choix ?? [])) {
      problemes.push(`${nom} : "choix" doit être une liste`);
      continue;
    }
    for (const choix of page.choix ?? []) {
      if (!choix.label) problemes.push(`${nom} : un choix n'a pas de "label"`);
      if (!SPECIAUX.includes(choix.vers) && !etat.pages.has(choix.vers)) {
        problemes.push(`${nom} : le choix « ${choix.label} » mène vers « ${choix.vers} », page introuvable`);
      }
    }
  }

  if (problemes.length > 0) {
    console.warn(`[musée] ${problemes.length} problème(s) dans ${CHEMIN_PAGES} :\n- ${problemes.join('\n- ')}`);
  }
}


/* -----------------------------------------------------------------------------
   3. Outils de navigation
   ----------------------------------------------------------------------------- */

/** Adresse d'une vue ou d'une page. */
function adressePour(vers) {
  if (SPECIAUX.includes(vers)) return `#${vers}`;
  return `#page=${encodeURIComponent(vers)}`;
}
const adresseSalle = (numero) => `#salle=${numero}`;

/** Prépare la zone de contenu pour une nouvelle vue. */
function nouvelleVue(classe, salle) {
  const vue = $('#vue');
  vue.className = `vue ${classe}`;
  vue.replaceChildren();
  if (salle) document.body.dataset.salle = String(salle);
  else delete document.body.dataset.salle;
  return vue;
}

/** Titre principal d'une vue (reçoit le focus après navigation). */
function creerTitre(texte, surtitre) {
  const entete = creer('header', 'vue-entete');
  if (surtitre) entete.append(creer('p', 'surtitre', surtitre));
  const titre = creer('h1', '', texte);
  titre.id = 'page-titre';
  titre.tabIndex = -1;
  entete.append(titre);
  return entete;
}

/** Barre d'outils (liens rapides) en haut d'une vue. */
function creerOutils(liens) {
  const nav = creer('nav', 'outils');
  nav.setAttribute('aria-label', 'Navigation du musée');
  for (const { label, href, action, icone } of liens) {
    const element = creer(href ? 'a' : 'button', 'bouton bouton-secondaire biseau');
    if (href) element.href = href;
    else {
      element.type = 'button';
      element.addEventListener('click', action);
    }
    element.append(creerDecoratif('span', '', icone), label);
    nav.append(element);
  }
  return nav;
}

/** Détail « → 2012 » d'un lien vers une page (année brouillée si futur non vu). */
function detailAnnee(page) {
  const zone = creer('span', 'menu-annee');
  zone.append(creerDecoratif('span', '', '→ '), creerDate(page.annee, estFutur(page.annee) && !etat.visitees.has(page.id)));
  return zone;
}

/** Nom d'invention d'une page (titre, sinon début du texte alternatif). */
const nomPage = (page) =>
  page.titre || page.image?.alt?.split(/[,.:;]/)[0] || `${nomDeSalle(page.salle)}, ${page.annee}`;


/* -----------------------------------------------------------------------------
   4. Vue accueil : le hall
   ----------------------------------------------------------------------------- */
function vueAccueil() {
  const vue = nouvelleVue('vue-accueil');
  const intro = creer('div', 'accueil-intro panneau biseau');
  intro.append(
    creerTitre('Le retour', 'Hall du musée · 2026'),
    creer('p', 'accueil-texte', 'Une IA t\'a projeté en 2046, puis ramené en 2026. Tes souvenirs du futur s\'effacent déjà. Ce musée garde la trace de 40 ans de réussites de l\'Humanité, en 7 salles.'),
    creer('p', 'accueil-texte', 'Chaque archive que tu ouvres restaure un souvenir et fait monter ta jauge de mémoire. La fin de la visite en dépend.'),
    creer('p', 'accueil-texte', 'Ta mémoire se reconstruit dans l\'ordre : dans chaque salle, tu commences par les premières années (2006) et chaque souvenir restauré ouvre le suivant, jusqu\'à 2046.'),
  );

  const nbVues = etat.listePages.filter((page) => etat.visitees.has(page.id)).length;
  const menu = creerMenu({
    titre: 'Que veux-tu faire ?',
    elements: [
      { label: 'Ouvrir le plan holographique', href: '#plan', detail: '7 salles' },
      { label: 'Vrai souvenir ou faux souvenir ?', href: ADRESSE_INTOX, detail: 'Le jeu du tri' },
      { label: 'Terminer la visite', href: '#fin', detail: `${pluriel(nbVues, 'souvenir')} restauré${nbVues > 1 ? 's' : ''}` },
    ],
  });

  vue.append(intro, menu);
  dire(nbVues === 0
    ? 'Bienvenue au musée. Je suis le Voyageur, revenu de 2046 comme toi. Ouvre le plan et choisis une salle : on remonte d\'abord en 2006, puis on avance année après année jusqu\'à 2046.'
    : `Te revoilà dans le hall. Tu as déjà restauré ${pluriel(nbVues, 'souvenir')}. Continue, ou termine la visite quand tu veux.`);
  return 'Le retour';
}


/* -----------------------------------------------------------------------------
   5. Vue plan : les 7 salles
   ----------------------------------------------------------------------------- */
function infosSalle(numero) {
  const pages = pagesDeSalle(numero);
  if (pages.length === 0) return 'En restauration';
  const vues = pages.filter((page) => etat.visitees.has(page.id)).length;
  return `${vues} / ${pluriel(pages.length, 'souvenir')}`;
}

function vuePlan() {
  const vue = nouvelleVue('vue-plan');
  vue.append(
    creerOutils([{ label: 'Hall', href: '#accueil', icone: '↩' }]),
    creerTitre('Plan holographique', 'Vue de dessus · 7 salles'),
  );

  const cadre = creer('div', 'plan-cadre panneau biseau');
  cadre.append(creerPlan({
    salles: SALLES,
    infos: infosSalle,
    ouvrir: (numero) => { window.location.hash = adresseSalle(numero); },
  }));
  cadre.append(creerDecoratif('p', 'menu-aide', 'Tab ou flèches pour choisir une salle · Entrée pour entrer'));
  vue.append(cadre);

  dire('Voici le plan, vu d\'en haut. Chaque couleur est une salle. Choisis-en une avec les flèches ou la souris, puis entre.');
  return 'Plan holographique';
}


/* -----------------------------------------------------------------------------
   6. Vue salle : 3 portails et les archives
   ----------------------------------------------------------------------------- */

/** Les trois portails : vers 2006 (le passé), 2026 (le présent), 2046 (le futur). */
function portailsDe(numero) {
  const pages = pagesDeSalle(numero);
  const passe = pages.filter((page) => page.annee < ANNEE_PRESENT);
  const present = pages.filter((page) => page.annee === ANNEE_PRESENT);
  const futur = pages.filter((page) => estFutur(page.annee));
  const jusquA2026 = pages.filter((page) => page.annee <= ANNEE_PRESENT);

  const portail = (label, page) => {
    if (!page) return { label, desactive: 'Scellé : aucune archive pour l\'instant', salle: numero };
    const infos = verrou(page);
    if (infos?.enigme) return { label, href: adressePour(page.id), detail: ENIGME, portail: true, salle: numero };
    if (infos) return { label, desactive: `Verrouillé : avance dans la frise jusqu'à ${infos.cle.annee}`, salle: numero };
    return { label, href: adressePour(page.id), detail: detailAnnee(page), portail: true, salle: numero };
  };

  // Reprendre la frise là où le visiteur s'est arrêté (sauf au tout début)
  const prochaine = prochaineFiche(pages, etat.visitees, etat.enigmes);
  const reprendre = prochaine && prochaine !== pages[0]
    ? [{ label: 'Reprendre la frise', href: adressePour(prochaine.id), detail: detailAnnee(prochaine), portail: true, salle: numero }]
    : [];

  return [
    ...reprendre,
    portail('Remonter en 2006', passe[0] ?? pages[0]),
    portail('Voir 2026', present[0] ?? jusquA2026[jusquA2026.length - 1]),
    portail('Portail vers 2046', futur[0]),
  ];
}

/** Le Cyber Escape est-il gagné ? (clé « musee-escape » écrite par escape/escape.js) */
function escapeResolu() {
  try {
    const donnees = JSON.parse(window.sessionStorage.getItem('musee-escape') ?? '{}');
    return Array.isArray(donnees.resolues) && [1, 2, 3].every((n) => donnees.resolues.includes(n));
  } catch {
    return false; // stockage indisponible : la porte reste fermée
  }
}

/** Emplacement du Cyber Escape : la porte de la salle IT (fermée, puis ouverte). */
function creerPorteVerrouillee() {
  const ouverte = escapeResolu();
  const bloc = creer('section', `porte panneau biseau${ouverte ? ' porte-ouverte' : ''}`);
  bloc.setAttribute('aria-labelledby', 'titre-porte');
  const titre = creer('h2', '', ouverte ? 'Porte ouverte' : 'Porte verrouillée');
  titre.id = 'titre-porte';
  const lien = creer('a', 'bouton biseau', ouverte ? 'Revoir le Cyber Escape' : 'Tenter d\'ouvrir la porte');
  lien.href = ADRESSE_ESCAPE;
  bloc.append(
    creerDecoratif('span', 'porte-icone', ouverte ? '✓' : '⌧'),
    titre,
    creer('p', '', ouverte
      ? 'La porte blindée est ouverte : tu as résolu les 3 énigmes et restauré 3 souvenirs de la salle IT. Bravo !'
      : 'Au fond de la salle, une porte blindée protège la salle des serveurs. Son code s\'est effacé avec tes souvenirs. Cyber Escape : trouve comment l\'ouvrir.'),
    lien,
  );
  return bloc;
}

function vueSalle(numero) {
  const salle = salleNumero(numero);
  if (!salle) return vueIntrouvable(`Aucune salle numéro « ${numero} » dans ce musée.`);

  const vue = nouvelleVue('vue-salle', numero);
  const pages = pagesDeSalle(numero);
  vue.append(
    creerOutils([
      { label: 'Plan', href: '#plan', icone: '◰' },
      { label: 'Hall', href: '#accueil', icone: '↩' },
    ]),
    creerTitre(salle.nom, `Salle ${numero} · 2006–2046`),
  );
  if (salle.resume) vue.append(creer('p', 'salle-resume', salle.resume));
  if (pages.length > 0) vue.append(creer('p', 'salle-resume', texteFrise(pages)));

  vue.append(creerMenu({ titre: 'Portails temporels', elements: portailsDe(numero), classe: 'menu-portails' }));

  if (numero === SALLE_IT) vue.append(creerPorteVerrouillee());

  if (pages.length > 0) {
    vue.append(creerMenu({
      titre: 'Toutes les archives de la salle',
      aide: false,
      elements: pages.map((page) => {
        const label = estFutur(page.annee) && !etat.visitees.has(page.id) ? 'Archive corrompue' : nomPage(page);
        const infos = verrou(page);
        if (infos?.enigme) return { label, href: adressePour(page.id), detail: `${page.annee}, ${ENIGME}`, salle: numero };
        if (infos) return { label, desactive: `${page.annee}, ${raisonVerrou(infos)}`, salle: numero };
        return { label, href: adressePour(page.id), detail: detailAnnee(page), portail: estFutur(page.annee), salle: numero };
      }),
    }));
  } else {
    vue.append(creer('p', 'message', 'Cette salle est en restauration : ses archives arrivent bientôt.'));
  }

  dire(pages.length === 0
    ? `La salle ${salle.nom} est encore en restauration. Reviens plus tard, ou explore une autre salle.`
    : `Salle ${salle.nom}. ${texteFrise(pages)}`);
  return salle.nom;
}

/** Où en est la frise d'une salle (texte affiché et dit par le guide). */
function texteFrise(pages) {
  const vues = pages.filter((page) => etat.visitees.has(page.id)).length;
  const prochaine = prochaineFiche(pages, etat.visitees, etat.enigmes);
  if (!prochaine) return `Frise complète : tu as restauré les ${pages.length} souvenirs de cette salle, de ${pages[0].annee} à ${pages[pages.length - 1].annee}.`;
  if (vues === 0) return `La frise se restaure dans l'ordre : commence en ${prochaine.annee}, chaque souvenir ouvre le suivant jusqu'à ${pages[pages.length - 1].annee}.`;
  return `Frise : ${pluriel(vues, 'souvenir')} sur ${pages.length} restauré${vues > 1 ? 's' : ''}. Prochain souvenir à restaurer : ${prochaine.annee}.`;
}


/* -----------------------------------------------------------------------------
   7. Vue page : une fiche d'archive et ses choix
   ----------------------------------------------------------------------------- */
function vuePage(id) {
  const page = etat.pages.get(id);
  if (!page) return vueIntrouvable(`Aucune page « ${id} » dans les archives. Ce souvenir s'est peut-être effacé…`);
  if (typeof page.fin === 'number') return vueFin(page);
  const infos = verrou(page);
  if (infos?.enigme) return vueEnigme(page, infos.enigme);
  if (infos) return vueVerrouillee(page, infos);

  const vue = nouvelleVue('vue-page', page.salle);
  const nomSalle = salleNumero(page.salle) ? nomDeSalle(page.salle) : (page.titre ?? 'Hors salle'); // accueil, page cachée
  const futur = estFutur(page.annee);
  // Une page du futur est corrompue à sa première ouverture, puis se restaure.
  const corrompue = futur && !etat.visitees.has(page.id);

  vue.append(creerOutils([
    { label: 'Retour', action: retour, icone: '←' },
    { label: 'Salle', href: adresseSalle(page.salle), icone: '◱' },
    { label: 'Plan', href: '#plan', icone: '◰' },
  ]));

  // Le souvenir est restauré dès maintenant : la fiche suivante s'ouvre
  // (parcours chronologique) avant que les choix ne soient calculés
  etat.visitees.add(page.id);
  ecrireProgression(etat.visitees);

  const lecteur = creer('div', 'lecteur');
  const colonne = creer('div', 'lecteur-principal');
  const { element: fiche, aRestaurer } = creerFiche(page, { nomSalle, corrompue });
  colonne.append(fiche);

  // Restauration collective (POST /souvenir), seulement si Redis répond
  if (futur && memoireCollective()) colonne.append(creerRestaurationCollective(page));

  colonne.append(creerMenu({ titre: 'Et maintenant ?', elements: choixDe(page), classe: 'menu-choix' }));
  lecteur.append(colonne, creerParcours());
  vue.append(lecteur);

  // Le souvenir est noté (plus haut) : jauge, puis décodage
  pourcentage();
  aRestaurer.forEach((bloc, index) => restaurer(bloc, { delai: 400 + index * 120 }));

  dire(corrompue
    ? 'Attention : cette archive vient du futur, elle est corrompue. Je la décode… voilà, elle se restaure.'
    : futur
      ? 'Une archive du futur, déjà restaurée. Elle tient bon.'
      : `${nomSalle}, ${page.annee}. Lis la fiche, puis choisis la suite.`);
  return page.titre ? `${page.titre} (${page.annee})` : `${nomSalle}, ${page.annee}`;
}

/** Les choix d'une page, pour le menu à sélecteur. */
function choixDe(page) {
  return (page.choix ?? []).map((choix) => {
    if (choix.vers === 'accueil') return { label: choix.label, href: '#accueil', detail: '↩ Hall' };
    if (choix.vers === 'plan') return { label: choix.label, href: '#plan', detail: '◰ Plan' };
    if (choix.vers === 'fin') return { label: choix.label, href: '#fin', detail: 'Fin de la visite' };
    const cible = etat.pages.get(choix.vers);
    if (!cible) return { label: choix.label, desactive: 'Souvenir introuvable' };
    const infos = verrou(cible);
    if (infos?.enigme) return { label: choix.label, href: adressePour(cible.id), detail: ENIGME, salle: cible.salle };
    if (infos) return { label: choix.label, desactive: raisonVerrou(infos), salle: cible.salle };
    const portail = estFutur(cible.annee);
    const detail = creer('span', 'menu-annee');
    if (portail) detail.append(creer('span', 'portail-mention', 'Portail temporel'), separateur());
    detail.append(detailAnnee(cible));
    return { label: choix.label, href: adressePour(cible.id), detail, portail, salle: cible.salle };
  }).concat([{ label: 'Terminer la visite', href: '#fin', detail: 'Fin' }]);
}

/** Bouton « Restaurer ce souvenir pour tous » + compteur de la page. */
function creerRestaurationCollective(page) {
  const bloc = creer('div', 'collectif');
  const compte = () => memoireCollective()?.pages?.[page.id] ?? 0;
  const etatTexte = creer('p', 'collectif-etat', '');
  etatTexte.setAttribute('role', 'status');
  const majTexte = () => {
    const n = compte();
    etatTexte.textContent = n === 0
      ? 'Personne n\'a encore restauré ce souvenir pour la mémoire collective.'
      : `Restauré ${n} fois par les visiteurs (web et terminal).`;
  };
  const bouton = creer('button', 'bouton biseau', 'Restaurer ce souvenir pour tous');
  bouton.type = 'button';
  bouton.addEventListener('click', async () => {
    bouton.disabled = true;
    const ok = await restaurerPourTous(page.id);
    if (ok) majTexte();
    else etatTexte.textContent = 'La mémoire collective ne répond pas. Réessaie plus tard.';
    bouton.disabled = false;
  });
  majTexte();
  bloc.append(bouton, etatTexte);
  return bloc;
}

/** Panneau latéral : le chemin suivi dans le livre. */
function creerParcours() {
  const aside = creer('aside', 'parcours biseau');
  aside.setAttribute('aria-labelledby', 'titre-parcours');
  const titre = creer('h2', '', 'Ton parcours');
  titre.id = 'titre-parcours';
  const liste = creer('ol', 'parcours-liste');
  etat.parcours.forEach((id, index) => {
    const page = etat.pages.get(id);
    const element = creer('li');
    if (page) {
      element.dataset.salle = String(page.salle);
      element.append(
        creer('span', 'date', String(page.annee)),
        separateur(),
        salleNumero(page.salle) ? nomDeSalle(page.salle) : (page.titre ?? page.id), // accueil, page cachée
      );
    } else element.textContent = id;
    if (index === etat.parcours.length - 1) element.setAttribute('aria-current', 'step');
    liste.append(element);
  });
  aside.append(titre, liste);
  return aside;
}


/* -----------------------------------------------------------------------------
   8. Vue fin : dépend du niveau de la jauge
   Les fins sont des pages de data/pages.json avec un champ "fin" (seuil
   minimal de mémoire en %). On prend celle au seuil le plus haut atteint.
   ----------------------------------------------------------------------------- */
function vueFin(pageForcee) {
  const niveau = pourcentage();
  const fins = etat.fins.length > 0 ? etat.fins : FINS_PROVISOIRES;
  const fin = pageForcee ?? fins.filter((f) => f.fin <= niveau).pop() ?? fins[0];
  const vues = etat.listePages.filter((page) => etat.visitees.has(page.id)).length;

  const vue = nouvelleVue('vue-fin');
  const panneau = creer('article', 'fin panneau biseau');
  panneau.append(creerTitre(fin.titre || 'Fin de la visite', `Fin de la visite · mémoire ${niveau} %`));
  panneau.append(creer('p', 'fin-bilan', `Tu as restauré ${pluriel(vues, 'souvenir')} sur ${etat.listePages.length}.`));
  if (fin.image?.src) {
    const image = creer('img', 'fin-image');
    image.src = fin.image.src;
    image.alt = fin.image.alt ?? '';
    panneau.append(image);
  }
  for (const paragraphe of String(fin.texte ?? '').split(/\n\s*\n/)) {
    if (paragraphe.trim()) panneau.append(creer('p', '', paragraphe.trim()));
  }
  vue.append(panneau);

  const menu = creerMenu({
    titre: 'Et après ?',
    elements: [
      { label: 'Continuer la visite', href: '#plan', detail: 'Restaurer d\'autres souvenirs' },
      { label: 'Revenir au hall', href: '#accueil', detail: '↩ Hall' },
    ],
  });
  const recommencer = creer('button', 'bouton bouton-secondaire biseau', 'Recommencer à zéro (efface ta progression)');
  recommencer.type = 'button';
  recommencer.addEventListener('click', () => {
    effacerProgression();
    etat.visitees = new Set();
    pourcentage();
    window.location.hash = 'accueil';
  });
  vue.append(menu, recommencer);

  dire(niveau >= 80
    ? 'Tu as tenu bon. Grâce à toi, le futur reste lisible.'
    : niveau >= 40
      ? 'Une partie du futur est sauvée. Le reste t\'attend encore dans les salles.'
      : 'Ta mémoire vacille… Mais rien n\'est perdu : les salles t\'attendent.');
  return fin.titre || 'Fin de la visite';
}

/**
 * Vue d'une fiche encore verrouillée (lien direct, favori, adresse tapée) :
 * jamais d'impasse, on explique la règle et on propose la bonne fiche.
 */
function vueVerrouillee(page, { cle, prochaine }) {
  const vue = nouvelleVue('vue-introuvable', page.salle);
  const nomSalle = nomDeSalle(page.salle);
  vue.append(
    creerOutils([
      { label: 'Salle', href: adresseSalle(page.salle), icone: '◱' },
      { label: 'Plan', href: '#plan', icone: '◰' },
    ]),
    creerTitre('Souvenir verrouillé', `${nomSalle} · ${page.annee}`),
    creer('p', '', `Ce souvenir de ${page.annee} est encore verrouillé. Dans le musée, la mémoire se reconstruit dans l'ordre : chaque salle commence par les premières années, et chaque souvenir restauré ouvre le suivant.`),
    creer('p', '', `Pour l'ouvrir, restaure d'abord le souvenir précédent de la salle ${nomSalle} : « ${nomPage(cle)} » (${cle.annee}).`),
  );
  const elements = [];
  if (prochaine) elements.push({ label: `Reprendre la frise en ${prochaine.annee}`, href: adressePour(prochaine.id), detail: detailAnnee(prochaine), portail: true, salle: page.salle });
  elements.push({ label: `Revenir à la salle ${nomSalle}`, href: adresseSalle(page.salle), detail: '◱ Salle' });
  vue.append(creerMenu({ titre: 'Que faire ?', elements, classe: 'menu-choix' }));
  dire(`Pas si vite : ${page.annee} est encore verrouillé. Reprenons la frise ${prochaine ? `en ${prochaine.annee}` : 'dans l\'ordre'}.`);
  return `Souvenir verrouillé (${page.annee})`;
}

/**
 * Vue d'une énigme qui garde l'année suivante.
 * Phrase à trou tirée d'une fiche déjà lue ; la réponse est comparée à son
 * empreinte (SHA-256), jamais écrite en clair. Indices progressifs, et
 * « Passer l'énigme » après 3 essais : jamais de blocage définitif.
 */
function vueEnigme(page, enigme) {
  const vue = nouvelleVue('vue-enigme', page.salle);
  const nomSalle = nomDeSalle(page.salle);
  const source = etat.pages.get(enigme.source);
  vue.append(
    creerOutils([
      { label: 'Retour', action: retour, icone: '←' },
      { label: 'Salle', href: adresseSalle(page.salle), icone: '◱' },
      { label: 'Plan', href: '#plan', icone: '◰' },
    ]),
    creerTitre(`Énigme : le passage vers ${page.annee}`, `${nomSalle} · ${page.annee}`),
  );

  const panneau = creer('section', 'enigme panneau biseau');
  panneau.setAttribute('aria-labelledby', 'page-titre');
  panneau.append(
    creer('p', '', `Le passage vers ${page.annee} est gardé. Pour l'ouvrir, retrouve le mot qui manque dans cette phrase, tirée d'une archive que tu viens de restaurer :`),
  );
  const citation = creer('blockquote', 'enigme-phrase');
  // Le trou est lu « mot manquant » par les lecteurs d'écran
  const [avant, apres] = enigme.phrase.split(/_{3,}/);
  const trou = creer('span', 'enigme-trou');
  trou.append(creerDecoratif('span', '', '______'), creer('span', 'sr-only', '(mot manquant)'));
  citation.append(avant ?? '', trou, apres ?? '');
  panneau.append(citation);

  const formulaire = creer('form', 'enigme-formulaire');
  formulaire.noValidate = true;
  const etiquette = creer('label', '', `Le mot manquant (${enigme.lettres} lettres)`);
  etiquette.htmlFor = 'enigme-reponse';
  const champ = creer('input', 'enigme-champ');
  Object.assign(champ, { id: 'enigme-reponse', type: 'text', autocomplete: 'off', spellcheck: false, required: true });
  champ.setAttribute('autocapitalize', 'off');
  champ.setAttribute('aria-describedby', 'enigme-etat');
  const valider = creer('button', 'bouton biseau', 'Valider');
  valider.type = 'submit';
  formulaire.append(etiquette, champ, valider);

  const etatTexte = creer('p', 'enigme-etat', '');
  etatTexte.id = 'enigme-etat';
  etatTexte.setAttribute('role', 'status');

  const indices = creer('div', 'enigme-indices');
  const listeIndices = creer('ul', 'enigme-liste-indices');
  const boutonIndice = creer('button', 'bouton bouton-secondaire biseau', 'Un indice');
  boutonIndice.type = 'button';
  const passer = creer('button', 'bouton bouton-secondaire biseau', 'Passer l\'énigme');
  passer.type = 'button';
  passer.hidden = true;
  indices.append(boutonIndice, listeIndices, passer);

  let indicesVus = 0;
  boutonIndice.addEventListener('click', () => {
    indicesVus += 1;
    const element = creer('li');
    if (indicesVus === 1) {
      element.textContent = `Le mot commence par « ${enigme.initiale} » et compte ${enigme.lettres} lettres.`;
    } else {
      element.append(`Il se trouve dans l'archive de ${source?.annee ?? '?'} de cette salle. `);
      if (source) {
        const lien = creer('a', '', `Relire l'archive de ${source.annee}`);
        lien.href = adressePour(source.id);
        element.append(lien);
      }
      boutonIndice.hidden = true;
    }
    listeIndices.append(element);
    etatTexte.textContent = `Indice ${indicesVus} : ${element.textContent}`;
  });

  const ouvrir = (message) => {
    etat.visitees.add(marqueEnigme(enigme.id));
    ecrireProgression(etat.visitees);
    surNavigation(); // même adresse : la fiche s'affiche maintenant
    $('#page-titre')?.focus({ preventScroll: true });
    dire(message);
  };
  passer.addEventListener('click', () => ouvrir(`Énigme passée. Le passage vers ${page.annee} est ouvert.`));

  let essais = 0;
  formulaire.addEventListener('submit', async (evenement) => {
    evenement.preventDefault();
    if (champ.value.trim() === '') {
      etatTexte.textContent = 'Écris un mot avant de valider.';
      champ.focus();
      return;
    }
    let juste;
    try {
      juste = (await empreinteReponse(enigme.id, champ.value)) === enigme.empreinte;
    } catch {
      juste = true; // navigateur sans chiffrement (page non sécurisée) : on ne bloque jamais
    }
    if (juste) {
      ouvrir(`Bonne réponse ! Le passage vers ${page.annee} s'ouvre.`);
      return;
    }
    essais += 1;
    etatTexte.textContent = essais >= 3
      ? 'Ce n\'est pas ça. Demande un indice, ou passe l\'énigme si tu préfères.'
      : `Ce n'est pas ça (essai ${essais}). Relis bien la phrase, ou demande un indice.`;
    if (essais >= 3) passer.hidden = false;
    champ.select();
  });

  panneau.append(formulaire, etatTexte, indices);
  vue.append(panneau);
  dire(`Un passage gardé ! Retrouve le mot qui manque pour aller en ${page.annee}. Je peux te donner un indice.`);
  return `Énigme : le passage vers ${page.annee}`;
}

/** Vue d'erreur (adresse inconnue). */
function vueIntrouvable(message) {
  const vue = nouvelleVue('vue-introuvable');
  const lien = creer('a', 'bouton biseau', 'Retourner au hall');
  lien.href = '#accueil';
  vue.append(creerTitre('Souvenir introuvable'), creer('p', '', message), lien);
  dire('Ce souvenir n\'existe pas, ou plus. Retournons au hall.');
  return 'Souvenir introuvable';
}


/* -----------------------------------------------------------------------------
   9. Routeur et historique
   - Chaque lien change l'adresse (#plan, #salle=6, #page=…) : Précédent et
     Suivant du navigateur marchent, chaque vue a son lien.
   - Le parcours des pages est rangé dans history.state (rien sur le disque).
   ----------------------------------------------------------------------------- */

/** Lit la vue demandée dans l'adresse. */
function lireAdresse() {
  const brut = window.location.hash.slice(1);
  if (brut === '' || brut === 'accueil' || brut === 'contenu') return { vue: 'accueil' };
  if (brut === 'plan' || brut === 'fin') return { vue: brut };
  try {
    if (brut.startsWith('salle=')) return { vue: 'salle', numero: Number(brut.slice(6)) };
    if (brut.startsWith('page=')) return { vue: 'page', id: decodeURIComponent(brut.slice(5)) };
  } catch {
    // adresse mal formée
  }
  return { vue: 'introuvable' };
}

function surNavigation({ initiale = false } = {}) {
  // Le lien d'évitement (#contenu) ne change pas de vue
  if (window.location.hash === '#contenu' && !initiale) return;
  const cible = lireAdresse();
  const memoire = window.history.state;

  if (memoire && Array.isArray(memoire.parcours)) {
    etat.parcours = memoire.parcours; // Précédent / Suivant du navigateur
  } else {
    if (cible.vue === 'accueil') etat.parcours = [];
    else if (cible.vue === 'page') etat.parcours = initiale ? [cible.id] : [...etat.parcours, cible.id];
    window.history.replaceState({ parcours: etat.parcours, interne: !initiale }, '');
  }

  let titre;
  switch (cible.vue) {
    case 'accueil': titre = vueAccueil(); break;
    case 'plan': titre = vuePlan(); break;
    case 'fin': titre = vueFin(); break;
    case 'salle': titre = vueSalle(cible.numero); break;
    case 'page': titre = vuePage(cible.id); break;
    default: titre = vueIntrouvable('Cette adresse ne mène nulle part dans le musée.');
  }
  document.title = `${titre} · ${NOM_SITE}`;

  window.scrollTo(0, 0);
  // Le focus va sur le titre : le lecteur d'écran annonce la nouvelle vue
  if (!initiale) $('#page-titre')?.focus({ preventScroll: true });
}

/** Bouton « Retour » : page précédente du parcours, sinon la salle. */
function retour() {
  if (window.history.state?.interne) window.history.back();
  else {
    const page = etat.pages.get(lireAdresse().id);
    window.location.hash = page ? adresseSalle(page.salle) : 'accueil';
  }
}


/* -----------------------------------------------------------------------------
   10. Démarrage
   ----------------------------------------------------------------------------- */
async function demarrer() {
  initialiserTheme();
  initialiserGuide();

  try {
    await chargerDonnees();
  } catch (erreur) {
    console.error('[musée] Chargement impossible :', erreur);
    const message = $('#message-etat');
    message.classList.add('est-erreur');
    message.setAttribute('role', 'alert');
    message.textContent = 'Impossible de charger les archives du musée. En local, lance le site avec un serveur (voir le README).';
    return;
  }

  pourcentage();
  window.addEventListener('hashchange', () => surNavigation());
  surNavigation({ initiale: true });

  // Mémoire collective : en tâche de fond, sans bloquer l'affichage
  chargerCollective();
}

demarrer();
