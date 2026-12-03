/* =============================================================================
   Menu à sélecteur lumineux.

   Une liste de liens : flèches ↑ ↓ (ou ← →), Début et Fin déplacent la
   sélection, Entrée choisit (comportement natif d'un lien). Tab marche aussi.
   L'élément sélectionné (focus ou survol) s'allume en cyan avec un repère ▶.

   creerMenu({ titre, elements, classe })
     elements : [{
       label,          texte principal
       href,           adresse (absente = élément « scellé », non cliquable)
       detail,         petit texte à droite (ex. « → 2041 » ou un nœud DOM)
       portail,        true → portail temporel (cyan)
       salle,          numéro de salle (couleur d'accent)
       desactive,      texte expliquant pourquoi l'élément est scellé
     }]
   ============================================================================= */

import { creer, creerDecoratif, separateur } from './outils.js';

let compteur = 0;

/**
 * @param {{ titre?: string, elements: object[], classe?: string, aide?: boolean }} options
 * @returns {HTMLElement} un <nav>
 */
export function creerMenu({ titre, elements, classe = '', aide = true }) {
  compteur += 1;
  const nav = creer('nav', `menu ${classe}`.trim());
  if (titre) {
    const entete = creer('h2', 'menu-titre', titre);
    entete.id = `menu-titre-${compteur}`;
    nav.setAttribute('aria-labelledby', entete.id);
    nav.append(entete);
  }

  const liste = creer('ul', 'menu-liste');
  for (const element of elements) liste.append(creerElement(element));
  nav.append(liste);

  if (aide) {
    nav.append(creerDecoratif('p', 'menu-aide', '↑ ↓ pour choisir · Entrée pour valider'));
  }

  brancherClavier(liste);
  return nav;
}

/** Un élément du menu (lien ou élément scellé). */
function creerElement({ label, href, detail, portail = false, salle, desactive }) {
  const li = creer('li');
  const cible = creer(href ? 'a' : 'span', 'menu-element biseau');
  if (href) cible.href = href;
  else cible.classList.add('est-scelle');
  if (portail) cible.classList.add('est-portail');
  if (salle) cible.dataset.salle = String(salle);

  cible.append(creerDecoratif('span', 'menu-repere', '▶'), creer('span', 'menu-label', label));
  if (detail) {
    const zone = creer('span', 'menu-detail');
    zone.append(detail);
    cible.append(separateur(), zone);
  }
  if (desactive) cible.append(separateur(), creer('span', 'menu-detail', desactive));

  li.append(cible);
  return li;
}

/** Flèches, Début, Fin : déplacent le focus entre les liens du menu. */
function brancherClavier(liste) {
  liste.addEventListener('keydown', (evenement) => {
    const liens = [...liste.querySelectorAll('a.menu-element')];
    const index = liens.indexOf(document.activeElement);
    if (index === -1) return;

    let suivant = null;
    switch (evenement.key) {
      case 'ArrowDown':
      case 'ArrowRight':
        suivant = liens[(index + 1) % liens.length];
        break;
      case 'ArrowUp':
      case 'ArrowLeft':
        suivant = liens[(index - 1 + liens.length) % liens.length];
        break;
      case 'Home':
        suivant = liens[0];
        break;
      case 'End':
        suivant = liens[liens.length - 1];
        break;
      default:
        return;
    }
    evenement.preventDefault();
    suivant.focus();
  });
}

/** Place le focus sur le premier lien d'un menu (après un changement de vue). */
export function selectionnerPremier(menu) {
  menu?.querySelector('a.menu-element')?.focus();
}
