"""Lecture du JSON et mise en page texte, partagées par toutes les pages."""

import json
import re
import textwrap
from functools import lru_cache
from pathlib import Path

from flask import Response, request

FICHIER = Path(__file__).resolve().parent.parent / "data" / "themes-musee.json"
LARGEUR = 78

SECTIONS = {
    "notions": "Notions",
    "frise": "Frise 2006-2026",
    "situation": "Situation fin 2026",
    "jalons": "Jalons 2026-2046",
    "scenographie": "Idées de scénographie",
}


@lru_cache(maxsize=1)
def donnees():
    # Lu une seule fois : redémarrer l'application après modification du JSON.
    with FICHIER.open(encoding="utf-8") as f:
        return json.load(f)


def salle_par_id(identifiant):
    return next(s for s in donnees()["salles"] if s["id"] == identifiant)


# ---------- outils de mise en page ----------

def reponse(texte, statut=200):
    return Response(texte, status=statut, content_type="text/plain; charset=utf-8")


def adresse(chemin=""):
    return f"curl {request.host_url.rstrip('/')}/{chemin}"


def bloc(texte, retrait=2, premier=None):
    """Coupe un texte à LARGEUR colonnes. `premier` = préfixe de la 1re ligne."""
    debut = " " * retrait if premier is None else premier
    return textwrap.fill(
        texte,
        width=LARGEUR,
        initial_indent=debut,
        subsequent_indent=" " * len(debut),
        break_long_words=False,
        break_on_hyphens=False,
    )


def colorer(texte, couleur):
    """Couleur ANSI de la salle, pour les terminaux seulement (?couleur=0 pour couper)."""
    agent = request.headers.get("User-Agent", "").lower()
    if request.args.get("couleur") == "0" or not ("curl" in agent or "wget" in agent):
        return texte
    r, v, b = (int(couleur[i:i + 2], 16) for i in (1, 3, 5))
    return f"\033[1;38;2;{r};{v};{b}m{texte}\033[0m"


def titre(texte, couleur=None):
    ligne = "=" * LARGEUR
    corps = f"{ligne}\n{texte.upper().center(LARGEUR).rstrip()}\n{ligne}"
    return colorer(corps, couleur) if couleur else corps


def intertitre(texte, couleur=None):
    ligne = "-" * LARGEUR
    corps = f"{ligne}\n  {texte.upper()}\n{ligne}"
    return colorer(corps, couleur) if couleur else corps


def corrompre(date):
    """Abîme une date d'anticipation (2027+), sauf avec ?net=1."""
    annee = re.search(r"20\d\d", date)
    if request.args.get("net") == "1" or (annee and int(annee.group()) < 2027):
        return date
    return ">>" + date + "<<"


def renvoi(element):
    if "voir_salle" not in element:
        return []
    return [f"    -> Voir aussi : {adresse(element['voir_salle'])}"]


def source(src, retrait=4):
    """Une source. L'URL n'est jamais coupée, pour rester copiable."""
    marge = " " * retrait
    return [bloc(f"Source : {src['titre']}", retrait), f"{marge}  {src['url']}"]


def ordre_chronologique(jalon):
    """Tri par première année ; les périodes 2026–2046 et sans date à la fin."""
    annee = re.search(r"20\d\d", jalon["date"])
    if annee is None or jalon["date"] == "2026–2046":
        return 9999
    return int(annee.group())


# ---------- les sections d'une salle ----------

def notions(salle):
    lignes, categorie = [], None
    for n in salle["notions"]:
        if n.get("categorie") != categorie:
            categorie = n.get("categorie")
            lignes += [f"  ### {categorie}", ""]
        lignes += [f"  * {n['titre']}", bloc(n["texte"], 4), *renvoi(n), ""]
    return lignes


def frise(salle):
    lignes = []
    for e in sorted(salle["frise_2006_2026"], key=lambda e: e["annee"]):
        lignes.append(bloc(e["etape"], premier=f"  {e['annee']}  |  "))
        if e.get("source"):
            lignes += source(e["source"], 11)
    return lignes + [""]


def situation(salle):
    lignes = []
    for s in salle["situation_fin_2026"]:
        marque = "  [À VÉRIFIER]" if s.get("a_verifier") else ""
        lignes += [f"  * {s['sujet']}{marque}", bloc(s["texte"], 4), *renvoi(s)]
        for src in s.get("sources", []):
            lignes += source(src)
        lignes.append("")
    return lignes


def jalons(salle):
    types = donnees()["conventions"]["types_de_jalon"]
    lignes = []
    for j in sorted(salle["jalons_2026_2046"], key=ordre_chronologique):
        etiquette = j["type"].replace("_", " ").upper()
        lignes += [
            f"  {corrompre(j['date'])}  [{etiquette}]",
            bloc(j["jalon"], 4),
            bloc(f"Statut : {j['statut']}", 4),
        ]
        # "base" et "source" sont facultatifs, et "source" peut valoir null.
        if j.get("base"):
            lignes.append(bloc(f"Base : {j['base']}", 4))
        if j.get("source"):
            lignes += source(j["source"])
        lignes += [*renvoi(j), ""]
    lignes.append("  Légende :")
    presents = {j["type"] for j in salle["jalons_2026_2046"]}
    lignes += [
        bloc(sens, premier=f"    {cle.replace('_', ' ').upper():<18}")
        for cle, sens in types.items() if cle in presents
    ]
    return lignes + [""]


def scenographie(salle):
    return [bloc(i, premier="  - ") for i in salle["idees_scenographie"]] + [""]


RENDUS = {
    "notions": notions,
    "frise": frise,
    "situation": situation,
    "jalons": jalons,
    "scenographie": scenographie,
}


# ---------- pages complètes ----------

def page_salle(identifiant, section=None):
    """Page d'une salle : complète, ou limitée à une section."""
    if section is not None and section not in RENDUS:
        return page_introuvable()

    salle = salle_par_id(identifiant)
    couleur = salle["couleur"]
    lignes = [
        "",
        titre(f"Salle {salle['numero']} - {salle['nom']}", couleur),
        "",
        bloc(salle["resume"]),
        "",
    ]

    for cle in [section] if section else SECTIONS:
        lignes += [intertitre(SECTIONS[cle], couleur), "", *RENDUS[cle](salle)]

    lignes += [intertitre("Navigation"), ""]
    lignes += [f"  {nom:<24}{adresse(f'{identifiant}/{cle}')}"
               for cle, nom in SECTIONS.items()]
    lignes += [f"  {'Retour accueil':<24}{adresse()}", "", "=" * LARGEUR, ""]
    return reponse("\n".join(lignes))


def page_accueil():
    d = donnees()
    lignes = ["", titre(d["projet"]), "", "  Choisissez une salle :", ""]
    for s in d["salles"]:
        lignes += [
            colorer(f"  [{s['numero']}] {s['nom']}", s["couleur"]),
            f"      {adresse(s['id'])}",
            "",
        ]
    lignes += [f"  Version du contenu : {d['version']}", "", "=" * LARGEUR, ""]
    return reponse("\n".join(lignes))


def page_insolite():
    c = donnees()["collection_insolite"]
    marque = "  [À VÉRIFIER]" if c.get("a_verifier") else ""
    lignes = ["", titre("Collection insolite"), "", bloc(c["description"] + marque), ""]
    for o in c["objets"]:
        lignes += [f"  * {o['nom']}", bloc(o["description"], 4), ""]
    lignes += [f"  Retour accueil : {adresse()}", "", "=" * LARGEUR, ""]
    return reponse("\n".join(lignes))


def page_introuvable():
    return reponse(f"\n  404 - Page introuvable.\n  Accueil : {adresse()}\n\n", 404)
