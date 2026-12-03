# Rendus · Nuit de l'Info 2026 · équipe RonflexCorp

**Le site doit rester en ligne jusqu'au 11 décembre 2026 au moins** : https://ronflexcorp.vercel.app/. Pas de suppression du projet Vercel, pas de changement de domaine, et après chaque push sur `main`, relancer `bash scripts/verifier.sh` (tout doit être ✔).

Les PDF ne sont jamais commités : ils sont produits en local dans `rendus/` (ignoré par git), avec les commandes ci-dessous.

## Défi 1 · Conformité CNIL/RGPD

- **Quoi :** `conformite-RonflexCorp.pdf` (2 pages ; 4 au plus) : URL du site, liens vers les mentions légales et la politique de confidentialité, accès en lecture aux statistiques, registre des traitements, choix pour le partage et l'audience avec leurs preuves.
- **Où :** https://nuage.univ-pau.fr/s/poi8F5LsG8YCbQ
- **Produire le PDF** (pandoc + WeasyPrint) :

  ```bash
  pandoc docs/conformite.md -s -o rendus/conformite-RonflexCorp.pdf --pdf-engine=weasyprint --css docs/pdf/style.css
  ```

## Défi 2 · Le musée en terminal

À donner, dans cet ordre :

- **URL racine :** https://ronflexcorp.vercel.app/
- **Les 3 commandes curl, dans l'ordre :**
  1. `curl -sL --max-time 10 https://ronflexcorp.vercel.app/`
  2. `curl -sL --max-time 10 https://ronflexcorp.vercel.app/salle/espace`
  3. `curl -d "id=espace-2041" --max-time 10 https://ronflexcorp.vercel.app/souvenir`
- **Nom d'équipe :** RonflexCorp
- **Contact :** maelhp17@gmail.com

Détails et captures : `docs/rendu-defi2.md`.

## Défi 3 · Cyber Escape Challenge

- **Lien du jeu :** https://ronflexcorp.vercel.app/escape/
- **Documentation :** `docs/cyber-escape.md` (public, dans le dépôt : https://github.com/ollays2/ronflexcorp/blob/main/docs/cyber-escape.md)
- **Solutions :** `solutions-cyber-escape-RonflexCorp.pdf`, **rendu à part, jamais commité** (source : `prive/solutions-cyber-escape.md`, ignoré par git) :

  ```bash
  pandoc prive/solutions-cyber-escape.md -s -o rendus/solutions-cyber-escape-RonflexCorp.pdf --pdf-engine=weasyprint --css docs/pdf/style.css --metadata pagetitle="Cyber Escape · solutions"
  ```

- Avant le rendu : vérifier que les 3 réponses sont acceptées en production (`ESCAPE_SECRET` défini sur Vercel et `lib/escape/empreintes.json` calculé avec ce secret, voir `docs/cyber-escape.md`).

## Défi 4 · Info ou intox

- **Un seul lien, celui du dépôt GitHub :** https://github.com/ollays2/ronflexcorp
- Le README y présente le module (section « Défi 4 », avec l'URL publique https://ronflexcorp.vercel.app/info-intox/). Le dépôt doit être public, ou ouvert au jury, au moment du rendu.

## Avant de déposer

```bash
npm test
```

```bash
bash scripts/verifier.sh
```

- `git status` ne montre ni `prive/`, ni `rendus/`, ni fichier `.env*`.
