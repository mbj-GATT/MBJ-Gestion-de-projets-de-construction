import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Project, ProjectStatus, ViewType, Task, GlobalTask, GoogleDriveConfig, AppUser, UserRole, CompanyInfo, ProspectAppointment, Address, Category, ProjectCondition, TechnicalDocument, TechnicalDocCategory, CrmContact, StockItem, PurchaseOrder, EquipmentAssignment, Supplier, StockMovement, StockSection, ProjectMedia, MediaStage } from './types';
import { Button, Card, Badge, LogoGatt, Input, AddressInputForm, formatAddress, CANADIAN_PROVINCES } from './components/UI';
import TaskModule from './components/TaskModule';
import MediaModule from './components/MediaModule';
import DocumentModule from './components/DocumentModule';
import CostModule from './components/CostModule';
import CalendarModule from './components/CalendarModule';
import TaskLibrary from './components/TaskLibrary';
import UserManagement from './components/UserManagement';
import DesktopWelcome from './components/DesktopWelcome';
import TeamModule from './components/TeamModule';
import PaymentModule from './components/PaymentModule';
import ProjectConditionsModule from './components/ProjectConditionsModule';
import ClientProjectBuilder from './components/ClientProjectBuilder';
import CompanySettings from './components/CompanySettings';
import ProspectingModule from './components/ProspectingModule';
import SignedDocumentsModule from './components/SignedDocumentsModule';
import ConditionsSettings from './components/ConditionsSettings';
import TechnicalDocsModule from './components/TechnicalDocsModule';
import ConflictResolver from './components/ConflictResolver';
import CrmModule, { CrmCategory } from './components/CrmModule';
import FinancialRecapModule from './components/FinancialRecapModule';
import StockManagementModule from './components/StockManagementModule';
import UserManualModule from './components/UserManualModule';
import { useIsMobile } from './hooks/useIsMobile';
import { MobileTopBar, MobileBottomNavAndMenu } from './components/mobile/MobileNavigation';
import MobileProjectList from './components/mobile/MobileProjectList';
import MobileProjectDetail, { MobileProjectTab } from './components/mobile/MobileProjectDetail';
import { NotificationBell, AssignmentToastBanner, AssignmentNotification } from './components/NotificationCenter';
import { PWAInstallButton, OfflineIndicator } from './components/PWAControls';
import { dbService } from './services/dbService';
import { generateNextProjectId } from './services/idService';
import { QUOTE_STATUSES, BUILDER_ONLY_STATUSES, isCancelledQuote, isQuoteRecord } from './services/statusUtils';
import { isDemoMode, DEMO_USERS_BY_ROLE, DEMO_SEED_FLAG_KEY, DEMO_DRAFT_KEY } from './services/demoMode';
import { createDemoDataset } from './services/demoData';
import DemoBanner from './components/DemoBanner';
import { 
  ArrowLeft, 
  LogIn,
  LayoutGrid, 
  CalendarDays,
  BarChartBig, 
  ChevronRight,
  ChevronDown, 
  Menu,
  FileText,
  Sparkles,
  Download, 
  Users,
  Shield,
  List,
  Layers,
  Clock,
  UploadCloud,
  RefreshCw,
  User,
  MapPin,
  Receipt,
  Mail,
  Calendar,
  Navigation,
  Settings, 
  Building2, 
  Edit3,
  Phone,
  Save,
  X,
  Archive,
  Briefcase,
  UserPlus,
  CheckCircle, 
  Copy, 
  Trash2,
  Globe,
  FileCheck,
  Book,
  History,
  FileUp,
  AlertTriangle,
  Info,
  Link as LinkIcon,
  GitMerge,
  Database,
  DownloadCloud,
  AlignLeft,
  BadgePercent,
  UserCheck,
  HardHat,
  Flame,
  Snowflake,
  Contact,
  Landmark,
  Boxes,
  BookOpen,
  Package,
  Activity,
  ArrowLeftRight,
  Truck
} from 'lucide-react';

const STORAGE_KEYS = {
  PROJECTS: 'gatt_projects_v5',
  GLOBAL_TASKS: 'gatt_global_tasks_v5',
  CATEGORIES: 'gatt_categories_v5',
  DRIVE_CONFIG: 'gatt_drive_config_v5',
  USERS: 'gatt_users_v5',
  COMPANY_INFO: 'gatt_company_info_v5', 
  PROSPECTING: 'gatt_prospecting_v5', 
  CRM_CONTACTS: 'gatt_crm_contacts_v5',
  CONDITIONS: 'gatt_conditions_v5', 
  TECH_DOCS: 'gatt_tech_docs_v5',
  TECH_DOC_CATEGORIES: 'gatt_tech_doc_cats_v5',
  STOCK_SUPPLIERS: 'gatt_stock_suppliers_v5',
  STOCK_ITEMS: 'gatt_stock_items_v5',
  STOCK_MOVEMENTS: 'gatt_stock_movements_v5',
  PURCHASE_ORDERS: 'gatt_purchase_orders_v5',
  EQUIPMENT_ASSIGNMENTS: 'gatt_equipment_assignments_v5',
  LAST_UPDATE: 'gatt_last_update_v5',
  LAST_CLOUD_SYNC_TIME: 'gatt_last_cloud_sync_time',
  CLOUD_FILE_ID: 'gatt_cloud_file_id',
  PROJECT_DRAFT: 'gatt_project_draft_v5'
};

const DEFAULT_CATEGORIES: Category[] = [
  { id: '1', fr: 'Gros Œuvre', en: 'Structural Work' },
  { id: '2', fr: 'Second Œuvre', en: 'Finishing Work' },
  { id: '3', fr: 'Finitions', en: 'Finishing' },
  { id: '4', fr: 'Électricité', en: 'Electrical' },
  { id: '5', fr: 'Plomberie', en: 'Plumbing' }
];

const FIXED_CLIENT_ID = "892713056741-ueq9o9bkonh24k2olnehjkqum8ajg09j.apps.googleusercontent.com";
const BACKUP_FILENAME = 'gatt_data_backup_v6.json';
const LEGACY_BACKUP_FILENAME = 'gatt_data_backup_v5.json';

const DEFAULT_COMPANY_INFO: CompanyInfo = {
  name: 'GATT Inc.',
  legalRepresentative: '',
  address: '868 Samuel',
  city: 'Laval',
  province: 'QC',
  postalCode: 'H7R 5V7',
  phone: '(514) 555-GATT',
  email: 'service@gattinc.ca',
  website: 'www.gattinc.ca',
  rbq: '1234-5678-90',
  tps: '78438 9769 RT000',
  tvq: '123243 4682 IC001'
};

const App: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [globalTasks, setGlobalTasks] = useState<GlobalTask[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [projectConditions, setProjectConditions] = useState<ProjectCondition[]>([]);
  const [appUsers, setAppUsers] = useState<AppUser[]>([]);
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo>(DEFAULT_COMPANY_INFO);
  const [prospectAppointments, setProspectAppointments] = useState<ProspectAppointment[]>([]); 
  const [crmContacts, setCrmContacts] = useState<CrmContact[]>([]);
  const [techDocs, setTechDocs] = useState<TechnicalDocument[]>([]);
  const [techDocCategories, setTechDocCategories] = useState<TechnicalDocCategory[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [equipmentAssignments, setEquipmentAssignments] = useState<EquipmentAssignment[]>([]);
  const suppliersRef = useRef<Supplier[]>([]);
  const stockItemsRef = useRef<StockItem[]>([]);
  const stockMovementsRef = useRef<StockMovement[]>([]);
  const purchaseOrdersRef = useRef<PurchaseOrder[]>([]);
  const equipmentAssignmentsRef = useRef<EquipmentAssignment[]>([]);
  const demoMode = useMemo(() => isDemoMode(), []);
  const [isResettingDemo, setIsResettingDemo] = useState(false);

  useEffect(() => {
    if (!demoMode) return;
    document.documentElement.classList.add('demo-mbjbs');
    document.title = 'MBJBS Business Systems — Démo Interactive';
    const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (iconLink) {
      iconLink.type = 'image/png';
      iconLink.href = '/demo-icon.png';
    }
    const appleLink = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    if (appleLink) appleLink.href = '/demo-icon.png';
    if (!document.querySelector('link[href*="Plus+Jakarta+Sans"]')) {
      const fontLink = document.createElement('link');
      fontLink.rel = 'stylesheet';
      fontLink.href = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';
      document.head.appendChild(fontLink);
    }
  }, [demoMode]);
  const [lastSyncTimeDisplay, setLastSyncTimeDisplay] = useState<string | null>(() => (isDemoMode() ? null : localStorage.getItem(STORAGE_KEYS.LAST_CLOUD_SYNC_TIME)));
  const [currentFileId, setCurrentFileId] = useState<string | null>(() => (isDemoMode() ? null : localStorage.getItem(STORAGE_KEYS.CLOUD_FILE_ID)));
  const [activeDocType, setActiveDocType] = useState<'quote' | 'contract' | 'invoice' | 'summary' | 'receipt' | null>(null);
  
  const [driveConfig, setDriveConfig] = useState<GoogleDriveConfig>(() => {
    if (isDemoMode()) {
      return {
        clientId: '',
        accessToken: null,
        fileId: null,
        isActive: true,
        userEmail: DEMO_USERS_BY_ROLE.admin.email,
      };
    }
    try {
        const saved = localStorage.getItem(STORAGE_KEYS.DRIVE_CONFIG);
        const config = saved ? JSON.parse(saved) : { clientId: FIXED_CLIENT_ID, accessToken: null, fileId: null, isActive: false, userEmail: null };
        return { ...config, clientId: FIXED_CLIENT_ID };
    } catch (e) {
        return { clientId: FIXED_CLIENT_ID, accessToken: null, fileId: null, isActive: false, userEmail: null };
    }
  });

  const isMobile = useIsMobile();
  const [currentView, setCurrentView] = useState<ViewType>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [mobileProjectInitialTab, setMobileProjectInitialTab] = useState<MobileProjectTab>('overview');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  
  const [dashboardViewMode, setDashboardViewMode] = useState<'grid' | 'list'>('grid');
  const [dashboardContentType, setDashboardContentType] = useState<'projects' | 'quotes'>('projects');
  const [creatorFilter, setCreatorFilter] = useState<string>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  
  const [isSettingsExpanded, setIsSettingsExpanded] = useState(false);
  const [isCrmExpanded, setIsCrmExpanded] = useState(false);
  const [isStockExpanded, setIsStockExpanded] = useState(false);
  const [cloudConflict, setCloudConflict] = useState<{ localData: any, cloudData: any, cloudFileId: string, cloudModifiedTime: string, mode?: 'save' | 'load' } | null>(null);
  const [selectedProspectForConversion, setSelectedProspectForConversion] = useState<ProspectAppointment | null>(null);
  const [selectedCrmContactForConversion, setSelectedCrmContactForConversion] = useState<CrmContact | null>(null);
  const [previousView, setPreviousView] = useState<ViewType>('dashboard');
  const [projectPendingDelete, setProjectPendingDelete] = useState<Project | null>(null);
  const [crmContactToOpenId, setCrmContactToOpenId] = useState<string | null>(null);
  const [seenAssignmentKeys, setSeenAssignmentKeys] = useState<Record<string, string>>({});
  const [dismissedToastKeys, setDismissedToastKeys] = useState<Record<string, boolean>>({});
  const [browserNotifPermission, setBrowserNotifPermission] = useState<'default' | 'granted' | 'denied' | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const tokenClient = useRef<any>(null);
  const snapshotInputRef = useRef<HTMLInputElement>(null);

  const isUserAuthorized = useMemo(() => {
      if (!driveConfig.isActive || !driveConfig.userEmail) return true; // Pas encore connecté
      if (appUsers.length === 0) return true; // Cas de base vide (bootstrap initial)
      const email = driveConfig.userEmail.toLowerCase().trim();
      return appUsers.some(u => u.email && u.email.toLowerCase().trim() === email);
  }, [driveConfig.isActive, driveConfig.userEmail, appUsers]);

  const getCurrentUserRole = (): UserRole => {
      const rawEmail = driveConfig.userEmail;
      if (!rawEmail) return 'worker'; // Par défaut le rôle le plus restreint
      const email = rawEmail.toLowerCase().trim();
      
      // Si la base d'utilisateurs est vide et qu'on est connecté, on considère que c'est l'admin initial (bootstrap)
      if (appUsers.length === 0 && driveConfig.isActive) return 'admin';
      
      const foundUser = appUsers.find(u => u.email && u.email.toLowerCase().trim() === email);
      return foundUser?.role || 'worker';
  };

  const currentUserRole = getCurrentUserRole();
  const canManageProjectsAndQuotes = currentUserRole === 'admin' || currentUserRole === 'vendeur';

  const currentUserName = useMemo(() => {
    if (!driveConfig.userEmail) return '';
    const email = driveConfig.userEmail.toLowerCase().trim();
    const user = appUsers.find(u => u.email.toLowerCase().trim() === email);
    return user?.name || driveConfig.userEmail;
  }, [appUsers, driveConfig.userEmail]);

  const openMap = (address: Address | string) => {
    const str = formatAddress(address);
    if (!str) return;
    const encoded = encodeURIComponent(str);
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${encoded}`, '_blank');
  };
  
  const isInitialState = useMemo(() => {
    return driveConfig.isActive && projects.length === 0 && appUsers.length === 0;
  }, [driveConfig.isActive, projects.length, appUsers.length]);

  const seedAndApplyDemoData = async () => {
    const dataset = createDemoDataset();
    setProjects(dataset.projects);
    setGlobalTasks(dataset.globalTasks);
    setCategories(dataset.categories);
    setProjectConditions(dataset.conditions);
    setAppUsers(dataset.users);
    setCompanyInfo(dataset.companyInfo);
    setProspectAppointments(dataset.prospectAppointments);
    setCrmContacts(dataset.crmContacts);
    setTechDocs(dataset.techDocs);
    setTechDocCategories(dataset.techDocCategories);
    setSuppliers(dataset.suppliers);
    suppliersRef.current = dataset.suppliers;
    setStockItems(dataset.stockItems);
    stockItemsRef.current = dataset.stockItems;
    setStockMovements(dataset.stockMovements);
    stockMovementsRef.current = dataset.stockMovements;
    setPurchaseOrders(dataset.purchaseOrders);
    purchaseOrdersRef.current = dataset.purchaseOrders;
    setEquipmentAssignments(dataset.equipmentAssignments);
    equipmentAssignmentsRef.current = dataset.equipmentAssignments;

    await Promise.all([
      dbService.saveData(STORAGE_KEYS.PROJECTS, dataset.projects),
      dbService.saveData(STORAGE_KEYS.GLOBAL_TASKS, dataset.globalTasks),
      dbService.saveData(STORAGE_KEYS.CATEGORIES, dataset.categories),
      dbService.saveData(STORAGE_KEYS.CONDITIONS, dataset.conditions),
      dbService.saveData(STORAGE_KEYS.USERS, dataset.users),
      dbService.saveData(STORAGE_KEYS.COMPANY_INFO, dataset.companyInfo),
      dbService.saveData(STORAGE_KEYS.PROSPECTING, dataset.prospectAppointments),
      dbService.saveData(STORAGE_KEYS.CRM_CONTACTS, dataset.crmContacts),
      dbService.saveData(STORAGE_KEYS.TECH_DOCS, dataset.techDocs),
      dbService.saveData(STORAGE_KEYS.TECH_DOC_CATEGORIES, dataset.techDocCategories),
      dbService.saveData(STORAGE_KEYS.STOCK_SUPPLIERS, dataset.suppliers),
      dbService.saveData(STORAGE_KEYS.STOCK_ITEMS, dataset.stockItems),
      dbService.saveData(STORAGE_KEYS.STOCK_MOVEMENTS, dataset.stockMovements),
      dbService.saveData(STORAGE_KEYS.PURCHASE_ORDERS, dataset.purchaseOrders),
      dbService.saveData(STORAGE_KEYS.EQUIPMENT_ASSIGNMENTS, dataset.equipmentAssignments),
      dbService.saveData(DEMO_SEED_FLAG_KEY, true),
    ]);
  };

  const handleResetDemo = async () => {
    if (!demoMode) return;
    setIsResettingDemo(true);
    try {
      await dbService.initDB();
      await dbService.clearAllData();
      localStorage.removeItem(DEMO_DRAFT_KEY);
      await seedAndApplyDemoData();
      setSelectedProjectId(null);
      setCurrentView('dashboard');
      setDashboardContentType('projects');
      setSearchQuery('');
      setYearFilter('all');
      setCreatorFilter('all');
    } catch (err) {
      console.error('Erreur réinitialisation démo:', err);
    } finally {
      setIsResettingDemo(false);
    }
  };

  const handleDemoRoleChange = (role: UserRole) => {
    if (!demoMode) return;
    const demoUser = DEMO_USERS_BY_ROLE[role];
    setDriveConfig((prev) => ({
      ...prev,
      isActive: true,
      accessToken: null,
      userEmail: demoUser.email,
    }));
    const adminOnlyViews: ViewType[] = [
      'stock',
      'stock-suppliers',
      'stock-items',
      'stock-status',
      'stock-movements',
      'stock-orders',
      'financial-recap',
      'task-library',
      'users',
      'conditions',
      'settings',
      'backup-restore',
    ];
    const salesViews: ViewType[] = [
      'prospecting',
      'crm-clients',
      'crm-warm',
      'crm-cold',
      'crm-followups',
      'new-project',
      'new-quote',
      'edit-quote',
    ];
    if (role !== 'admin' && adminOnlyViews.includes(currentView)) {
      setCurrentView('dashboard');
      setSelectedProjectId(null);
    } else if (role !== 'admin' && role !== 'vendeur' && salesViews.includes(currentView)) {
      setCurrentView('dashboard');
      setSelectedProjectId(null);
    }
  };

  useEffect(() => {
    const loadInitialData = async () => {
      try {
          await dbService.initDB();

          if (demoMode) {
              const isSeeded = await dbService.getData<boolean>(DEMO_SEED_FLAG_KEY);
              if (!isSeeded) {
                  await seedAndApplyDemoData();
                  setIsDataLoaded(true);
                  return;
              }
          }
          
          async function fetchFromDB<T>(key: string, storageKey: string): Promise<T | null> {
              try {
                  const fromDB = await dbService.getData<T>(key);
                  if (fromDB) return fromDB;
                  if (!demoMode) {
                      const fromLS = localStorage.getItem(storageKey);
                      if (fromLS) {
                          const parsed = JSON.parse(fromLS);
                          await dbService.saveData(key, parsed);
                          return parsed;
                      }
                  }
              } catch (err) {}
              return null;
          }

          const [p, gt, cats, conds, usrs, cInfo, prosp, crm, td, tdc, sups, stk, movs, pos, eqAssign] = await Promise.all([
              fetchFromDB<Project[]>(STORAGE_KEYS.PROJECTS, STORAGE_KEYS.PROJECTS),
              fetchFromDB<GlobalTask[]>(STORAGE_KEYS.GLOBAL_TASKS, STORAGE_KEYS.GLOBAL_TASKS),
              fetchFromDB<Category[]>(STORAGE_KEYS.CATEGORIES, STORAGE_KEYS.CATEGORIES),
              fetchFromDB<ProjectCondition[]>(STORAGE_KEYS.CONDITIONS, STORAGE_KEYS.CONDITIONS),
              fetchFromDB<AppUser[]>(STORAGE_KEYS.USERS, STORAGE_KEYS.USERS),
              fetchFromDB<CompanyInfo>(STORAGE_KEYS.COMPANY_INFO, STORAGE_KEYS.COMPANY_INFO),
              fetchFromDB<ProspectAppointment[]>(STORAGE_KEYS.PROSPECTING, STORAGE_KEYS.PROSPECTING),
              fetchFromDB<CrmContact[]>(STORAGE_KEYS.CRM_CONTACTS, STORAGE_KEYS.CRM_CONTACTS),
              fetchFromDB<TechnicalDocument[]>(STORAGE_KEYS.TECH_DOCS, STORAGE_KEYS.TECH_DOCS),
              fetchFromDB<TechnicalDocCategory[]>(STORAGE_KEYS.TECH_DOC_CATEGORIES, STORAGE_KEYS.TECH_DOC_CATEGORIES),
              fetchFromDB<Supplier[]>(STORAGE_KEYS.STOCK_SUPPLIERS, STORAGE_KEYS.STOCK_SUPPLIERS),
              fetchFromDB<StockItem[]>(STORAGE_KEYS.STOCK_ITEMS, STORAGE_KEYS.STOCK_ITEMS),
              fetchFromDB<StockMovement[]>(STORAGE_KEYS.STOCK_MOVEMENTS, STORAGE_KEYS.STOCK_MOVEMENTS),
              fetchFromDB<PurchaseOrder[]>(STORAGE_KEYS.PURCHASE_ORDERS, STORAGE_KEYS.PURCHASE_ORDERS),
              fetchFromDB<EquipmentAssignment[]>(STORAGE_KEYS.EQUIPMENT_ASSIGNMENTS, STORAGE_KEYS.EQUIPMENT_ASSIGNMENTS)
          ]);

          if (p) setProjects(p);
          if (gt) setGlobalTasks(gt);
          setCategories(cats || DEFAULT_CATEGORIES);
          if (conds) setProjectConditions(conds);
          if (usrs) setAppUsers(usrs);
          setCompanyInfo(cInfo || DEFAULT_COMPANY_INFO);
          if (prosp) setProspectAppointments(prosp);
          if (crm) setCrmContacts(crm);
          if (td) setTechDocs(td);
          if (tdc) setTechDocCategories(tdc);
          if (sups) { setSuppliers(sups); suppliersRef.current = sups; }
          if (stk) { setStockItems(stk); stockItemsRef.current = stk; }
          if (movs) { setStockMovements(movs); stockMovementsRef.current = movs; }
          if (pos) { setPurchaseOrders(pos); purchaseOrdersRef.current = pos; }
          if (eqAssign) { setEquipmentAssignments(eqAssign); equipmentAssignmentsRef.current = eqAssign; }
          
          setIsDataLoaded(true);
      } catch (err) {
          setInitError("Erreur d'initialisation.");
      }
    };
    loadInitialData();
  }, [demoMode]);

  useEffect(() => {
    if (demoMode) return;
    const script = document.createElement('script');
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    document.body.appendChild(script);

    script.onload = () => {
      if (!(window as any).google) return;
      tokenClient.current = (window as any).google.accounts.oauth2.initTokenClient({
        client_id: FIXED_CLIENT_ID,
        scope: 'https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/userinfo.email',
        callback: (response: any) => {
          if (response.access_token) {
            fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
              headers: { Authorization: `Bearer ${response.access_token}` }
            }).then(res => res.json()).then(data => {
              setDriveConfig(prev => {
                const finalConfig = { ...prev, accessToken: response.access_token, isActive: true, userEmail: data.email || prev.userEmail };
                localStorage.setItem(STORAGE_KEYS.DRIVE_CONFIG, JSON.stringify(finalConfig));
                return finalConfig;
              });
            }).catch(() => {
              setDriveConfig(prev => {
                const finalConfig = { ...prev, accessToken: response.access_token, isActive: true };
                localStorage.setItem(STORAGE_KEYS.DRIVE_CONFIG, JSON.stringify(finalConfig));
                return finalConfig;
              });
            });
          }
        },
      });
    };
  }, []);

  const saveLocally = async (
    p: Project[],
    gt: GlobalTask[],
    cats: Category[],
    usrs: AppUser[],
    cInfo: CompanyInfo,
    prosp: ProspectAppointment[],
    conds: ProjectCondition[],
    tDocs: TechnicalDocument[],
    tCats: TechnicalDocCategory[],
    crm: CrmContact[] = crmContacts,
    stk: StockItem[] = stockItemsRef.current,
    pos: PurchaseOrder[] = purchaseOrdersRef.current,
    eqAssign: EquipmentAssignment[] = equipmentAssignmentsRef.current,
    sups: Supplier[] = suppliersRef.current,
    movs: StockMovement[] = stockMovementsRef.current
  ) => {
    await Promise.all([
      dbService.saveData(STORAGE_KEYS.PROJECTS, p),
      dbService.saveData(STORAGE_KEYS.GLOBAL_TASKS, gt),
      dbService.saveData(STORAGE_KEYS.CATEGORIES, cats),
      dbService.saveData(STORAGE_KEYS.USERS, usrs),
      dbService.saveData(STORAGE_KEYS.COMPANY_INFO, cInfo),
      dbService.saveData(STORAGE_KEYS.PROSPECTING, prosp),
      dbService.saveData(STORAGE_KEYS.CONDITIONS, conds),
      dbService.saveData(STORAGE_KEYS.TECH_DOCS, tDocs),
      dbService.saveData(STORAGE_KEYS.TECH_DOC_CATEGORIES, tCats),
      dbService.saveData(STORAGE_KEYS.CRM_CONTACTS, crm),
      dbService.saveData(STORAGE_KEYS.STOCK_SUPPLIERS, sups),
      dbService.saveData(STORAGE_KEYS.STOCK_ITEMS, stk),
      dbService.saveData(STORAGE_KEYS.STOCK_MOVEMENTS, movs),
      dbService.saveData(STORAGE_KEYS.PURCHASE_ORDERS, pos),
      dbService.saveData(STORAGE_KEYS.EQUIPMENT_ASSIGNMENTS, eqAssign)
    ]);
  };

  const updateProject = (id: string, updates: Partial<Project>) => {
    if (!canManageProjectsAndQuotes) return;
    const next = projects.map(p => {
      if (p.id !== id) return p;
      const merged: Project = { ...p, ...updates, updatedAt: new Date().toISOString() };
      if (updates.status !== undefined) {
        if (updates.status === ProjectStatus.CANCELLED) {
          if (updates.cancelledFrom) {
            merged.cancelledFrom = updates.cancelledFrom;
          } else if (p.status === ProjectStatus.CANCELLED) {
            merged.cancelledFrom = p.cancelledFrom ?? (isCancelledQuote(p) ? 'quote' : 'project');
          } else {
            merged.cancelledFrom = QUOTE_STATUSES.includes(p.status) ? 'quote' : 'project';
          }
        } else {
          merged.cancelledFrom = undefined;
        }
      }
      return merged;
    });
    setProjects(next);
    saveLocally(next, globalTasks, categories, appUsers, companyInfo, prospectAppointments, projectConditions, techDocs, techDocCategories);
  };

  const updateProjectMedia = (id: string, nextMedia: ProjectMedia[]) => {
    if (canManageProjectsAndQuotes) {
      updateProject(id, { media: nextMedia });
      return;
    }
    if (currentUserRole !== 'team_leader') return;
    const rawEmail = driveConfig.userEmail;
    if (!rawEmail) return;
    const email = rawEmail.toLowerCase().trim();
    const targetProject = projects.find(p => p.id === id);
    if (!targetProject || isQuoteRecord(targetProject)) return;
    const isAssigned = Boolean(targetProject.teamMembers?.some(m => {
      const mEmail = typeof m === 'string' ? m : m.userEmail;
      return mEmail.toLowerCase().trim() === email;
    }));
    if (!isAssigned) return;

    const existingMedia = targetProject.media || [];
    const existingIds = new Set(existingMedia.map(m => m.id));
    const allowedAdditions = nextMedia.filter(
      m => !existingIds.has(m.id) && (m.stage === MediaStage.DURING || m.stage === MediaStage.AFTER)
    );
    if (allowedAdditions.length === 0) return;

    const mergedMedia = [...existingMedia, ...allowedAdditions];
    const next = projects.map(p =>
      p.id === id ? { ...p, media: mergedMedia, updatedAt: new Date().toISOString() } : p
    );
    setProjects(next);
    saveLocally(next, globalTasks, categories, appUsers, companyInfo, prospectAppointments, projectConditions, techDocs, techDocCategories);
  };
  
  const executeDeleteProject = (id: string) => {
    if (currentUserRole !== 'admin') return;
    const next = projects.filter(p => p.id !== id);
    setProjects(next);
    saveLocally(next, globalTasks, categories, appUsers, companyInfo, prospectAppointments, projectConditions, techDocs, techDocCategories);
    if (selectedProjectId === id) {
      setSelectedProjectId(null);
      if (currentView === 'project-detail' || currentView === 'edit-quote') {
        setCurrentView(previousView);
      }
    }
  };

  const deleteProject = (id: string) => {
    if (currentUserRole !== 'admin') return;
    const target = projects.find(p => p.id === id);
    if (target) setProjectPendingDelete(target);
  };

  const duplicateProject = (id: string) => {
    if (!canManageProjectsAndQuotes) return;
    const source = projects.find(p => p.id === id);
    if (!source) return;

    const now = new Date().toISOString();
    const newId = generateNextProjectId(projects);
    const clonedAddress =
      typeof source.address === 'object' && source.address !== null
        ? { ...source.address }
        : source.address;
    const clonedBillingAddress =
      typeof source.billingAddress === 'object' && source.billingAddress !== null
        ? { ...source.billingAddress }
        : source.billingAddress;

    const clonedTasks = (source.tasks || []).map((t, index) => ({
      ...t,
      id: `${Date.now()}-${index}`,
      materials: Array.isArray(t.materials) ? [...t.materials] : []
    }));

    const duplicated: Project = {
      ...source,
      id: newId,
      name: `${source.name} (Copie)`,
      status: isQuoteRecord(source)
        ? (source.status === ProjectStatus.DRAFT ? ProjectStatus.DRAFT : ProjectStatus.QUOTE)
        : source.status,
      cancelledFrom: undefined,
      address: clonedAddress,
      billingAddress: clonedBillingAddress,
      tasks: clonedTasks,
      media: [],
      documents: [],
      expenses: [],
      payments: [],
      conditions: Array.isArray(source.conditions) ? [...source.conditions] : undefined,
      teamMembers: [],
      createdAt: now,
      updatedAt: now,
      createdByEmail: driveConfig.userEmail || source.createdByEmail,
      createdByName: currentUserName || source.createdByName
    };

    const next = [duplicated, ...projects];
    setProjects(next);
    saveLocally(next, globalTasks, categories, appUsers, companyInfo, prospectAppointments, projectConditions, techDocs, techDocCategories);
  };

  const handleProjectUpsert = (p: Project, crmOverride?: CrmContact[]) => {
    if (!canManageProjectsAndQuotes) return;
    const exists = projects.find(item => item.id === p.id);
    let resolvedCancelledFrom = p.cancelledFrom;
    if (p.status === ProjectStatus.CANCELLED) {
      if (!resolvedCancelledFrom) {
        if (exists) {
          resolvedCancelledFrom = exists.status === ProjectStatus.CANCELLED
            ? (exists.cancelledFrom ?? (isCancelledQuote(exists) ? 'quote' : 'project'))
            : (QUOTE_STATUSES.includes(exists.status) ? 'quote' : 'project');
        } else {
          resolvedCancelledFrom = isCancelledQuote(p) ? 'quote' : 'project';
        }
      }
    } else {
      resolvedCancelledFrom = undefined;
    }
    const pWithTime: Project = { ...p, cancelledFrom: resolvedCancelledFrom, updatedAt: new Date().toISOString() };
    let next: Project[];
    if (exists) next = projects.map(item => item.id === p.id ? pWithTime : item);
    else next = [pWithTime, ...projects];
    setProjects(next);
    saveLocally(next, globalTasks, categories, appUsers, companyInfo, prospectAppointments, projectConditions, techDocs, techDocCategories, crmOverride ?? crmContacts);
    if (isQuoteRecord(pWithTime)) { setCurrentView('dashboard'); setDashboardContentType('quotes'); }
    else { setSelectedProjectId(p.id); setCurrentView('project-detail'); }
  };

  const openProject = (p: Project, initialTab: MobileProjectTab = 'overview') => {
      if (!canManageProjectsAndQuotes && (BUILDER_ONLY_STATUSES.includes(p.status) || isCancelledQuote(p))) {
        return;
      }
      if (
        currentView !== 'project-detail' &&
        currentView !== 'edit-quote' &&
        currentView !== 'new-project' &&
        currentView !== 'new-quote'
      ) {
        setPreviousView(currentView);
      }
      setMobileProjectInitialTab(initialTab);
      setSelectedProjectId(p.id);
      if (BUILDER_ONLY_STATUSES.includes(p.status) || isCancelledQuote(p)) setCurrentView('edit-quote');
      else setCurrentView('project-detail');
  };

  const prepareFullData = async () => {
    const projectsWithMediaData = await Promise.all(projects.map(async (p) => {
        const mediaPromises = (p.media || []).map(async (m) => {
            if (m.url.startsWith('indexeddb:')) {
                const id = m.url.split(':')[1];
                try { const b64 = await dbService.getMedia(id); return { ...m, base64Data: b64 }; } catch (e) { return m; }
            }
            return m;
        });
        const hydratedMedia = await Promise.all(mediaPromises);
        const docPromises = (p.documents || []).map(async (d) => {
             if (d.url.startsWith('indexeddb:')) {
                const id = d.url.split(':')[1];
                try { const b64 = await dbService.getMedia(id); return { ...d, base64Data: b64 }; } catch (e) { return d; }
            }
            return d;
        });
        const hydratedDocuments = await Promise.all(docPromises);
        return { ...p, media: hydratedMedia, documents: hydratedDocuments };
    }));
    const techDocsWithData = await Promise.all(techDocs.map(async (d) => {
        if (d.url.startsWith('indexeddb:')) {
            const id = d.url.split(':')[1];
            try { const b64 = await dbService.getMedia(id); return { ...d, base64Data: b64 }; } catch (e) { return d; }
        }
        return d;
    }));
    return { projects: projectsWithMediaData, globalTasks, categories, projectConditions, appUsers, companyInfo, prospectAppointments, crmContacts, suppliers, stockItems, stockMovements, purchaseOrders, equipmentAssignments, techDocs: techDocsWithData, techDocCategories, version: '6.4.0', lastUpdated: new Date().toISOString() };
  };

  const stripCloudMediaBase64 = async (data: any) => {
    await dbService.initDB();
    const cleanedProjects = [];
    for (const p of (data.projects || [])) {
        const cleanedMedia = [];
        if (p.media) {
            for (const m of p.media) {
                const { base64Data, ...restMedia } = m;
                if (base64Data) {
                    const id = m.url.startsWith('indexeddb:') ? m.url.split(':')[1] : m.id;
                    try { await dbService.saveMedia(id, base64Data); } catch (err) {}
                }
                cleanedMedia.push(restMedia);
            }
        }
        const cleanedDocuments = [];
        if (p.documents) {
            for (const d of p.documents) {
                const { base64Data, ...restDoc } = d;
                if (base64Data) {
                    const id = d.url.startsWith('indexeddb:') ? d.url.split(':')[1] : d.id;
                    try { await dbService.saveMedia(id, base64Data); } catch (err) {}
                }
                cleanedDocuments.push(restDoc);
            }
        }
        cleanedProjects.push({ ...p, media: cleanedMedia, documents: cleanedDocuments });
    }
    const cleanedTechDocs = [];
    for (const d of (data.techDocs || [])) {
        const { base64Data, ...restTechDoc } = d;
        if (base64Data) {
            const id = d.url.startsWith('indexeddb:') ? d.url.split(':')[1] : d.id;
            try { await dbService.saveMedia(id, base64Data); } catch (err) {}
        }
        cleanedTechDocs.push(restTechDoc);
    }
    return {
        ...data,
        projects: cleanedProjects,
        techDocs: cleanedTechDocs
    };
  };

  const handleRestoreFromData = async (data: any, cloudModifiedTime?: string, fileId?: string, isInternal = false) => {
    await dbService.initDB();
    if (data && data.projects) {
        const cleaned = await stripCloudMediaBase64(data);
        const nextUsers = cleaned.appUsers || [];
        await saveLocally(
            cleaned.projects,
            cleaned.globalTasks || [],
            cleaned.categories || DEFAULT_CATEGORIES,
            nextUsers,
            cleaned.companyInfo || DEFAULT_COMPANY_INFO,
            cleaned.prospectAppointments || [],
            cleaned.projectConditions || [],
            cleaned.techDocs,
            cleaned.techDocCategories || [],
            cleaned.crmContacts || [],
            cleaned.stockItems || [],
            cleaned.purchaseOrders || [],
            cleaned.equipmentAssignments || [],
            cleaned.suppliers || [],
            cleaned.stockMovements || []
        );
        if (cloudModifiedTime) { localStorage.setItem(STORAGE_KEYS.LAST_CLOUD_SYNC_TIME, cloudModifiedTime); setLastSyncTimeDisplay(cloudModifiedTime); }
        if (fileId) { localStorage.setItem(STORAGE_KEYS.CLOUD_FILE_ID, fileId); setCurrentFileId(fileId); }
        if (!isInternal) { alert("Restauration terminée."); window.location.reload(); }
    } else throw new Error("Format invalide.");
  };

  const handleExpiredGoogleSession = () => {
    setDriveConfig(prev => {
      const updated = { ...prev, accessToken: null, isActive: false };
      localStorage.setItem(STORAGE_KEYS.DRIVE_CONFIG, JSON.stringify(updated));
      return updated;
    });
    alert("Votre session Google Drive a expiré. Veuillez cliquer sur « LOGIN GOOGLE » pour vous reconnecter.");
  };

  const findCloudBackupFile = async (token: string, filename: string) => {
    const cb = Date.now();
    const query = `name='${filename}' and trashed=false`;
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&orderBy=modifiedTime desc&fields=files(id,modifiedTime,owners,shared,ownedByMe,capabilities(canEdit))&supportsAllDrives=true&includeItemsFromAllDrives=true&cb=${cb}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (res.status === 401) throw new Error('AUTH_EXPIRED');
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Erreur Google Drive (${res.status}): ${errText}`);
    }
    const data = await res.json();
    const files = data.files || [];
    if (files.length === 0) return null;

    // Pour un utilisateur non-admin, privilégier le fichier partagé par l'administrateur plutôt qu'une copie personnelle isolée
    if (currentUserRole !== 'admin') {
      const sharedCompanyFile = files.find((f: any) => f.ownedByMe === false) || files.find((f: any) => f.shared);
      if (sharedCompanyFile) return sharedCompanyFile;
    }

    if (currentFileId) {
      const matched = files.find((f: any) => f.id === currentFileId);
      if (matched) return matched;
    }
    return files[0] || null;
  };

  const handleSaveToCloud = async (forceOverwrite = false, overrideData?: any) => {
    if (demoMode) return;
    if (!driveConfig.accessToken) {
      alert("Veuillez vous connecter avec Google avant de sauvegarder.");
      return;
    }
    if (!isUserAuthorized) {
      alert("Accès non autorisé : vous ne pouvez pas modifier les données cloud.");
      return;
    }
    setIsSyncing(true);
    try {
        const cb = Date.now();
        const existingFile = await findCloudBackupFile(driveConfig.accessToken, BACKUP_FILENAME);
        if (existingFile && existingFile.capabilities?.canEdit === false) {
            const ownerEmail = existingFile.owners?.[0]?.emailAddress || "l'administrateur";
            alert(`Vous n'avez qu'un accès en LECTURE SEULE sur le fichier Cloud (${ownerEmail}). Demandez à l'administrateur de vous attribuer le droit « Éditeur » sur Google Drive pour pouvoir sauvegarder.`);
            setIsSyncing(false);
            return;
        }
        if (!existingFile && currentUserRole !== 'admin' && !forceOverwrite) {
            const proceed = window.confirm(
              `Aucun fichier d'entreprise partagé (${BACKUP_FILENAME}) n'a été trouvé dans votre Google Drive.\n\nSi vous continuez, un fichier personnel isolé sera créé sur VOTRE Drive et l'administrateur ne verra pas vos projets.\n\nVoulez-vous quand même sauvegarder sur votre Drive personnel ?`
            );
            if (!proceed) {
              setIsSyncing(false);
              return;
            }
        }
        if (existingFile && !forceOverwrite) {
            const lastSync = localStorage.getItem(STORAGE_KEYS.LAST_CLOUD_SYNC_TIME);
            const cloudModifiedTime = existingFile.modifiedTime;
            if (lastSync && new Date(cloudModifiedTime).getTime() > new Date(lastSync).getTime() + 1000) {
                const cloudRes = await fetch(`https://www.googleapis.com/drive/v3/files/${existingFile.id}?alt=media&supportsAllDrives=true&cb=${cb}`, { 
                    headers: { Authorization: `Bearer ${driveConfig.accessToken}` } 
                });
                if (cloudRes.status === 401) throw new Error('AUTH_EXPIRED');
                if (!cloudRes.ok) throw new Error(`Impossible de lire le fichier cloud (${cloudRes.status}).`);
                const cloudData = await cloudRes.json();
                const localData = await prepareFullData();
                setCloudConflict({ localData, cloudData, cloudFileId: existingFile.id, cloudModifiedTime: existingFile.modifiedTime });
                setIsSyncing(false);
                return;
            }
        }
        const dataToSave = overrideData || await prepareFullData();
        const metadata = { name: BACKUP_FILENAME, mimeType: 'application/json' };
        const boundary = '-------314159265358979323846';
        const delimiter = "\r\n--" + boundary + "\r\n";
        const close_delim = "\r\n--" + boundary + "--";
        const multipartRequestBody = delimiter + 'Content-Type: application/json\r\n\r\n' + JSON.stringify(metadata) + delimiter + 'Content-Type: application/json\r\n\r\n' + JSON.stringify(dataToSave) + close_delim;
        let url = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true';
        let method = 'POST';
        if (existingFile) { url = `https://www.googleapis.com/upload/drive/v3/files/${existingFile.id}?uploadType=multipart&supportsAllDrives=true`; method = 'PATCH'; }
        const res = await fetch(url, { method, headers: { Authorization: `Bearer ${driveConfig.accessToken}`, 'Content-Type': `multipart/related; boundary=${boundary}` }, body: multipartRequestBody });
        if (res.status === 401) throw new Error('AUTH_EXPIRED');
        if (res.ok) {
            const finalRes = await res.json();
            const fid = finalRes.id || existingFile?.id;
            const verifyRes = await fetch(`https://www.googleapis.com/drive/v3/files/${fid}?fields=modifiedTime&supportsAllDrives=true&cb=${Date.now()}`, { headers: { Authorization: `Bearer ${driveConfig.accessToken}` } });
            if (verifyRes.ok) {
                const verifyData = await verifyRes.json();
                localStorage.setItem(STORAGE_KEYS.LAST_CLOUD_SYNC_TIME, verifyData.modifiedTime);
                setLastSyncTimeDisplay(verifyData.modifiedTime);
            }
            localStorage.setItem(STORAGE_KEYS.CLOUD_FILE_ID, fid);
            setCurrentFileId(fid);
            if (!forceOverwrite) alert("Sauvegarde cloud terminée.");
            setCloudConflict(null);
        } else {
            const errText = await res.text();
            throw new Error(`Erreur Google Drive (${res.status}): ${errText}`);
        }
    } catch (e: any) {
        if (e?.message === 'AUTH_EXPIRED') handleExpiredGoogleSession();
        else alert(`Erreur sauvegarde : ${e?.message || 'Vérifiez votre connexion.'}`);
    } finally { setIsSyncing(false); }
  };

  const handleDownloadBackup = async () => {
      setIsSyncing(true);
      try {
          const data = await prepareFullData();
          const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${demoMode ? 'MBJBS_Demo_Backup' : 'GATT_Backup'}_${new Date().toISOString().split('T')[0]}.json`;
          a.click();
          URL.revokeObjectURL(url);
      } catch (err) {
          alert("Erreur lors de l'export.");
      } finally {
          setIsSyncing(false);
      }
  };

  const handleResolveConflict = async (resolvedData: any) => {
      setIsSyncing(true);
      try {
          if (cloudConflict?.mode === 'load') {
              await handleRestoreFromData(resolvedData, cloudConflict?.cloudModifiedTime, cloudConflict?.cloudFileId, true);
              setCloudConflict(null);
              alert("Load Cloud terminé : les nouvelles données ont été chargées et vos données locales ont été conservées.");
              window.location.reload();
          } else {
              await handleRestoreFromData(resolvedData, cloudConflict?.cloudModifiedTime, cloudConflict?.cloudFileId, true);
              await handleSaveToCloud(true, resolvedData);
              setCloudConflict(null);
              window.location.reload();
          }
      } catch (err) { alert("Erreur lors de la résolution."); } finally { setIsSyncing(false); }
  };

  const handleLoadFromCloud = async () => {
    if (demoMode) return;
    if (!driveConfig.accessToken) {
      alert("Veuillez vous connecter avec Google avant de charger les données.");
      return;
    }
    if (!isUserAuthorized) {
      alert("Accès non autorisé : votre compte n'est pas autorisé à charger ces données.");
      return;
    }
    setIsSyncing(true);
    try {
        const cb = Date.now();
        let existingFile = await findCloudBackupFile(driveConfig.accessToken, BACKUP_FILENAME);
        if (!existingFile) existingFile = await findCloudBackupFile(driveConfig.accessToken, LEGACY_BACKUP_FILENAME);
        if (!existingFile) { alert(`Aucun fichier cloud trouvé (${BACKUP_FILENAME}).`); setIsSyncing(false); return; }
        const fileRes = await fetch(`https://www.googleapis.com/drive/v3/files/${existingFile.id}?alt=media&supportsAllDrives=true&cb=${cb}`, { headers: { Authorization: `Bearer ${driveConfig.accessToken}` } });
        if (fileRes.status === 401) throw new Error('AUTH_EXPIRED');
        if (!fileRes.ok) throw new Error(`Impossible de télécharger le fichier (${fileRes.status}).`);
        const data = await fileRes.json();
        if (!data || !data.projects) throw new Error("Format invalide.");

        const isEmptyLocal = projects.length === 0 && appUsers.length === 0 && prospectAppointments.length === 0 && globalTasks.length === 0 && crmContacts.length === 0 && stockItems.length === 0 && suppliers.length === 0;
        if (isEmptyLocal) {
            await handleRestoreFromData(data, existingFile.modifiedTime, existingFile.id);
            return;
        }

        const cleanCloud = await stripCloudMediaBase64(data);
        const lastSyncStr = localStorage.getItem(STORAGE_KEYS.LAST_CLOUD_SYNC_TIME);
        const lastSyncMs = lastSyncStr ? new Date(lastSyncStr).getTime() : 0;

        let hasRealConflicts = false;
        let addedProjects = 0;
        let updatedProjects = 0;

        const mergeById = <T extends { id: string; updatedAt?: string; createdAt?: string }>(
          localArr: T[],
          cloudArr: T[],
          onAdd?: () => void,
          onUpdate?: () => void
        ): T[] => {
          const cloudMap = new Map(cloudArr.map(item => [item.id, item]));
          const localMap = new Map(localArr.map(item => [item.id, item]));
          const result: T[] = [];

          for (const localItem of localArr) {
            const cloudItem = cloudMap.get(localItem.id);
            if (!cloudItem) {
              result.push(localItem);
            } else if (JSON.stringify(localItem) === JSON.stringify(cloudItem)) {
              result.push(localItem);
            } else {
              const lTime = new Date(localItem.updatedAt || localItem.createdAt || 0).getTime();
              const cTime = new Date(cloudItem.updatedAt || cloudItem.createdAt || 0).getTime();
              if (lastSyncMs > 0 && lTime <= lastSyncMs && cTime > lastSyncMs) {
                result.push(cloudItem);
                onUpdate?.();
              } else if (lastSyncMs > 0 && lTime > lastSyncMs && cTime <= lastSyncMs) {
                result.push(localItem);
              } else {
                hasRealConflicts = true;
                result.push(localItem);
              }
            }
          }

          for (const cloudItem of cloudArr) {
            if (!localMap.has(cloudItem.id)) {
              result.push(cloudItem);
              onAdd?.();
            }
          }

          return result;
        };

        const unionById = <T extends { id: string }>(localArr: T[], cloudArr: T[]): T[] => {
          const map = new Map<string, T>();
          localArr.forEach(item => map.set(item.id, item));
          cloudArr.forEach(item => {
            if (!map.has(item.id)) map.set(item.id, item);
          });
          return Array.from(map.values());
        };

        const mergedProjects = mergeById<Project>(
          projects,
          cleanCloud.projects || [],
          () => { addedProjects++; },
          () => { updatedProjects++; }
        );
        const mergedAppointments = mergeById<ProspectAppointment>(
          prospectAppointments,
          cleanCloud.prospectAppointments || []
        );
        const mergedCrmContacts = mergeById<CrmContact>(
          crmContacts,
          cleanCloud.crmContacts || []
        );
        const mergedGlobalTasks = mergeById<GlobalTask>(
          globalTasks,
          cleanCloud.globalTasks || []
        );
        const mergedCategories = unionById<Category>(categories, cleanCloud.categories || []);
        const mergedConditions = unionById<ProjectCondition>(projectConditions, cleanCloud.projectConditions || []);
        const mergedTechDocs = unionById<TechnicalDocument>(techDocs, cleanCloud.techDocs || []);
        const mergedTechDocCategories = unionById<TechnicalDocCategory>(techDocCategories, cleanCloud.techDocCategories || []);
        const mergedSuppliers = mergeById<Supplier>(suppliers, cleanCloud.suppliers || []);
        const mergedStockItems = mergeById<StockItem>(stockItems, cleanCloud.stockItems || []);
        const mergedStockMovements = mergeById<StockMovement>(stockMovements, cleanCloud.stockMovements || []);
        const mergedPurchaseOrders = mergeById<PurchaseOrder>(purchaseOrders, cleanCloud.purchaseOrders || []);
        const mergedEquipmentAssignments = mergeById<EquipmentAssignment>(equipmentAssignments, cleanCloud.equipmentAssignments || []);

        let mergedUsers: AppUser[];
        if (currentUserRole !== 'admin' || appUsers.length === 0) {
          mergedUsers = (cleanCloud.appUsers && cleanCloud.appUsers.length > 0) ? cleanCloud.appUsers : appUsers;
        } else {
          const userMap = new Map<string, AppUser>();
          appUsers.forEach(u => {
            if (u.email) userMap.set(u.email.toLowerCase().trim(), u);
          });
          (cleanCloud.appUsers || []).forEach((u: AppUser) => {
            if (u.email) {
              const key = u.email.toLowerCase().trim();
              if (!userMap.has(key)) userMap.set(key, u);
            }
          });
          mergedUsers = Array.from(userMap.values());
        }

        const mergedSnapshot = {
          projects: mergedProjects,
          globalTasks: mergedGlobalTasks,
          categories: mergedCategories,
          projectConditions: mergedConditions,
          appUsers: mergedUsers,
          companyInfo,
          prospectAppointments: mergedAppointments,
          crmContacts: mergedCrmContacts,
          suppliers: mergedSuppliers,
          stockItems: mergedStockItems,
          stockMovements: mergedStockMovements,
          purchaseOrders: mergedPurchaseOrders,
          equipmentAssignments: mergedEquipmentAssignments,
          techDocs: mergedTechDocs,
          techDocCategories: mergedTechDocCategories,
          version: '6.4.0',
          lastUpdated: new Date().toISOString()
        };

        if (hasRealConflicts) {
          setCloudConflict({
            localData: mergedSnapshot,
            cloudData: cleanCloud,
            cloudFileId: existingFile.id,
            cloudModifiedTime: existingFile.modifiedTime,
            mode: 'load'
          });
          setIsSyncing(false);
          return;
        }

        await saveLocally(
          mergedProjects,
          mergedGlobalTasks,
          mergedCategories,
          mergedUsers,
          companyInfo,
          mergedAppointments,
          mergedConditions,
          mergedTechDocs,
          mergedTechDocCategories,
          mergedCrmContacts,
          mergedStockItems,
          mergedPurchaseOrders,
          mergedEquipmentAssignments,
          mergedSuppliers,
          mergedStockMovements
        );
        if (existingFile.modifiedTime) {
          localStorage.setItem(STORAGE_KEYS.LAST_CLOUD_SYNC_TIME, existingFile.modifiedTime);
          setLastSyncTimeDisplay(existingFile.modifiedTime);
        }
        if (existingFile.id) {
          localStorage.setItem(STORAGE_KEYS.CLOUD_FILE_ID, existingFile.id);
          setCurrentFileId(existingFile.id);
        }
        alert(`Load Cloud terminé : ${addedProjects} nouveau(x) projet(s) téléchargé(s), ${updatedProjects} mis à jour. Vos données locales ont été conservées.`);
        window.location.reload();
    } catch (e: any) {
        if (e?.message === 'AUTH_EXPIRED') handleExpiredGoogleSession();
        else alert(`Erreur chargement : ${e?.message || 'Vérifiez votre connexion.'}`);
    } finally { setIsSyncing(false); }
  };

  const normalizeCrmText = (value?: string) =>
    (value || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const doesProjectMatchContact = (p: Project, c: CrmContact) => {
    const cEmail = (c.email || '').trim().toLowerCase();
    const cName = normalizeCrmText(c.name);
    const pEmail = (p.clientEmail || '').trim().toLowerCase();
    const pName = normalizeCrmText(p.clientName);
    const emailMatch = cEmail !== '' && pEmail !== '' && cEmail === pEmail;
    const nameMatch = cName !== '' && pName !== '' && cName === pName;
    return emailMatch || nameMatch;
  };

  const accessibleProjects = useMemo(() => {
    const rawEmail = driveConfig.userEmail;
    if (currentUserRole === 'admin') return projects;
    if (!rawEmail) return [];
    const email = rawEmail.toLowerCase().trim();
    return projects.filter(p => {
        const isCreator = Boolean(p.createdByEmail && p.createdByEmail.toLowerCase().trim() === email);
        const isTeamMember = Boolean(p.teamMembers && p.teamMembers.some(m => {
            const mEmail = typeof m === 'string' ? m : m.userEmail;
            return mEmail.toLowerCase().trim() === email;
        }));
        if (currentUserRole === 'vendeur') {
          const matchingAssignedContacts = crmContacts.filter(
            c => c.assignedToEmail && c.assignedToEmail.trim() !== '' && doesProjectMatchContact(p, c)
          );
          if (matchingAssignedContacts.length > 0) {
            const isAssignedClient = matchingAssignedContacts.some(
              c => c.assignedToEmail!.toLowerCase().trim() === email
            );
            return isAssignedClient || isTeamMember;
          }
          return isCreator || isTeamMember;
        }
        // Autres profils (Chef d'équipe, Ouvrier, etc.) : uniquement les chantiers auxquels ils sont affectés
        return !isQuoteRecord(p) && isTeamMember;
    });
  }, [projects, crmContacts, currentUserRole, driveConfig.userEmail]);

  const accessibleCrmContacts = useMemo(() => {
    const rawEmail = driveConfig.userEmail;
    if (currentUserRole === 'admin') return crmContacts;
    if (!canManageProjectsAndQuotes || !rawEmail) return [];
    const email = rawEmail.toLowerCase().trim();
    return crmContacts.filter(c => {
      if (c.assignedToEmail && c.assignedToEmail.trim() !== '') {
        return c.assignedToEmail.toLowerCase().trim() === email;
      }
      return Boolean(c.createdByEmail && c.createdByEmail.toLowerCase().trim() === email);
    });
  }, [crmContacts, currentUserRole, canManageProjectsAndQuotes, driveConfig.userEmail]);

  const accessibleAppointments = useMemo(() => {
    const rawEmail = driveConfig.userEmail;
    if (currentUserRole === 'admin') return prospectAppointments;
    if (!canManageProjectsAndQuotes || !rawEmail) return [];
    const email = rawEmail.toLowerCase().trim();
    return prospectAppointments.filter(a =>
      Boolean(a.createdByEmail && a.createdByEmail.toLowerCase().trim() === email)
    );
  }, [prospectAppointments, currentUserRole, canManageProjectsAndQuotes, driveConfig.userEmail]);

  const { pendingQuotes, activeProjectsList } = useMemo(() => {
      const quotes = accessibleProjects.filter(p => isQuoteRecord(p));
      const active = accessibleProjects.filter(p => !isQuoteRecord(p));
      return { pendingQuotes: quotes, activeProjectsList: active };
  }, [accessibleProjects]);

  const getProjectCreatorKey = (p: Project) => {
    const email = (p.createdByEmail || '').toLowerCase().trim();
    if (email) return email;
    const name = (p.createdByName || '').trim();
    if (name) return `name:${name.toLowerCase()}`;
    return '__unknown__';
  };

  const getProjectCreatorLabel = (p: Project) => {
    const email = (p.createdByEmail || '').toLowerCase().trim();
    if (email) {
      const matchedUser = appUsers.find(u => u.email && u.email.toLowerCase().trim() === email);
      return matchedUser?.name || p.createdByName || p.createdByEmail || email;
    }
    if (p.createdByName && p.createdByName.trim()) return p.createdByName.trim();
    return 'Non spécifié';
  };

  const availableCreators = useMemo(() => {
    const map = new Map<string, string>();
    accessibleProjects.forEach(p => {
      const key = getProjectCreatorKey(p);
      if (!map.has(key)) {
        map.set(key, getProjectCreatorLabel(p));
      }
    });
    return Array.from(map.entries())
      .map(([key, label]) => ({ key, label }))
      .sort((a, b) => {
        if (a.key === '__unknown__') return 1;
        if (b.key === '__unknown__') return -1;
        return a.label.localeCompare(b.label);
      });
  }, [accessibleProjects, appUsers]);

  const getDaysSinceCreation = (createdAt?: string): number => {
    if (!createdAt) return 0;
    const createdMs = new Date(createdAt).getTime();
    if (isNaN(createdMs)) return 0;
    return Math.max(0, Math.floor((Date.now() - createdMs) / (1000 * 60 * 60 * 24)));
  };

  const getProjectYear = (p: Project): string | null => {
    const rawDate = (p.startDate && p.startDate.trim()) ? p.startDate : p.createdAt;
    if (!rawDate) return null;
    const match = rawDate.match(/^(\d{4})/);
    if (match) return match[1];
    const parsed = new Date(rawDate);
    return isNaN(parsed.getTime()) ? null : String(parsed.getFullYear());
  };

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    accessibleProjects.forEach(p => {
      const y = getProjectYear(p);
      if (y) years.add(y);
    });
    return Array.from(years).sort((a, b) => Number(b) - Number(a));
  }, [accessibleProjects]);

  const yearFilteredActiveProjects = useMemo(
    () => (yearFilter === 'all' ? activeProjectsList : activeProjectsList.filter(p => getProjectYear(p) === yearFilter)),
    [activeProjectsList, yearFilter]
  );

  const yearFilteredPendingQuotes = useMemo(
    () => (yearFilter === 'all' ? pendingQuotes : pendingQuotes.filter(p => getProjectYear(p) === yearFilter)),
    [pendingQuotes, yearFilter]
  );

  const matchesDashboardFilters = (p: Project) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = p.name.toLowerCase().includes(q) || p.clientName.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (yearFilter !== 'all' && getProjectYear(p) !== yearFilter) return false;
    if (creatorFilter === 'all') return true;
    return getProjectCreatorKey(p) === creatorFilter;
  };

  const filteredActiveProjects = activeProjectsList.filter(matchesDashboardFilters);
  const filteredPendingQuotes = pendingQuotes.filter(matchesDashboardFilters);

  const effectiveDashboardContentType = canManageProjectsAndQuotes ? dashboardContentType : 'projects';

  useEffect(() => {
    if (!canManageProjectsAndQuotes) {
      if (dashboardContentType !== 'projects') {
        setDashboardContentType('projects');
      }
      if (
        currentView === 'new-project' ||
        currentView === 'new-quote' ||
        currentView === 'edit-quote' ||
        currentView === 'prospecting' ||
        currentView.startsWith('crm-')
      ) {
        setCurrentView('dashboard');
      }
    }
  }, [canManageProjectsAndQuotes, dashboardContentType, currentView]);

  const groupedProjects = useMemo(() => {
    const groups: Record<string, Project[]> = {};
    const sourceList = effectiveDashboardContentType === 'projects' ? filteredActiveProjects : filteredPendingQuotes;
    sourceList.forEach(p => { if (!groups[p.status]) groups[p.status] = []; groups[p.status].push(p); });
    return Object.entries(groups).sort(([statusA], [statusB]) => {
      if (statusA === ProjectStatus.CANCELLED) return 1;
      if (statusB === ProjectStatus.CANCELLED) return -1;
      return statusA.localeCompare(statusB);
    });
  }, [filteredActiveProjects, filteredPendingQuotes, effectiveDashboardContentType]);

  const seenStorageKey = useMemo(() => {
    const email = (driveConfig.userEmail || '').toLowerCase().trim();
    return email ? `gatt_seen_assignments_${email}` : null;
  }, [driveConfig.userEmail]);

  useEffect(() => {
    if (!seenStorageKey) {
      setSeenAssignmentKeys({});
      return;
    }
    try {
      const raw = localStorage.getItem(seenStorageKey);
      setSeenAssignmentKeys(raw ? JSON.parse(raw) : {});
    } catch {
      setSeenAssignmentKeys({});
    }
  }, [seenStorageKey]);

  const assignmentNotifications = useMemo<AssignmentNotification[]>(() => {
    const currentEmail = (driveConfig.userEmail || '').toLowerCase().trim();
    if (!currentEmail || !isUserAuthorized || !canManageProjectsAndQuotes) return [];

    const signedStatuses = [
      ProjectStatus.CONTRACT_SIGNED,
      ProjectStatus.WORKS_STARTED,
      ProjectStatus.WORKS_PAUSED,
      ProjectStatus.WORKS_FINISHED
    ];

    return crmContacts
      .filter(c => {
        if (!c.assignedAt || !c.assignedToEmail) return false;
        const assignedEmail = c.assignedToEmail.toLowerCase().trim();
        const assignerEmail = (c.assignedByEmail || '').toLowerCase().trim();
        return assignedEmail === currentEmail && assignerEmail !== currentEmail;
      })
      .map(c => {
        const linked = projects.filter(p => p.status !== ProjectStatus.CANCELLED && doesProjectMatchContact(p, c));
        const category: AssignmentNotification['category'] = linked.some(p => signedStatuses.includes(p.status))
          ? 'clients'
          : linked.length > 0
            ? 'warm'
            : 'cold';
        const key = `${c.id}::${c.assignedAt}`;
        const assignedByUser = c.assignedByEmail
          ? appUsers.find(u => u.email.toLowerCase().trim() === c.assignedByEmail!.toLowerCase().trim())
          : undefined;
        const assignedByLabel = c.assignedByName || assignedByUser?.name || c.assignedByEmail || 'Administrateur';
        return {
          key,
          contact: c,
          category,
          assignedAt: c.assignedAt!,
          assignedByLabel,
          isRead: Boolean(seenAssignmentKeys[key])
        };
      })
      .sort((a, b) => new Date(b.assignedAt).getTime() - new Date(a.assignedAt).getTime());
  }, [crmContacts, projects, appUsers, driveConfig.userEmail, isUserAuthorized, seenAssignmentKeys]);

  const unreadAssignmentNotifications = useMemo(
    () => assignmentNotifications.filter(n => !n.isRead),
    [assignmentNotifications]
  );

  const toastAssignmentNotifications = useMemo(
    () => unreadAssignmentNotifications.filter(n => !dismissedToastKeys[n.key]),
    [unreadAssignmentNotifications, dismissedToastKeys]
  );

  useEffect(() => {
    if (
      browserNotifPermission !== 'granted' ||
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      unreadAssignmentNotifications.length === 0
    ) {
      return;
    }
    const email = (driveConfig.userEmail || '').toLowerCase().trim();
    if (!email) return;
    const browserSentKey = `gatt_browser_notified_${email}`;
    let sentMap: Record<string, boolean> = {};
    try {
      const raw = localStorage.getItem(browserSentKey);
      sentMap = raw ? JSON.parse(raw) : {};
    } catch {
      sentMap = {};
    }

    let updated = false;
    unreadAssignmentNotifications.forEach(notif => {
      if (!sentMap[notif.key]) {
        sentMap[notif.key] = true;
        updated = true;
        try {
          new Notification('Nouvelle affectation CRM', {
            body: `${notif.contact.name} vous a été affecté par ${notif.assignedByLabel}.`,
            icon: '/pwa-192x192.png'
          });
        } catch {
          // Ignore environments disallowing direct Notification constructor
        }
      }
    });

    if (updated) {
      try {
        localStorage.setItem(browserSentKey, JSON.stringify(sentMap));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [unreadAssignmentNotifications, browserNotifPermission, driveConfig.userEmail]);

  const persistSeenKeys = (next: Record<string, string>) => {
    setSeenAssignmentKeys(next);
    if (seenStorageKey) {
      try {
        localStorage.setItem(seenStorageKey, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
    }
  };

  const handleMarkAssignmentRead = (key: string) => {
    const now = new Date().toISOString();
    persistSeenKeys({ ...seenAssignmentKeys, [key]: now });
    setDismissedToastKeys(prev => ({ ...prev, [key]: true }));
  };

  const handleMarkAllAssignmentsRead = () => {
    const now = new Date().toISOString();
    const next = { ...seenAssignmentKeys };
    const nextDismissed = { ...dismissedToastKeys };
    assignmentNotifications.forEach(n => {
      next[n.key] = now;
      nextDismissed[n.key] = true;
    });
    persistSeenKeys(next);
    setDismissedToastKeys(nextDismissed);
  };

  const handleDismissToastNotifications = () => {
    const nextDismissed = { ...dismissedToastKeys };
    toastAssignmentNotifications.forEach(n => {
      nextDismissed[n.key] = true;
    });
    setDismissedToastKeys(nextDismissed);
  };

  const handleOpenAssignmentNotification = (notif: AssignmentNotification) => {
    handleMarkAssignmentRead(notif.key);
    setIsCrmExpanded(true);
    setCurrentView(
      notif.category === 'clients' ? 'crm-clients' : notif.category === 'warm' ? 'crm-warm' : 'crm-cold'
    );
    setCrmContactToOpenId(notif.contact.id);
    setIsSidebarOpen(false);
  };

  const handleRequestBrowserNotif = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setBrowserNotifPermission(result);
    } catch {
      // Ignore permission request failure inside restricted iframes
    }
  };

  const NavItem = ({ view, icon: Icon, label, className = '', labelClassName = 'text-sm', iconClassName = 'w-5 h-5' }: { view: ViewType, icon: any, label: string, className?: string, labelClassName?: string, iconClassName?: string }) => {
    const isActive = currentView === view;
    return (
      <button onClick={() => { setCurrentView(view); setSelectedProjectId(null); setIsSidebarOpen(false); }} className={`w-full flex items-center gap-4 px-2 py-3 transition-all group ${className}`}>
        <div className={`shrink-0 ${isActive ? 'text-slate-900' : 'text-slate-400 group-hover:text-slate-600'}`}><Icon className={iconClassName} /></div>
        <span className={`font-bold ${labelClassName} ${isActive ? 'text-slate-900' : 'text-slate-500 group-hover:text-slate-800'}`}>{label}</span>
      </button>
    );
  };

  if (!isDataLoaded) return <div className="flex items-center justify-center h-screen bg-white"><div className="flex flex-col items-center gap-4"><LogoGatt size="large" /><p className="font-bold text-slate-300 uppercase tracking-[0.3em] animate-pulse">Chargement...</p></div></div>;

  const mobileSelectedProject = selectedProjectId
    ? accessibleProjects.find((p) => p.id === selectedProjectId) || null
    : null;

  const mobilePageTitle = (() => {
    switch (currentView) {
      case 'dashboard':
        return canManageProjectsAndQuotes ? 'Chantiers' : 'Mes chantiers';
      case 'project-detail':
        return mobileSelectedProject?.name || 'Fiche chantier';
      case 'new-project':
        return 'Nouveau projet';
      case 'new-quote':
        return 'Nouvelle soumission';
      case 'edit-quote':
        return 'Modifier soumission';
      case 'stock':
      case 'stock-status':
        return 'État de stock';
      case 'stock-suppliers':
        return 'Fournisseurs';
      case 'stock-items':
        return 'Articles en stock';
      case 'stock-movements':
        return 'Entrées & Sorties';
      case 'stock-orders':
        return 'Bons de Commandes';
      case 'crm-clients':
        return 'CRM · Clients';
      case 'crm-warm':
        return 'Prospects chauds';
      case 'crm-cold':
        return 'Prospects froids';
      case 'crm-followups':
        return 'Relances CRM';
      case 'prospecting':
        return 'Rendez-vous';
      case 'calendar':
        return 'Planning';
      case 'technical-docs':
        return 'Documentation';
      case 'financial-recap':
        return 'Récap financier';
      case 'task-library':
        return 'Catalogue';
      case 'users':
        return 'Personnel';
      case 'conditions':
        return 'Conditions';
      case 'settings':
        return 'Identité';
      case 'backup-restore':
        return 'Sauvegarde';
      case 'user-manual':
        return "Mode d'emploi";
      default:
        return 'Chantiers';
    }
  })();

  const showMobileBack =
    currentView === 'project-detail' ||
    currentView === 'new-project' ||
    currentView === 'new-quote' ||
    currentView === 'edit-quote';

  const handleMobileBack = () => {
    setCurrentView(previousView);
    setSelectedProjectId(null);
    setSelectedProspectForConversion(null);
    setSelectedCrmContactForConversion(null);
  };

  const handleMobileLogout = () => {
    setDriveConfig({ ...driveConfig, accessToken: null, isActive: false, userEmail: null });
    localStorage.removeItem(STORAGE_KEYS.DRIVE_CONFIG);
    window.location.reload();
  };

  const mobileNavProps = {
    currentView,
    onNavigate: (view: ViewType) => {
      setCurrentView(view);
      setSelectedProjectId(null);
    },
    onBack: handleMobileBack,
    showBackButton: showMobileBack,
    pageTitle: mobilePageTitle,
    companyName: companyInfo.name || (demoMode ? 'MBJBS Business Systems' : 'GATT INC'),
    role: currentUserRole,
    isUserAuthorized,
    canManageProjectsAndQuotes,
    driveConfig,
    isSyncing,
    onLoadFromCloud: () => handleLoadFromCloud(),
    onSaveToCloud: () => handleSaveToCloud(),
    onLoginGoogle: () => tokenClient.current?.requestAccessToken(),
    onLogout: handleMobileLogout,
    isMenuOpen: isMobileMenuOpen,
    onMenuOpenChange: setIsMobileMenuOpen,
    assignmentNotifications,
    unreadCount: unreadAssignmentNotifications.length,
    onOpenNotification: handleOpenAssignmentNotification,
    onMarkAsRead: handleMarkAssignmentRead,
    onMarkAllAsRead: handleMarkAllAssignmentsRead,
    browserNotifPermission,
    onRequestBrowserNotif: handleRequestBrowserNotif,
    isDemo: demoMode,
  };

  return (
    <div className="h-screen bg-white font-sans text-slate-900 flex flex-col overflow-hidden print:h-auto print:overflow-visible print:block">
      {demoMode && (
        <DemoBanner
          currentRole={currentUserRole}
          onRoleChange={handleDemoRoleChange}
          onResetDemo={handleResetDemo}
          isResetting={isResettingDemo}
          isMobile={isMobile}
        />
      )}
      <div className="flex-1 flex min-h-0 overflow-hidden print:h-auto print:overflow-visible print:block">
      {!isMobile && (
      <aside className={`fixed lg:static inset-y-0 left-0 w-[260px] bg-white flex flex-col z-50 transition-transform duration-300 lg:translate-x-0 border-r border-slate-100 print:hidden ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="h-44 flex flex-col items-center justify-center w-full pt-4 px-4 shrink-0">
          <LogoGatt size="normal" />
          {demoMode ? (
            <div className="mt-2 flex flex-col items-center">
              <span className="text-[9px] font-bold text-[#00274D]/80 tracking-[0.18em] uppercase text-center">
                Smart Systems. Better Business.
              </span>
              <span className="mt-1.5 h-0.5 w-12 rounded-full bg-gradient-to-r from-[#0066B3] to-[#05B6D7]" />
            </div>
          ) : (
            <span className="text-xs font-bold text-slate-900 mt-2 tracking-[0.2em] uppercase font-logo text-center px-2">
              {companyInfo.name || 'GATT INC'}
            </span>
          )}
        </div>
        <nav className="flex-1 px-6 space-y-1 overflow-y-auto">
          {!isUserAuthorized ? (
            <div className="py-8 px-2 text-center space-y-2">
              <Shield className="w-8 h-8 text-red-500 mx-auto" />
              <p className="text-xs font-black text-red-600 uppercase tracking-wider">Accès Révoqué</p>
              <p className="text-[11px] text-slate-400">Compte non autorisé</p>
            </div>
          ) : (
            <>
              <NavItem view="dashboard" icon={LayoutGrid} label="Tableau de bord" />
              {canManageProjectsAndQuotes && (
                <>
                  <div>
                    <button
                      onClick={() => setIsCrmExpanded(!isCrmExpanded)}
                      className="w-full flex items-center justify-between gap-4 px-2 py-3 rounded-lg hover:bg-slate-50 transition-all"
                    >
                      <div className="flex items-center gap-4">
                        <Contact className={`w-5 h-5 ${currentView.startsWith('crm-') ? 'text-slate-900' : 'text-slate-400'}`} />
                        <span className={`text-sm font-bold ${currentView.startsWith('crm-') ? 'text-slate-900' : 'text-slate-500'}`}>CRM</span>
                      </div>
                      <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${isCrmExpanded || currentView.startsWith('crm-') ? 'rotate-90' : ''}`} />
                    </button>
                    {(isCrmExpanded || currentView.startsWith('crm-')) && (
                      <div className="ml-6 space-y-0.5 mt-1 border-l-2 border-slate-100 pl-2 animate-in slide-in-from-top-2">
                        <NavItem view="crm-clients" icon={UserCheck} label="Clients" className="!py-2 !gap-3" labelClassName="text-xs whitespace-nowrap" iconClassName="w-4 h-4" />
                        <NavItem view="crm-warm" icon={Flame} label="Prospects Chauds" className="!py-2 !gap-3" labelClassName="text-xs whitespace-nowrap" iconClassName="w-4 h-4" />
                        <NavItem view="crm-cold" icon={Snowflake} label="Prospects Froids" className="!py-2 !gap-3" labelClassName="text-xs whitespace-nowrap" iconClassName="w-4 h-4" />
                        <NavItem view="crm-followups" icon={Clock} label="Relances" className="!py-2 !gap-3" labelClassName="text-xs whitespace-nowrap" iconClassName="w-4 h-4" />
                      </div>
                    )}
                  </div>
                  <NavItem view="prospecting" icon={UserPlus} label="Rendez-vous" />
                </>
              )}
              <NavItem view="calendar" icon={CalendarDays} label="Planning" />
              {currentUserRole === 'admin' && (() => {
                const isStockView = currentView === 'stock' || currentView.startsWith('stock-');
                return (
                  <div>
                    <button
                      onClick={() => setIsStockExpanded(!isStockExpanded)}
                      className="w-full flex items-center justify-between gap-4 px-2 py-3 rounded-lg hover:bg-slate-50 transition-all"
                    >
                      <div className="flex items-center gap-4">
                        <Boxes className={`w-5 h-5 ${isStockView ? 'text-slate-900' : 'text-slate-400'}`} />
                        <span className={`text-sm font-bold ${isStockView ? 'text-slate-900' : 'text-slate-500'}`}>Gestion de stock</span>
                      </div>
                      <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${isStockExpanded || isStockView ? 'rotate-90' : ''}`} />
                    </button>
                    {(isStockExpanded || isStockView) && (
                      <div className="ml-6 space-y-0.5 mt-1 border-l-2 border-slate-100 pl-2 animate-in slide-in-from-top-2">
                        <NavItem view="stock-suppliers" icon={Building2} label="Gestion des fournisseurs" className="!py-2 !gap-2.5" labelClassName="text-xs whitespace-nowrap" iconClassName="w-4 h-4 shrink-0" />
                        <NavItem view="stock-items" icon={Package} label="Gestion des articles" className="!py-2 !gap-2.5" labelClassName="text-xs whitespace-nowrap" iconClassName="w-4 h-4 shrink-0" />
                        <NavItem view="stock-status" icon={Activity} label="État de stock" className="!py-2 !gap-2.5" labelClassName="text-xs whitespace-nowrap" iconClassName="w-4 h-4 shrink-0" />
                        <NavItem view="stock-movements" icon={ArrowLeftRight} label="Entrées & Sorties" className="!py-2 !gap-2.5" labelClassName="text-xs whitespace-nowrap" iconClassName="w-4 h-4 shrink-0" />
                        <NavItem view="stock-orders" icon={Truck} label="Bons de Commandes" className="!py-2 !gap-2.5" labelClassName="text-xs whitespace-nowrap" iconClassName="w-4 h-4 shrink-0" />
                      </div>
                    )}
                  </div>
                );
              })()}
              <NavItem view="technical-docs" icon={Book} label="Documentation" />
              {currentUserRole === 'admin' && (
                  <>
                    <NavItem view="financial-recap" icon={Landmark} label="Récap Financier" />
                    <NavItem view="task-library" icon={BarChartBig} label="Catalogue" />
                    <div className="pt-2">
                        <button onClick={() => setIsSettingsExpanded(!isSettingsExpanded)} className="w-full flex items-center justify-between gap-4 px-2 py-3 rounded-lg hover:bg-slate-50 transition-all"><div className="flex items-center gap-4"><Settings className="w-5 h-5 text-slate-400" /><span className="text-sm font-bold text-slate-500">Paramètres</span></div><ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${isSettingsExpanded ? 'rotate-90' : ''}`} /></button>
                        {isSettingsExpanded && (
                            <div className="ml-6 space-y-0.5 mt-1 border-l-2 border-slate-100 pl-2 animate-in slide-in-from-top-2">
                                 <NavItem view="users" icon={Users} label="Personnel" className="!py-2 !gap-2.5" labelClassName="text-xs whitespace-nowrap" iconClassName="w-4 h-4 shrink-0" />
                                 <NavItem view="conditions" icon={FileCheck} label="Conditions" className="!py-2 !gap-2.5" labelClassName="text-xs whitespace-nowrap" iconClassName="w-4 h-4 shrink-0" />
                                 <NavItem view="settings" icon={Building2} label="Identité" className="!py-2 !gap-2.5" labelClassName="text-xs whitespace-nowrap" iconClassName="w-4 h-4 shrink-0" />
                                 <NavItem view="backup-restore" icon={History} label="Sauvegarde & Sync" className="!py-2 !gap-2.5" labelClassName="text-xs whitespace-nowrap" iconClassName="w-4 h-4 shrink-0" />
                            </div>
                        )}
                    </div>
                  </>
              )}
              <div className="pt-2 mt-2 border-t border-slate-100">
                <NavItem view="user-manual" icon={BookOpen} label="Mode d'emploi" />
              </div>
            </>
          )}
        </nav>
        <div className="p-6 space-y-4 shrink-0 border-t border-slate-50 bg-slate-50/50">
           {demoMode ? (
             <div className="space-y-2">
                <div>
                  <p className="text-[10px] font-bold text-slate-900 truncate">{currentUserName || driveConfig.userEmail}</p>
                  <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-wider p-1 rounded-lg border mt-1 text-[#FF6B35] bg-orange-50 border-orange-100">
                    {currentUserRole === 'admin' ? <Shield className="w-3 h-3" /> : currentUserRole === 'vendeur' ? <BadgePercent className="w-3 h-3" /> : currentUserRole === 'team_leader' ? <UserCheck className="w-3 h-3" /> : <HardHat className="w-3 h-3" />}
                    {currentUserRole === 'admin' ? 'ADMIN (DÉMO)' : currentUserRole === 'vendeur' ? 'VENDEUR (DÉMO)' : currentUserRole === 'team_leader' ? 'CHEF ÉQUIPE (DÉMO)' : 'OUVRIER (DÉMO)'}
                  </div>
                </div>
                <button
                  onClick={handleResetDemo}
                  disabled={isResettingDemo}
                  className="text-[9px] font-bold text-slate-400 hover:text-[#FF6B35] uppercase tracking-wider flex items-center gap-1"
                >
                  <RefreshCw className={`w-3 h-3 ${isResettingDemo ? 'animate-spin' : ''}`} /> Réinitialiser démo
                </button>
             </div>
           ) : !driveConfig.isActive ? ( <button onClick={() => tokenClient.current?.requestAccessToken()} className="text-xs font-bold text-slate-400 flex items-center gap-2"><LogIn className="w-4 h-4" /> LOGIN GOOGLE</button> ) : ( 
             <div className="space-y-2">
                <div>
                  <p className="text-[10px] font-bold text-slate-900 truncate">{driveConfig.userEmail}</p>
                  <div className={`flex items-center gap-2 text-[9px] font-bold uppercase tracking-wider p-1 rounded-lg border mt-1 ${
                    !isUserAuthorized 
                      ? 'text-red-600 bg-red-50 border-red-200' 
                      : 'text-[#FF6B35] bg-orange-50 border-orange-100'
                  }`}>
                    {!isUserAuthorized ? <Shield className="w-3 h-3" /> : currentUserRole === 'admin' ? <Shield className="w-3 h-3" /> : currentUserRole === 'vendeur' ? <BadgePercent className="w-3 h-3" /> : currentUserRole === 'team_leader' ? <UserCheck className="w-3 h-3" /> : <HardHat className="w-3 h-3" />}
                    {!isUserAuthorized ? 'ACCÈS REFUSÉ' : currentUserRole === 'admin' ? 'ADMIN' : currentUserRole === 'vendeur' ? 'VENDEUR' : currentUserRole === 'team_leader' ? 'CHEF ÉQUIPE' : 'OUVRIER'}
                  </div>
                </div>
                <button onClick={() => {setDriveConfig({ ...driveConfig, accessToken: null, isActive: false, userEmail: null }); localStorage.removeItem(STORAGE_KEYS.DRIVE_CONFIG); window.location.reload();}} className="text-[9px] font-bold text-slate-400 hover:text-red-500 uppercase tracking-wider">Déconnexion</button>
             </div> 
           )}
           {!demoMode && <PWAInstallButton variant="sidebar" />}
           <div className="flex justify-between items-center"><span className="text-[8px] font-bold text-slate-300 tracking-widest uppercase">{demoMode ? 'MBJBS DÉMO V6.4' : 'GATT V6.4.0'}</span></div>
        </div>
      </aside>
      )}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-slate-50 relative print:overflow-visible print:h-auto print:bg-white">
        {isMobile ? (
          <MobileTopBar {...mobileNavProps} />
        ) : (
        <header className="lg:hidden h-16 bg-white border-b border-slate-100 flex items-center px-6 shrink-0 justify-between print:hidden">
          <div className="flex items-center gap-4">
            <button onClick={() => setIsSidebarOpen(true)} className="p-2 text-slate-600"><Menu className="w-6 h-6" /></button>
            <LogoGatt size="small" />
          </div>
          <div className="flex items-center gap-2">
            {isUserAuthorized && driveConfig.isActive && (
              <NotificationBell
                notifications={assignmentNotifications}
                unreadCount={unreadAssignmentNotifications.length}
                onOpenNotification={handleOpenAssignmentNotification}
                onMarkAsRead={handleMarkAssignmentRead}
                onMarkAllAsRead={handleMarkAllAssignmentsRead}
                browserNotifPermission={browserNotifPermission}
                onRequestBrowserNotif={handleRequestBrowserNotif}
                compact
              />
            )}
            {!demoMode && <PWAInstallButton variant="compact" />}
            {!demoMode && driveConfig.isActive && isUserAuthorized && ( 
              <div className="flex items-center gap-1">
                <button onClick={() => handleLoadFromCloud()} disabled={isSyncing} className="p-2 text-slate-400 hover:text-[#FF6B35]" title="Récupérer depuis le Cloud">
                  <DownloadCloud className="w-5 h-5" />
                </button>
                <button onClick={() => handleSaveToCloud()} disabled={isSyncing} className="p-2 text-slate-400 hover:text-[#FF6B35]" title="Sauvegarder vers le Cloud">
                  {isSyncing ? <RefreshCw className="w-5 h-5 animate-spin" /> : <UploadCloud className="w-5 h-5" />}
                </button>
              </div> 
            )}
          </div>
        </header>
        )}
        
        <div className="hidden lg:flex absolute top-6 right-8 z-20 items-center gap-4 print:hidden">
          {isUserAuthorized && driveConfig.isActive && (
            <NotificationBell
              notifications={assignmentNotifications}
              unreadCount={unreadAssignmentNotifications.length}
              onOpenNotification={handleOpenAssignmentNotification}
              onMarkAsRead={handleMarkAssignmentRead}
              onMarkAllAsRead={handleMarkAllAssignmentsRead}
              browserNotifPermission={browserNotifPermission}
              onRequestBrowserNotif={handleRequestBrowserNotif}
            />
          )}
          {!demoMode && driveConfig.isActive && isUserAuthorized && currentView !== 'backup-restore' && ( 
              <div className="flex gap-2">
                  <button onClick={() => handleLoadFromCloud()} disabled={isSyncing} className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-500 hover:text-[#FF6B35] transition-all shadow-sm">
                      {isSyncing ? <RefreshCw className="w-3 h-3 animate-spin" /> : <DownloadCloud className="w-3 h-3" />}LOAD CLOUD
                  </button>
                  <button onClick={() => handleSaveToCloud()} disabled={isSyncing} className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-500 hover:text-[#FF6B35] transition-all shadow-sm">
                      {isSyncing ? <RefreshCw className="w-3 h-3 animate-spin" /> : <UploadCloud className="w-3 h-3" />}SAVE CLOUD
                  </button>
              </div> 
          )}
          <LogoGatt size="small" />
        </div>

        <main className={`flex-1 overflow-y-auto print:overflow-visible print:h-auto print:p-0 ${isMobile ? (currentView === 'dashboard' || currentView === 'project-detail' ? 'pb-[72px]' : 'p-4 pb-[84px]') : (currentView !== 'project-detail' ? 'p-4 lg:p-12' : '')}`}>
          <div className={`mx-auto h-full print:h-auto print:max-w-none ${isMobile ? '' : (currentView === 'project-detail' ? 'max-w-[1200px] lg:p-8' : 'max-w-7xl')}`}>
            {!isUserAuthorized ? (
              <div className="flex flex-col items-center justify-center min-h-[500px] text-center p-8 bg-white rounded-3xl border border-red-100 shadow-sm animate-in fade-in">
                <div className="w-16 h-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center mb-6">
                  <Shield className="w-8 h-8" />
                </div>
                <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight mb-2">Accès non autorisé</h2>
                <p className="text-slate-500 max-w-md mb-6 text-sm">
                  Votre compte Google (<strong>{driveConfig.userEmail}</strong>) n'est pas autorisé ou a été révoqué par l'administrateur. Veuillez contacter votre responsable pour obtenir l'accès.
                </p>
                <button
                  onClick={() => {
                    setDriveConfig({ ...driveConfig, accessToken: null, isActive: false, userEmail: null });
                    localStorage.removeItem(STORAGE_KEYS.DRIVE_CONFIG);
                    window.location.reload();
                  }}
                  className="px-6 py-3 bg-slate-900 text-white rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-slate-800 transition-all shadow-md"
                >
                  Se déconnecter
                </button>
              </div>
            ) : (() => {
              switch (currentView) {
                case 'dashboard': 
                  if (isMobile) {
                    return (
                      <MobileProjectList
                        role={currentUserRole}
                        canManageProjectsAndQuotes={canManageProjectsAndQuotes}
                        isInitialState={isInitialState}
                        isSyncing={isSyncing}
                        onLoadFromCloud={handleLoadFromCloud}
                        effectiveDashboardContentType={effectiveDashboardContentType}
                        onContentTypeChange={setDashboardContentType}
                        activeProjectsCount={filteredActiveProjects.length}
                        pendingQuotesCount={filteredPendingQuotes.length}
                        groupedProjects={groupedProjects}
                        searchQuery={searchQuery}
                        onSearchChange={setSearchQuery}
                        yearFilter={yearFilter}
                        onYearFilterChange={setYearFilter}
                        availableYears={availableYears}
                        creatorFilter={creatorFilter}
                        onCreatorFilterChange={setCreatorFilter}
                        availableCreators={availableCreators}
                        getProjectCreatorLabel={getProjectCreatorLabel}
                        getDaysSinceCreation={getDaysSinceCreation}
                        onOpenProject={(p, initialTab) => openProject(p, initialTab || 'overview')}
                        onOpenMap={openMap}
                        onValidateQuote={(id) => updateProject(id, { status: ProjectStatus.CONTRACT_SIGNED })}
                        onNewProjectClick={() => {
                          setSelectedProspectForConversion(null);
                          setSelectedCrmContactForConversion(null);
                          setPreviousView(currentView);
                          setCurrentView('new-project');
                        }}
                        onNewQuoteClick={() => {
                          setSelectedProspectForConversion(null);
                          setSelectedCrmContactForConversion(null);
                          setPreviousView(currentView);
                          setCurrentView('new-quote');
                        }}
                      />
                    );
                  }
                  return (
                    <div className="space-y-8 animate-in fade-in">
                      {isInitialState && (
                        <div className="bg-slate-900 rounded-[32px] p-10 text-white shadow-2xl relative overflow-hidden animate-in zoom-in-95 duration-500">
                          <div className="relative z-10 max-w-xl">
                            <div className="bg-[#FF6B35] w-fit p-3 rounded-2xl mb-6 shadow-lg shadow-orange-500/20"><RefreshCw className="w-8 h-8 text-white animate-spin-slow" /></div>
                            <h2 className="text-4xl font-black uppercase tracking-tight mb-4 font-logo">Mode Initialisation</h2>
                            <p className="text-slate-400 text-lg mb-8 leading-relaxed">Cet appareil n'a pas encore de données locales. Récupérez vos projets depuis Google Drive pour commencer.</p>
                            <Button onClick={handleLoadFromCloud} disabled={isSyncing} className="bg-[#FF6B35] text-white h-16 px-10 text-lg font-black uppercase tracking-widest rounded-2xl shadow-xl shadow-orange-500/30 hover:scale-105 transition-transform">
                              {isSyncing ? <RefreshCw className="w-6 h-6 animate-spin" /> : <DownloadCloud className="w-6 h-6" />} Récupérer les données
                            </Button>
                          </div>
                        </div>
                      )}
                      <DesktopWelcome projects={yearFilteredActiveProjects} quotes={yearFilteredPendingQuotes} onNewProjectClick={() => { setSelectedProspectForConversion(null); setSelectedCrmContactForConversion(null); setPreviousView(currentView); setCurrentView('new-project'); }} onNewQuoteClick={() => { setSelectedProspectForConversion(null); setSelectedCrmContactForConversion(null); setPreviousView(currentView); setCurrentView('new-quote'); }} searchQuery={searchQuery} onSearchChange={setSearchQuery} role={currentUserRole} onValidateQuote={(id) => updateProject(id, { status: ProjectStatus.CONTRACT_SIGNED })} onDeleteProject={executeDeleteProject} onDuplicateProject={duplicateProject} onEditProject={(id) => { const p = accessibleProjects.find(item => item.id === id); if (p) openProject(p); }} yearFilter={yearFilter} onYearFilterChange={setYearFilter} availableYears={availableYears} />
                      <div>
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-6 gap-4">
                            <div className="flex flex-wrap items-center gap-4">
                                <h3 className="text-lg font-bold text-slate-700">
                                  {canManageProjectsAndQuotes
                                    ? (effectiveDashboardContentType === 'projects' ? 'Projets Récents' : 'Soumissions en cours')
                                    : `Chantiers Affectés (${filteredActiveProjects.length})`}
                                </h3>
                                {canManageProjectsAndQuotes && (
                                  <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
                                      <button onClick={() => setDashboardContentType('projects')} className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-2 ${effectiveDashboardContentType === 'projects' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}><Briefcase className="w-3 h-3" /> Projets ({filteredActiveProjects.length})</button>
                                      <button onClick={() => setDashboardContentType('quotes')} className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-2 ${effectiveDashboardContentType === 'quotes' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}><FileText className="w-3 h-3" /> Soumissions ({filteredPendingQuotes.length})</button>
                                  </div>
                                )}
                            </div>
                            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-end">
                                <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5 shadow-sm">
                                    <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <select
                                        value={creatorFilter}
                                        onChange={(e) => setCreatorFilter(e.target.value)}
                                        aria-label="Filtrer par créateur"
                                        className="text-xs font-bold text-slate-600 bg-transparent outline-none cursor-pointer pr-1"
                                    >
                                        <option value="all">Tous les créateurs</option>
                                        {availableCreators.map(c => (
                                            <option key={c.key} value={c.key}>{c.label}</option>
                                        ))}
                                    </select>
                                    {creatorFilter !== 'all' && (
                                        <button
                                            onClick={() => setCreatorFilter('all')}
                                            className="text-slate-400 hover:text-[#FF6B35] p-0.5"
                                            title="Réinitialiser le filtre créateur"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>
                                <div className="flex bg-white rounded-lg p-1 border border-slate-200 shadow-sm">
                                    <button onClick={() => setDashboardViewMode('grid')} className={`p-2 rounded-md transition-all ${dashboardViewMode === 'grid' ? 'bg-[#FF6B35] text-white shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}><LayoutGrid className="w-4 h-4" /></button>
                                    <button onClick={() => setDashboardViewMode('list')} className={`p-2 rounded-md transition-all ${dashboardViewMode === 'list' ? 'bg-[#FF6B35] text-white shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}><List className="w-4 h-4" /></button>
                                </div>
                            </div>
                        </div>
                        <div className="space-y-8">
                          {groupedProjects.map(([status, groupItems]) => (
                            <div key={status} className="space-y-4">
                              <div className="flex items-center gap-3"><div className="h-px flex-1 bg-slate-200"></div><div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-slate-500 font-bold text-xs uppercase tracking-wider"><Layers className="w-3 h-3" /> {status} <span className="text-[#FF6B35]">({groupItems.length})</span></div><div className="h-px flex-1 bg-slate-200"></div></div>
                              {dashboardViewMode === 'grid' ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                                  {groupItems.map(p => (
                                    <Card key={p.id} className="p-6 cursor-pointer hover:border-[#FF6B35] transition-all" onClick={() => openProject(p)}>
                                      <div className="flex justify-between items-center gap-2 mb-4">
                                        <Badge status={p.status} />
                                        {QUOTE_STATUSES.includes(p.status) && (() => {
                                          const days = getDaysSinceCreation(p.createdAt);
                                          return (
                                            <span
                                              className={`inline-flex items-center gap-1 text-[11px] font-bold font-mono tabular-nums whitespace-nowrap shrink-0 ${days >= 30 ? 'text-amber-600' : 'text-slate-400'}`}
                                              title={`Créée le ${new Date(p.createdAt).toLocaleDateString('fr-CA')}`}
                                            >
                                              <Clock className="w-3 h-3" />
                                              {days} j
                                            </span>
                                          );
                                        })()}
                                      </div>
                                      <h3 className="text-xl font-black text-slate-800 mb-1 font-logo uppercase truncate">{p.name}</h3>
                                      <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">{p.clientName}</p>
                                      <div className="mt-3 flex items-center gap-1.5 text-slate-500">
                                        <User className="w-3 h-3 text-[#FF6B35] shrink-0" />
                                        <span className="text-[10px] font-bold truncate">{getProjectCreatorLabel(p)}</span>
                                      </div>
                                      <div className="mt-4 flex justify-between items-center">
                                        <div className="flex items-center gap-2 text-slate-400 overflow-hidden"><MapPin className="w-4 h-4 shrink-0"/><span className="text-[10px] font-bold truncate">{formatAddress(p.address)}</span></div>
                                        <ChevronRight className="w-5 h-5 text-slate-300"/>
                                      </div>
                                    </Card>
                                  ))}
                                </div>
                              ) : (
                                <div className="bg-white rounded-[20px] border border-slate-200 overflow-hidden shadow-sm overflow-x-auto">
                                   <table className="w-full text-left min-w-[600px]">
                                      <thead className="bg-slate-50 border-b border-slate-100">
                                         <tr><th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">Projet</th><th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">Client</th><th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">Créateur</th><th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">Chantier</th><th className="px-6 py-4 w-40 text-right text-[10px] font-black text-slate-400 uppercase tracking-wider">Actions</th></tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                         {groupItems.map(p => (
                                            <tr key={p.id} className="hover:bg-slate-50 cursor-pointer group" onClick={() => openProject(p)}>
                                               <td className="px-6 py-4 font-bold text-slate-800">{p.name}</td>
                                               <td className="px-6 py-4 text-sm text-slate-600">{p.clientName}</td>
                                               <td className="px-6 py-4 text-xs font-bold text-slate-500">{getProjectCreatorLabel(p)}</td>
                                               <td className="px-6 py-4 text-[10px] text-slate-400 truncate max-w-[200px]">{formatAddress(p.address)}</td>
                                               <td className="px-6 py-4 text-right"><div className="flex items-center justify-end gap-2" onClick={e => e.stopPropagation()}>
                                                   {canManageProjectsAndQuotes && effectiveDashboardContentType === 'quotes' && p.status !== ProjectStatus.CANCELLED && ( 
                                                      <button onClick={() => updateProject(p.id, { status: ProjectStatus.CONTRACT_SIGNED })} className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg hover:bg-emerald-100" title="Valider">
                                                         <CheckCircle className="w-4 h-4" />
                                                      </button> 
                                                   )}
                                                   {currentUserRole === 'admin' && (
                                                      <button onClick={() => deleteProject(p.id)} className="p-1.5 bg-red-50 text-red-600 rounded-lg hover:bg-red-100" title="Supprimer">
                                                         <Trash2 className="w-4 h-4" />
                                                      </button>
                                                   )}
                                                   <button onClick={() => openProject(p)} className="p-1.5 bg-slate-50 text-slate-400 rounded-lg hover:bg-white border border-transparent hover:border-slate-200" title="Ouvrir">
                                                      <ChevronRight className="w-4 h-4" />
                                                   </button>
                                                </div></td>
                                            </tr>
                                         ))}
                                      </tbody>
                                   </table>
                                </div>
                              )}
                            </div>
                          ))}
                          {!groupedProjects.length && <div className="p-12 text-center text-slate-400 italic bg-white rounded-2xl border-2 border-dashed border-slate-100">Aucun élément à afficher.</div>}
                        </div>
                      </div>
                    </div>
                  );
                case 'project-detail':
                  const selectedProject = accessibleProjects.find(p => p.id === selectedProjectId);
                  if (!selectedProject) return null;
                  if (isMobile) {
                    return (
                      <MobileProjectDetail
                        project={selectedProject}
                        role={currentUserRole}
                        canManageProjectsAndQuotes={canManageProjectsAndQuotes}
                        initialTab={mobileProjectInitialTab}
                        appUsers={appUsers}
                        globalTasks={globalTasks}
                        categories={categories}
                        projectConditions={projectConditions}
                        companyInfo={companyInfo}
                        activeDocType={activeDocType}
                        onSetActiveDocType={setActiveDocType}
                        onUpdateProject={updateProject}
                        onUpdateProjectMedia={updateProjectMedia}
                        onDeleteProject={deleteProject}
                        onOpenMap={openMap}
                      />
                    );
                  }
                  return (
                    <div className="flex flex-col h-full animate-in slide-in-from-right-4 pb-20">
                      <div className="bg-white rounded-[20px] shadow-sm p-4 lg:p-8 mb-8">
                        <div className="flex items-center gap-4 mb-6">
                          <button onClick={() => { setCurrentView(previousView); setSelectedProjectId(null); }} className="hover:bg-slate-100 p-2 rounded-full transition-colors text-slate-400" title="Retour">
                            <ArrowLeft className="w-6 h-6" />
                          </button>
                          <h2 className="text-3xl lg:text-5xl font-black font-logo text-slate-900 uppercase tracking-tight break-words flex-1">
                            {selectedProject.name}
                          </h2>
                          {currentUserRole === 'admin' && (
                            <button 
                              onClick={() => deleteProject(selectedProject.id)} 
                              className="p-3 bg-red-50 text-red-600 rounded-xl hover:bg-red-100 transition-colors"
                              title="Supprimer le projet"
                            >
                              <Trash2 className="w-6 h-6" />
                            </button>
                          )}
                        </div>
                        <div className="lg:pl-16">
                            <div className="bg-slate-50 rounded-2xl border border-slate-100 p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                <div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase mb-2">Client</p>
                                    <p className="font-bold text-slate-900">{selectedProject.clientName}</p>
                                    <p className="text-xs text-slate-500">{selectedProject.clientEmail || 'N/A'}</p>
                                    {selectedProject.clientPhone && <p className="text-xs text-slate-500 mt-0.5">{selectedProject.clientPhone}</p>}
                                </div>
                                <div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase mb-2">Chantier</p>
                                    <div className="flex items-start gap-2">
                                        <p className="text-xs font-bold text-slate-700 leading-relaxed">{formatAddress(selectedProject.address)}</p>
                                        <button onClick={() => openMap(selectedProject.address)} className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
                                            <Navigation className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                                <div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase mb-2">Statut</p>
                                    {canManageProjectsAndQuotes ? (
                                      <select 
                                          value={selectedProject.status} 
                                          onChange={(e) => updateProject(selectedProject.id, { status: e.target.value as ProjectStatus })} 
                                          className="text-sm font-bold bg-transparent outline-none cursor-pointer text-[#FF6B35]"
                                      >
                                          {Object.values(ProjectStatus).map(s => <option key={s} value={s}>{s}</option>)}
                                      </select>
                                    ) : (
                                      <Badge status={selectedProject.status} />
                                    )}
                                </div>
                                <div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase mb-2">Planification</p>
                                    <div className="space-y-2">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Calendar className="w-3.5 h-3.5 text-[#FF6B35]" />
                                            {currentUserRole === 'admin' ? (
                                                <>
                                                  <input 
                                                      type="date" 
                                                      value={selectedProject.startDate || ''} 
                                                      onChange={(e) => updateProject(selectedProject.id, { startDate: e.target.value })}
                                                      className="text-xs font-bold bg-transparent outline-none cursor-pointer text-slate-700 border-b border-transparent hover:border-slate-200 focus:border-[#FF6B35] transition-all"
                                                  />
                                                  <input
                                                      type="time"
                                                      value={selectedProject.startTime || ''}
                                                      onChange={(e) => updateProject(selectedProject.id, { startTime: e.target.value || undefined })}
                                                      aria-label="Heure de début"
                                                      className="text-xs font-mono tabular-nums font-bold bg-transparent outline-none cursor-pointer text-slate-700 border-b border-transparent hover:border-slate-200 focus:border-[#FF6B35] transition-all"
                                                  />
                                                </>
                                            ) : (
                                                <p className="text-xs font-bold text-slate-700">
                                                    {selectedProject.startDate ? new Date(selectedProject.startDate).toLocaleDateString('fr-CA') : 'Début non défini'}
                                                    {selectedProject.startTime ? ` à ${selectedProject.startTime}` : ''}
                                                </p>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Clock className="w-3.5 h-3.5 text-[#FF6B35]" />
                                            {currentUserRole === 'admin' ? (
                                                <div className="flex items-center gap-1">
                                                    <input 
                                                        type="number" 
                                                        value={selectedProject.duration || ''} 
                                                        onChange={(e) => updateProject(selectedProject.id, { duration: e.target.value ? Number(e.target.value) : undefined })}
                                                        className="text-xs font-bold bg-transparent outline-none cursor-pointer text-slate-700 border-b border-transparent hover:border-slate-200 focus:border-[#FF6B35] w-12 transition-all"
                                                        placeholder="0"
                                                    />
                                                    <span className="text-xs font-bold text-slate-700">jours</span>
                                                </div>
                                            ) : (
                                                <p className="text-xs font-bold text-slate-700">
                                                    {selectedProject.duration ? `${selectedProject.duration} jours` : 'Durée non définie'}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                      </div>
                      <div className="space-y-8">
                        {/* BLOC OBJET DES TRAVAUX (POSITIONNÉ AVANT CONDITIONS) */}
                        <Card className="p-4 lg:p-8 border-l-8 border-[#FF6B35]">
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-4 gap-2">
                                <div className="flex items-center gap-3">
                                    <AlignLeft className="w-6 h-6 text-[#FF6B35]" />
                                    <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">Objet des travaux</h3>
                                </div>
                                {currentUserRole === 'admin' && (
                                    <button 
                                        onClick={() => {
                                            const isEn = selectedProject.clientLanguage === 'en';
                                            const text = selectedProject.tasks.map(t => `- ${isEn && t.titleEn ? t.titleEn : t.title} (${t.quantity} ${t.unit})`).join('\n');
                                            updateProject(selectedProject.id, { description: text });
                                        }}
                                        className="text-[10px] font-black text-[#FF6B35] hover:text-orange-600 flex items-center gap-2 uppercase transition-all bg-orange-50 px-3 py-1.5 rounded-lg border border-orange-100"
                                    >
                                        <RefreshCw className="w-3 h-3" /> Régénérer depuis les tâches
                                    </button>
                                )}
                            </div>
                            <div className="bg-white rounded-2xl">
                                {currentUserRole === 'admin' ? (
                                    <textarea 
                                        className="w-full bg-slate-50 p-5 rounded-xl text-base font-medium text-slate-700 outline-none focus:ring-2 focus:ring-[#FF6B35]/10 focus:border-[#FF6B35] transition-all min-h-[120px] shadow-inner"
                                        value={selectedProject.description || ''}
                                        onChange={(e) => updateProject(selectedProject.id, { description: e.target.value })}
                                        placeholder="Décrivez l'objet global des travaux pour ce projet..."
                                    />
                                ) : (
                                    <p className="p-5 text-base font-medium text-slate-600 italic bg-slate-50 rounded-xl">
                                        {selectedProject.description || "Aucune description spécifiée."}
                                    </p>
                                )}
                            </div>
                        </Card>
                        
                        <ProjectConditionsModule project={selectedProject} globalConditions={projectConditions} onConditionsUpdate={(conditions) => updateProject(selectedProject.id, { conditions })} role={currentUserRole} />
                        <TeamModule project={selectedProject} allUsers={appUsers} onTeamUpdate={(team) => updateProject(selectedProject.id, { teamMembers: team })} role={currentUserRole} /> 
                        <TaskModule tasks={selectedProject.tasks || []} onTasksChange={(tasks) => updateProject(selectedProject.id, { tasks })} globalTasks={globalTasks} categories={categories} discount={selectedProject.discountPercentage} onDiscountChange={(d) => updateProject(selectedProject.id, { discountPercentage: d })} zone={selectedProject.zone || 'Catégorie A'} onZoneChange={(z) => updateProject(selectedProject.id, { zone: z })} role={currentUserRole} /> 
                        {currentUserRole === 'admin' && (
                          <PaymentModule 
                            project={selectedProject} 
                            onPaymentsChange={(p) => updateProject(selectedProject.id, { payments: p })} 
                            onGenerateReceipt={() => {
                              setActiveDocType(null);
                              setTimeout(() => setActiveDocType('receipt'), 10);
                              const docEl = document.getElementById('documents-section');
                              if (docEl) docEl.scrollIntoView({ behavior: 'smooth' });
                            }}
                            role={currentUserRole} 
                          />
                        )}
                        {currentUserRole === 'admin' && <CostModule project={selectedProject} onExpensesChange={(e) => updateProject(selectedProject.id, { expenses: e })} users={appUsers} />} 
                        <MediaModule media={selectedProject.media || []} onMediaChange={(m) => updateProjectMedia(selectedProject.id, m)} role={currentUserRole} /> 
                        <SignedDocumentsModule project={selectedProject} onDocumentsChange={(docs) => updateProject(selectedProject.id, { documents: docs })} role={currentUserRole} /> 
                        {currentUserRole === 'admin' && (
                          <div id="documents-section">
                            <DocumentModule 
                              project={selectedProject} 
                              companyInfo={companyInfo} 
                              initialDocType={activeDocType}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                case 'crm-clients':
                case 'crm-warm':
                case 'crm-cold':
                case 'crm-followups': {
                    if (!canManageProjectsAndQuotes) return null;
                    const activeCrmCategory: CrmCategory = currentView === 'crm-clients' ? 'clients' : currentView === 'crm-warm' ? 'warm' : currentView === 'crm-cold' ? 'cold' : 'followups';
                    return (
                      <CrmModule
                        activeCategory={activeCrmCategory}
                        onCategoryChange={(cat) => {
                          setCurrentView(cat === 'clients' ? 'crm-clients' : cat === 'warm' ? 'crm-warm' : cat === 'cold' ? 'crm-cold' : 'crm-followups');
                          setIsCrmExpanded(true);
                        }}
                        contacts={accessibleCrmContacts}
                        onContactsChange={(updatedAccessible) => {
                          const hiddenContacts = crmContacts.filter(c => !accessibleCrmContacts.some(ac => ac.id === c.id));
                          const nextAll = [...updatedAccessible, ...hiddenContacts];
                          setCrmContacts(nextAll);
                          saveLocally(projects, globalTasks, categories, appUsers, companyInfo, prospectAppointments, projectConditions, techDocs, techDocCategories, nextAll);
                        }}
                        projects={accessibleProjects}
                        onOpenProject={(proj) => openProject(proj)}
                        onCreateQuoteForContact={(contact) => {
                          setSelectedProspectForConversion(null);
                          setSelectedCrmContactForConversion(contact);
                          setPreviousView(currentView);
                          setCurrentView('new-quote');
                        }}
                        currentUserEmail={driveConfig.userEmail || ''}
                        currentUserName={currentUserName}
                        users={appUsers}
                        role={currentUserRole}
                        selectedContactIdToOpen={crmContactToOpenId}
                        onSelectedContactHandled={() => setCrmContactToOpenId(null)}
                      />
                    );
                }
                case 'stock':
                case 'stock-suppliers':
                case 'stock-items':
                case 'stock-status':
                case 'stock-movements':
                case 'stock-orders': {
                    if (currentUserRole !== 'admin') return null;
                    const activeStockSection: StockSection =
                      currentView === 'stock-suppliers'
                        ? 'suppliers'
                        : currentView === 'stock-items'
                          ? 'items'
                          : currentView === 'stock-movements'
                            ? 'movements'
                            : currentView === 'stock-orders'
                              ? 'orders'
                              : 'status';
                    return (
                      <StockManagementModule
                        activeSection={activeStockSection}
                        onSectionChange={(sec) => {
                          setCurrentView(
                            sec === 'suppliers'
                              ? 'stock-suppliers'
                              : sec === 'items'
                                ? 'stock-items'
                                : sec === 'movements'
                                  ? 'stock-movements'
                                  : sec === 'orders'
                                    ? 'stock-orders'
                                    : 'stock-status'
                          );
                          setIsStockExpanded(true);
                        }}
                        suppliers={suppliers}
                        onSuppliersChange={(nextSuppliers) => {
                          suppliersRef.current = nextSuppliers;
                          setSuppliers(nextSuppliers);
                          saveLocally(
                            projects,
                            globalTasks,
                            categories,
                            appUsers,
                            companyInfo,
                            prospectAppointments,
                            projectConditions,
                            techDocs,
                            techDocCategories,
                            crmContacts,
                            stockItemsRef.current,
                            purchaseOrdersRef.current,
                            equipmentAssignmentsRef.current,
                            nextSuppliers,
                            stockMovementsRef.current
                          );
                        }}
                        stockItems={stockItems}
                        onStockItemsChange={(nextItems) => {
                          stockItemsRef.current = nextItems;
                          setStockItems(nextItems);
                          saveLocally(
                            projects,
                            globalTasks,
                            categories,
                            appUsers,
                            companyInfo,
                            prospectAppointments,
                            projectConditions,
                            techDocs,
                            techDocCategories,
                            crmContacts,
                            nextItems,
                            purchaseOrdersRef.current,
                            equipmentAssignmentsRef.current,
                            suppliersRef.current,
                            stockMovementsRef.current
                          );
                        }}
                        stockMovements={stockMovements}
                        onStockMovementsChange={(nextMovements) => {
                          stockMovementsRef.current = nextMovements;
                          setStockMovements(nextMovements);
                          saveLocally(
                            projects,
                            globalTasks,
                            categories,
                            appUsers,
                            companyInfo,
                            prospectAppointments,
                            projectConditions,
                            techDocs,
                            techDocCategories,
                            crmContacts,
                            stockItemsRef.current,
                            purchaseOrdersRef.current,
                            equipmentAssignmentsRef.current,
                            suppliersRef.current,
                            nextMovements
                          );
                        }}
                        purchaseOrders={purchaseOrders}
                        onPurchaseOrdersChange={(nextOrders) => {
                          purchaseOrdersRef.current = nextOrders;
                          setPurchaseOrders(nextOrders);
                          saveLocally(
                            projects,
                            globalTasks,
                            categories,
                            appUsers,
                            companyInfo,
                            prospectAppointments,
                            projectConditions,
                            techDocs,
                            techDocCategories,
                            crmContacts,
                            stockItemsRef.current,
                            nextOrders,
                            equipmentAssignmentsRef.current,
                            suppliersRef.current,
                            stockMovementsRef.current
                          );
                        }}
                        equipmentAssignments={equipmentAssignments}
                        onEquipmentAssignmentsChange={(nextAssignments) => {
                          equipmentAssignmentsRef.current = nextAssignments;
                          setEquipmentAssignments(nextAssignments);
                          saveLocally(
                            projects,
                            globalTasks,
                            categories,
                            appUsers,
                            companyInfo,
                            prospectAppointments,
                            projectConditions,
                            techDocs,
                            techDocCategories,
                            crmContacts,
                            stockItemsRef.current,
                            purchaseOrdersRef.current,
                            nextAssignments,
                            suppliersRef.current,
                            stockMovementsRef.current
                          );
                        }}
                        projects={projects}
                        users={appUsers}
                        categories={categories}
                        companyInfo={companyInfo}
                        currentUserEmail={driveConfig.userEmail || ''}
                        currentUserName={currentUserName}
                        onOpenProject={(proj) => openProject(proj)}
                      />
                    );
                }
                case 'financial-recap':
                    if (currentUserRole !== 'admin') return null;
                    return (
                      <FinancialRecapModule
                        projects={accessibleProjects}
                        users={appUsers}
                        yearFilter={yearFilter}
                        onYearFilterChange={setYearFilter}
                        availableYears={availableYears}
                        getProjectYear={getProjectYear}
                        onOpenProject={(proj) => openProject(proj)}
                      />
                    );
                case 'calendar': return <CalendarModule projects={activeProjectsList} quotes={pendingQuotes} appointments={accessibleAppointments} crmContacts={accessibleCrmContacts} role={currentUserRole} />;
                case 'prospecting':
                    if (!canManageProjectsAndQuotes) return null;
                    return <ProspectingModule appointments={accessibleAppointments} onAppointmentsChange={(updatedAccessible) => { const hiddenAppointments = prospectAppointments.filter(a => !accessibleAppointments.some(aa => aa.id === a.id)); const nextAll = [...updatedAccessible, ...hiddenAppointments]; setProspectAppointments(nextAll); saveLocally(projects, globalTasks, categories, appUsers, companyInfo, nextAll, projectConditions, techDocs, techDocCategories); }} onConvertToProject={(p) => { setSelectedProspectForConversion(p); setPreviousView(currentView); setCurrentView('new-project'); }} crmContacts={accessibleCrmContacts} currentUserEmail={driveConfig.userEmail || ''} currentUserName={currentUserName} role={currentUserRole} />;
                case 'technical-docs': return <TechnicalDocsModule documents={techDocs} categories={techDocCategories} onDocumentsChange={(d) => { setTechDocs(d); saveLocally(projects, globalTasks, categories, appUsers, companyInfo, prospectAppointments, projectConditions, d, techDocCategories); }} onCategoriesChange={(c) => { setTechDocCategories(c); saveLocally(projects, globalTasks, categories, appUsers, companyInfo, prospectAppointments, projectConditions, techDocs, c); }} role={currentUserRole} />;
                case 'task-library': return <TaskLibrary globalTasks={globalTasks} onGlobalTasksChange={(gt) => { setGlobalTasks(gt); saveLocally(projects, gt, categories, appUsers, companyInfo, prospectAppointments, projectConditions, techDocs, techDocCategories); }} categories={categories} onCategoriesChange={(c) => { setCategories(c); saveLocally(projects, globalTasks, c, appUsers, companyInfo, prospectAppointments, projectConditions, techDocs, techDocCategories); }} />;
                case 'users': return <UserManagement users={appUsers} onUsersChange={(u) => { setAppUsers(u); saveLocally(projects, globalTasks, categories, u, companyInfo, prospectAppointments, projectConditions, techDocs, techDocCategories); }} currentUserEmail={driveConfig.userEmail} />;
                case 'settings': return <CompanySettings companyInfo={companyInfo} onSave={(info) => { setCompanyInfo(info); saveLocally(projects, globalTasks, categories, appUsers, info, prospectAppointments, projectConditions, techDocs, techDocCategories); }} />;
                case 'conditions': return <ConditionsSettings conditions={projectConditions} onConditionsChange={(c) => { setProjectConditions(c); saveLocally(projects, globalTasks, categories, appUsers, companyInfo, prospectAppointments, c, techDocs, techDocCategories); }} />;
                case 'user-manual': return <UserManualModule role={currentUserRole} userName={currentUserName} userEmail={driveConfig.userEmail || ''} />;
                case 'backup-restore':
                    return (
                        <div className="space-y-8 animate-in fade-in max-w-4xl">
                            <div className="flex items-start gap-4 border-b border-slate-100 pb-8">
                                <div className="p-3 bg-slate-900 rounded-xl text-white"><History className="w-8 h-8" /></div>
                                <div>
                                    <h1 className="text-3xl font-black text-slate-900 tracking-tight">Sauvegarde et Restauration</h1>
                                    <p className="text-slate-500 text-sm font-medium mt-1">Protégez vos données via le Cloud ou par export local.</p>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                {demoMode ? (
                                    <Card className="p-8 space-y-6 border-orange-200 bg-orange-50/30">
                                        <div className="flex items-center gap-3 text-[#FF6B35] mb-2"><Shield className="w-6 h-6" /><h3 className="font-black uppercase tracking-wider text-sm">Environnement Démo Isolé</h3></div>
                                        <p className="text-xs text-slate-600 leading-relaxed">Vous utilisez la version de démonstration avec une base locale totalement indépendante. La synchronisation Google Drive est désactivée afin de protéger vos données de production.</p>
                                        <div className="space-y-3 pt-4 border-t border-orange-100">
                                            <Button onClick={handleResetDemo} disabled={isResettingDemo} className="w-full h-14 bg-slate-900 text-white shadow-xl flex items-center justify-center gap-3">
                                                <RefreshCw className={`w-5 h-5 ${isResettingDemo ? 'animate-spin' : ''}`} /> RÉINITIALISER LES DONNÉES DÉMO
                                            </Button>
                                        </div>
                                    </Card>
                                ) : (
                                <Card className="p-8 space-y-6">
                                    <div className="flex items-center gap-3 text-[#FF6B35] mb-2"><DownloadCloud className="w-6 h-6" /><h3 className="font-black uppercase tracking-wider text-sm">Synchronisation Cloud</h3></div>
                                    <p className="text-xs text-slate-500 leading-relaxed">Utilisez Google Drive pour synchroniser vos projets sur tous vos appareils de manière sécurisée.</p>
                                    <div className="space-y-3 pt-4 border-t border-slate-50">
                                        <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase"><span>Dernier point de synchro</span><span>{lastSyncTimeDisplay ? new Date(lastSyncTimeDisplay).toLocaleString() : 'Jamais'}</span></div>
                                        <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase gap-2">
                                          <span>Fichier Drive lié</span>
                                          <span className="truncate max-w-[180px] text-slate-600" title={currentFileId || 'Aucun'}>{currentFileId || 'Non lié'}</span>
                                        </div>
                                        {currentFileId && (
                                          <button
                                            onClick={() => {
                                              localStorage.removeItem(STORAGE_KEYS.CLOUD_FILE_ID);
                                              localStorage.removeItem(STORAGE_KEYS.LAST_CLOUD_SYNC_TIME);
                                              setCurrentFileId(null);
                                              setLastSyncTimeDisplay(null);
                                            }}
                                            className="text-[10px] font-bold text-slate-400 hover:text-[#FF6B35] underline"
                                          >
                                            Réinitialiser le lien avec ce fichier Drive
                                          </button>
                                        )}
                                        <Button onClick={() => handleSaveToCloud()} disabled={isSyncing || !driveConfig.isActive} className="w-full h-14 bg-slate-900 text-white shadow-xl flex items-center justify-center gap-3">
                                            {isSyncing ? <RefreshCw className="w-5 h-5 animate-spin" /> : <UploadCloud className="w-5 h-5" />} SAUVEGARDER VERS DRIVE
                                        </Button>
                                        <Button onClick={handleLoadFromCloud} disabled={isSyncing || !driveConfig.isActive} variant="secondary" className="w-full h-12 flex items-center justify-center gap-3 border-slate-200">
                                            {isSyncing ? <RefreshCw className="w-5 h-5 animate-spin" /> : <DownloadCloud className="w-5 h-5" />} RÉCUPÉRER DEPUIS DRIVE
                                        </Button>
                                    </div>
                                    {!driveConfig.isActive && <p className="text-[10px] text-red-500 font-bold text-center bg-red-50 p-2 rounded-lg italic">Veuillez vous connecter à Google via le menu latéral pour activer la synchronisation.</p>}
                                </Card>
                                )}
                                <Card className="p-8 space-y-6">
                                    <div className="flex items-center gap-3 text-blue-600 mb-2"><Database className="w-6 h-6" /><h3 className="font-black uppercase tracking-wider text-sm">Backup Local & Restauration</h3></div>
                                    <p className="text-xs text-slate-500 Manuel de l'utilisateur">Exportez l'intégralité de vos données (incluant médias) dans un fichier JSON pour archivage physique ou transfert manuel.</p>
                                    <div className="space-y-3 pt-4 border-t border-slate-50">
                                        <Button onClick={handleDownloadBackup} disabled={isSyncing} className="w-full h-14 bg-blue-600 hover:bg-blue-700 text-white shadow-xl flex items-center justify-center gap-3">
                                            <Download className="w-5 h-5" /> TÉLÉCHARGER LE BACKUP (.JSON)
                                        </Button>
                                        <div className="relative group">
                                            <Button onClick={() => snapshotInputRef.current?.click()} variant="secondary" className="w-full h-12 flex items-center justify-center gap-3 border-slate-200 border-dashed border-2 bg-slate-50/50">
                                                <FileUp className="w-5 h-5 text-slate-400" /> RESTAURER DEPUIS UN FICHIER
                                            </Button>
                                            <input type="file" ref={snapshotInputRef} className="hidden" accept=".json" onChange={(e) => { const f = e.target.files?.[0]; if(f){ const r = new FileReader(); r.onload=async (ev)=> { try { const d = JSON.parse(ev.target?.result as string); await handleRestoreFromData(d); } catch(e) { alert("Format de fichier invalide."); } }; r.readAsText(f); }}} />
                                        </div>
                                    </div>
                                    <div className="p-4 bg-blue-50 rounded-xl border border-blue-100 flex gap-2"><Info className="w-5 h-5 text-blue-500 shrink-0" /><p className="text-[10px] text-blue-700 leading-tight">La restauration remplacera toutes les données actuelles de cet appareil par celles contenues dans le fichier de sauvegarde.</p></div>
                                </Card>
                            </div>
                        </div>
                    );
                case 'new-project':
                case 'new-quote': {
                  if (!canManageProjectsAndQuotes) return null;
                  const crmAsProspect: ProspectAppointment | undefined = selectedCrmContactForConversion
                    ? {
                        id: selectedCrmContactForConversion.id,
                        clientName: selectedCrmContactForConversion.name,
                        clientEmail: selectedCrmContactForConversion.email || '',
                        clientPhone: selectedCrmContactForConversion.phone || '',
                        address: selectedCrmContactForConversion.address || { streetNumber: '', streetName: '', unit: '', city: '', province: 'QC', postalCode: '' },
                        date: new Date().toISOString().split('T')[0],
                        time: '09:00',
                        notes: selectedCrmContactForConversion.notes || '',
                        status: 'planned',
                        createdAt: selectedCrmContactForConversion.createdAt
                      }
                    : undefined;
                  return (
                    <ClientProjectBuilder
                      key={`${currentView}-${selectedProspectForConversion?.id || selectedCrmContactForConversion?.id || 'fresh'}`}
                      currentUserName={currentUserName}
                      currentUserEmail={driveConfig.userEmail || ''}
                      projects={projects}
                      crmContacts={accessibleCrmContacts}
                      clientProjects={accessibleProjects}
                      initialProspect={selectedProspectForConversion || crmAsProspect}
                      onProjectCreate={(p, newCrmContact) => {
                        let nextCrmOverride: CrmContact[] | undefined;
                        if (newCrmContact) {
                          nextCrmOverride = [newCrmContact, ...crmContacts];
                          setCrmContacts(nextCrmOverride);
                        }
                        handleProjectUpsert(p, nextCrmOverride);
                        if (selectedProspectForConversion) { setProspectAppointments(prospectAppointments.map(a => a.id === selectedProspectForConversion.id ? { ...a, status: 'converted' } : a)); setSelectedProspectForConversion(null); }
                        if (selectedCrmContactForConversion) { setSelectedCrmContactForConversion(null); setPreviousView('dashboard'); }
                      }}
                      onCancel={() => { setCurrentView(previousView); setSelectedProspectForConversion(null); setSelectedCrmContactForConversion(null); }}
                      globalTasks={globalTasks}
                      categories={categories}
                      globalConditions={projectConditions}
                      companyInfo={companyInfo}
                      customTitle={currentView === 'new-quote' ? 'Nouvelle Soumission' : 'Nouveau Projet'}
                    />
                  );
                }
                case 'edit-quote': {
                    if (!canManageProjectsAndQuotes) return null;
                    const projectToEdit = accessibleProjects.find(p => p.id === selectedProjectId);
                    return <ClientProjectBuilder currentUserName={currentUserName} currentUserEmail={driveConfig.userEmail || ''} projects={projects} initialProject={projectToEdit} onProjectCreate={(p) => handleProjectUpsert(p)} onCancel={() => { setCurrentView(previousView); setSelectedProjectId(null); }} globalTasks={globalTasks} categories={categories} globalConditions={projectConditions} companyInfo={companyInfo} customTitle="Modifier Soumission" />;
                }
                default: return null;
              }
            })()}
          </div>
        </main>
      </div>
      {cloudConflict && <ConflictResolver localData={cloudConflict.localData} cloudData={cloudConflict.cloudData} onResolve={handleResolveConflict} onCancel={() => setCloudConflict(null)} mode={cloudConflict.mode || 'save'} />}
      {isUserAuthorized && driveConfig.isActive && (
        <AssignmentToastBanner
          notifications={toastAssignmentNotifications}
          onOpenNotification={handleOpenAssignmentNotification}
          onDismiss={handleDismissToastNotifications}
        />
      )}
      {projectPendingDelete && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={() => setProjectPendingDelete(null)}></div>
          <Card className="relative w-full max-w-md bg-white shadow-2xl p-6 space-y-5 animate-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-red-50 text-red-600 rounded-xl shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-black text-slate-900 uppercase">
                  {isQuoteRecord(projectPendingDelete) ? 'Supprimer la soumission' : 'Supprimer le projet'}
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Êtes-vous sûr de vouloir supprimer <span className="font-bold text-slate-700">{projectPendingDelete.name}</span> ({projectPendingDelete.clientName}) ? Cette action est irréversible.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setProjectPendingDelete(null)}>Annuler</Button>
              <Button
                onClick={() => {
                  const idToDelete = projectPendingDelete.id;
                  setProjectPendingDelete(null);
                  executeDeleteProject(idToDelete);
                }}
                className="bg-red-600 text-white hover:bg-red-700"
              >
                <Trash2 className="w-4 h-4" /> Supprimer
              </Button>
            </div>
          </Card>
        </div>
      )}
      {isMobile && <MobileBottomNavAndMenu {...mobileNavProps} />}
      <OfflineIndicator />
      </div>
    </div>
  );
};
export default App;