# Rendu du défi 2 · le musée en terminal

- **Équipe :** RonflexCorp
- **Contact :** maelhp17@gmail.com
- **URL de la racine :** https://ronflexcorp.cesilarochelle.fr/

Le même site sert deux versions : un navigateur reçoit le musée en HTML, un terminal (`curl`, `wget`, HTTPie) reçoit le musée en texte, avec des couleurs ANSI, en 80 colonnes et en UTF-8. Aucune authentification. Chaque commande répond en moins de 10 secondes.

## Les 3 commandes, dans l'ordre conseillé

1. **L'accueil** : le musée et son propos, puis « Choisissez une salle » : pour chacune des 7 salles, la commande de son dossier thématique et celle de sa visite ; ensuite la mémoire collective et les autres commandes.

   ```bash
   curl -sL --max-time 10 https://ronflexcorp.cesilarochelle.fr/
   ```

2. **Une salle** : ses 3 portails temporels (2006, 2026, 2046) et le tableau de ses inventions.

   ```bash
   curl -sL --max-time 10 https://ronflexcorp.cesilarochelle.fr/espace
   ```

3. **L'action** : restaurer un souvenir du futur. Le compteur partagé augmente (Redis), la jauge de mémoire collective s'affiche à jour, et l'effet se voit aussi sur le web.

   ```bash
   curl -d "id=espace-2041" --max-time 10 https://ronflexcorp.cesilarochelle.fr/souvenir
   ```

## Pour aller plus loin

| Commande | Écran |
| --- | --- |
| `curl -sL https://ronflexcorp.cesilarochelle.fr/espace/dossier` | Le dossier thématique de la salle : notions, frise 2006–2026, situation fin 2026 avec sources, jalons 2026–2046, idées de scénographie |
| `curl -sL https://ronflexcorp.cesilarochelle.fr/espace/jalons` | Une seule section du dossier (`notions`, `frise`, `situation`, `jalons` ou `scenographie`) |
| `curl -sL https://ronflexcorp.cesilarochelle.fr/plan` | Plan ASCII du musée, chaque salle dans sa couleur |
| `curl -sL https://ronflexcorp.cesilarochelle.fr/espace/espace-2041` | Une page du livre-jeu, « corrompue » car après 2026 ; elle devient plus nette à chaque restauration |
| `curl -sL https://ronflexcorp.cesilarochelle.fr/aide` | Toutes les commandes |
| `curl -s https://ronflexcorp.cesilarochelle.fr/api/souvenirs` | La mémoire collective en JSON (utilisée par le site) |

Sans couleurs : ajouter `?couleurs=non` à l'adresse.
