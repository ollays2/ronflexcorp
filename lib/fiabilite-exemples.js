/* =============================================================================
   Trois textes de DÉMONSTRATION pour « Vrai souvenir ou faux souvenir ? ».
   Écrits par l'équipe pour montrer la méthode : ce ne sont pas de vrais
   articles. Les tests (tests/fiabilite.test.js) vérifient le niveau attendu.
   ============================================================================= */

export const EXEMPLES = [
  {
    id: 'fiable',
    nom: 'Une information sourcée',
    attendu: 'plutot-fiable',
    texte: `Bilan démographique : plus de décès que de naissances en France en 2025
Par Camille Martin, le 3 décembre 2026.
Selon l'Insee, la France a enregistré 645 000 naissances et 651 000 décès en 2025. D'après l'institut, c'est la première fois depuis la fin de la Seconde Guerre mondiale que les décès dépassent les naissances. Les chiffres détaillés sont disponibles sur le site de l'Insee : https://www.insee.fr/fr/statistiques/8719824. Ces données restent provisoires et pourront être révisées.`,
  },
  {
    id: 'trompeuse',
    nom: 'Une rumeur alarmiste',
    attendu: 'douteux',
    texte: `URGENT !!! Ce que les médias vous CACHENT sur le vaccin anticancer
C'est PROUVÉ à 100 % : le nouveau vaccin guérit TOUS les cancers, sans exception. Des milliers de malades ont déjà été soignés en secret. Un médecin courageux l'affirme : 3 000 patients sont guéris… et même 12 000 patients selon d'autres témoins ! Les laboratoires ne veulent pas que vous le sachiez. Partagez avant que cet article soit supprimé !!!`,
  },
  {
    id: 'incertaine',
    nom: 'Une annonce non vérifiée',
    attendu: 'a-verifier',
    texte: `Hypothèse de Riemann : une preuve annoncée
Le 28 novembre 2026, une équipe de mathématiciens a annoncé sur un forum en ligne avoir démontré l'hypothèse de Riemann, l'un des grands problèmes ouverts des mathématiques. Leur manuscrit de 140 pages n'a pas encore été relu par d'autres chercheurs. Selon ses auteurs, la preuve aurait été vérifiée en partie avec un assistant de preuve. Aucun spécialiste indépendant ne s'est encore prononcé.`,
  },
];
