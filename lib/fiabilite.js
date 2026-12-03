/* =============================================================================
   Grille de fiabilité (défi 4, « Vrai souvenir ou faux souvenir ? »).

   Méthode déterministe et explicable : le même texte donne toujours le même
   résultat. Utilisable dans le navigateur (import ES) et sur le serveur.

   8 critères pondérés (total 100 points). Pour chacun : poids, points
   obtenus, explication et extraits du texte (positions de début et de fin,
   pour les surligner). Score = points obtenus / 100.

   Niveaux (jamais « vrai » ni « faux ») :
     score ≥ 65  → « plutôt fiable »
     40 à 64     → « à vérifier »
     score < 40  → « douteux »

   L'IA (api/analyse.js) ne donne jamais de score. Si on lui demande son
   aide, elle fournit seulement des extraits du texte :
     - les affirmations vérifiables (critère « affirmations ») ;
     - des indices de ton (critère « ton »).
   Chaque extrait est revérifié ici (il doit figurer mot pour mot dans le
   texte) et compté avec les mêmes règles que ceux trouvés par la grille.
   ============================================================================= */

/** Les critères, dans l'ordre d'affichage. */
export const CRITERES = [
  { id: 'source', nom: 'Source citée ou lien', poids: 20 },
  { id: 'auteur', nom: 'Auteur identifiable', poids: 10 },
  { id: 'date', nom: 'Date précise', poids: 10 },
  { id: 'chiffres', nom: 'Chiffres avec unité et origine', poids: 10 },
  { id: 'ton', nom: 'Ton mesuré (pas de sensationnalisme)', poids: 20 },
  { id: 'absolu', nom: 'Pas d\'affirmations absolues', poids: 10 },
  { id: 'coherence', nom: 'Cohérence interne', poids: 10 },
  { id: 'affirmations', nom: 'Affirmations rattachées à une source', poids: 10 },
];

export const NIVEAUX = [
  { id: 'douteux', nom: 'Douteux', min: 0 },
  { id: 'a-verifier', nom: 'À vérifier', min: 40 },
  { id: 'plutot-fiable', nom: 'Plutôt fiable', min: 65 },
];

/** Longueur maximale d'un texte analysé. */
export const LONGUEUR_MAX = 5000;
/** En dessous, l'analyse est peu significative (on le dit). */
export const LONGUEUR_MIN = 80;

/* -----------------------------------------------------------------------------
   Outils
   ----------------------------------------------------------------------------- */

/**
 * Copie du texte en minuscules et sans accents, de MÊME longueur que
 * l'original : les positions trouvées dedans valent pour le texte affiché.
 */
export function plier(texte) {
  let resultat = '';
  for (const caractere of texte) {
    const simple = caractere.normalize('NFD')[0].toLowerCase();
    // Un caractère hors BMP (emoji) occupe 2 unités : on garde la longueur
    resultat += caractere.length === 2 ? '__' : (simple.length === 1 ? simple : caractere);
  }
  return resultat;
}

/** Toutes les correspondances d'une regex (drapeau g) avec leurs positions. */
function trouver(regex, texte) {
  return [...texte.matchAll(regex)].map((m) => ({ debut: m.index, fin: m.index + m[0].length, m }));
}

/** Un extrait du texte original, pour l'explication et le surlignage. */
const extrait = (texte, { debut, fin }) => ({ debut, fin, texte: texte.slice(debut, fin) });

/** Retire les zones qui chevauchent une zone déjà gardée (ordre conservé). */
function sansDoublons(zones) {
  const gardees = [];
  for (const z of zones) if (!gardees.some((g) => z.debut < g.fin && z.fin > g.debut)) gardees.push(z);
  return gardees;
}

/** Découpe en phrases (positions conservées). Coupe aussi aux retours à la ligne. */
export function phrases(texte) {
  const resultat = [];
  const regex = /[^.!?…\n]+(?:[.!?…]+(?=\s|$)|(?=\n)|$)/g;
  // Les points des liens (www.insee.fr) ne coupent pas : on masque les liens d'abord
  const masque = texte.replace(LIEN, (lien) => 'x'.repeat(lien.length));
  for (const { debut, fin } of trouver(regex, masque)) {
    const brut = texte.slice(debut, fin);
    const decalage = brut.length - brut.trimStart().length;
    const propre = brut.trim();
    if (propre.length > 1) resultat.push({ debut: debut + decalage, fin: debut + decalage + propre.length, texte: propre });
  }
  return resultat;
}

const phraseDe = (liste, position) => liste.find((p) => position >= p.debut && position < p.fin);

/* -----------------------------------------------------------------------------
   Lexiques et motifs (sur le texte plié : minuscules, sans accents)
   ----------------------------------------------------------------------------- */

const LIEN = /\bhttps?:\/\/[^\s)<>"]+[^\s)<>".,;:!?]|\bwww\.[^\s)<>"]+[^\s)<>".,;:!?]/g;
const MOIS = 'janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre';

/** Source précise : « selon l'Insee », « d'après le ministère », « source : … », « publié dans Nature ». */
const SOURCE_FORTE = new RegExp([
  "\\b(?:selon|d'apres|d’apres)\\s+(?:l['’]|le |la |les )?(?:institut|insee|ministere|agence|organisation|universite|observatoire|office|rapport|etude publiee|bilan|commission|cnrs|inserm|oms|onu|nasa|cern|fifa|afp|reuters)",
  '\\bsource\\s*:',
  '\\bpublie(?:e|s|es)? (?:dans|par) ',
  "\\b(?:rapport|etude|bilan|communique) (?:de l['’]|du |de la |des )",
].join('|'), 'g');

/** Source vague : « selon certains », « selon des témoins », « sur un forum »… */
const SOURCE_VAGUE = /\b(?:selon|d['’]apres)\s+(?:certains|certaines|des|d['’]autres|plusieurs|ses auteurs|leurs auteurs|un|une|on|nos informations|des temoins)\b|\bsur (?:un|des|les) (?:forum|forums|reseaux sociaux|groupe)\b|\bil para[iî]trait\b|\bon dit que\b|\brumeur/g;

/** « Selon l'Insee » avec une majuscule : on la cherche sur le texte original. */
const SELON_NOM_PROPRE = /\b(?:[Ss]elon|[Dd]['’]après)\s+(?:l['’]|le |la |les )?[A-ZÉÈÀ][\p{L}-]+/gu;

const AUTEUR = /\b(?:[Pp]ar|[Aa]ut(?:eur|rice|eure)\s*:|[Ss]ign[ée]e?\s*(?:par)?)\s+([A-ZÉÈÀ][\p{Ll}éèêëïîôûç]+(?:[- ][A-ZÉÈÀ][\p{Ll}éèêëïîôûç]+)+)/gu;

const DATE_PRECISE = new RegExp(`\\b(?:1er|[12]?\\d|3[01])\\s+(?:${MOIS})\\s+(?:19|20)\\d{2}\\b|\\b(?:19|20)\\d{2}-\\d{2}-\\d{2}\\b|\\b\\d{1,2}\\/\\d{1,2}\\/(?:19|20)\\d{2}\\b`, 'g');
const DATE_PARTIELLE = new RegExp(`\\b(?:${MOIS})\\s+(?:19|20)\\d{2}\\b|\\b(?:19|20)\\d{2}\\b`, 'g');
const DATE_VAGUE = /\b(?:recemment|il y a peu|ces derniers jours|hier|l'autre jour|bientot|un jour)\b/g;
const DATE_IMPOSSIBLE = new RegExp(`\\b(?:3[01]\\s+fevrier|30\\s+fevrier|31\\s+(?:avril|juin|septembre|novembre)|(?:3[2-9]|[4-9]\\d)\\s+(?:${MOIS}))\\b`, 'g');

/** Lexique sensationnaliste. */
const SENSATION = /\b(?:urgent|choc|choquant|choquante|incroyable|scandale|scandaleux|hallucinant|terrifiant|effrayant|explosif|bombe|miracle|miraculeux|secret|en secret|cachent|cache la verite|la verite sur|complot|ils ne veulent pas|ne veulent pas que vous|partagez|partagez avant|avant qu'il soit trop tard|avant que (?:cet article|ce message|cette video) (?:soit|ne soit) supprime|vous ne croirez pas|honte|revelation)\b/g;

/** Acronymes courants : des majuscules qui ne sont pas des cris. */
const ACRONYMES = new Set(['INSEE', 'FIFA', 'NASA', 'CERN', 'ANSSI', 'UNESCO', 'COVID', 'OTAN', 'CNRS', 'INSERM', 'ITER', 'CNIL', 'SNCF', 'EDF', 'IBM', 'ESA', 'GIEC', 'URL', 'HTTP', 'HTTPS', 'PDF', 'ARN', 'ADN', 'CRISPR', 'LHC', 'COP', 'UE']);
const MAJUSCULES = /(?<![\p{L}])\p{Lu}{4,}(?![\p{L}])/gu;

/** Affirmations absolues. */
const ABSOLU = /\b(?:toujours|jamais|100 ?%|prouve|prouvee|prouves|prouvees|incontestable|incontestables|indiscutable|indiscutables|aucun doute|sans aucun doute|garanti|garantie|garantis|garanties|definitivement|sans exception|tout le monde|absolument|a coup sur)(?![\p{L}])/gu;

/** Marques d'incertitude : l'affirmation est annoncée, pas établie. */
const INCERTITUDE = /\b(?:aurait|auraient|serait|seraient|pourrait|pourraient|annonce|annoncee|annonces|affirme|affirment|assure|assurent|pas encore|non confirme|non confirmee|non verifie|non verifiee|selon ses auteurs|selon leurs auteurs|rumeur)\b/g;

/** Marques d'affirmation factuelle (en plus des chiffres). */
const AFFIRMATION = /\b(?:a|ont) (?:decouvert|demontre|prouve|revele|annonce|enregistre|remporte|battu|gueri|soigne)|\bguerit\b|\bpremiere fois\b|\brecord\b|\bc'est (?:prouve|certain)\b|\b(?:aurait|auraient) ete\b|\b(?:annonce|affirme) avoir\b/g;

/** Mots qui ne sont pas des unités après un nombre. */
const PAS_UNITE = new Set(['de', 'du', 'des', 'le', 'la', 'les', 'et', 'ou', 'en', 'a', 'au', 'aux', 'apres', 'avant', 'pour', 'par', 'sur', 'sous', 'dans', 'avec', 'sans', 'que', 'qui', 'est', 'sont', 'ans']);
const NOMBRE = /\b\d{1,3}(?:[   ]\d{3})+(?:,\d+)?\b|\b\d+(?:,\d+)?\b/g;
const UNITE_SYMBOLE = /^\s?(?:%|‰|€|\$|°c|°|km|kg|mw|gw|kwh|twh)/;

/* -----------------------------------------------------------------------------
   Extraction des éléments du texte
   ----------------------------------------------------------------------------- */

/** Chiffres hors dates et hors liens, avec leur unité éventuelle. */
export function chiffresDe(texte, plie = plier(texte)) {
  const zonesExclues = [
    ...trouver(LIEN, texte),
    ...trouver(DATE_PRECISE, plie),
    ...trouver(new RegExp(`\\b(?:${MOIS})\\s+(?:19|20)\\d{2}\\b`, 'g'), plie),
  ];
  const exclu = (d, f) => zonesExclues.some((z) => d < z.fin && f > z.debut);
  const resultat = [];
  for (const { debut, fin, m } of trouver(NOMBRE, texte)) {
    if (exclu(debut, fin)) continue;
    const valeur = Number(m[0].replace(/[   ]/g, '').replace(',', '.'));
    const apres = plie.slice(fin, fin + 30);
    // Une année seule (2025) est une date, pas un chiffre
    if (/^\d{4}$/.test(m[0]) && valeur >= 1800 && valeur <= 2100 && !UNITE_SYMBOLE.test(apres)) continue;
    // Score sportif « 1-0 » : pas un chiffre à sourcer
    if (/^-\d/.test(texte.slice(fin, fin + 2)) || /\d-$/.test(texte.slice(debut - 2, debut))) continue;
    let unite = null;
    const symbole = apres.match(UNITE_SYMBOLE);
    if (symbole) unite = symbole[0].trim();
    else {
      const mot = apres.match(/^\s+(?:d['’])?([a-zà-ÿ]{3,})/);
      if (mot && !PAS_UNITE.has(mot[1])) unite = mot[1];
    }
    const finAvecUnite = unite ? fin + apres.indexOf(unite) + unite.length : fin;
    resultat.push({ debut, fin: finAvecUnite, valeur, unite });
  }
  return resultat;
}

/** La phrase contient-elle une source précise (lien ou source nommée) ? */
function phraseSourcee(phrase) {
  const plie = plier(phrase.texte);
  const vague = trouver(SOURCE_VAGUE, plie);
  const forte = [...trouver(SOURCE_FORTE, plie), ...trouver(SELON_NOM_PROPRE, phrase.texte), ...trouver(LIEN, phrase.texte)]
    .filter((s) => !vague.some((v) => s.debut < v.fin && s.fin > v.debut));
  return forte.length > 0;
}

/* -----------------------------------------------------------------------------
   Les 8 critères. Chacun renvoie { points, explication, extraits, signes }
   (signes : '+' pour un bon indice, '-' pour un signal d'alerte).
   ----------------------------------------------------------------------------- */

function critereSource(texte, plie) {
  const liens = trouver(LIEN, texte);
  const vagues = trouver(SOURCE_VAGUE, plie);
  const fortes = sansDoublons([...trouver(SOURCE_FORTE, plie), ...trouver(SELON_NOM_PROPRE, texte)]
    .filter((s) => !vagues.some((v) => s.debut < v.fin && s.fin > v.debut)));
  if (liens.length) {
    return { points: 20, signe: '+', explication: 'Le texte donne un lien vers sa source : on peut aller vérifier.', extraits: sansDoublons([...liens, ...fortes]).map((z) => extrait(texte, z)) };
  }
  if (fortes.length) {
    return { points: 12, signe: '+', explication: 'Une source précise est nommée, mais sans lien pour la consulter.', extraits: fortes.map((z) => extrait(texte, z)) };
  }
  if (vagues.length) {
    return { points: 4, signe: '-', explication: 'La seule source est vague (« selon certains », « des témoins », un forum…) : impossible de remonter à l\'origine.', extraits: vagues.map((z) => extrait(texte, z)) };
  }
  return { points: 0, signe: '-', explication: 'Aucune source ni aucun lien : rien ne permet de savoir d\'où vient l\'information.', extraits: [] };
}

function critereAuteur(texte) {
  const auteurs = trouver(AUTEUR, texte);
  return auteurs.length
    ? { points: 10, signe: '+', explication: 'Un auteur est nommé : quelqu\'un assume ce qui est écrit.', extraits: auteurs.map((z) => extrait(texte, z)) }
    : { points: 0, signe: '-', explication: 'Aucun auteur identifiable (pas de « Par Prénom Nom »).', extraits: [] };
}

function critereDate(texte, plie) {
  const precises = trouver(DATE_PRECISE, plie);
  if (precises.length) return { points: 10, signe: '+', explication: 'Une date précise (jour, mois, année) permet de situer l\'information.', extraits: precises.map((z) => extrait(texte, z)) };
  const partielles = trouver(DATE_PARTIELLE, plie);
  if (partielles.length) return { points: 5, signe: '+', explication: 'Seulement une année ou un mois : la date reste approximative.', extraits: partielles.map((z) => extrait(texte, z)) };
  const vagues = trouver(DATE_VAGUE, plie);
  return { points: 0, signe: '-', explication: vagues.length ? 'Date vague (« récemment », « hier »…) : impossible de dater l\'information.' : 'Aucune date : une vieille information peut circuler comme si elle était nouvelle.', extraits: vagues.map((z) => extrait(texte, z)) };
}

function critereChiffres(texte, plie, listePhrases) {
  const chiffres = chiffresDe(texte, plie);
  if (chiffres.length === 0) return { points: 5, signe: '', explication: 'Aucun chiffre à vérifier : critère neutre (moitié des points).', extraits: [] };
  let total = 0;
  const details = chiffres.map((c) => {
    const phrase = phraseDe(listePhrases, c.debut);
    const origine = phrase ? phraseSourcee(phrase) : false;
    const note = c.unite && origine ? 1 : c.unite ? 0.5 : 0.25;
    total += note;
    return { ...extrait(texte, c), note, origine, unite: c.unite };
  });
  const points = Math.round((10 * total) / chiffres.length);
  const sansOrigine = details.filter((d) => !d.origine).length;
  const explication = sansOrigine === 0
    ? 'Les chiffres ont une unité et une origine dans la même phrase.'
    : `${sansOrigine} chiffre(s) sur ${chiffres.length} sans origine dans la phrase${details.some((d) => !d.unite) ? ', certains sans unité' : ''}.`;
  return { points, signe: sansOrigine ? '-' : '+', explication, extraits: details };
}

function critereTon(texte, plie, indicesIa = []) {
  const lexique = sansDoublons(trouver(SENSATION, plie));
  const exclamations = trouver(/!+/g, texte);
  // Un mot-choc en capitales (« URGENT ») ne compte qu'une fois
  const majuscules = trouver(MAJUSCULES, texte)
    .filter((z) => !ACRONYMES.has(texte.slice(z.debut, z.fin)))
    .filter((z) => !lexique.some((l) => z.debut < l.fin && z.fin > l.debut));
  const zones = [...lexique, ...majuscules];
  // Indices de l'IA : comptés seulement s'ils sont dans le texte et pas déjà trouvés
  const ia = indicesIa.filter((z) => !zones.some((d) => z.debut < d.fin && z.fin > d.debut));
  const signaux = lexique.length + majuscules.length + ia.length
    + exclamations.reduce((n, z) => n + (z.fin - z.debut > 1 ? 2 : 1), 0);
  const points = Math.max(0, 20 - 4 * signaux);
  const extraits = [...zones, ...exclamations].map((z) => extrait(texte, z))
    .concat(ia.map((z) => ({ ...extrait(texte, z), ia: true })));
  const explication = signaux === 0
    ? 'Ton mesuré : ni mots-chocs, ni points d\'exclamation, ni MAJUSCULES.'
    : `${signaux} signal(aux) de sensationnalisme (mots-chocs, « ! », MAJUSCULES${ia.length ? ', indices repérés par l\'IA' : ''}) : chacun retire 4 points.`;
  return { points, signe: signaux ? '-' : '+', explication, extraits };
}

function critereAbsolu(texte, plie) {
  const absolus = trouver(ABSOLU, plie);
  const points = Math.max(0, 10 - 4 * absolus.length);
  return {
    points,
    signe: absolus.length ? '-' : '+',
    explication: absolus.length
      ? `${absolus.length} affirmation(s) absolue(s) (« toujours », « 100 % », « prouvé »…) : une information sérieuse nuance. Chacune retire 4 points.`
      : 'Pas d\'affirmation absolue : le texte reste nuancé.',
    extraits: absolus.map((z) => extrait(texte, z)),
  };
}

function critereCoherence(texte, plie) {
  const problemes = [];
  for (const z of trouver(DATE_IMPOSSIBLE, plie)) problemes.push({ ...extrait(texte, z), raison: 'date impossible' });
  // Le même objet compté avec deux valeurs différentes (« 3 000 patients » puis « 12 000 patients »)
  const parUnite = new Map();
  for (const c of chiffresDe(texte, plie)) {
    if (!c.unite || c.unite.length < 4) continue;
    if (!parUnite.has(c.unite)) parUnite.set(c.unite, []);
    parUnite.get(c.unite).push(c);
  }
  for (const [unite, liste] of parUnite) {
    if (new Set(liste.map((c) => c.valeur)).size > 1) {
      for (const c of liste) problemes.push({ ...extrait(texte, c), raison: `deux valeurs différentes pour « ${unite} »` });
    }
  }
  // Un pourcentage de plus de 100 % d'un groupe (« 150 % des Français »)
  for (const z of trouver(/\b(?:[1-9]\d{2,})\s?% des\b/g, plie)) problemes.push({ ...extrait(texte, z), raison: 'plus de 100 % d\'un groupe' });

  return problemes.length
    ? { points: 0, signe: '-', explication: `Contradiction ou impossibilité : ${[...new Set(problemes.map((p) => p.raison))].join(' ; ')}.`, extraits: problemes }
    : { points: 10, signe: '+', explication: 'Aucune contradiction repérée entre les dates et les chiffres du texte.', extraits: [] };
}

/**
 * Affirmations : chaque affirmation est-elle rattachée à une source précise
 * dans sa phrase ? Sans IA, les affirmations sont les phrases qui contiennent
 * un chiffre ou un verbe d'affirmation ; avec l'IA, ce sont les extraits
 * qu'elle a repérés. Dans les deux cas, la vérification de la source est
 * faite ici, avec la même règle.
 */
function critereAffirmations(texte, plie, listePhrases, affirmationsIa) {
  let affirmations;
  if (affirmationsIa) {
    affirmations = affirmationsIa.map((a) => ({ ...a, phrase: phraseDe(listePhrases, a.debut) }));
  } else {
    const reperes = [...chiffresDe(texte, plie), ...trouver(AFFIRMATION, plie)];
    affirmations = listePhrases
      .filter((p) => reperes.some((r) => r.debut >= p.debut && r.debut < p.fin))
      .map((p) => ({ debut: p.debut, fin: p.fin, phrase: p }));
  }
  if (affirmations.length === 0) {
    return { points: 5, signe: '', explication: 'Aucune affirmation factuelle repérée : critère neutre (moitié des points).', extraits: [], incertaines: [] };
  }
  const incertaines = [];
  let sourcees = 0;
  const extraits = affirmations.map((a) => {
    const phrase = a.phrase ?? { texte: texte.slice(a.debut, a.fin), debut: a.debut, fin: a.fin };
    const sourcee = phraseSourcee(phrase);
    const doute = trouver(INCERTITUDE, plier(phrase.texte));
    if (sourcee && doute.length === 0) sourcees += 1;
    else {
      incertaines.push({
        ...extrait(texte, a),
        raison: doute.length
          ? `annoncée, pas établie (« ${phrase.texte.slice(doute[0].debut, doute[0].fin)} »)`
          : 'aucune source précise dans la phrase',
        type: a.type ?? null,
        pourquoi: a.pourquoi ?? null,
        ia: Boolean(affirmationsIa),
      });
    }
    return { ...extrait(texte, a), sourcee: sourcee && doute.length === 0 };
  });
  const points = Math.round((10 * sourcees) / affirmations.length);
  return {
    points,
    signe: sourcees === affirmations.length ? '+' : '-',
    explication: `${sourcees} affirmation(s) sur ${affirmations.length} rattachée(s) à une source précise${affirmationsIa ? ' (affirmations repérées par l\'IA)' : ''}.`,
    extraits,
    incertaines,
  };
}

/* -----------------------------------------------------------------------------
   Conseils pour vérifier soi-même (un par critère faible, puis généraux)
   ----------------------------------------------------------------------------- */
const CONSEILS = {
  source: 'Cherche l\'information sur un site de référence (agence de presse, institution, revue scientifique) : tape la phrase clé dans un moteur de recherche, entre guillemets.',
  auteur: 'Cherche qui a écrit le texte : un nom, un média, une page « Qui sommes-nous ? ». Un texte anonyme mérite plus de prudence.',
  date: 'Vérifie la date : une vieille information repartagée peut paraître nouvelle.',
  chiffres: 'Remonte à l\'origine de chaque chiffre (Insee, rapport, étude) et vérifie qu\'il dit bien la même chose.',
  ton: 'Un ton alarmiste cherche l\'émotion plutôt que l\'information : prends le temps avant de partager.',
  absolu: 'Méfie-toi des certitudes : en science, un résultat est rarement « prouvé à 100 % » ou valable « pour tous ».',
  coherence: 'Relis les chiffres et les dates : deux valeurs différentes pour la même chose, c\'est un signal d\'alerte.',
  affirmations: 'Pour chaque affirmation de la liste « Ce qui reste incertain », cherche au moins deux sources indépendantes.',
};
const CONSEILS_GENERAUX = [
  'Consulte un site de vérification des faits (par exemple AFP Factuel ou Les Décodeurs du Monde).',
  'Pour une image, fais une recherche d\'image inversée pour retrouver son origine.',
];

/* -----------------------------------------------------------------------------
   Analyse complète
   ----------------------------------------------------------------------------- */

/** Retrouve un extrait proposé par l'IA dans le texte (mot pour mot, sinon ignoré). */
export function localiser(texte, morceau) {
  if (typeof morceau !== 'string') return null;
  const propre = morceau.trim();
  if (propre.length < 2) return null;
  const debut = texte.indexOf(propre);
  return debut === -1 ? null : { debut, fin: debut + propre.length };
}

/**
 * Analyse un texte.
 * @param {string} texte
 * @param {{ ia?: { affirmations?: {extrait:string,type?:string,pourquoi?:string}[], ton?: {qualification?:string, indices?:string[]} } }} [options]
 *        résultats de l'IA (facultatifs), déjà validés par api/analyse.js
 */
export function analyser(texte, { ia = null } = {}) {
  const propre = String(texte ?? '').slice(0, LONGUEUR_MAX);
  const plie = plier(propre);
  const listePhrases = phrases(propre);

  // Extraits de l'IA : gardés seulement s'ils sont dans le texte
  const affirmationsIa = ia?.affirmations
    ? ia.affirmations
      .map((a) => ({ ...localiser(propre, a.extrait), type: a.type ?? null, pourquoi: a.pourquoi ?? null }))
      .filter((a) => a.debut !== undefined)
    : null;
  const indicesTon = (ia?.ton?.indices ?? []).map((i) => localiser(propre, i)).filter(Boolean);

  const resultats = {
    source: critereSource(propre, plie),
    auteur: critereAuteur(propre),
    date: critereDate(propre, plie),
    chiffres: critereChiffres(propre, plie, listePhrases),
    ton: critereTon(propre, plie, indicesTon),
    absolu: critereAbsolu(propre, plie),
    coherence: critereCoherence(propre, plie),
    affirmations: critereAffirmations(propre, plie, listePhrases, affirmationsIa?.length ? affirmationsIa : null),
  };

  const criteres = CRITERES.map((c) => {
    const { incertaines, ...r } = resultats[c.id];
    return { ...c, ...r, source_ia: (c.id === 'affirmations' && Boolean(affirmationsIa?.length)) || (c.id === 'ton' && r.extraits.some((e) => e.ia)) };
  });
  const score = criteres.reduce((somme, c) => somme + c.points, 0);
  const niveau = [...NIVEAUX].reverse().find((n) => score >= n.min);

  const faibles = criteres.filter((c) => c.points < c.poids * 0.6);
  return {
    score,
    niveau: niveau.id,
    niveauNom: niveau.nom,
    criteres,
    incertain: resultats.affirmations.incertaines,
    conseils: [...faibles.map((c) => CONSEILS[c.id]), ...CONSEILS_GENERAUX],
    tonIa: ia?.ton?.qualification ?? null,
    avertissement: propre.length < LONGUEUR_MIN ? 'Texte très court : l\'analyse est peu significative.' : null,
    tronque: String(texte ?? '').length > LONGUEUR_MAX,
  };
}
