export enum ProjectStatus {
  QUOTE = 'Soumission',
  DRAFT = 'Draft',
  SUBMISSION_SENT = 'Soumission envoyée',
  SUBMISSION_ACCEPTED = 'Soumission acceptée',
  CONTRACT_SENT = 'Contrat envoyé',
  CONTRACT_SIGNED = 'Contrat signé',
  WORKS_STARTED = 'Travaux débutés',
  WORKS_PAUSED = 'Travaux en pause',
  WORKS_FINISHED = 'Travaux finis',
  CANCELLED = 'Annulé'
}

export type ConstructionUnit = 'pl' | 'pc' | 'p3' | 'unité';

export type ExpenseCategory = 'Main d\'oeuvre' | 'Matériaux' | 'Équipement' | 'Autre';

export interface Address {
  streetNumber: string;
  streetName: string;
  unit?: string;
  city: string;
  province: string;
  postalCode: string;
}

export interface Expense {
  id: string;
  taskId: string;
  amount: number;
  category: ExpenseCategory;
  date: string;
  description: string;
}

export interface Category {
  id: string;
  fr: string;
  en: string;
}

export interface ProjectCondition {
  id: string;
  fr: string;
  en: string;
}

export interface GlobalTask {
  id: string;
  title: string;
  titleEn?: string; // Titre en anglais
  defaultMaterialCost: number;
  defaultEquipmentCost: number;
  defaultSellingPrice: number;
  defaultDurationHours: number;
  defaultHourlyRate: number;
  category: string;
  categoryEn?: string; // Catégorie en anglais
  unit: ConstructionUnit;
  updatedAt?: string; // Ajout pour suivi conflits
}

export interface Task {
  id: string;
  title: string;
  titleEn?: string; // Titre en anglais
  materialCost: number;
  equipmentCost: number;
  laborDuration: number;
  hourlyRate: number;
  sellingPrice: number;
  duration: string; 
  materials: string[];
  personnelPerUnit: number;
  quantity: number;
  unit: ConstructionUnit;
  startDate: string;
  endDate: string;
  executionDate: string;
  assignedTo: string;
  category?: string; // Catégorie manuelle (FR)
  categoryEn?: string; // Catégorie en anglais (pour suivi)
}

export enum MediaStage {
  BEFORE = 'Avant',
  DURING = 'En cours',
  AFTER = 'Après'
}

export interface ProjectMedia {
  id: string;
  url: string;
  type: 'image' | 'video';
  stage: MediaStage;
  timestamp: string;
  description: string;
}

export interface ProjectDocument {
  id: string;
  name: string;
  category: 'Contrat Signé' | 'Facture Interne' | 'Facture Externe' | 'Plan d\'exécution' | 'Autre';
  url: string; // Format indexeddb:ID
  uploadDate: string;
  fileType: string; // mime type
}

export interface TechnicalDocument {
  id: string;
  name: string;
  categoryId: string;
  url: string;
  uploadDate: string;
  fileType: string;
}

export interface TechnicalDocCategory {
  id: string;
  name: string;
}

export interface ProspectAppointment {
  id: string;
  clientName: string;
  clientPhone?: string;
  clientEmail?: string;
  address: Address | string;
  date: string; // ISO Date string
  time: string;
  notes?: string;
  status: 'planned' | 'completed' | 'cancelled' | 'converted';
  createdByEmail?: string;
  createdByName?: string;
  createdAt: string;
  updatedAt?: string; // Ajout pour fusion
}

export interface Payment {
  id: string;
  amount: number;
  date: string;
  method: string;
  reference?: string;
  category?: 'Dépôt initial (30%)' | 'Paiement intermédiaire' | 'Paiement de solde';
}

export interface TeamAssignment {
  userEmail: string;
  assignedDays?: number;
}

export interface Project {
  id: string;
  name: string;
  clientName: string;
  clientEmail: string;
  clientPhone?: string; // Nouveau champ
  clientLanguage?: 'fr' | 'en'; // Langue de communication préférée
  address: Address | string; // Adresse du chantier
  billingAddress?: Address | string; // Adresse de facturation (si différente)
  status: ProjectStatus;
  cancelledFrom?: 'quote' | 'project';
  tasks: Task[];
  media: ProjectMedia[];
  documents?: ProjectDocument[]; // Nouveau champ pour les documents
  expenses: Expense[];
  payments?: Payment[];
  startDate?: string;
  startTime?: string;
  endDate?: string;
  createdAt: string;
  updatedAt?: string; // Ajout pour fusion intelligente
  discountPercentage?: number; 
  zone?: 'Catégorie A' | 'Catégorie B' | 'Catégorie C'; // Majoration par zone renommée en Catégorie
  isCcq?: boolean; // Majoration CCQ (+25% sur les prix unitaires)
  taxProvince?: string; // Province fiscale (ex: QC, ON, BC)
  description?: string; 
  notes?: string; // Nouveau champ pour notes libres
  conditions?: string[]; // Conditions spécifiques (Notes Annexe)
  teamMembers?: TeamAssignment[]; // Liste des affectations d'équipe
  duration?: number; // Durée estimée manuelle (en jours)
  createdByEmail?: string; // Utilisateur ayant créé le projet
  createdByName?: string; // Nom de l'utilisateur ayant créé le projet
}

export interface GoogleDriveConfig {
  clientId: string;
  accessToken: string | null;
  fileId: string | null;
  isActive: boolean;
  userEmail: string | null;
}

export type UserRole = 'admin' | 'vendeur' | 'team_leader' | 'worker';

export interface AppUser {
  email: string;
  role: UserRole;
  name?: string;
  phone?: string;
  address?: Address | string;
  addedAt: string;
  updatedAt?: string; // Ajout pour fusion
  dailyRate?: number; // Taux journalier pour calcul MO
}

export interface CompanyInfo {
  name: string;
  legalRepresentative: string;
  address: string; // Legacy string or Address logic handled in component
  city: string;
  province: string;
  postalCode: string;
  phone: string;
  email: string;
  website: string;
  rbq: string;
  tps: string;
  tvq: string;
  updatedAt?: string; // Ajout pour fusion
}

export type CrmCommunicationType = 'appel' | 'courriel' | 'rencontre' | 'relance' | 'autre';

export interface CrmCommunicationEntry {
  id: string;
  date: string;
  type: CrmCommunicationType;
  callSummary: string;
  followUpDate?: string;
  followUpTime?: string;
  specificPoints?: string;
  createdByEmail?: string;
  createdByName?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CrmContact {
  id: string;
  name: string;
  company?: string;
  email?: string;
  phone?: string;
  address?: Address | string;
  language?: 'fr' | 'en';
  notes?: string;
  nextFollowUpDate?: string;
  nextFollowUpTime?: string;
  communications?: CrmCommunicationEntry[];
  assignedToEmail?: string;
  assignedToName?: string;
  assignedAt?: string;
  assignedByEmail?: string;
  assignedByName?: string;
  createdByEmail?: string;
  createdByName?: string;
  createdAt: string;
  updatedAt?: string;
}

export type StockItemType = 'materiau' | 'materiel';

export interface StockItemSupplier {
  id: string;
  supplierName: string;
  supplierEmail?: string;
  supplierPhone?: string;
  supplierSku?: string;
  unitCost: number;
  leadTimeDays?: number;
  isPreferred?: boolean;
  lastPurchaseDate?: string;
}

export interface StockItem {
  id: string;
  name: string;
  sku?: string;
  type: StockItemType;
  category: string;
  unit: string;
  quantityInStock: number;
  minStockMode: 'auto' | 'manual';
  manualMinStock: number;
  avgDailyUsage: number;
  leadTimeDays: number;
  safetyMarginDays: number;
  unitCost: number;
  supplierName?: string;
  supplierEmail?: string;
  supplierPhone?: string;
  suppliers?: StockItemSupplier[];
  location?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export type PurchaseOrderStatus = 'brouillon' | 'envoyee' | 'recue' | 'annulee';

export interface PurchaseOrderLine {
  id: string;
  stockItemId?: string;
  itemName: string;
  sku?: string;
  type: StockItemType;
  unit: string;
  quantity: number;
  unitCost: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierName: string;
  supplierEmail?: string;
  supplierPhone?: string;
  status: PurchaseOrderStatus;
  orderDate: string;
  expectedDate?: string;
  receivedDate?: string;
  projectId?: string;
  lines: PurchaseOrderLine[];
  taxProvince?: string;
  notes?: string;
  createdByEmail?: string;
  createdByName?: string;
  createdAt: string;
  updatedAt?: string;
}

export type EquipmentAssignmentStatus = 'affecte' | 'retourne';

export interface EquipmentAssignment {
  id: string;
  stockItemId: string;
  itemName: string;
  quantity: number;
  projectId: string;
  projectName: string;
  teamMemberEmail: string;
  teamMemberName: string;
  assignedDate: string;
  expectedReturnDate?: string;
  returnedDate?: string;
  status: EquipmentAssignmentStatus;
  conditionOnReturn?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactName?: string;
  email?: string;
  phone?: string;
  address?: string;
  website?: string;
  paymentTerms?: string;
  leadTimeDays?: number;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export type StockMovementType = 'entree' | 'sortie' | 'ajustement';

export interface StockMovement {
  id: string;
  stockItemId: string;
  itemName: string;
  sku?: string;
  unit: string;
  type: StockMovementType;
  quantity: number;
  unitCost?: number;
  supplierName?: string;
  projectId?: string;
  projectName?: string;
  reference?: string;
  date: string;
  performedByName?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export type StockSection = 'suppliers' | 'items' | 'status' | 'movements' | 'orders';

export type ViewType = 'dashboard' | 'stock' | 'stock-suppliers' | 'stock-items' | 'stock-status' | 'stock-movements' | 'stock-orders' | 'project-detail' | 'new-project' | 'new-quote' | 'edit-quote' | 'calendar' | 'task-library' | 'users' | 'settings' | 'prospecting' | 'conditions' | 'technical-docs' | 'backup-restore' | 'crm-clients' | 'crm-warm' | 'crm-cold' | 'crm-followups' | 'financial-recap' | 'user-manual';