from flask import Flask, request, render_template

from pages import (
    accueil, biologie_sante, culture, energie_climat, espace, insolite, it, physique_maths, politique,
)
from services.musee import page_introuvable

app = Flask(__name__)


@app.route("/", methods=["GET", "POST"])
def index():
    user_agent = request.headers.get("User-Agent", "")
    accept = request.headers.get("Accept", "")

    # Detection du client
    is_terminal = (
        "curl" in user_agent.lower()
        or "text/html" not in accept
    )

    if is_terminal:
        return accueil.afficher()

    return render_template("index.html")


@app.route("/physique-maths")
@app.route("/physique-maths/<section>")
def salle_physique_maths(section=None):
    return physique_maths.afficher(section)


@app.route("/biologie-sante")
@app.route("/biologie-sante/<section>")
def salle_biologie_sante(section=None):
    return biologie_sante.afficher(section)


@app.route("/politique")
@app.route("/politique/<section>")
def salle_politique(section=None):
    return politique.afficher(section)


@app.route("/culture")
@app.route("/culture/<section>")
def salle_culture(section=None):
    return culture.afficher(section)


@app.route("/it")
@app.route("/it/<section>")
def salle_it(section=None):
    return it.afficher(section)


@app.route("/espace")
@app.route("/espace/<section>")
def salle_espace(section=None):
    return espace.afficher(section)


@app.route("/energie-climat")
@app.route("/energie-climat/<section>")
def salle_energie_climat(section=None):
    return energie_climat.afficher(section)


# Page cachée : volontairement absente du menu d'accueil
@app.route("/insolite")
def page_cachee():
    return insolite.afficher()


@app.route("/test", methods=["GET", "POST"])
def test():
    from pages.test import afficher
    return afficher()


@app.errorhandler(404)
def introuvable(_erreur):
    return page_introuvable()


if __name__ == "__main__":
    # Ecoute sur toutes les adresses du serveur. Garder debug=False : le debogueur
    # accessible sur le reseau permettrait d'executer du code a distance.
    app.run(host="0.0.0.0", port=5000, debug=False)
