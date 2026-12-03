/* =============================================================================
   Mesure d'audience sans cookie (étape 4, défi 1).

   À chaque vue, une seule requête vers notre propre serveur :
     POST /api/hit   { "vue": "salle-3" }
   Rien d'autre n'est envoyé (ni adresse de provenance, ni taille d'écran,
   ni langue) et RIEN n'est lu ni écrit dans le navigateur : pas de cookie,
   pas de localStorage, pas de sessionStorage, pas d'empreinte. Ce n'est donc
   pas un traceur. Le dernier nom envoyé reste seulement en mémoire, pour
   ne pas compter deux fois la même vue quand l'adresse est réécrite.

   Si le visiteur a activé « Global Privacy Control » ou « Do Not Track »,
   rien n'est envoyé.
   ============================================================================= */

/** Nom de la vue d'après l'adresse (le même que dans lib/audience.js). */
export function vueDepuis(chemin, ancre) {
  const nom = chemin.replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/^\/+|\/+$/g, '');
  if (nom) return nom; // escape, info-intox, stats, mentions-legales, confidentialite
  const [route, valeur] = ancre.replace(/^#/, '').split('=');
  if (route === 'salle' && /^[1-7]$/.test(valeur ?? '')) return `salle-${valeur}`;
  if (route === 'page' && valeur) return decodeURIComponent(valeur);
  if (route === 'plan' || route === 'fin') return route;
  return 'accueil';
}

/** Le visiteur refuse-t-il la mesure (GPC ou DNT) ? */
function refus() {
  return navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
}

let derniere = null;

function compter() {
  if (refus()) return;
  const vue = vueDepuis(window.location.pathname, window.location.hash);
  if (vue === derniere) return;
  derniere = vue;
  const corps = JSON.stringify({ vue });
  if (!navigator.sendBeacon?.('/api/hit', corps)) {
    fetch('/api/hit', { method: 'POST', body: corps, keepalive: true, credentials: 'omit' }).catch(() => {});
  }
}

if (typeof window !== 'undefined') {
  compter();
  window.addEventListener('hashchange', compter);
}
