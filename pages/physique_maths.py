from services.musee import page_salle


def afficher(section=None):
    return page_salle("physique-maths", section)
