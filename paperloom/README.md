# PaperLoom

Assistant de rédaction académique : documents, bibliothèque de références,
vérificateur de citations et recherche académique **en direct** (OpenAlex,
avec repli sur Crossref).

C'est une application serveur réelle (FastAPI), pas une maquette : les
données (documents, bibliothèque, crédits) sont persistées localement dans
`paperloom/data/paperloom_data.json`, et la recherche académique interroge de
vraies bases publiques sur internet.

## Installation

Depuis la racine du dépôt :

```bash
pip install -r requirements.txt
```

## Lancer l'application

```bash
python paperloom/app.py
```

Puis ouvrir [http://localhost:8000](http://localhost:8000).

## Fonctionnalités

- **Tableau de bord** : statistiques (documents, citations vérifiées, score
  moyen, crédits) et liste des documents récents.
- **Mes documents** : créer, modifier, supprimer ; lier des citations de la
  bibliothèque ; sélectionner jusqu'à 3 documents à comparer.
- **Recherche académique** : recherche en direct sur
  [OpenAlex](https://openalex.org/) (des centaines de millions de
  publications), avec repli automatique sur [Crossref](https://www.crossref.org/)
  si OpenAlex ne répond pas. Ajout en un clic à la bibliothèque.
- **Bibliothèque** : ajout manuel de références, re-vérification à la demande.
- **Vérificateur de citations** : analyse heuristique de complétude
  (auteur, année, titre, source, DOI/pages) — un outil d'aide au formatage,
  pas un vérificateur d'exactitude factuelle.
- **Comparateur** : tableau comparatif (score, mots, citations, dates) entre
  documents sélectionnés.

Les « crédits » sont un compteur de démonstration purement local (aucun
paiement réel n'est effectué).

## Notes

- Stockage : un simple fichier JSON (`paperloom/data/paperloom_data.json`),
  adapté à un usage local mono-utilisateur. Supprimer ce fichier, ou utiliser
  le bouton « Réinitialiser les données de démo », remet les exemples
  d'origine.
- La recherche académique nécessite un accès réseau sortant vers
  `api.openalex.org` et `api.crossref.org`.
