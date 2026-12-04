"""Real generative-AI assistance (Anthropic Claude API).

Used only when the user has entered their own Anthropic API key in the
app's settings. Every call is made directly from the user's own machine,
with their own key and at their own cost — nothing is proxied or stored
elsewhere. Output is always a draft: the caller (app.py) stores it as an
ordinary editable document, and the UI must keep the "review before
submission" framing regardless of what the model returns.
"""
import requests

ANTHROPIC_URL = "https://api.anthropic.com/v1/messages"
DEFAULT_MODEL = "claude-sonnet-5-5"
_TIMEOUT = 90

DRAFT_NOTICE = (
    "[Brouillon généré par IA à partir des sources sélectionnées — à vérifier et "
    "reformuler avec vos propres mots avant toute soumission académique.]"
)


class AIAssistError(Exception):
    pass


def call_claude(api_key, system_prompt, user_prompt, model=DEFAULT_MODEL, max_tokens=4000):
    api_key = (api_key or "").strip()
    if not api_key:
        raise AIAssistError(
            "Aucune clé API Anthropic enregistrée. Ajoutez-la dans la section "
            "« Clé API Anthropic » de cet onglet."
        )
    try:
        resp = requests.post(
            ANTHROPIC_URL,
            headers={
                "x-api-key": api_key,
                "anthropic-version": "2023-06-01",
                "content-type": "application/json",
            },
            json={
                "model": model,
                "max_tokens": max_tokens,
                "system": system_prompt,
                "messages": [{"role": "user", "content": user_prompt}],
            },
            timeout=_TIMEOUT,
        )
    except requests.RequestException as exc:
        raise AIAssistError(f"Impossible de contacter l'API Anthropic : {exc}")

    if resp.status_code == 401:
        raise AIAssistError("Clé API Anthropic invalide ou expirée.")
    if resp.status_code == 429:
        raise AIAssistError("Limite de requêtes Anthropic atteinte. Réessayez dans un instant.")
    if not resp.ok:
        detail = ""
        try:
            detail = resp.json().get("error", {}).get("message", "")
        except Exception:
            pass
        raise AIAssistError(f"Erreur Anthropic ({resp.status_code}) : {detail or resp.text[:200]}")

    data = resp.json()
    parts = data.get("content", [])
    text = "".join(p.get("text", "") for p in parts if p.get("type") == "text")
    if not text.strip():
        raise AIAssistError("Réponse vide de l'API Anthropic.")
    return text.strip()


def generate_literature_review(api_key, topic, sources, model=DEFAULT_MODEL):
    if not sources:
        raise AIAssistError("Sélectionnez au moins un article pour générer la revue de littérature.")

    numbered = []
    for i, s in enumerate(sources, start=1):
        extract = (s.get("source_text") or s.get("notes") or "")[:1800] or "(aucun résumé/extrait fourni)"
        numbered.append(
            f"[{i}] {s.get('authors') or 'Auteur inconnu'} ({s.get('year') or 's.d.'}). "
            f"{s.get('title', '')}. {s.get('source', '')}.\n"
            f"Résumé/extrait fourni : {extract}"
        )
    sources_block = "\n\n".join(numbered)

    system_prompt = (
        "Tu es un assistant de rédaction académique francophone. Tu rédiges un BROUILLON de "
        "revue de littérature pour un mémoire/thèse, structuré par thèmes (pas par auteur), "
        "avec une introduction, un développement thématique, une discussion des convergences, "
        "divergences et limites, et une conclusion identifiant des pistes de recherche. "
        "Utilise strictement le style de citation APA 7 dans le texte : (Auteur, Année), "
        "(Auteur1 & Auteur2, Année) ou (Auteur1 et al., Année) selon le nombre d'auteurs. "
        "N'utilise QUE les sources numérotées fournies : n'invente jamais un auteur, une date "
        "ou un résultat absent de ces sources. Si une information nécessaire manque, dis-le "
        "explicitement plutôt que de l'inventer. "
        "Commence ta réponse par cette ligne exacte, puis une ligne vide : \"" + DRAFT_NOTICE + "\""
    )
    user_prompt = (
        f"Sujet / angle de la revue de littérature : {topic or '(non précisé — déduis-le des sources)'}\n\n"
        f"Sources disponibles :\n\n{sources_block}\n\n"
        "Rédige le brouillon de revue de littérature maintenant, en français."
    )
    return call_claude(api_key, system_prompt, user_prompt, model=model, max_tokens=4000)
