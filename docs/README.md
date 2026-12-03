# Dossier docs

## themes-musee.json

Contenu source des 7 salles, tiré de nos dossiers thématiques. On y puise pour écrire `data/salles.json` et `data/pages.json` ; il n'est pas lu par le site.

Pour chaque salle (`salles[]`) : `id`, `nom`, `couleur`, `resume`, `notions`, `frise_2006_2026`, `situation_fin_2026` (avec `sources`), `jalons_2026_2046`, `idees_scenographie`. En fin de fichier : `collection_insolite`.

Dans `frise_2006_2026`, les étapes marquées `"ajout"` ont leur propre `source` : elles comblent les périodes de plus de 2 ans sans événement.

Champs à connaître :

- `type` d'un jalon : `prevu`, `objectif`, `en_cours`, `incertain`, `prevision`, `scenario` ou `question_ouverte`. Les jalons ajoutés le 2026-12-04 (prévisions les plus probables jusqu'en 2046) ont aussi `source` et `base` (sur quoi repose la date). Il donne le badge à afficher à côté d'une date future.
- `a_verifier: true` : information fragile ou qui a pu changer. À relire avant de l'afficher.
- `voir_salle` : lien naturel vers une autre salle, utile pour les choix du livre-jeu.

Règle : tout ce qui est après 2026 est de l'anticipation et s'affiche toujours avec son statut.

## rendu-defi2.md

Ce qu'il faut rendre pour le défi 2 (version terminal).
