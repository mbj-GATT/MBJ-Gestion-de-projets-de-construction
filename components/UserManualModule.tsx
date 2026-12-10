import React, { useEffect, useMemo, useRef, useState } from 'react';
import { UserRole } from '../types';
import { Card } from './UI';
import { isDemoMode } from '../services/demoMode';
import {
  BookOpen,
  Shield,
  BadgePercent,
  UserCheck,
  HardHat,
  Search,
  Printer,
  Download,
  Loader2,
  CheckCircle2,
  Lock,
  ArrowRight,
  Sparkles,
  WifiOff,
  Compass,
  Lightbulb,
  X
} from 'lucide-react';

interface UserManualModuleProps {
  role: UserRole;
  userName?: string;
  userEmail?: string;
}

interface ManualStep {
  title: string;
  detail: string;
}

interface ManualScreenshot {
  src: string;
  caption: string;
}

interface ManualSection {
  id: string;
  badge: string;
  title: string;
  summary: string;
  steps: ManualStep[];
  tips?: string[];
  screenshots?: ManualScreenshot[];
}

interface WorkflowStep {
  step: string;
  label: string;
  detail: string;
}

interface ProfileGuide {
  role: UserRole;
  title: string;
  subtitle: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  badgeLabel: string;
  accessibleMenus: string[];
  restrictedMenus: string[];
  workflowTitle: string;
  workflow: WorkflowStep[];
  sections: ManualSection[];
}

const PROFILE_GUIDES: Record<UserRole, ProfileGuide> = {
  admin: {
    role: 'admin',
    title: 'Guide Administrateur',
    subtitle: 'Contrôle complet de la plateforme : pilotage commercial, gestion de stock, rentabilité, équipes, PDF officiels et synchronisation Cloud.',
    accentBg: 'bg-slate-900',
    accentText: 'text-white',
    accentBorder: 'border-slate-900',
    badgeLabel: 'ADMIN — ACCÈS COMPLET',
    accessibleMenus: [
      'Tableau de bord (tous les dossiers + Valeur Totale HT)',
      'Gestion de stock (Inventaire, Stock min, Bons de commande, Affectation matériel)',
      'CRM complet (Clients, Prospects Chauds/Froids, Relances + Réaffectation)',
      'Rendez-vous & Planning global',
      'Documentation technique (lecture + ajout/suppression/catégories)',
      'Récap Financier & Export CSV',
      'Catalogue des prestations (FR/EN)',
      'Paramètres (Personnel, Conditions, Identité RBQ/TPS/TVQ, Sauvegarde & Sync)'
    ],
    restrictedMenus: [
      'Aucune restriction — vous disposez des droits complets sur l’ensemble des données et suppressions.'
    ],
    workflowTitle: 'Workflow complet de bout en bout (Administration)',
    workflow: [
      { step: '1', label: 'Prospection & CRM', detail: 'Planifier un RDV ou créer un contact CRM, puis l’affecter à un vendeur.' },
      { step: '2', label: 'Soumission (6 étapes)', detail: 'Détection des doublons client, choix Catalogue, taxes et aperçu PDF daté.' },
      { step: '3', label: 'Validation Contrat', detail: 'Valider la soumission en Contrat signé et percevoir le dépôt de 30 %.' },
      { step: '4', label: 'Stock & Équipe', detail: 'Affecter les équipes, vérifier le stock min matériaux et sortir le matériel.' },
      { step: '5', label: 'Exécution Chantier', detail: 'Suivre tâches, dépenses réelles, photos Avant/Après et retours matériel.' },
      { step: '6', label: 'Clôture & Cloud', detail: 'Encaisser le solde, analyser le Récap Financier et sauvegarder sur Drive.' }
    ],
    sections: [
      {
        id: 'admin-connexion',
        badge: '01 · Accès & Rôles',
        title: 'Connexion Google, contrôle d’accès et gestion du personnel',
        summary: isDemoMode()
          ? 'Sécurisez l’accès à MBJBS Business Systems par adresse courriel et définissez les droits et taux journaliers de chaque collaborateur.'
          : 'Sécurisez l’accès à GATT Inc. par adresse courriel Google et définissez les droits et taux journaliers de chaque collaborateur.',
        steps: [
          { title: 'Connexion via LOGIN GOOGLE', detail: 'Cliquez sur LOGIN GOOGLE en bas du menu latéral et autorisez Google Drive pour activer la synchronisation Cloud.' },
          { title: 'Contrôle d’accès (liste blanche)', detail: 'Seules les adresses courriel ajoutées dans Paramètres → Personnel peuvent accéder aux données (un compte inconnu voit « Accès non autorisé »). Si la liste est vide au démarrage, le premier compte connecté est Administrateur.' },
          { title: 'Gestion des 4 profils', detail: 'Dans Paramètres → Personnel, attribuez à chaque membre son rôle (Administrateur, Vendeur, Chef d’équipe, Ouvrier) et son taux journalier ($/jour) utilisé pour calculer le coût de main-d’œuvre sur les chantiers.' }
        ],
        tips: [
          'Un administrateur connecté ne peut pas rétrograder son propre rôle par erreur depuis sa fiche.'
        ],
        screenshots: [
          { src: '/manual/manual_13_personnel.webp', caption: 'Paramètres → Personnel : gestion des membres, rôles et taux journaliers' }
        ]
      },
      {
        id: 'admin-dashboard',
        badge: '02 · Tableau de bord',
        title: 'Pilotage global depuis le Tableau de bord',
        summary: 'Surveillez en un coup d’œil l’activité commerciale, les chantiers en cours, la valeur totale HT et les soumissions à relancer.',
        steps: [
          { title: '4 cartes KPI interactives', detail: 'Cliquez sur Projets Actifs, Soumissions (modale avec raccourcis Valider / Modifier / Dupliquer / Supprimer), Valeur Totale HT (détail des marges) ou Tâches Planifiées (avec lien GPS Google Maps).' },
          { title: 'Bascule Projets / Soumissions & Filtres', detail: 'Filtrez instantanément par mot-clé, année, créateur, et passez de l’affichage Grille à l’affichage Liste.' },
          { title: 'Indicateur d’ancienneté des devis', detail: 'Chaque soumission affiche son âge en jours (ex. 12 j). Dès 30 jours, le compteur passe en ambre pour signaler une relance prioritaire.' }
        ],
        screenshots: [
          { src: '/manual/manual_01_dashboard.webp', caption: 'Tableau de bord Administrateur : KPIs, recherche et suivi par statut' }
        ]
      },
      {
        id: 'admin-soumission',
        badge: '03 · Soumissions & Projets',
        title: 'Création de soumission en 6 étapes et alerte doublon client',
        summary: 'Montez une soumission complète sans ressaisie grâce à la détection immédiate des clients existants et au catalogue bilingue.',
        steps: [
          { title: 'Étape 1 — Infos Client & Détection de doublon', detail: 'Renseignez le Nom du Projet et du Client (requis pour activer Suivant). Dès la saisie d’un courriel ou téléphone déjà enregistré, une alerte immédiate « CLIENT EXISTANT DÉTECTÉ » propose de sélectionner le client existant et d’importer ses adresses.' },
          { title: 'Étape 2 — Estimation & Catégorie tarifaire', detail: 'Choisissez la Catégorie (A +0 %, B +5 %, C +10 %), la province fiscale (QC, ON…) et ajoutez des lignes depuis le Catalogue ou en Création Manuelle. Cliquez sur AUTO-REMPLISSAGE pour rédiger l’Objet des travaux.' },
          { title: 'Étapes 3 à 6 — Notes, Conditions, Aperçu & Médias', detail: 'Ajoutez vos notes, cochez les clauses d’exécution FR/EN, prévisualisez le PDF (qui conserve toujours la date de création exacte de la soumission) et joignez plans ou photos Avant.' }
        ],
        tips: [
          'Un brouillon est sauvegardé automatiquement à chaque frappe afin de ne rien perdre en cas de fermeture.'
        ],
        screenshots: [
          { src: '/manual/manual_02_nouvelle_soumission.webp', caption: 'Alerte immédiate lorsqu’un courriel ou téléphone correspond à un client existant' },
          { src: '/manual/manual_03_soumission_estimation.webp', caption: 'Étape 2 : sélection Catalogue, auto-remplissage et calcul des taxes' }
        ]
      },
      {
        id: 'admin-fiche-projet',
        badge: '04 · Fiche Projet & PDF',
        title: 'Gestion de chantier, rentabilité et générateur PDF unifié',
        summary: 'Pilotez l’avancement, les équipes, les encaissements, les coûts réels et éditez tous les documents officiels depuis la fiche projet.',
        steps: [
          { title: 'Statut, Planification & Objet des travaux', detail: 'Changez le statut (de Soumission jusqu’à Travaux finis), modifiez dates/heures/durée, ouvrez l’itinéraire GPS Google Maps et régénérez l’objet des travaux si des tâches changent.' },
          { title: 'Équipe Affectée & Tâches', detail: 'Affectez les membres avec leur durée en jours pour obtenir le coût estimé de main-d’œuvre, puis suivez les tâches et marges prévisionnelles.' },
          { title: 'Paiements, Dépenses réelles & Générateur PDF', detail: 'Enregistrez dépôts (30 %), paiements intermédiaires/solde et factures fournisseurs. Générez Soumission (GTS), Contrat (GTC), Facture (GTF), Reçu (GTP) ou Rapport PDF en FR ou EN.' }
        ],
        screenshots: [
          { src: '/manual/manual_04_fiche_projet.webp', caption: 'Fiche Projet : coordonnées, statut, planification et conditions d’exécution' },
          { src: '/manual/manual_18_projet_equipe_paiements.webp', caption: 'Équipe affectée et calcul automatique du coût estimé de main-d’œuvre' },
          { src: '/manual/manual_05_document_pdf.webp', caption: 'Générateur PDF unifié : Soumission, Contrat, Facture, Reçu et Rapport' }
        ]
      },
      {
        id: 'admin-stock',
        badge: '05 · Gestion de stock',
        title: 'Inventaire, calcul du stock minimum, bons de commande et affectation matériel',
        summary: 'Module exclusif aux administrateurs permettant d’éviter les ruptures de matériaux et de tracer chaque outil prêté aux équipes sur chantier.',
        steps: [
          { title: 'Onglet Inventaire & Stock minimum', detail: 'Ajoutez Matériaux et Matériel (SKU, catégorie, unité, emplacement, coût unitaire, fournisseur). Utilisez le calcul automatique du stock minimum : ⌈ Utilisation moy./jour × (Délai livraison + Marge sécurité) ⌉, ou un seuil manuel fixe.' },
          { title: 'Onglet Bons de commande', detail: 'Cliquez sur « Commander les ruptures » pour générer un bon de commande prérempli depuis les alertes, exportez le PDF fournisseur puis cliquez sur « Réceptionner » à la livraison pour incrémenter automatiquement le stock.' },
          { title: 'Onglet Affectation matériel', detail: 'Affectez un équipement disponible à un membre d’équipe déjà affecté sur un projet actif, suivez les dates de retour prévues et enregistrez le retour avec note d’état.' }
        ],
        screenshots: [
          { src: '/manual/manual_06_stock_inventaire.webp', caption: 'Inventaire : niveaux de stock, alertes Stock bas / Rupture et actions rapides' },
          { src: '/manual/manual_15_stock_calcul_min.webp', caption: 'Calculateur automatique de stock minimum basé sur la consommation et les délais' },
          { src: '/manual/manual_07_stock_commandes.webp', caption: 'Bons de commande : suivi des statuts, aperçu PDF et réception en stock' },
          { src: '/manual/manual_08_stock_affectation.webp', caption: 'Affectation matériel : équipements sortis par projet et membre d’équipe' }
        ]
      },
      {
        id: 'admin-crm-rdv',
        badge: '06 · CRM, RDV & Planning',
        title: 'CRM commercial, notifications vendeurs, Rendez-vous et Planning',
        summary: 'Centralisez vos contacts en 4 segments dynamiques, répartissez les leads aux vendeurs et planifiez les visites terrain.',
        steps: [
          { title: '4 vues CRM automatiques', detail: 'Clients (contrats/soumissions signés), Prospects Chauds (devis en cours), Prospects Froids (sans devis actif) et Relances (suivis programmés).' },
          { title: 'Affectation vendeur & Notifications', detail: 'Dans une fiche contact, sélectionnez un vendeur dans « AFFECTÉ À : ». Le vendeur reçoit immédiatement une notification (cloche, bannière toast et alerte navigateur).' },
          { title: 'Rendez-vous & Planning global', detail: 'Planifiez vos visites d’estimation dans Rendez-vous, convertissez un RDV en Projet/Soumission en 1 clic et visualisez l’ensemble dans Planning (Mois / Semaine / Jour).' }
        ],
        screenshots: [
          { src: '/manual/manual_09_crm_clients.webp', caption: 'CRM : classement automatique Clients, Prospects Chauds/Froids et Relances' },
          { src: '/manual/manual_16_crm_fiche_contact.webp', caption: 'Fiche contact CRM : réaffectation vendeur, dossiers liés et historique' },
          { src: '/manual/manual_10_rendezvous.webp', caption: 'Rendez-vous de prospection et liste des contacts à relancer' },
          { src: '/manual/manual_11_planning.webp', caption: 'Planning global consolidé : Chantiers, Soumissions et Prospection' }
        ]
      },
      {
        id: 'admin-finance-catalogue',
        badge: '07 · Finance, Catalogue & Docs',
        title: 'Récap Financier, Catalogue bilingue et Documentation technique',
        summary: 'Analysez vos marges annuelles, maintenez votre référentiel de prix et partagez les guides techniques avec les équipes terrain.',
        steps: [
          { title: 'Récap Financier', detail: 'Suivez les projets signés et terminés : Montant HT, Encaissé (% TTC), Solde à recevoir, Dépenses et Marge nette, avec graphique mensuel/cumulatif et export CSV.' },
          { title: isDemoMode() ? 'Catalogue MBJBS Business Systems' : 'Catalogue GATT Inc.', detail: 'Créez vos catégories et articles types (FR/EN, coûts matériaux/équipement/MO et prix conseillé) réutilisables immédiatement dans les soumissions.' },
          { title: 'Documentation technique', detail: 'Organisez vos fiches produits, manuels d’installation et normes RBQ par catégories (stockage IndexedDB accessible hors-ligne par toute l’équipe).' }
        ],
        screenshots: [
          { src: '/manual/manual_12_recap_financier.webp', caption: 'Récap Financier : KPIs de marge et évolution mensuelle / cumulative' },
          { src: '/manual/manual_17_catalogue.webp', caption: 'Catalogue bilingue des prestations, coûts de revient et prix de vente' }
        ]
      },
      {
        id: 'admin-params-cloud',
        badge: '08 · Paramètres, Cloud & PWA',
        title: 'Identité légale, Google Drive, résolution de conflits et Mode hors-ligne',
        summary: 'Configurez vos numéros légaux, synchronisez vos données entre appareils via Google Drive et installez l’application en PWA.',
        steps: [
          { title: 'Conditions & Identité entreprise', detail: 'Personnalisez les clauses types FR/EN dans Paramètres → Conditions, et vérifiez raison sociale, signataire légal, licence RBQ, TPS et TVQ dans Identité.' },
          { title: 'Synchronisation Cloud & Fusion intelligente', detail: isDemoMode()
            ? 'Dans la version complète, cliquez sur SAVE CLOUD pour sauvegarder vers Google Drive ou LOAD CLOUD pour récupérer. En cas de divergence, le résolveur de conflits vous laisse Garder Local, Garder Cloud ou Fusionner Contenus.'
            : 'Cliquez sur SAVE CLOUD pour sauvegarder vers Google Drive (gatt_data_backup_v6.json) ou LOAD CLOUD pour récupérer. En cas de divergence, ConflictResolver vous laisse Garder Local, Garder Cloud ou Fusionner Contenus.' },
          { title: 'Backup JSON & PWA Hors-ligne', detail: 'Téléchargez un backup JSON complet (médias inclus) depuis Sauvegarde & Sync, et installez l’application via « Installer l’application » pour travailler hors connexion.' }
        ],
        screenshots: [
          { src: '/manual/manual_14_sauvegarde_cloud.webp', caption: 'Sauvegarde Google Drive et export/restauration complète au format JSON' }
        ]
      }
    ]
  },

  vendeur: {
    role: 'vendeur',
    title: 'Guide Vendeur',
    subtitle: 'Votre espace commercial dédié : prospection, rendez-vous, création rapide de soumissions, relances CRM et notifications d’affectation.',
    accentBg: 'bg-indigo-600',
    accentText: 'text-white',
    accentBorder: 'border-indigo-600',
    badgeLabel: 'VENDEUR — PÉRIMÈTRE COMMERCIAL',
    accessibleMenus: [
      'Tableau de bord (vos soumissions, projets créés/affectés et dossiers de vos clients CRM)',
      'Nouvelle Soumission, Nouveau Projet & Duplication de devis',
      'CRM (Clients, Prospects Chauds, Prospects Froids, Relances sur vos contacts)',
      'Rendez-vous (vos visites d’estimation & contacts à relancer)',
      'Planning (vos chantiers, soumissions et rendez-vous)',
      'Documentation technique (consultation des guides & fiches produits)'
    ],
    restrictedMenus: [
      'Gestion de stock, Récap Financier, Catalogue et Paramètres (réservés aux Administrateurs)',
      'Paiements clients, dépenses réelles, coûts MO internes et suppression de dossiers (réservés aux Administrateurs)'
    ],
    workflowTitle: 'Votre parcours commercial type (Vendeur)',
    workflow: [
      { step: '1', label: 'Lead / Notification', detail: 'Recevez un contact CRM affecté (cloche/toast) ou créez un RDV.' },
      { step: '2', label: 'Visite & Qualification', detail: 'Effectuez le rendez-vous (GPS intégré) puis convertissez-le en dossier.' },
      { step: '3', label: 'Projet / Soumission', detail: 'Créez un Nouveau Projet ou une Nouvelle Soumission en 6 étapes avec détection des doublons.' },
      { step: '4', label: 'Relances CRM', detail: 'Consignez appels/courriels, planifiez vos relances et surveillez les devis > 30 j.' },
      { step: '5', label: 'Validation Contrat', detail: 'Quand le client accepte, cliquez sur Valider (✓) pour passer en Contrat signé.' }
    ],
    sections: [
      {
        id: 'vendeur-dashboard',
        badge: '01 · Tableau de bord',
        title: 'Suivre vos soumissions, contrats et relances prioritaires',
        summary: 'Votre tableau de bord regroupe automatiquement les dossiers que vous avez créés, ceux liés à vos clients CRM assignés et ceux où vous êtes membre d’équipe.',
        steps: [
          { title: 'KPIs commerciaux', detail: 'Consultez vos Projets Actifs, Soumissions en attente, la Valeur de vos dossiers et les Tâches planifiées.' },
          { title: 'Démarrer ou valider un dossier', detail: 'Cliquez sur « Nouvelle Soumission » ou « Nouveau Projet » pour créer un dossier. Depuis la modale Soumissions ou la vue Liste, cliquez sur l’icône Valider (✓) dès l’accord du client pour basculer le devis en « Contrat signé ».' },
          { title: 'Repérer les devis à relancer', detail: 'Un compteur de jours s’affiche sur chaque soumission : lorsqu’il passe en ambre (30 jours et plus), priorisez votre appel de suivi.' }
        ],
        screenshots: [
          { src: '/manual/manual_01_dashboard.webp', caption: 'Tableau de bord : accès rapide aux créations, filtres et suivi d’ancienneté' }
        ]
      },
      {
        id: 'vendeur-soumission',
        badge: '02 · Créer une soumission ou un projet',
        title: 'Créer un projet ou une soumission en 6 étapes sans doublon',
        summary: 'Montez vos projets et devis rapidement à l’aide du catalogue de prestations et de l’alerte automatique de client existant.',
        steps: [
          { title: 'Étape 1 — Client & Détection de doublon', detail: 'Saisissez le nom du projet et du client. Dès la saisie d’un courriel ou téléphone déjà existant dans vos fiches, l’alerte « CLIENT EXISTANT DÉTECTÉ » apparaît pour vous permettre de sélectionner directement ce client et ses adresses.' },
          { title: 'Étape 2 — Chiffrage & Taxes', detail: 'Choisissez la catégorie tarifaire (A, B ou C), la province fiscale et ajoutez les articles du Catalogue. Cliquez sur AUTO-REMPLISSAGE pour générer l’Objet des travaux.' },
          { title: 'Étapes 3 à 6 — Notes, Conditions & Finalisation', detail: 'Ajoutez vos remarques, cochez les conditions d’exécution adaptées, relisez l’aperçu puis joignez d’éventuelles photos prises lors de votre visite.' }
        ],
        tips: [
          'Vous pouvez créer une soumission préremplie directement depuis une fiche CRM (« Créer une soumission ») ou depuis un Rendez-vous terminé.'
        ],
        screenshots: [
          { src: '/manual/manual_02_nouvelle_soumission.webp', caption: 'Détection immédiate d’un doublon client lors de la saisie du courriel ou du téléphone' },
          { src: '/manual/manual_03_soumission_estimation.webp', caption: 'Sélection d’articles du Catalogue et calcul automatique des taxes et rabais' }
        ]
      },
      {
        id: 'vendeur-crm-notifs',
        badge: '03 · CRM & Notifications',
        title: 'Gérer votre portefeuille CRM et vos notifications d’affectation',
        summary: 'Gardez un historique précis de chaque échange commercial et ne manquez aucune nouvelle affectation envoyée par la direction.',
        steps: [
          { title: 'Alertes d’affectation en temps réel', detail: 'Lorsqu’un administrateur vous affecte un contact CRM, la cloche en haut à droite affiche un badge rouge et une bannière apparaît en bas de l’écran pour ouvrir directement la fiche.' },
          { title: 'Segmentation automatique', detail: 'Vos contacts sont classés automatiquement dans Clients (contrat signé), Prospects Chauds (soumission en cours), Prospects Froids et Relances.' },
          { title: 'Journal des communications & Relances', detail: 'Dans la fiche contact (onglet Communication / prospection), notez chaque appel, courriel ou rencontre et programmez la prochaine date de relance.' }
        ],
        screenshots: [
          { src: '/manual/manual_09_crm_clients.webp', caption: 'Vue CRM : accès aux Clients, Prospects Chauds, Prospects Froids et Relances' },
          { src: '/manual/manual_16_crm_fiche_contact.webp', caption: 'Fiche contact CRM : coordonnées, dossiers liés et suivi des communications' }
        ]
      },
      {
        id: 'vendeur-rdv-planning',
        badge: '04 · Rendez-vous & Planning',
        title: 'Planifier vos visites terrain et consulter le Planning',
        summary: 'Organisez vos déplacements commerciaux et transformez vos visites réussies en soumissions sans ressaisie.',
        steps: [
          { title: 'Module Rendez-vous', detail: 'Créez vos RDV (+ Nouveau RDV), lancez l’itinéraire GPS en 1 clic et consultez l’onglet « À CONTACTER » qui remonte automatiquement vos relances CRM planifiées.' },
          { title: 'Conversion directe & Planning', detail: 'Une fois la visite effectuée, marquez le RDV Terminé ou convertissez-le directement en projet/soumission. Le module Planning vous donne une vue Mois, Semaine ou Jour.' }
        ],
        screenshots: [
          { src: '/manual/manual_10_rendezvous.webp', caption: 'Rendez-vous : visites à venir, relances à contacter et navigation GPS' },
          { src: '/manual/manual_11_planning.webp', caption: 'Planning : suivi visuel de vos soumissions, chantiers et rendez-vous' }
        ]
      },
      {
        id: 'vendeur-docs-offline',
        badge: '05 · Fiches & Hors-ligne',
        title: 'Documentation technique, médias et travail hors connexion',
        summary: 'Accédez aux fiches techniques sur le terrain chez le client, même sans réseau mobile.',
        steps: [
          { title: 'Documentation technique', detail: 'Consultez et recherchez à tout moment les guides produits, fiches techniques et normes RBQ classés par catégories.' },
          { title: 'Médias & Mode hors-ligne (PWA)', detail: 'Ajoutez des photos sur vos dossiers et installez l’application sur votre téléphone/tablette via « Installer l’application » : vos données locales restent disponibles même hors réseau, puis synchronisez via SAVE CLOUD dès le retour de la connexion.' }
        ],
        screenshots: [
          { src: '/manual/manual_04_fiche_projet.webp', caption: 'Consultation d’un dossier client : coordonnées, chantier GPS et conditions' }
        ]
      }
    ]
  },

  team_leader: {
    role: 'team_leader',
    title: 'Guide Chef d’équipe',
    subtitle: 'Suivi terrain de vos chantiers affectés : consultation du planning, GPS, consignes d’exécution, équipe et ajout de médias en cours et à la fin des travaux.',
    accentBg: 'bg-[#FF6B35]',
    accentText: 'text-white',
    accentBorder: 'border-[#FF6B35]',
    badgeLabel: 'CHEF D’ÉQUIPE — SUIVI & MÉDIAS CHANTIER',
    accessibleMenus: [
      'Tableau de bord (uniquement les chantiers où vous êtes affecté)',
      'Planning (vue calendrier de vos chantiers affectés uniquement)',
      'Documentation technique (guides de pose, fiches produits et normes RBQ en lecture seule)',
      'Fiche Chantier (consultation des coordonnées, GPS, objet des travaux, conditions, équipe, tâches, documents + ajout de médias En cours et Après)'
    ],
    restrictedMenus: [
      'Création, modification ou suppression de projets et soumissions (réservées aux Administrateurs et Vendeurs)',
      'CRM, Rendez-vous, Gestion de stock, Récap Financier, Catalogue et Paramètres',
      'Tarifs, prix unitaires, taux journaliers, paiements, dépenses et suppression de médias (masqués ou réservés aux Administrateurs)'
    ],
    workflowTitle: 'Votre routine terrain sur chantier (Chef d’équipe)',
    workflow: [
      { step: '1', label: 'Repérer le chantier', detail: 'Vérifiez vos chantiers affectés dans Tableau de bord ou Planning.' },
      { step: '2', label: 'Trajet GPS', detail: 'Ouvrez l’itinéraire Google Maps directement depuis la fiche chantier.' },
      { step: '3', label: 'Consignes & Équipe', detail: 'Consultez l’Objet des travaux, les Conditions d’exécution et l’équipe affectée.' },
      { step: '4', label: 'Médias En cours & Fin', detail: 'Ajoutez vos photos et vidéos en cours de travaux puis à la fin des travaux (Après).' }
    ],
    sections: [
      {
        id: 'chef-dashboard-planning',
        badge: '01 · Chantiers affectés',
        title: 'Visualiser vos chantiers affectés et votre planning',
        summary: 'Retrouvez uniquement les chantiers sur lesquels la direction vous a affecté, avec leurs dates, heures de début et durées prévues.',
        steps: [
          { title: 'Tableau de bord ciblé', detail: 'Les cartes Projets Actifs et Tâches vous donnent accès à vos chantiers affectés sans soumissions ni données financières.' },
          { title: 'Planning Mois / Semaine / Jour', detail: 'Visualisez la planification de vos chantiers affectés sur le calendrier.' }
        ],
        screenshots: [
          { src: '/manual/manual_01_dashboard.webp', caption: 'Tableau de bord : accès direct aux chantiers auxquels vous êtes affecté' },
          { src: '/manual/manual_11_planning.webp', caption: 'Planning global : vue mensuelle, hebdomadaire ou journalière des chantiers affectés' }
        ]
      },
      {
        id: 'chef-fiche-chantier',
        badge: '02 · Fiche Chantier',
        title: 'Consulter les coordonnées, le GPS, les consignes et l’équipe',
        summary: 'Toutes les informations techniques nécessaires sur place sont consultables dans la fiche chantier.',
        steps: [
          { title: 'Itinéraire GPS & Horaires', detail: 'Dans l’en-tête du chantier, cliquez sur l’icône flèche bleue à côté de l’adresse pour ouvrir Google Maps et vérifiez la date, l’heure et la durée.' },
          { title: 'Objet des travaux & Conditions', detail: 'Consultez la description des travaux prévus et les clauses particulières à respecter.' },
          { title: 'Équipe Affectée & Tâches', detail: 'Visualisez les coéquipiers affectés et la liste des prestations techniques avec quantités et unités.' }
        ],
        screenshots: [
          { src: '/manual/manual_04_fiche_projet.webp', caption: 'Fiche chantier : consultation des coordonnées, lien GPS, planification et consignes' },
          { src: '/manual/manual_18_projet_equipe_paiements.webp', caption: 'Section Équipe Affectée : visualisation des membres affectés sur le chantier' }
        ]
      },
      {
        id: 'chef-medias-docs',
        badge: '03 · Médias & Documentation',
        title: 'Ajouter des médias en cours et à la fin des travaux',
        summary: 'Documentez l’avancement et la finition de vos chantiers affectés tout en accédant aux plans et fiches techniques RBQ.',
        steps: [
          { title: 'Ajouter des photos/vidéos En cours et Après', detail: 'Dans la section Documentation Photo & Vidéo de la fiche chantier, capturez ou importez depuis la galerie vos médias dans les blocs « En cours de travaux » et « Après (Fin des travaux) ».' },
          { title: 'Consultation des documents et fiches RBQ', detail: 'Consultez les documents complémentaires joints au chantier ainsi que le menu Documentation pour les guides de pose et normes RBQ.' }
        ],
        tips: [
          'Les médias ajoutés sont enregistrés localement sur votre appareil puis synchronisés lors de la sauvegarde Cloud. La suppression des médias reste réservée aux Administrateurs.'
        ]
      }
    ]
  },

  worker: {
    role: 'worker',
    title: 'Guide Ouvrier / Opérateur',
    subtitle: 'Visualisation terrain en lecture seule de vos chantiers affectés : itinéraire GPS, tâches à exécuter, médias et fiches techniques.',
    accentBg: 'bg-blue-600',
    accentText: 'text-white',
    accentBorder: 'border-blue-600',
    badgeLabel: 'OUVRIER — VISUALISATION CHANTIERS AFFECTÉS',
    accessibleMenus: [
      'Tableau de bord (uniquement les chantiers auxquels vous êtes affecté)',
      'Planning (vos jours d’intervention sur chantiers affectés)',
      'Documentation technique (guides de pose & fiches produits en lecture seule)',
      'Fiche Chantier en consultation (adresse GPS, objet des travaux, conditions, tâches techniques, médias et documents)'
    ],
    restrictedMenus: [
      'Création, modification ou suppression de projets et soumissions (réservées aux Administrateurs et Vendeurs)',
      'CRM, Rendez-vous, Gestion de stock, Récap Financier, Catalogue et Paramètres',
      'Toute donnée financière (prix de vente, marges, paiements, dépenses, taux horaires ou journaliers)'
    ],
    workflowTitle: 'Votre journée type sur le terrain (Ouvrier)',
    workflow: [
      { step: '1', label: 'Ouvrir votre chantier', detail: 'Depuis le Tableau de bord ou le Planning, sélectionnez le chantier affecté.' },
      { step: '2', label: 'Lancer le GPS', detail: 'Touchez la flèche bleue à côté de l’adresse pour démarrer Google Maps.' },
      { step: '3', label: 'Vérifier les tâches', detail: 'Consultez l’Objet des travaux, les Conditions et les quantités à poser.' },
      { step: '4', label: 'Consulter docs & plans', detail: 'Visualisez les photos, plans joints et fiches techniques même hors connexion.' }
    ],
    sections: [
      {
        id: 'worker-acces-chantiers',
        badge: '01 · Vos chantiers',
        title: 'Trouver votre chantier affecté et lancer le GPS',
        summary: 'Votre interface affiche uniquement en lecture seule les chantiers auxquels vous êtes affecté.',
        steps: [
          { title: 'Connexion & Tableau de bord', detail: 'Connectez-vous avec votre courriel Google autorisé. Cliquez sur la carte du chantier qui vous est assigné (ou consultez le menu Planning).' },
          { title: 'Itinéraire Google Maps en 1 clic', detail: 'Dans la fiche chantier (ou depuis la modale Tâches), appuyez sur le bouton flèche bleue à côté de l’adresse pour ouvrir Google Maps.' }
        ],
        screenshots: [
          { src: '/manual/manual_01_dashboard.webp', caption: 'Tableau de bord : accès direct à vos chantiers affectés' },
          { src: '/manual/manual_11_planning.webp', caption: 'Planning : repérez vos journées de chantier d’un coup d’œil' }
        ]
      },
      {
        id: 'worker-execution',
        badge: '02 · Consignes & Tâches',
        title: 'Lire l’objet des travaux, les conditions et les fiches techniques',
        summary: 'Vérifiez les spécifications exactes avant de démarrer l’intervention.',
        steps: [
          { title: 'Objet des travaux & Conditions', detail: 'Lisez attentivement la liste des travaux prévus et les consignes particulières (accès électrique, précautions sur place).' },
          { title: 'Liste des tâches techniques', detail: 'Consultez les prestations à réaliser avec leurs quantités et unités (ex. 20 pl de tuyau, 1 unité pompe PS-C22).' },
          { title: 'Documentation technique', detail: 'En cas de doute sur une norme ou une notice de montage, ouvrez le menu Documentation dans la barre latérale.' }
        ],
        screenshots: [
          { src: '/manual/manual_04_fiche_projet.webp', caption: 'Fiche chantier : adresse GPS, horaire, objet des travaux et conditions à respecter' }
        ]
      },
      {
        id: 'worker-photos-offline',
        badge: '03 · Médias & Hors-ligne',
        title: 'Consulter les photos et utiliser l’app hors ligne',
        summary: 'Visualisez les photos et plans du chantier même dans un sous-sol ou une zone sans réseau cellulaire.',
        steps: [
          { title: 'Médias & Documents en consultation', detail: 'Ouvrez les photos Avant/Après et les documents d’exécution déjà associés à votre chantier.' },
          { title: 'Installation mobile (PWA) & Mode hors ligne', detail: isDemoMode()
            ? 'Appuyez sur « Installer l’application » en bas du menu pour ajouter MBJBS Business Systems à votre écran d’accueil et consulter vos chantiers même hors réseau.'
            : 'Appuyez sur « Installer l’application » en bas du menu pour ajouter GATT Inc. à votre écran d’accueil et consulter vos chantiers même hors réseau.' }
        ]
      }
    ]
  }
};

const ROLE_SWITCH_OPTIONS: { role: UserRole; label: string; icon: React.ReactNode }[] = [
  { role: 'admin', label: 'Administrateur', icon: <Shield className="w-3.5 h-3.5" /> },
  { role: 'vendeur', label: 'Vendeur', icon: <BadgePercent className="w-3.5 h-3.5" /> },
  { role: 'team_leader', label: 'Chef d’équipe', icon: <UserCheck className="w-3.5 h-3.5" /> },
  { role: 'worker', label: 'Ouvrier', icon: <HardHat className="w-3.5 h-3.5" /> }
];

const UserManualModule: React.FC<UserManualModuleProps> = ({ role, userName, userEmail }) => {
  const [selectedProfile, setSelectedProfile] = useState<UserRole>(role);
  const [searchQuery, setSearchQuery] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportStatus, setExportStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const manualContentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedProfile(role);
  }, [role]);

  const activeRoleToShow: UserRole = role === 'admin' ? selectedProfile : role;
  const guide = PROFILE_GUIDES[activeRoleToShow];

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return guide.sections;
    return guide.sections.filter((sec) => {
      const haystack = [
        sec.badge,
        sec.title,
        sec.summary,
        ...sec.steps.map((s) => `${s.title} ${s.detail}`),
        ...(sec.tips || [])
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [guide, searchQuery]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(`manual-sec-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const waitForImages = async (container: HTMLElement) => {
    const imgs = Array.from(container.querySelectorAll('img'));
    await Promise.all(
      imgs.map((img) => {
        img.loading = 'eager';
        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
        return new Promise<void>((resolve) => {
          const timer = window.setTimeout(resolve, 4000);
          const done = () => {
            window.clearTimeout(timer);
            resolve();
          };
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
        });
      })
    );
  };

  const handleDownloadPdf = async () => {
    if (!manualContentRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    setExportStatus(null);
    try {
      await waitForImages(manualContentRef.current);
      const scrollHeight = manualContentRef.current.scrollHeight || 1000;
      const safeScale = scrollHeight > 9000 ? 1.15 : scrollHeight > 6000 ? 1.35 : 1.5;
      const roleSlug =
        activeRoleToShow === 'admin'
          ? 'Administrateur'
          : activeRoleToShow === 'vendeur'
            ? 'Vendeur'
            : activeRoleToShow === 'team_leader'
              ? 'Chef_Equipe'
              : 'Ouvrier';

      const pdfFilename = `Mode_Emploi_${isDemoMode() ? 'MBJBS' : 'GATT'}_${roleSlug}.pdf`;
      const opt = {
        margin: [0.35, 0.35, 0.35, 0.35],
        filename: pdfFilename,
        image: { type: 'jpeg', quality: 0.92 },
        html2canvas: {
          scale: safeScale,
          useCORS: true,
          logging: false,
          backgroundColor: '#ffffff',
          ignoreElements: (el: Element) => el.getAttribute?.('data-no-pdf') === 'true'
        },
        jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' as const },
        pagebreak: { mode: ['css', 'legacy'], avoid: ['figure', '.manual-avoid-break'] }
      };

      const mod: any = await import('html2pdf.js');
      const html2pdf = mod.default || mod || (window as any).html2pdf;
      await html2pdf().set(opt).from(manualContentRef.current).save();
      setExportStatus({ type: 'success', text: `PDF « ${pdfFilename} » téléchargé.` });
      window.setTimeout(() => setExportStatus(null), 5000);
    } catch {
      setExportStatus({
        type: 'error',
        text: 'Impossible de générer le PDF automatiquement. Essayez le bouton Imprimer.'
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrint = async () => {
    if (manualContentRef.current) {
      await waitForImages(manualContentRef.current);
    }
    window.print();
  };

  return (
    <div ref={manualContentRef} className="space-y-8 animate-in fade-in duration-500 pb-16">
      {/* HEADER */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6 border-b border-slate-100 pb-8">
        <div className="flex items-start gap-4">
          <div className="p-3.5 bg-slate-900 rounded-2xl text-[#FF6B35] shadow-lg shadow-orange-500/10 shrink-0">
            <BookOpen className="w-8 h-8" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${guide.accentBg} ${guide.accentText}`}>
                {guide.badgeLabel}
              </span>
              {userName && (
                <span className="text-xs font-bold text-slate-400">
                  Connecté : {userName}{userEmail ? ` (${userEmail})` : ''}
                </span>
              )}
            </div>
            <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight font-logo uppercase">
              Mode d'emploi — {guide.title}
            </h1>
            <p className="text-slate-500 text-sm font-medium mt-1 max-w-3xl">
              {guide.subtitle}
            </p>
          </div>
        </div>

        <div data-no-pdf="true" className="flex flex-wrap items-center gap-2.5 print:hidden shrink-0">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isExportingPdf}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-black uppercase tracking-wider shadow-md transition-all cursor-pointer whitespace-nowrap"
          >
            {isExportingPdf ? (
              <Loader2 className="w-4 h-4 text-[#FF6B35] animate-spin" />
            ) : (
              <Download className="w-4 h-4 text-[#FF6B35]" />
            )}
            {isExportingPdf ? 'Génération PDF...' : 'Télécharger PDF'}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4 text-slate-500" />
            Imprimer
          </button>
        </div>
      </div>

      {exportStatus && (
        <div
          data-no-pdf="true"
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm font-medium print:hidden ${
            exportStatus.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span>{exportStatus.text}</span>
          <button
            type="button"
            onClick={() => setExportStatus(null)}
            className="p-1 text-slate-400 hover:text-slate-700"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* SÉLECTEUR DE PROFIL (ADMIN UNIQUEMENT) */}
      {role === 'admin' && (
        <div data-no-pdf="true" className="print:hidden">
          <Card className="p-4 sm:p-5 bg-slate-50 border-slate-200">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Personnalisation par profil (aperçu Administrateur)
                </p>
                <p className="text-xs font-medium text-slate-600 mt-0.5">
                  Chaque utilisateur voit automatiquement le manuel adapté à son propre rôle. Vous pouvez prévisualiser ou exporter en PDF le guide de chaque profil ci-contre.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200 shrink-0">
                {ROLE_SWITCH_OPTIONS.map((opt) => {
                  const active = selectedProfile === opt.role;
                  return (
                    <button
                      key={opt.role}
                      type="button"
                      onClick={() => setSelectedProfile(opt.role)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-black transition-all cursor-pointer ${
                        active
                          ? 'bg-[#FF6B35] text-white shadow-sm'
                          : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* RECHERCHE & SOMMAIRE RAPIDE */}
      <div data-no-pdf="true" className="grid grid-cols-1 lg:grid-cols-12 gap-6 print:hidden">
        <div className="lg:col-span-5">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher une fonction, un bouton, une étape..."
              className="w-full pl-11 pr-10 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-medium text-slate-800 outline-none focus:border-[#FF6B35] focus:ring-2 focus:ring-[#FF6B35]/10 shadow-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                aria-label="Effacer la recherche"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
        <div className="lg:col-span-7 flex flex-wrap items-center gap-2">
          {guide.sections.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => scrollToSection(sec.id)}
              className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#FF6B35] hover:text-[#FF6B35] text-xs font-bold text-slate-600 transition-all shadow-sm cursor-pointer"
            >
              {sec.badge}
            </button>
          ))}
        </div>
      </div>

      {/* PÉRIMÈTRE D'ACCÈS DU PROFIL */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-6 border-emerald-100 bg-emerald-50/30">
          <h3 className="text-xs font-black uppercase tracking-widest text-emerald-700 flex items-center gap-2 mb-4">
            <CheckCircle2 className="w-4 h-4" /> Vos modules et actions autorisés
          </h3>
          <ul className="space-y-2.5">
            {guide.accessibleMenus.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-sm font-medium text-slate-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-2 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-6 border-slate-200 bg-slate-50/60">
          <h3 className="text-xs font-black uppercase tracking-widest text-slate-500 flex items-center gap-2 mb-4">
            <Lock className="w-4 h-4 text-slate-400" /> Périmètre et éléments masqués
          </h3>
          <ul className="space-y-2.5">
            {guide.restrictedMenus.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-sm font-medium text-slate-600">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400 mt-2 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* WORKFLOW OPÉRATIONNEL DU PROFIL */}
      <Card className="p-6 sm:p-8 bg-slate-900 text-white border-none overflow-hidden">
        <div className="flex items-center gap-2.5 mb-6">
          <Compass className="w-5 h-5 text-[#FF6B35]" />
          <h2 className="text-base sm:text-lg font-black uppercase tracking-tight">
            {guide.workflowTitle}
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {guide.workflow.map((wf, idx) => (
            <div key={wf.step} className="relative bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="w-7 h-7 rounded-lg bg-[#FF6B35] text-white text-xs font-black flex items-center justify-center">
                    {wf.step}
                  </span>
                  {idx < guide.workflow.length - 1 && (
                    <ArrowRight className="w-4 h-4 text-slate-500 hidden xl:block" />
                  )}
                </div>
                <p className="text-sm font-black text-white leading-snug mb-1">{wf.label}</p>
                <p className="text-xs text-slate-300 leading-relaxed">{wf.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* SECTIONS DÉTAILLÉES */}
      <div className="space-y-8">
        {filteredSections.map((section) => (
          <Card
            key={section.id}
            id={`manual-sec-${section.id}`}
            className="p-6 sm:p-8 space-y-6 border-slate-200 scroll-mt-6"
          >
            <div className="border-b border-slate-100 pb-4">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#FF6B35]">
                {section.badge}
              </span>
              <h2 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
                {section.title}
              </h2>
              <p className="text-sm font-medium text-slate-500 mt-1.5">
                {section.summary}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {section.steps.map((step, sIdx) => (
                <div
                  key={sIdx}
                  className="flex items-start gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100"
                >
                  <div className="w-7 h-7 rounded-xl bg-slate-900 text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                    {sIdx + 1}
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-800">{step.title}</h3>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">{step.detail}</p>
                  </div>
                </div>
              ))}
            </div>

            {section.tips && section.tips.length > 0 && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3">
                <Lightbulb className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-widest text-amber-700">
                    Bon à savoir
                  </p>
                  {section.tips.map((tip, tIdx) => (
                    <p key={tIdx} className="text-xs font-semibold text-amber-900 leading-relaxed">
                      {tip}
                    </p>
                  ))}
                </div>
              </div>
            )}

            {!isDemoMode() && section.screenshots && section.screenshots.length > 0 && (
              <div className={`grid gap-6 pt-2 ${section.screenshots.length > 1 ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'}`}>
                {section.screenshots.map((shot, idx) => (
                  <figure
                    key={idx}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-3 overflow-hidden break-inside-avoid"
                  >
                    <img
                      src={shot.src}
                      alt={shot.caption}
                      loading="lazy"
                      className="w-full h-auto rounded-xl border border-slate-200 shadow-sm"
                    />
                    <figcaption className="mt-2.5 px-1 text-xs font-bold text-slate-500 flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-[#FF6B35] shrink-0" />
                      <span>{shot.caption}</span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </Card>
        ))}

        {filteredSections.length === 0 && (
          <Card className="p-12 text-center border-dashed border-2 border-slate-200">
            <p className="text-sm font-black text-slate-400 uppercase tracking-wider">
              Aucune rubrique ne correspond à « {searchQuery} »
            </p>
            <button
              onClick={() => setSearchQuery('')}
              className="mt-3 text-xs font-bold text-[#FF6B35] hover:underline"
            >
              Afficher toutes les sections
            </button>
          </Card>
        )}
      </div>

      {/* RAPPEL HORS-LIGNE */}
      <Card className="p-5 bg-slate-50 border-slate-200 flex items-center gap-4">
        <div className="p-2.5 rounded-xl bg-amber-100 text-amber-700 shrink-0">
          <WifiOff className="w-5 h-5" />
        </div>
        <div className="text-xs text-slate-600 leading-relaxed">
          <span className="font-black text-slate-800 uppercase tracking-wider block mb-0.5">
            Rappel Mode Hors-Ligne (PWA)
          </span>
          Vos dossiers, photos et documents sont conservés localement sur cet appareil (IndexedDB et stockage local). Lorsqu’un bandeau orange « Mode hors ligne » apparaît, vous pouvez poursuivre votre travail sur le terrain normalement.
        </div>
      </Card>
    </div>
  );
};

export default UserManualModule;
