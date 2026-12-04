"""Structured document skeletons ("Document guidé"). This is a rule-based
outline wizard, not a conversational AI — it fills a new document with a
heading skeleton and section tips you then write into yourself.
"""

TEMPLATES = [
    {
        "id": "revue_litterature",
        "name": "Revue de littérature",
        "description": "Synthèse structurée des travaux existants sur un sujet.",
        "skeleton": (
            "Introduction\n"
            "— Contexte du sujet, question de recherche, annonce du plan.\n\n"
            "Cadre théorique\n"
            "— Concepts et théories mobilisés.\n\n"
            "Méthode de revue\n"
            "— Bases consultées, mots-clés, critères d'inclusion/exclusion.\n\n"
            "Résultats par thème\n"
            "— Regroupez les travaux par thème plutôt que par auteur.\n\n"
            "Discussion\n"
            "— Convergences, divergences, limites de la littérature.\n\n"
            "Conclusion et pistes futures\n"
        ),
    },
    {
        "id": "etude_cas",
        "name": "Étude de cas",
        "description": "Analyse approfondie d'un cas ou d'une situation concrète.",
        "skeleton": (
            "Introduction\n"
            "— Présentation du cas et de son intérêt.\n\n"
            "Contexte et données\n"
            "— Faits, acteurs, chronologie.\n\n"
            "Cadre d'analyse\n"
            "— Grille théorique ou méthodologique utilisée.\n\n"
            "Analyse\n"
            "— Application du cadre au cas.\n\n"
            "Recommandations\n\n"
            "Conclusion\n"
        ),
    },
    {
        "id": "memoire",
        "name": "Mémoire / thèse (plan type)",
        "description": "Structure académique classique pour un travail long.",
        "skeleton": (
            "Introduction générale\n"
            "— Problématique, objectifs, annonce du plan.\n\n"
            "Chapitre 1 — Revue de littérature\n\n"
            "Chapitre 2 — Méthodologie\n"
            "— Approche, terrain, données, outils d'analyse.\n\n"
            "Chapitre 3 — Résultats\n\n"
            "Chapitre 4 — Discussion\n\n"
            "Conclusion générale\n"
            "— Synthèse, limites, perspectives.\n"
        ),
    },
    {
        "id": "article",
        "name": "Article de recherche (IMRaD)",
        "description": "Format standard des articles scientifiques.",
        "skeleton": (
            "Introduction\n"
            "Méthodes (Methods)\n"
            "Résultats (Results)\n"
            "Discussion\n"
            "Conclusion\n"
        ),
    },
]


def list_templates():
    return [{"id": t["id"], "name": t["name"], "description": t["description"]} for t in TEMPLATES]


def get_template(template_id):
    return next((t for t in TEMPLATES if t["id"] == template_id), None)
