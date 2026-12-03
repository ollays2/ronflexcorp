/* =============================================================================
   Musée du progrès 2006–2046 · Moteur du « livre dont tu es le héros »
   -----------------------------------------------------------------------------
   Un seul moteur affiche n'importe quelle page décrite dans data/pages.json.

   Format d'une page (voir aussi le README) :
     {
       "id": "espace-2012",                 identifiant unique (lettres, chiffres, tirets)
       "salle": 6,                          numéro de salle, de 1 à 7
       "annee": 2012,                       année (après 2026 → « donnée corrompue »)
       "texte": "Paragraphe 1\n\nParagraphe 2",   paragraphes séparés par une ligne vide
       "image": { "src": "images/x.svg", "alt": "Description" },   ou null
       "choix": [ { "label": "Texte du choix", "vers": "id-cible" } ]
     }
   "vers": "accueil" ramène au hall du musée.

   Navigation : l'adresse porte la page courante (#page=espace-2012), donc les
   boutons Précédent/Suivant du navigateur marchent et chaque page a un lien.
   Le parcours (historique du livre) est rangé dans history.state : aucun
   cookie, aucun stockage local.

   Sommaire
     1. Configuration
     2. État
     3. Outils DOM
     4. Effet « le futur s'efface »
     5. Chargement et vérification des données
     6. Jauge de mémoire
     7. Vue accueil (les 7 salles)
     8. Vue page (le moteur)
     9. Navigation et historique
    10. Démarrage
   ============================================================================= */


/* -----------------------------------------------------------------------------
   1. Configuration
   ----------------------------------------------------------------------------- */

/** Année du « présent » : tout ce qui est après est un souvenir du futur. */
const ANNEE_PRESENT = 2026;

/** Fichiers de données (chemins relatifs à la racine du site).
 *  Ce sont les mêmes que lit la version terminal (lib/pages.js). */
const CHEMIN_PAGES = 'data/pages.json';
const CHEMIN_SALLES = 'data/salles.json';

/** Identifiant spécial du hall d'accueil, utilisable dans "vers". */
const ID_ACCUEIL = 'accueil';

/** Préfixe de l'adresse d'une page : #page=<id>. */
const PREFIXE_PAGE = 'page=';

/** Nombre de segments de la jauge de mémoire (doit correspondre au HTML). */
const SEGMENTS_JAUGE = 10;

/** Titre de l'onglet. */
const NOM_SITE = 'Musée du progrès 2006–2046';

/** Les 7 salles, chargées depuis data/salles.json : { numero, nom, couleur }.
 *  Les couleurs du site restent dans css/style.css ([data-salle="n"]). */
let SALLES = [];


/* -----------------------------------------------------------------------------
   2. État de la visite (en mémoire uniquement, perdu au rechargement)
   ----------------------------------------------------------------------------- */
const etat = {
  /** @type {Map<string, object>} id → page */
  pages: new Map(),
  /** Pages dans l'ordre du fichier JSON. */
  listePages: [],
  /** Chemin suivi dans le livre depuis l'entrée dans une salle (liste d'id). */
  parcours: [],
  /** Pages déjà ouvertes (souvenirs restaurés). */
  visitees: new Set(),
};

/** Préférence « réduire les animations » (suivie en direct). */
const mouvementReduit = window.matchMedia('(prefers-reduced-motion: reduce)');


/* -----------------------------------------------------------------------------
   3. Outils DOM
   Le contenu du JSON est toujours inséré avec textContent (jamais innerHTML) :
   pas de risque d'injection de code, même si le contenu change.
   ----------------------------------------------------------------------------- */

/** Raccourci pour querySelector. */
const $ = (selecteur) => document.querySelector(selecteur);

/**
 * Crée un élément avec une classe et un texte optionnels.
 * @param {string} balise
 * @param {string} [classe]
 * @param {string} [texte]
 */
function creer(balise, classe, texte) {
  const element = document.createElement(balise);
  if (classe) element.className = classe;
  if (texte !== undefined) element.textContent = texte;
  return element;
}

/** Crée un élément décoratif, ignoré par les lecteurs d'écran. */
function creerDecoratif(balise, classe, texte) {
  const element = creer(balise, classe, texte);
  element.setAttribute('aria-hidden', 'true');
  return element;
}

/**
 * Séparateur lu par les lecteurs d'écran seulement (« , »). Dans un conteneur
 * flex, deux éléments accolés seraient sinon lus collés (« 2012Espace »).
 */
const separateur = () => creer('span', 'sr-only', ', ');

/** Une année est-elle dans le futur (après 2026) ? */
const estFutur = (annee) => annee > ANNEE_PRESENT;

/** Retrouve une salle par son numéro. */
const salleNumero = (numero) => SALLES.find((salle) => salle.numero === numero);

/** Accord simple : 1 souvenir, 2 souvenirs. */
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;


/* -----------------------------------------------------------------------------
   4. Effet « le futur s'efface »

   Principe accessible :
     <p class="est-corrompu">
       <span class="sr-only">Le vrai texte</span>          ← lu par le lecteur d'écran
       <span class="corrompu" aria-hidden="true">L# v§a¤ t%x!e</span>  ← vu à l'écran
     </p>
   restaurer() décode le texte de gauche à droite puis remplace le tout par le
   vrai texte, simplement. Avec prefers-reduced-motion, c'est immédiat.
   ----------------------------------------------------------------------------- */

/** Caractères utilisés pour brouiller (tous présents dans les polices du site). */
const GLYPHES = '#%&@$*+=<>/\\|§¤¦?!~^';

/**
 * Brouille un texte en gardant sa longueur, ses espaces et sa ponctuation.
 * Le brouillage est déterministe (même texte → même bruit) : rien ne
 * scintille quand la page est redessinée.
 * @param {string} texte
 */
function brouiller(texte) {
  // Petite graine calculée à partir du texte, puis générateur pseudo-aléatoire
  let graine = 7;
  for (const caractere of texte) graine = (graine * 31 + caractere.codePointAt(0)) >>> 0;
  const aleatoire = () => {
    graine = (graine * 1664525 + 1013904223) >>> 0;
    return graine / 2 ** 32;
  };

  return Array.from(texte, (caractere) => {
    if (!/[\p{L}\p{N}]/u.test(caractere)) return caractere; // espaces, ponctuation
    if (aleatoire() < 0.2) return caractere; // quelques lettres survivent
    return GLYPHES[Math.floor(aleatoire() * GLYPHES.length)];
  }).join('');
}

/**
 * Crée un bloc « donnée corrompue » accessible.
 * @param {string} texteReel  le vrai texte
 * @param {string} [balise]   'span' (dans une ligne) ou 'p' (paragraphe)
 * @returns {HTMLElement}     à restaurer plus tard avec restaurer()
 */
function creerTexteCorrompu(texteReel, balise = 'span') {
  const bloc = creer(balise, 'est-corrompu');
  bloc.dataset.vrai = texteReel;
  bloc.append(
    creer('span', 'sr-only', texteReel),
    creerDecoratif('span', 'corrompu', brouiller(texteReel)),
  );
  return bloc;
}

/**
 * Décode un bloc créé par creerTexteCorrompu() et le rend net.
 * @param {HTMLElement} bloc
 * @param {{ delai?: number }} [options]  attente avant le décodage (ms)
 */
function restaurer(bloc, { delai = 0 } = {}) {
  const texteReel = bloc.dataset.vrai ?? '';
  const visuel = bloc.querySelector('.corrompu');

  const terminer = () => {
    bloc.replaceChildren(texteReel);
    bloc.classList.remove('est-corrompu');
    bloc.classList.add('est-restaure');
    delete bloc.dataset.vrai;
  };

  if (!visuel || mouvementReduit.matches) {
    terminer();
    return;
  }

  // Décodage progressif : les caractères déjà décodés restent fixes,
  // les autres gardent leur brouillage fixe (aucun clignotement).
  const reel = Array.from(texteReel);
  const bruit = Array.from(visuel.textContent);
  const duree = Math.min(1800, 500 + reel.length * 6);
  let debut = null;

  const etape = (instant) => {
    if (!bloc.isConnected) return; // le visiteur a déjà changé de page
    if (debut === null) debut = instant;
    const progression = Math.min(1, (instant - debut - delai) / duree);
    if (progression > 0) {
      const n = Math.floor(progression * reel.length);
      visuel.textContent = reel.slice(0, n).join('') + bruit.slice(n).join('');
    }
    if (progression < 1) requestAnimationFrame(etape);
    else terminer();
  };
  requestAnimationFrame(etape);
}

/**
 * Rend nette une image corrompue (transition CSS, coupée en mouvement réduit).
 * @param {HTMLElement} figure
 * @param {number} delai
 */
function restaurerImage(figure, delai) {
  const attente = mouvementReduit.matches ? 0 : delai;
  window.setTimeout(() => figure.classList.remove('est-corrompu'), attente);
}


/* -----------------------------------------------------------------------------
   5. Chargement et vérification des données
   ----------------------------------------------------------------------------- */

/** Lit un fichier JSON qui doit contenir une liste. */
async function chargerListe(chemin) {
  const reponse = await fetch(chemin, { cache: 'no-cache' });
  if (!reponse.ok) throw new Error(`${chemin} : erreur HTTP ${reponse.status}`);
  const donnees = await reponse.json();
  if (!Array.isArray(donnees)) throw new Error(`${chemin} doit contenir une liste`);
  return donnees;
}

/** Charge data/salles.json et data/pages.json, puis remplit SALLES et etat.pages. */
async function chargerPages() {
  const [salles, donnees] = await Promise.all([chargerListe(CHEMIN_SALLES), chargerListe(CHEMIN_PAGES)]);
  SALLES = salles;

  etat.listePages = donnees;
  etat.pages = new Map(donnees.map((page) => [page.id, page]));
  verifierPages(donnees);
}

/**
 * Signale dans la console (avertissement) les erreurs de contenu :
 * champ manquant, salle inconnue, choix qui pointe vers une page absente…
 * Pratique pour l'équipe contenu : ouvrir la console après chaque ajout.
 */
function verifierPages(pages) {
  const problemes = [];
  const ids = new Set();

  for (const page of pages) {
    const nom = `Page « ${page.id ?? '(sans id)'} »`;
    if (typeof page.id !== 'string' || page.id === '') problemes.push(`${nom} : "id" manquant`);
    else if (ids.has(page.id)) problemes.push(`${nom} : "id" en double`);
    else if (page.id === ID_ACCUEIL) problemes.push(`${nom} : "${ID_ACCUEIL}" est réservé au hall`);
    ids.add(page.id);

    if (!salleNumero(page.salle)) problemes.push(`${nom} : "salle" doit être un nombre de 1 à 7`);
    if (!Number.isInteger(page.annee)) problemes.push(`${nom} : "annee" doit être un nombre entier`);
    if (typeof page.texte !== 'string') problemes.push(`${nom} : "texte" manquant`);
    if (page.image && (!page.image.src || typeof page.image.alt !== 'string')) {
      problemes.push(`${nom} : "image" doit avoir "src" et "alt" (texte alternatif)`);
    }
    if (!Array.isArray(page.choix)) {
      problemes.push(`${nom} : "choix" doit être une liste`);
      continue;
    }
    for (const choix of page.choix) {
      if (!choix.label) problemes.push(`${nom} : un choix n'a pas de "label"`);
      if (choix.vers !== ID_ACCUEIL && !etat.pages.has(choix.vers)) {
        problemes.push(`${nom} : le choix « ${choix.label} » mène vers « ${choix.vers} », page introuvable`);
      }
    }
  }

  if (problemes.length > 0) {
    console.warn(`[musée] ${problemes.length} problème(s) dans ${CHEMIN_PAGES} :\n- ${problemes.join('\n- ')}`);
  }
}


/* -----------------------------------------------------------------------------
   6. Jauge de mémoire
   Elle se remplit à mesure que le visiteur ouvre des pages (souvenirs restaurés).
   ----------------------------------------------------------------------------- */
function majJauge() {
  const total = etat.pages.size;
  const restaures = etat.visitees.size;
  const pourcentage = total === 0 ? 0 : Math.round((restaures / total) * 100);
  const segmentsPleins = Math.round((pourcentage / 100) * SEGMENTS_JAUGE);

  const jauge = $('#jauge');
  jauge.setAttribute('aria-valuenow', String(pourcentage));
  jauge.setAttribute(
    'aria-valuetext',
    restaures === 0
      ? 'Aucun souvenir restauré pour l\'instant'
      : `${pluriel(restaures, 'souvenir')} restauré${restaures > 1 ? 's' : ''} sur ${total}`,
  );
  jauge.querySelectorAll('.segment').forEach((segment, index) => {
    segment.classList.toggle('est-plein', index < segmentsPleins);
  });
  $('#jauge-valeur').textContent = `${pourcentage} %`;
}


/* -----------------------------------------------------------------------------
   7. Vue accueil : les 7 salles
   La page d'entrée d'une salle est sa page la plus ancienne.
   Une salle sans page s'affiche « en restauration » (non cliquable).
   ----------------------------------------------------------------------------- */
function afficherSalles() {
  const liste = $('#liste-salles');
  liste.replaceChildren();

  for (const salle of SALLES) {
    const pagesSalle = etat.listePages
      .filter((page) => page.salle === salle.numero)
      .sort((a, b) => a.annee - b.annee);
    const entree = pagesSalle[0];

    const carte = creer(entree ? 'a' : 'div', 'salle-carte biseau');
    carte.dataset.salle = String(salle.numero);
    if (entree) carte.href = adressePour(entree.id);
    else carte.classList.add('est-vide');

    carte.append(
      creer('span', 'salle-numero', `Salle ${salle.numero}`),
      separateur(),
      creer('span', 'salle-nom', salle.nom),
      separateur(),
      creerFrise(salle.numero),
      separateur(),
      creer('span', 'salle-etat', entree ? pluriel(pagesSalle.length, 'souvenir') : 'En restauration'),
    );

    const element = creer('li');
    element.append(carte);
    liste.append(element);
  }
}

/**
 * Frise « 2006 ── 2046 » d'une salle. 2046 reste corrompu tant que le
 * visiteur n'a ouvert aucune page du futur dans cette salle.
 */
function creerFrise(numeroSalle) {
  const futurRestaure = [...etat.visitees].some((id) => {
    const page = etat.pages.get(id);
    return page.salle === numeroSalle && estFutur(page.annee);
  });

  const frise = creer('span', 'frise');
  frise.append(
    creer('span', 'sr-only', 'De 2006 à 2046'),
    creerDecoratif('span', 'date', '2006'),
    creerDecoratif('span', 'frise-trait'),
  );
  const fin = futurRestaure
    ? creerDecoratif('span', 'date', '2046')
    : creerDecoratif('span', 'est-corrompu');
  if (!futurRestaure) fin.append(creer('span', 'corrompu', brouiller('2046')));
  frise.append(fin);
  return frise;
}


/* -----------------------------------------------------------------------------
   8. Vue page : LE moteur
   Construit l'article à partir d'un objet page du JSON.
   ----------------------------------------------------------------------------- */

/**
 * Affiche une page du livre.
 * @param {string} id
 * @returns {string} le titre de la page (pour l'onglet)
 */
function afficherPage(id) {
  const article = $('#page');
  article.replaceChildren();
  const page = etat.pages.get(id);

  if (!page) {
    afficherPageIntrouvable(article, id);
    return 'Page introuvable';
  }

  const salle = salleNumero(page.salle);
  const nomSalle = salle ? salle.nom : `Salle ${page.salle}`;
  // Une page du futur est corrompue à sa première ouverture, puis se restaure.
  const corrompue = estFutur(page.annee) && !etat.visitees.has(page.id);
  const aRestaurer = [];

  article.dataset.salle = String(page.salle);
  document.body.dataset.salle = String(page.salle);

  // --- En-tête : salle + titre « Nom de salle, année »
  const entete = creer('header', 'page-entete');
  const titre = creer('h1');
  titre.id = 'page-titre';
  titre.tabIndex = -1;
  titre.append(`${nomSalle}, `);
  if (corrompue) {
    const date = creerTexteCorrompu(String(page.annee));
    date.classList.add('date');
    titre.append(date);
    aRestaurer.push(date);
  } else {
    const date = creer('time', 'date', String(page.annee));
    date.dateTime = String(page.annee);
    titre.append(date);
  }
  entete.append(creer('p', 'surtitre', `Salle ${page.salle} · ${nomSalle}`), titre);
  article.append(entete);

  // --- Image (avec texte alternatif obligatoire)
  if (page.image && page.image.src) {
    const figure = creer('figure', 'page-image');
    const image = creer('img');
    image.src = page.image.src;
    image.alt = page.image.alt ?? '';
    image.decoding = 'async';
    figure.append(image);
    if (corrompue) {
      figure.classList.add('est-corrompu');
      restaurerImage(figure, 400);
    }
    article.append(figure);
  }

  // --- Texte : un paragraphe par bloc séparé d'une ligne vide
  const texte = creer('div', 'page-texte');
  for (const paragraphe of page.texte.split(/\n\s*\n/)) {
    if (!paragraphe.trim()) continue;
    if (corrompue) {
      const bloc = creerTexteCorrompu(paragraphe.trim(), 'p');
      texte.append(bloc);
      aRestaurer.push(bloc);
    } else {
      texte.append(creer('p', '', paragraphe.trim()));
    }
  }
  article.append(texte);

  // --- Choix
  article.append(creerChoix(page));

  // Le souvenir est restauré : on le note, puis on lance le décodage
  etat.visitees.add(page.id);
  majJauge();
  aRestaurer.forEach((bloc, index) => restaurer(bloc, { delai: 400 + index * 150 }));

  return `${nomSalle}, ${page.annee}`;
}

/** Construit la liste des choix d'une page. */
function creerChoix(page) {
  const nav = creer('nav', 'choix');
  nav.setAttribute('aria-labelledby', 'titre-choix');
  const titre = creer('h2', '', 'Et maintenant ?');
  titre.id = 'titre-choix';
  const liste = creer('ul', 'choix-liste');

  for (const choix of page.choix) {
    const cible = choix.vers === ID_ACCUEIL ? null : etat.pages.get(choix.vers);
    const lien = creer('a', 'choix-lien biseau');
    lien.href = adressePour(choix.vers);
    lien.append(creer('span', 'choix-label', choix.label), separateur());

    const destination = creer('span', 'choix-destination');
    if (choix.vers === ID_ACCUEIL) {
      destination.append(creerDecoratif('span', '', '↩'), 'Hall');
    } else if (cible) {
      lien.dataset.salle = String(cible.salle);
      destination.append(creerDecoratif('span', '', '→'));
      if (estFutur(cible.annee)) {
        // Portail temporel : on part vers un souvenir du futur
        lien.classList.add('est-portail');
        destination.append(creer('span', 'portail-mention', 'Portail temporel'), separateur());
        destination.append(
          etat.visitees.has(cible.id)
            ? creer('span', 'date', String(cible.annee))
            : creerTexteCorrompu(String(cible.annee)),
        );
      } else {
        destination.append(creer('span', 'date', String(cible.annee)));
      }
    }
    lien.append(destination);

    const element = creer('li');
    element.append(lien);
    liste.append(element);
  }

  nav.append(titre, liste);
  return nav;
}

/** Message affiché si l'adresse pointe vers une page qui n'existe pas. */
function afficherPageIntrouvable(article, id) {
  delete article.dataset.salle;
  delete document.body.dataset.salle;
  const titre = creer('h1', '', 'Souvenir introuvable');
  titre.id = 'page-titre';
  titre.tabIndex = -1;
  const lien = creer('a', 'bouton biseau', 'Retourner au hall');
  lien.href = adressePour(ID_ACCUEIL);
  article.append(
    titre,
    creer('p', '', `Aucune page « ${id} » dans les archives. Ce souvenir s'est peut-être effacé…`),
    lien,
  );
}

/** Affiche l'historique du parcours dans le panneau latéral. */
function afficherParcours() {
  const liste = $('#liste-parcours');
  liste.replaceChildren();

  etat.parcours.forEach((id, index) => {
    const page = etat.pages.get(id);
    const element = creer('li');
    if (page) {
      element.dataset.salle = String(page.salle);
      element.append(creer('span', 'date', String(page.annee)), separateur(), salleNumero(page.salle)?.nom ?? '');
    } else {
      element.textContent = id;
    }
    if (index === etat.parcours.length - 1) element.setAttribute('aria-current', 'step');
    liste.append(element);
  });
}


/* -----------------------------------------------------------------------------
   9. Navigation et historique

   - Chaque choix est un vrai lien (#page=<id>) : clavier, clic molette,
     partage d'adresse… tout marche nativement.
   - À chaque changement d'adresse, on lit history.state :
       · s'il contient un parcours → retour/avance du navigateur, on le reprend ;
       · sinon → nouvelle navigation, on ajoute la page au parcours et on
         l'enregistre dans l'entrée d'historique (replaceState).
   - Le bouton « Retour » revient à la page précédente du parcours
     (history.back), ou au hall s'il n'y en a pas.
   ----------------------------------------------------------------------------- */

/** Adresse d'une page (ou du hall). */
function adressePour(id) {
  return id === ID_ACCUEIL ? `#${ID_ACCUEIL}` : `#${PREFIXE_PAGE}${encodeURIComponent(id)}`;
}

/** Lit l'id de la page dans l'adresse courante. */
function idDepuisAdresse() {
  const brut = window.location.hash.slice(1);
  if (!brut.startsWith(PREFIXE_PAGE)) return ID_ACCUEIL;
  try {
    return decodeURIComponent(brut.slice(PREFIXE_PAGE.length));
  } catch {
    return ''; // adresse mal formée → « page introuvable »
  }
}

/**
 * Réagit à un changement d'adresse.
 * @param {{ initiale?: boolean }} [options]  initiale = premier affichage
 */
function surNavigation({ initiale = false } = {}) {
  const id = idDepuisAdresse();
  const memoire = window.history.state;

  if (memoire && Array.isArray(memoire.parcours)) {
    etat.parcours = memoire.parcours;
  } else {
    if (id === ID_ACCUEIL) etat.parcours = [];
    else if (initiale) etat.parcours = [id];
    else etat.parcours = [...etat.parcours, id];
    window.history.replaceState({ parcours: etat.parcours }, '');
  }

  afficher(id, { deplacerFocus: !initiale });
}

/**
 * Bascule entre le hall et le lecteur, puis place le focus sur le titre
 * (le lecteur d'écran annonce ainsi la nouvelle page).
 */
function afficher(id, { deplacerFocus }) {
  const estAccueil = id === ID_ACCUEIL;
  $('#vue-accueil').hidden = !estAccueil;
  $('#vue-page').hidden = estAccueil;

  let titrePage;
  if (estAccueil) {
    delete document.body.dataset.salle;
    afficherSalles();
    titrePage = 'Le retour';
  } else {
    titrePage = afficherPage(id);
    afficherParcours();
  }
  document.title = `${titrePage} · ${NOM_SITE}`;

  window.scrollTo(0, 0);
  if (deplacerFocus) {
    const titre = estAccueil ? $('#titre-accueil') : $('#page-titre');
    titre?.focus({ preventScroll: true });
  }
}

/** Bouton « Retour » du lecteur. */
function retour() {
  if (etat.parcours.length > 1) window.history.back();
  else window.location.hash = ID_ACCUEIL;
}


/* -----------------------------------------------------------------------------
   10. Démarrage
   ----------------------------------------------------------------------------- */
async function demarrer() {
  const message = $('#message-etat');

  try {
    await chargerPages();
  } catch (erreur) {
    console.error('[musée] Chargement impossible :', erreur);
    message.classList.add('est-erreur');
    message.setAttribute('role', 'alert');
    message.textContent =
      'Impossible de charger les archives du musée. En local, lance le site avec un serveur (voir le README).';
    afficherSalles();
    return;
  }

  message.textContent = '';
  majJauge();
  $('#bouton-retour').addEventListener('click', retour);
  window.addEventListener('hashchange', () => surNavigation());
  surNavigation({ initiale: true });
}

demarrer();
