# PRD - SYSCOHADA Automate

## Problem Statement
Créer une application fonctionnelle pour automatiser l'utilisation du Guide d'application du SYSCOHADA (Système comptable OHADA).

## Target Users
- PME / entrepreneurs en zone OHADA (17 pays d'Afrique francophone)
- Comptables d'entreprise
- Étudiants en comptabilité OHADA

## Core Requirements (Static)
1. Plan comptable SYSCOHADA consultable (classes 1 à 9)
2. Saisie d'écritures comptables avec validation débit = crédit
3. Génération automatique Journal / Grand livre / Balance
4. États financiers (Bilan, Compte de résultat)
5. Assistant IA expert comptable (Claude Sonnet 4.5)
6. Auth JWT email/mot de passe
7. Interface en français, design Swiss/haute contraste

## Architecture
- **Backend**: FastAPI + MongoDB + emergentintegrations (Claude Sonnet 4.5)
- **Frontend**: React 19 + Tailwind + shadcn/ui + Phosphor Icons
- **Design**: Swiss high-contrast, Cabinet Grotesk + IBM Plex Sans/Mono

## Implemented (Feb 2026)
- ✅ Auth JWT (register/login/me)
- ✅ Plan comptable (92 comptes pré-chargés)
- ✅ Journal (CRUD avec validation Débit=Crédit)
- ✅ Grand livre par compte
- ✅ Balance générale
- ✅ Bilan + Compte de résultat
- ✅ Assistant IA Claude Sonnet 4.5 avec historique
- ✅ Dashboard avec KPI et graphique 6 mois

## Prioritized Backlog (P1 / P2)
- P1: Tableau des flux de trésorerie (TFT)
- P1: Export PDF/Excel des états financiers
- P1: Plusieurs entreprises / exercices par utilisateur
- P2: Modèles d'écritures pré-définis (achats, ventes, salaires)
- P2: Import d'écritures par CSV
- P2: Rapport Notes annexes
- P2: Gestion multi-devises (XOF, XAF, CDF, etc.)
- P2: Audit trail + verrouillage d'exercice

## Business Model (Future)
- Freemium: X écritures/mois gratuits puis abonnement mensuel
- Plans PME (1 entreprise) / Cabinet (multi-entreprises)
