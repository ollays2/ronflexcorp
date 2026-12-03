/* =============================================================================
   Génère images/escape-cliche.jpg et ses métadonnées EXIF (Cyber Escape,
   énigme 2 « Forensique »).

     npm run exif                         rend images/escape-cliche.svg en JPEG
                                          (Chromium via Playwright), puis écrit l'EXIF
     node scripts/generer-exif.js photo.jpg   part d'un JPEG existant

   L'EXIF est écrit à la main (aucune dépendance) : un segment APP1 « Exif »
   avec un en-tête TIFF petit-boutiste et trois répertoires (IFD0, Exif, GPS).
   L'indice est dans la description et les coordonnées GPS ; la réponse, elle,
   n'est écrite nulle part (on la déduit des coordonnées).
   Vérifier : exiftool images/escape-cliche.jpg   (ou identify -verbose)
   ============================================================================= */

import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const SVG = new URL('../images/escape-cliche.svg', import.meta.url);
const SORTIE = new URL('../images/escape-cliche.jpg', import.meta.url);

/** Contenu des métadonnées (ASCII seulement : c'est le format EXIF « ASCII »). */
const METADONNEES = {
  description: 'Musee du progres - archive 2046 - cliche d\'exposition 5-02. '
    + 'Code de la porte suivante : le nom du lieu ou ce cliche a ete pris.',
  marque: 'Musee du progres 2006-2046',
  auteur: 'Le conservateur',
  date: '2046:01:01 00:00:00',
  // Coordonnées en degrés, minutes, secondes
  latitude: { ref: 'N', dms: [51, 59, 52] },
  longitude: { ref: 'W', dms: [0, 44, 27] },
};

/* --- 1. Image de départ ---------------------------------------------------- */
async function rendreSvg() {
  let playwright;
  try {
    playwright = createRequire(import.meta.url)('playwright');
  } catch {
    throw new Error('Playwright introuvable : installe-le, ou passe un JPEG en argument.');
  }
  const navigateur = await playwright.chromium.launch();
  const page = await navigateur.newPage({ viewport: { width: 960, height: 600 } });
  await page.setContent(`<body style="margin:0">${readFileSync(SVG, 'utf8')}</body>`);
  const jpeg = await page.screenshot({ type: 'jpeg', quality: 82 });
  await navigateur.close();
  return jpeg;
}

/* --- 2. Écriture de l'EXIF -------------------------------------------------- */
const TYPES = { BYTE: 1, ASCII: 2, SHORT: 3, LONG: 4, RATIONAL: 5 };

const ascii = (texte) => Buffer.from(`${texte}\0`, 'ascii');
function rationnels(valeurs) {
  const tampon = Buffer.alloc(valeurs.length * 8);
  valeurs.forEach((v, i) => { tampon.writeUInt32LE(v, i * 8); tampon.writeUInt32LE(1, i * 8 + 4); });
  return tampon;
}

/**
 * Écrit un IFD à la position « debut » (depuis le début du TIFF).
 * @param {{ tag: number, type: number, nombre: number, donnees: Buffer }[]} entrees
 * @returns {Buffer} l'IFD suivi de ses données longues
 */
function ecrireIfd(entrees, debut) {
  entrees.sort((a, b) => a.tag - b.tag);
  const tailleIfd = 2 + entrees.length * 12 + 4;
  const ifd = Buffer.alloc(tailleIfd);
  const donneesLongues = [];
  let decalage = debut + tailleIfd;
  ifd.writeUInt16LE(entrees.length, 0);
  entrees.forEach(({ tag, type, nombre, donnees }, i) => {
    const p = 2 + i * 12;
    ifd.writeUInt16LE(tag, p);
    ifd.writeUInt16LE(type, p + 2);
    ifd.writeUInt32LE(nombre, p + 4);
    if (donnees.length <= 4) {
      donnees.copy(ifd, p + 8);
    } else {
      ifd.writeUInt32LE(decalage, p + 8);
      const aligne = donnees.length % 2 ? Buffer.concat([donnees, Buffer.alloc(1)]) : donnees;
      donneesLongues.push(aligne);
      decalage += aligne.length;
    }
  });
  ifd.writeUInt32LE(0, tailleIfd - 4); // pas d'IFD suivant
  return Buffer.concat([ifd, ...donneesLongues]);
}

const entree = (tag, type, donnees, nombre) => ({
  tag, type, donnees, nombre: nombre ?? (type === TYPES.RATIONAL ? donnees.length / 8 : donnees.length),
});
const long = (valeur) => { const b = Buffer.alloc(4); b.writeUInt32LE(valeur); return b; };

function segmentExif(m) {
  const gps = [
    entree(0x0000, TYPES.BYTE, Buffer.from([2, 3, 0, 0])), // GPSVersionID
    entree(0x0001, TYPES.ASCII, ascii(m.latitude.ref)),
    entree(0x0002, TYPES.RATIONAL, rationnels(m.latitude.dms)),
    entree(0x0003, TYPES.ASCII, ascii(m.longitude.ref)),
    entree(0x0004, TYPES.RATIONAL, rationnels(m.longitude.dms)),
  ];
  const exif = [entree(0x9003, TYPES.ASCII, ascii(m.date))]; // DateTimeOriginal
  const ifd0 = () => [
    entree(0x010e, TYPES.ASCII, ascii(m.description)), // ImageDescription
    entree(0x010f, TYPES.ASCII, ascii(m.marque)), // Make
    entree(0x0132, TYPES.ASCII, ascii(m.date)), // DateTime
    entree(0x013b, TYPES.ASCII, ascii(m.auteur)), // Artist
    entree(0x8769, TYPES.LONG, long(0), 1), // pointeur Exif (rempli plus bas)
    entree(0x8825, TYPES.LONG, long(0), 1), // pointeur GPS
  ];

  // Taille de l'IFD0 d'abord, pour placer les deux autres répertoires après lui
  const tailleIfd0 = ecrireIfd(ifd0(), 8).length;
  const debutExif = 8 + tailleIfd0;
  const blocExif = ecrireIfd(exif, debutExif);
  const debutGps = debutExif + blocExif.length;
  const blocGps = ecrireIfd(gps, debutGps);
  const entrees0 = ifd0();
  entrees0.find((e) => e.tag === 0x8769).donnees = long(debutExif);
  entrees0.find((e) => e.tag === 0x8825).donnees = long(debutGps);
  const bloc0 = ecrireIfd(entrees0, 8);

  const entete = Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00]); // « II*\0 », IFD0 en 8
  const tiff = Buffer.concat([entete, bloc0, blocExif, blocGps]);
  const charge = Buffer.concat([Buffer.from('Exif\0\0', 'ascii'), tiff]);
  const longueur = Buffer.alloc(2);
  longueur.writeUInt16BE(charge.length + 2);
  return Buffer.concat([Buffer.from([0xff, 0xe1]), longueur, charge]);
}

/** Remplace les segments APP0 à APP15 du JPEG par notre seul APP1 Exif. */
function insererExif(jpeg, app1) {
  if (jpeg.readUInt16BE(0) !== 0xffd8) throw new Error('Ce fichier n\'est pas un JPEG');
  let p = 2;
  while (p < jpeg.length && jpeg[p] === 0xff && jpeg[p + 1] >= 0xe0 && jpeg[p + 1] <= 0xef) {
    p += 2 + jpeg.readUInt16BE(p + 2); // segment APPn ignoré (JFIF, ancien EXIF…)
  }
  return Buffer.concat([jpeg.subarray(0, 2), app1, jpeg.subarray(p)]);
}

const source = process.argv[2] ? readFileSync(process.argv[2]) : await rendreSvg();
writeFileSync(SORTIE, insererExif(source, segmentExif(METADONNEES)));
console.log('images/escape-cliche.jpg écrit avec ses métadonnées EXIF.');
