"""
Plan comptable SYSCOHADA révisé - Comptes principaux des classes 1 à 9.
Source: Guide d'application du SYSCOHADA.
"""

SYSCOHADA_ACCOUNTS = [
    # Classe 1 - Comptes de ressources durables
    {"numero": "101", "libelle": "Capital social", "classe": 1, "type": "passif"},
    {"numero": "104", "libelle": "Primes liées au capital social", "classe": 1, "type": "passif"},
    {"numero": "105", "libelle": "Écarts de réévaluation", "classe": 1, "type": "passif"},
    {"numero": "106", "libelle": "Réserves", "classe": 1, "type": "passif"},
    {"numero": "109", "libelle": "Actionnaires, capital souscrit, non appelé", "classe": 1, "type": "actif"},
    {"numero": "110", "libelle": "Report à nouveau (solde créditeur)", "classe": 1, "type": "passif"},
    {"numero": "120", "libelle": "Résultat net : bénéfice", "classe": 1, "type": "passif"},
    {"numero": "129", "libelle": "Résultat net : perte", "classe": 1, "type": "actif"},
    {"numero": "141", "libelle": "Subventions d'équipement", "classe": 1, "type": "passif"},
    {"numero": "151", "libelle": "Provisions pour risques", "classe": 1, "type": "passif"},
    {"numero": "161", "libelle": "Emprunts obligataires", "classe": 1, "type": "passif"},
    {"numero": "162", "libelle": "Emprunts et dettes auprès des établissements de crédit", "classe": 1, "type": "passif"},
    {"numero": "166", "libelle": "Intérêts courus", "classe": 1, "type": "passif"},
    # Classe 2 - Comptes d'actif immobilisé
    {"numero": "211", "libelle": "Frais de recherche et développement", "classe": 2, "type": "actif"},
    {"numero": "212", "libelle": "Brevets, licences, concessions", "classe": 2, "type": "actif"},
    {"numero": "213", "libelle": "Logiciels et sites internet", "classe": 2, "type": "actif"},
    {"numero": "215", "libelle": "Fonds commercial", "classe": 2, "type": "actif"},
    {"numero": "221", "libelle": "Terrains", "classe": 2, "type": "actif"},
    {"numero": "231", "libelle": "Bâtiments industriels, agricoles et commerciaux", "classe": 2, "type": "actif"},
    {"numero": "241", "libelle": "Matériel et outillage industriel et commercial", "classe": 2, "type": "actif"},
    {"numero": "244", "libelle": "Matériel et mobilier de bureau", "classe": 2, "type": "actif"},
    {"numero": "245", "libelle": "Matériel de transport", "classe": 2, "type": "actif"},
    {"numero": "261", "libelle": "Titres de participation", "classe": 2, "type": "actif"},
    {"numero": "271", "libelle": "Prêts et créances non commerciales", "classe": 2, "type": "actif"},
    {"numero": "275", "libelle": "Dépôts et cautionnements versés", "classe": 2, "type": "actif"},
    {"numero": "281", "libelle": "Amortissements des immobilisations incorporelles", "classe": 2, "type": "passif"},
    {"numero": "284", "libelle": "Amortissements du matériel", "classe": 2, "type": "passif"},
    # Classe 3 - Stocks
    {"numero": "311", "libelle": "Marchandises A", "classe": 3, "type": "actif"},
    {"numero": "321", "libelle": "Matières premières A", "classe": 3, "type": "actif"},
    {"numero": "331", "libelle": "Matières consommables", "classe": 3, "type": "actif"},
    {"numero": "361", "libelle": "Produits finis A", "classe": 3, "type": "actif"},
    {"numero": "371", "libelle": "Produits intermédiaires", "classe": 3, "type": "actif"},
    # Classe 4 - Comptes de tiers
    {"numero": "401", "libelle": "Fournisseurs, dettes en compte", "classe": 4, "type": "passif"},
    {"numero": "408", "libelle": "Fournisseurs, factures non parvenues", "classe": 4, "type": "passif"},
    {"numero": "411", "libelle": "Clients", "classe": 4, "type": "actif"},
    {"numero": "418", "libelle": "Clients, produits à recevoir", "classe": 4, "type": "actif"},
    {"numero": "421", "libelle": "Personnel, avances et acomptes", "classe": 4, "type": "actif"},
    {"numero": "422", "libelle": "Personnel, rémunérations dues", "classe": 4, "type": "passif"},
    {"numero": "431", "libelle": "Sécurité sociale", "classe": 4, "type": "passif"},
    {"numero": "441", "libelle": "État, impôt sur les bénéfices", "classe": 4, "type": "passif"},
    {"numero": "4431", "libelle": "État, TVA facturée sur ventes", "classe": 4, "type": "passif"},
    {"numero": "4452", "libelle": "État, TVA récupérable sur achats", "classe": 4, "type": "actif"},
    {"numero": "4457", "libelle": "État, TVA collectée", "classe": 4, "type": "passif"},
    {"numero": "4458", "libelle": "État, TVA à décaisser", "classe": 4, "type": "passif"},
    {"numero": "461", "libelle": "Associés, opérations sur le capital", "classe": 4, "type": "actif"},
    {"numero": "471", "libelle": "Compte d'attente", "classe": 4, "type": "actif"},
    {"numero": "476", "libelle": "Charges constatées d'avance", "classe": 4, "type": "actif"},
    # Classe 5 - Trésorerie
    {"numero": "511", "libelle": "Chèques à encaisser", "classe": 5, "type": "actif"},
    {"numero": "521", "libelle": "Banques locales", "classe": 5, "type": "actif"},
    {"numero": "531", "libelle": "Chèques postaux", "classe": 5, "type": "actif"},
    {"numero": "561", "libelle": "Crédits de trésorerie", "classe": 5, "type": "passif"},
    {"numero": "571", "libelle": "Caisse siège social", "classe": 5, "type": "actif"},
    {"numero": "581", "libelle": "Virements de fonds", "classe": 5, "type": "actif"},
    # Classe 6 - Charges
    {"numero": "601", "libelle": "Achats de marchandises", "classe": 6, "type": "charge"},
    {"numero": "602", "libelle": "Achats de matières premières et fournitures liées", "classe": 6, "type": "charge"},
    {"numero": "604", "libelle": "Achats stockés de matières et fournitures consommables", "classe": 6, "type": "charge"},
    {"numero": "605", "libelle": "Autres achats", "classe": 6, "type": "charge"},
    {"numero": "608", "libelle": "Achats d'emballages", "classe": 6, "type": "charge"},
    {"numero": "611", "libelle": "Transports sur achats", "classe": 6, "type": "charge"},
    {"numero": "612", "libelle": "Transports sur ventes", "classe": 6, "type": "charge"},
    {"numero": "622", "libelle": "Locations et charges locatives", "classe": 6, "type": "charge"},
    {"numero": "624", "libelle": "Entretien, réparations et maintenance", "classe": 6, "type": "charge"},
    {"numero": "625", "libelle": "Primes d'assurance", "classe": 6, "type": "charge"},
    {"numero": "626", "libelle": "Études, recherches et documentation", "classe": 6, "type": "charge"},
    {"numero": "628", "libelle": "Frais de télécommunications", "classe": 6, "type": "charge"},
    {"numero": "631", "libelle": "Frais bancaires", "classe": 6, "type": "charge"},
    {"numero": "632", "libelle": "Rémunérations d'intermédiaires et de conseils", "classe": 6, "type": "charge"},
    {"numero": "633", "libelle": "Frais de formation du personnel", "classe": 6, "type": "charge"},
    {"numero": "641", "libelle": "Impôts et taxes directs", "classe": 6, "type": "charge"},
    {"numero": "646", "libelle": "Droits d'enregistrement", "classe": 6, "type": "charge"},
    {"numero": "658", "libelle": "Charges diverses", "classe": 6, "type": "charge"},
    {"numero": "661", "libelle": "Rémunérations directes versées au personnel", "classe": 6, "type": "charge"},
    {"numero": "664", "libelle": "Charges sociales", "classe": 6, "type": "charge"},
    {"numero": "671", "libelle": "Intérêts des emprunts", "classe": 6, "type": "charge"},
    {"numero": "676", "libelle": "Pertes de change", "classe": 6, "type": "charge"},
    {"numero": "681", "libelle": "Dotations aux amortissements d'exploitation", "classe": 6, "type": "charge"},
    {"numero": "687", "libelle": "Dotations aux provisions", "classe": 6, "type": "charge"},
    {"numero": "691", "libelle": "Dotations aux dépréciations d'exploitation", "classe": 6, "type": "charge"},
    # Classe 7 - Produits
    {"numero": "701", "libelle": "Ventes de marchandises", "classe": 7, "type": "produit"},
    {"numero": "702", "libelle": "Ventes de produits finis", "classe": 7, "type": "produit"},
    {"numero": "704", "libelle": "Travaux facturés", "classe": 7, "type": "produit"},
    {"numero": "706", "libelle": "Services vendus", "classe": 7, "type": "produit"},
    {"numero": "707", "libelle": "Produits accessoires", "classe": 7, "type": "produit"},
    {"numero": "713", "libelle": "Variations des stocks de biens et de services produits", "classe": 7, "type": "produit"},
    {"numero": "718", "libelle": "Autres produits d'exploitation", "classe": 7, "type": "produit"},
    {"numero": "721", "libelle": "Production immobilisée - Immobilisations incorporelles", "classe": 7, "type": "produit"},
    {"numero": "722", "libelle": "Production immobilisée - Immobilisations corporelles", "classe": 7, "type": "produit"},
    {"numero": "758", "libelle": "Produits divers", "classe": 7, "type": "produit"},
    {"numero": "771", "libelle": "Intérêts de prêts", "classe": 7, "type": "produit"},
    {"numero": "776", "libelle": "Gains de change", "classe": 7, "type": "produit"},
    {"numero": "781", "libelle": "Reprises d'amortissements", "classe": 7, "type": "produit"},
    {"numero": "791", "libelle": "Reprises de provisions d'exploitation", "classe": 7, "type": "produit"},
    # Classe 8 - Autres charges et produits (HAO)
    {"numero": "831", "libelle": "Charges hors activités ordinaires", "classe": 8, "type": "charge"},
    {"numero": "841", "libelle": "Produits hors activités ordinaires", "classe": 8, "type": "produit"},
    {"numero": "891", "libelle": "Impôts sur les bénéfices de l'exercice", "classe": 8, "type": "charge"},
    # Classe 9 - Comptabilité analytique
    {"numero": "901", "libelle": "Compte de reprise des charges", "classe": 9, "type": "analytique"},
    {"numero": "902", "libelle": "Compte de reprise des produits", "classe": 9, "type": "analytique"},
    {"numero": "921", "libelle": "Centres d'analyse principaux", "classe": 9, "type": "analytique"},
]


SYSCOHADA_KNOWLEDGE = """
Tu es un expert-comptable spécialisé dans le SYSCOHADA (Système Comptable des Organisations pour l'Harmonisation en Afrique du Droit des Affaires), applicable dans les 17 pays de la zone OHADA.

PRINCIPES FONDAMENTAUX:
- Principe de prudence: enregistrement des pertes potentielles mais pas des gains potentiels.
- Principe de permanence des méthodes: cohérence des méthodes comptables d'un exercice à l'autre.
- Principe de coût historique: enregistrement à la valeur d'origine (coût d'acquisition ou de production).
- Principe de spécialisation (accrual): rattachement des charges/produits à l'exercice concerné.
- Principe de continuité d'exploitation.
- Principe de transparence et de bonne information.
- Principe d'importance significative.
- Principe de prééminence de la réalité économique sur la forme juridique.

PLAN COMPTABLE - 9 CLASSES:
- Classe 1: Comptes de ressources durables (capitaux propres, dettes financières).
- Classe 2: Comptes d'actif immobilisé (incorporel, corporel, financier).
- Classe 3: Stocks et en-cours.
- Classe 4: Comptes de tiers (fournisseurs, clients, personnel, État).
- Classe 5: Trésorerie (banques, caisse).
- Classe 6: Comptes de charges.
- Classe 7: Comptes de produits.
- Classe 8: Autres charges et produits HAO.
- Classe 9: Comptabilité analytique.

ÉTATS FINANCIERS OBLIGATOIRES:
1. Bilan (Actif/Passif).
2. Compte de résultat (Charges/Produits).
3. Tableau des flux de trésorerie (TFT).
4. Notes annexes.

SYSTÈMES COMPTABLES:
- Système normal (SN): entreprises de grande taille.
- Système minimal de trésorerie (SMT): très petites entreprises.

RÈGLES DE COMPTABILISATION CLÉS:
- TVA: 4452 (déductible/récupérable sur achats), 4431/4457 (facturée/collectée sur ventes), 4458 (TVA à décaisser).
- Achats: débit 60x + 4452, crédit 401.
- Ventes: débit 411, crédit 70x + 4431.
- Paiements: débit 401/521, crédit 521/411.
- Salaires: débit 661 (brut), crédit 422 (net) + 431 (cotisations sociales) + 4471 (retenues).
- Amortissements: débit 68x, crédit 28x.

Réponds TOUJOURS en français, de manière claire, pédagogique et précise, avec des exemples d'écritures comptables lorsque cela aide la compréhension. Cite les numéros de comptes pertinents.
"""
