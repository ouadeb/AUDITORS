# Nexium Partners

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
  bibliothèque ; sélectionner jusqu'à 3 documents à comparer. L'éditeur
  propose aussi des **suggestions de citations en direct** : dès que vous
  tapez un titre, ses mots-clés sont extraits automatiquement (même moteur
  que « Mots-clés de recherche ») et une recherche OpenAlex/Crossref est
  relancée en continu, avec un bouton « Ajouter et lier » par résultat.
- **Mots-clés de recherche** : découpe un sujet/titre de recherche en
  concepts, chacun avec des mots-clés interchangeables (synonymes FR +
  traductions EN) via un dictionnaire thématique (gouvernance, audit,
  finances publiques, performance, etc.). Détecte aussi une période
  (ex. 2015-2025) et les sigles/noms propres spécifiques à une étude de
  cas (ex. un acronyme d'organisme), et propose des requêtes booléennes
  prêtes à l'emploi pour Google Scholar, Scopus ou Web of Science. C'est
  un découpage lexical par règles et dictionnaire, pas une IA : les
  suggestions sont à vérifier et ajuster.
- **Revue de littérature IA** : importez un article (lien web/PDF
  auto-récupéré via ses métadonnées académiques standard, ou texte collé),
  sélectionnez des références de la bibliothèque, puis générez un
  **brouillon réel de revue de littérature** structuré par thèmes avec
  citations APA 7, via un vrai modèle d'IA générative (Claude, API
  Anthropic). Nécessite votre propre clé API Anthropic (saisie une fois,
  stockée localement, jamais transmise ailleurs qu'à l'API elle-même) :
  sans clé, cette seule étape ne fonctionne pas. Le brouillon généré
  s'ouvre directement dans l'éditeur de documents et porte toujours la
  mention qu'il s'agit d'un texte à vérifier et à reformuler — **il n'y a
  aucune fonction d'« humanisation » pour le faire passer comme non
  généré par IA** : une revue de littérature de thèse doit rester votre
  propre analyse critique.
  L'import est aussi automatisé, comme dans les logiciels de gestion de
  références : **import groupé** (plusieurs liens ou plusieurs textes
  d'articles d'un coup, séparés par une ligne `---`), **extraction plus
  fine du texte collé** (reconnaît une ligne de référence au format
  « Auteur (Année). Titre. » quand elle est présente, sinon devine le
  titre/l'année dans le texte), **détection automatique dans l'éditeur de
  document** (coller un long texte dans « Nouveau document » propose de
  l'ajouter comme source), et **import depuis Zotero** (fichier `.bib` ou
  `.ris` exporté d'une collection Zotero, chargé ou collé directement).
- **Recherche académique** : recherche en direct sur
  [OpenAlex](https://openalex.org/) (des centaines de millions de
  publications), avec repli automatique sur [Crossref](https://www.crossref.org/)
  si OpenAlex ne répond pas. Ajout en un clic à la bibliothèque.
- **Bibliothèque** : ajout manuel de références, re-vérification à la demande.
- **Enregistrer depuis Google Scholar** : dans « Recherche académique » et
  « Articles de référence », un bouton « Enregistrer un article trouvé sur
  Scholar » ouvre le formulaire d'ajout à la bibliothèque, pré-rempli avec
  votre recherche et une note « Trouvé via Google Scholar. ». Comme Google
  Scholar n'a pas d'API publique, la saisie reste manuelle : vous copiez les
  informations de l'article trouvé sur Scholar dans ce formulaire.
- **Vérificateur de citations** : analyse heuristique de complétude
  (auteur, année, titre, source, DOI/pages) — un outil d'aide au formatage,
  pas un vérificateur d'exactitude factuelle.
- **Comparateur** : tableau comparatif (score, mots, citations, dates) entre
  documents sélectionnés.
- **Document guidé** : squelettes de plan par modèle (revue de littérature,
  étude de cas, mémoire, article IMRaD) — un assistant de structuration par
  règles, pas une IA conversationnelle.
- **Articles de référence** : publications les plus citées trouvées pour un
  sujet (OpenAlex/Crossref) — un repère, pas une liste validée par des pairs.
- **Baromètre de consensus** : décrit la couverture de la littérature trouvée
  (volume, citations moyennes, étendue temporelle) — ce n'est **pas** une
  mesure du consensus scientifique réel sur un sujet.
- **Audit qualité** : métriques réelles d'écriture (lisibilité, longueur de
  phrase, richesse lexicale, voix passive, densité de citations).
- **Indicateurs de style** : signaux stylométriques simples (répétition,
  variance de longueur de phrase, richesse lexicale). Ceci **remplace
  délibérément** une « détection IA » : aucun outil ne peut détecter de
  façon fiable si un texte a été généré par une IA, et l'interface le dit
  explicitement.
- **Similarité (locale)** : chevauchement de texte contre vos propres
  documents et références enregistrées uniquement. Ceci **remplace
  délibérément** un « vérificateur de plagiat » : aucune base externe ni le
  web ne sont consultés, ce n'est pas un détecteur de plagiat académique
  complet.
- **Réécriture** : reformulation mécanique par substitution de synonymes
  courants — pas une IA générative, à relire et adapter.
- **Atelier de données** : statistiques descriptives (pandas) sur des
  données CSV collées.

Nexium Partners n'inclut volontairement aucune fonction d'« humanisation de texte
IA » (contournement de détecteurs anti-triche), car son usage principal est
de nuire à l'intégrité académique.

Les « crédits » sont un compteur de démonstration purement local (aucun
paiement réel n'est effectué).

## Notes

- Stockage : un simple fichier JSON (`paperloom/data/paperloom_data.json`),
  adapté à un usage local mono-utilisateur. Supprimer ce fichier, ou utiliser
  le bouton « Réinitialiser les données de démo », remet les exemples
  d'origine.
- La recherche académique nécessite un accès réseau sortant vers
  `api.openalex.org` et `api.crossref.org`.
