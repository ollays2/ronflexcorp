#!/usr/bin/env bash
# =============================================================================
# Contrôle du site déployé (étape 10), avec curl -sL --max-time 10.
#
#   bash scripts/verifier.sh                         # site de production
#   bash scripts/verifier.sh http://localhost:3000   # serveur local
#
# 1. Terminal : l'accueil, les 3 commandes de docs/rendu-defi2.md et /aide
#    → pas de HTML (aucun « < »), 80 colonnes au plus, moins de 10 s.
# 2. Navigateur (Accept: text/html) → le site HTML.
# 3. POST /souvenir fait monter le total de /api/souvenirs.
# 4. Aucune page HTML ne charge une ressource d'un autre domaine (seuls les
#    liens <a href> peuvent pointer ailleurs, comme les liens de partage).
#
# Sortie : une ligne ✔ ou ✘ par contrôle ; code de retour 1 si un contrôle échoue.
# Besoin de : bash, curl, node (pour mesurer la largeur visible, ANSI exclus).
# =============================================================================
set -u

SITE="${1:-https://ronflexcorp.cesilarochelle.fr}"
SITE="${SITE%/}"
RACINE="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
ECHECS=0
CURL=(curl -sL --max-time 10)

ok() { printf '  \033[32m✔\033[0m %s\n' "$1"; }
ko() { printf '  \033[31m✘\033[0m %s\n' "$1"; ECHECS=$((ECHECS + 1)); }

# Plus grande largeur visible d'un fichier (sans séquences ANSI, caractères larges comptés 2)
largeur_max() {
  node --input-type=module -e "
    import { readFileSync } from 'node:fs';
    import { largeurVisible } from '$RACINE/lib/terminal/largeur.js';
    const lignes = readFileSync(process.argv[1], 'utf8').split('\n');
    console.log(Math.max(0, ...lignes.map(largeurVisible)));
  " "$1"
}

# Contrôle d'une réponse pour terminal : code 200, temps, aucun « < », 80 colonnes
controle_terminal() {
  local nom="$1"; shift
  local sortie="$TMP/terminal.txt" mesure code temps colonnes
  mesure=$("${CURL[@]}" -o "$sortie" -w '%{http_code} %{time_total}' "$@") || true
  code=${mesure%% *}; temps=${mesure##* }
  if [ "$code" != 200 ]; then ko "$nom : code HTTP $code"; return; fi
  if awk -v t="$temps" 'BEGIN { exit !(t < 10) }'; then :; else ko "$nom : $temps s (10 s au plus)"; return; fi
  if grep -q '<' "$sortie"; then ko "$nom : contient « < » (HTML ?)"; return; fi
  colonnes=$(largeur_max "$sortie")
  if [ "$colonnes" -gt 80 ]; then ko "$nom : $colonnes colonnes (80 au plus)"; return; fi
  ok "$nom : 200, ${temps} s, aucun HTML, $colonnes colonnes au plus"
}

echo "Contrôle de $SITE"
echo
echo "1. Version terminal (curl -sL --max-time 10)"
controle_terminal "accueil            curl $SITE/" "$SITE/"
controle_terminal "commande 2 (salle) curl $SITE/salle/espace" "$SITE/salle/espace"
controle_terminal "commande 3 (POST)  curl -d id=espace-2041 $SITE/souvenir" -d "id=espace-2041" "$SITE/souvenir"
controle_terminal "aide               curl $SITE/aide" "$SITE/aide"

echo
echo "2. Navigateur (Accept: text/html)"
entetes=$("${CURL[@]}" -o "$TMP/accueil.html" -D - -H 'Accept: text/html,application/xhtml+xml' \
  -A 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36' "$SITE/")
if grep -qi '^content-type: text/html' <<<"$entetes" && head -c 200 "$TMP/accueil.html" | grep -qi '<!DOCTYPE html>'; then
  ok "un navigateur reçoit le site HTML (text/html, <!DOCTYPE html>)"
else
  ko "un navigateur ne reçoit pas le HTML du site"
fi

echo
echo "3. Action partagée : POST /souvenir change /api/souvenirs"
total() { "${CURL[@]}" -H 'Accept: application/json' "$SITE/api/souvenirs" | node -e "
  let s = ''; process.stdin.on('data', (d) => (s += d)).on('end', () => {
    try { const j = JSON.parse(s); console.log(j.disponible ? j.total : 'indisponible:' + (j.message ?? '')); }
    catch { console.log('illisible'); }
  });"; }
avant=$(total)
"${CURL[@]}" -o /dev/null -d "id=espace-2041" "$SITE/souvenir"
apres=$(total)
if [[ "$avant" =~ ^[0-9]+$ && "$apres" =~ ^[0-9]+$ && "$apres" -gt "$avant" ]]; then
  ok "total de la mémoire collective : $avant → $apres"
else
  ko "le total ne change pas (avant : $avant, après : $apres)"
fi

echo
echo "4. Aucune ressource d'un autre domaine"
PAGES=(/ /mentions-legales.html /confidentialite.html /stats.html /escape/ /info-intox/)
for page in "${PAGES[@]}"; do
  "${CURL[@]}" -H 'Accept: text/html' -A 'Mozilla/5.0' -o "$TMP/page.html" "$SITE$page"
  externes=$(node -e "
    const html = require('fs').readFileSync(process.argv[1], 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    const site = new URL(process.argv[2]).host;
    const trouves = [];
    // Toutes les balises sauf <a> : src, href (link), srcset, data, poster, action, et url() des styles
    for (const [balise] of html.matchAll(/<(?!a[\s>])[a-z][^>]*>/gi)) {
      const nom = balise.match(/^<([a-z0-9-]+)/i)[1].toLowerCase();
      for (const [, attr, valeur] of balise.matchAll(/\s(src|href|srcset|data|poster|action|xlink:href)\s*=\s*[\"']([^\"']*)[\"']/gi)) {
        if (nom === 'link' && /rel=[\"']?canonical/i.test(balise)) continue; // pas un chargement
        for (const morceau of valeur.split(',')) {
          const adresse = morceau.trim().split(/\s+/)[0];
          if (/^(https?:)?\/\//i.test(adresse) && new URL(adresse, 'https://' + site).host !== site) trouves.push('<' + nom + ' ' + attr + '=' + adresse + '>');
        }
      }
    }
    for (const [, adresse] of html.matchAll(/url\(\s*[\"']?((?:https?:)?\/\/[^\"')]+)/gi)) trouves.push('url(' + adresse + ')');
    // Liens <a> vers d'autres sites (partage, sources) : autorisés, seulement comptés
    let liens = 0;
    for (const [, adresse] of html.matchAll(/<a\s[^>]*href=[\"'](https?:\/\/[^\"']+)/gi)) if (new URL(adresse).host !== site) liens += 1;
    console.log(liens + ' ' + trouves.join(' '));
  " "$TMP/page.html" "$SITE")
  liens=${externes%% *}; externes=${externes#* }; [ "$externes" = "$liens" ] && externes=""
  if [ -z "$externes" ]; then
    ok "$page : aucune ressource externe ($liens lien(s) <a> vers d'autres sites)"
  else
    ko "$page : ressource externe : $externes"
  fi
done
csp=$("${CURL[@]}" -o /dev/null -D - -A 'Mozilla/5.0' -H 'Accept: text/html' "$SITE/" | grep -i '^content-security-policy:' || true)
if grep -q "default-src 'self'" <<<"$csp"; then ok "en-tête CSP : default-src 'self'"; else ko "en-tête CSP absent ou sans default-src 'self'"; fi

echo
if [ "$ECHECS" -eq 0 ]; then
  echo "Tout est bon."
else
  echo "$ECHECS contrôle(s) en échec."
  exit 1
fi
