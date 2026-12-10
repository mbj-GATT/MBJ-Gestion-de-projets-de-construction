import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppUser,
  Category,
  CompanyInfo,
  EquipmentAssignment,
  Project,
  ProjectStatus,
  PurchaseOrder,
  PurchaseOrderLine,
  PurchaseOrderStatus,
  StockItem,
  StockItemSupplier,
  StockItemType,
  StockMovement,
  StockMovementType,
  StockSection,
  Supplier
} from '../types';
import { Button, Input, LogoGatt, getTaxRates } from './UI';
import {
  Activity,
  AlertTriangle,
  ArrowDownCircle,
  ArrowLeftRight,
  ArrowUpCircle,
  Boxes,
  Building2,
  Calculator,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  Eye,
  FileText,
  Globe,
  HardHat,
  Loader2,
  Mail,
  MapPin,
  Minus,
  Package,
  Phone,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShoppingCart,
  Star,
  Trash2,
  Truck,
  Wrench,
  X
} from 'lucide-react';

interface StockManagementModuleProps {
  activeSection?: StockSection;
  onSectionChange?: (section: StockSection) => void;
  suppliers: Supplier[];
  onSuppliersChange: (suppliers: Supplier[]) => void;
  stockItems: StockItem[];
  onStockItemsChange: (items: StockItem[]) => void;
  stockMovements: StockMovement[];
  onStockMovementsChange: (movements: StockMovement[]) => void;
  purchaseOrders: PurchaseOrder[];
  onPurchaseOrdersChange: (orders: PurchaseOrder[]) => void;
  equipmentAssignments: EquipmentAssignment[];
  onEquipmentAssignmentsChange: (assignments: EquipmentAssignment[]) => void;
  projects: Project[];
  users: AppUser[];
  categories: Category[];
  companyInfo: CompanyInfo;
  currentUserEmail: string;
  currentUserName: string;
  onOpenProject: (project: Project) => void;
}

const DEFAULT_STOCK_CATEGORIES = [
  'Gros Œuvre',
  'Plomberie',
  'Électricité',
  'Finitions',
  'Outillage',
  'Équipement lourd',
  'Pompes & Drainage',
  'Sécurité',
  'Quincaillerie'
];

const STOCK_UNITS = ['unité', 'pc', 'pl', 'p3', 'sac', 'boîte', 'm', 'L', 'kg', 'paire'];

const formatCurrency = (amount: number): string =>
  new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' }).format(amount || 0);

const calculateMinStock = (item: Pick<StockItem, 'minStockMode' | 'manualMinStock' | 'avgDailyUsage' | 'leadTimeDays' | 'safetyMarginDays'>): number => {
  if (item.minStockMode === 'manual') {
    return Math.max(0, Math.round(Number(item.manualMinStock) || 0));
  }
  const usage = Math.max(0, Number(item.avgDailyUsage) || 0);
  const lead = Math.max(0, Number(item.leadTimeDays) || 0);
  const safety = Math.max(0, Number(item.safetyMarginDays) || 0);
  return Math.max(0, Math.ceil(usage * (lead + safety)));
};

const getNextPoNumber = (orders: PurchaseOrder[]): string => {
  const year = new Date().getFullYear();
  const prefix = `BC-${year}-`;
  let maxSeq = 0;
  orders.forEach(o => {
    if (o.poNumber && o.poNumber.startsWith(prefix)) {
      const num = parseInt(o.poNumber.slice(prefix.length), 10);
      if (!Number.isNaN(num) && num > maxSeq) maxSeq = num;
    }
  });
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
};

const todayIso = () => new Date().toISOString().split('T')[0];

const getItemSuppliers = (item: Pick<StockItem, 'suppliers' | 'supplierName' | 'supplierEmail' | 'supplierPhone' | 'unitCost' | 'leadTimeDays'>): StockItemSupplier[] => {
  if (item.suppliers && item.suppliers.length > 0) {
    return item.suppliers;
  }
  if (item.supplierName && item.supplierName.trim()) {
    return [
      {
        id: 'legacy-primary',
        supplierName: item.supplierName.trim(),
        supplierEmail: item.supplierEmail,
        supplierPhone: item.supplierPhone,
        unitCost: Number(item.unitCost) || 0,
        leadTimeDays: item.leadTimeDays,
        isPreferred: true
      }
    ];
  }
  return [];
};

const getPrimarySupplier = (suppliers: StockItemSupplier[]): StockItemSupplier | undefined => {
  if (!suppliers.length) return undefined;
  return suppliers.find(s => s.isPreferred) || suppliers[0];
};

const findSupplierOffer = (
  item: Pick<StockItem, 'suppliers' | 'supplierName' | 'supplierEmail' | 'supplierPhone' | 'unitCost' | 'leadTimeDays'>,
  supplierName: string
): StockItemSupplier | undefined => {
  const target = supplierName.trim().toLowerCase();
  if (!target) return undefined;
  return getItemSuppliers(item).find(s => s.supplierName.trim().toLowerCase() === target);
};

const StockManagementModule: React.FC<StockManagementModuleProps> = ({
  activeSection: activeSectionProp = 'status',
  onSectionChange,
  suppliers,
  onSuppliersChange,
  stockItems,
  onStockItemsChange,
  stockMovements,
  onStockMovementsChange,
  purchaseOrders,
  onPurchaseOrdersChange,
  equipmentAssignments,
  onEquipmentAssignmentsChange,
  projects,
  users,
  categories,
  companyInfo,
  currentUserEmail,
  currentUserName,
  onOpenProject
}) => {
  const [section, setSection] = useState<StockSection>(activeSectionProp);
  const [movementsSubTab, setMovementsSubTab] = useState<'journal' | 'assignments'>('journal');
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: 'success' | 'info' | 'error'; text: string } | null>(null);

  useEffect(() => {
    setSection(activeSectionProp);
  }, [activeSectionProp]);

  const changeSection = (next: StockSection) => {
    setSection(next);
    onSectionChange?.(next);
  };

  // Filters - Suppliers
  const [supplierSearchQuery, setSupplierSearchQuery] = useState('');

  // Filters - Items & Stock Status
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | StockItemType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [alertFilter, setAlertFilter] = useState<'all' | 'low' | 'out'>('all');

  // Filters - Movements Journal
  const [movementSearchQuery, setMovementSearchQuery] = useState('');
  const [movementTypeFilter, setMovementTypeFilter] = useState<'all' | StockMovementType>('all');
  const [movementProjectFilter, setMovementProjectFilter] = useState<string>('all');

  // Filters - Purchase Orders
  const [poSearchQuery, setPoSearchQuery] = useState('');
  const [poStatusFilter, setPoStatusFilter] = useState<'all' | PurchaseOrderStatus>('all');

  // Filters - Equipment Assignments
  const [assignSearchQuery, setAssignSearchQuery] = useState('');
  const [assignStatusFilter, setAssignStatusFilter] = useState<'all' | 'affecte' | 'retourne'>('affecte');
  const [assignProjectFilter, setAssignProjectFilter] = useState<string>('all');

  // Supplier Modal state
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [editingSupplierId, setEditingSupplierId] = useState<string | null>(null);
  const [supplierForm, setSupplierForm] = useState<{
    name: string;
    contactName: string;
    email: string;
    phone: string;
    address: string;
    website: string;
    paymentTerms: string;
    leadTimeDays: number;
    notes: string;
  }>({
    name: '',
    contactName: '',
    email: '',
    phone: '',
    address: '',
    website: '',
    paymentTerms: 'Net 30 jours',
    leadTimeDays: 3,
    notes: ''
  });

  // Movement Modal state
  const [showMovementModal, setShowMovementModal] = useState(false);
  const [movementForm, setMovementForm] = useState<{
    type: StockMovementType;
    stockItemId: string;
    quantity: number;
    unitCost: number;
    supplierName: string;
    projectId: string;
    reference: string;
    date: string;
    notes: string;
    updateSupplierPrice: boolean;
  }>({
    type: 'entree',
    stockItemId: '',
    quantity: 1,
    unitCost: 0,
    supplierName: '',
    projectId: '',
    reference: '',
    date: todayIso(),
    notes: '',
    updateSupplierPrice: true
  });

  // Item Modal state
  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemForm, setItemForm] = useState<{
    name: string;
    sku: string;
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
    supplierName: string;
    supplierEmail: string;
    supplierPhone: string;
    suppliers: StockItemSupplier[];
    location: string;
    notes: string;
  }>({
    name: '',
    sku: '',
    type: 'materiau',
    category: 'Gros Œuvre',
    unit: 'unité',
    quantityInStock: 0,
    minStockMode: 'auto',
    manualMinStock: 5,
    avgDailyUsage: 1,
    leadTimeDays: 3,
    safetyMarginDays: 2,
    unitCost: 0,
    supplierName: '',
    supplierEmail: '',
    supplierPhone: '',
    suppliers: [],
    location: 'Entrepôt principal',
    notes: ''
  });

  // Purchase Order Modal state
  const [showPoModal, setShowPoModal] = useState(false);
  const [editingPoId, setEditingPoId] = useState<string | null>(null);
  const [poForm, setPoForm] = useState<{
    poNumber: string;
    supplierName: string;
    supplierEmail: string;
    supplierPhone: string;
    status: PurchaseOrderStatus;
    orderDate: string;
    expectedDate: string;
    projectId: string;
    taxProvince: string;
    notes: string;
    lines: PurchaseOrderLine[];
  }>({
    poNumber: '',
    supplierName: '',
    supplierEmail: '',
    supplierPhone: '',
    status: 'brouillon',
    orderDate: todayIso(),
    expectedDate: '',
    projectId: '',
    taxProvince: companyInfo.province || 'QC',
    notes: '',
    lines: []
  });
  const [poCatalogPickId, setPoCatalogPickId] = useState('');
  const [previewPo, setPreviewPo] = useState<PurchaseOrder | null>(null);
  const [isExportingPoPdf, setIsExportingPoPdf] = useState(false);
  const poPrintRef = useRef<HTMLDivElement>(null);

  // Assignment Modal state
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignForm, setAssignForm] = useState<{
    projectId: string;
    teamMemberEmail: string;
    stockItemId: string;
    quantity: number;
    assignedDate: string;
    expectedReturnDate: string;
    notes: string;
  }>({
    projectId: '',
    teamMemberEmail: '',
    stockItemId: '',
    quantity: 1,
    assignedDate: todayIso(),
    expectedReturnDate: '',
    notes: ''
  });

  // Return equipment modal state
  const [returningAssignment, setReturningAssignment] = useState<EquipmentAssignment | null>(null);
  const [returnConditionNote, setReturnConditionNote] = useState('Bon état');

  // Confirmation modal state
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    tone: 'danger' | 'primary';
    onConfirm: () => void;
  } | null>(null);

  const showNotice = (type: 'success' | 'info' | 'error', text: string) => {
    setFeedbackMessage({ type, text });
    window.setTimeout(() => {
      setFeedbackMessage(prev => (prev?.text === text ? null : prev));
    }, 4500);
  };

  // Active assigned quantities per stock item
  const assignedQtyByItem = useMemo(() => {
    const map: Record<string, number> = {};
    equipmentAssignments.forEach(a => {
      if (a.status === 'affecte') {
        map[a.stockItemId] = (map[a.stockItemId] || 0) + (Number(a.quantity) || 0);
      }
    });
    return map;
  }, [equipmentAssignments]);

  // Enriched inventory rows
  const enrichedItems = useMemo(() => {
    return stockItems.map(item => {
      const assignedQty = assignedQtyByItem[item.id] || 0;
      const availableQty = Math.max(0, (Number(item.quantityInStock) || 0) - assignedQty);
      const minStock = calculateMinStock(item);
      const isOut = availableQty <= 0;
      const isLow = minStock > 0 ? availableQty <= minStock : availableQty <= 0;
      const suggestedReorderQty = isLow ? Math.max(1, minStock * 2 - availableQty) : 0;
      const normalizedSuppliers = getItemSuppliers(item);
      const primarySupplier = getPrimarySupplier(normalizedSuppliers);
      const pricedSuppliers = normalizedSuppliers.filter(s => Number(s.unitCost) >= 0);
      const cheapestSupplier = pricedSuppliers.length > 0
        ? pricedSuppliers.reduce((best, cur) => (Number(cur.unitCost) < Number(best.unitCost) ? cur : best), pricedSuppliers[0])
        : undefined;
      const minUnitCost = pricedSuppliers.length > 0
        ? Math.min(...pricedSuppliers.map(s => Number(s.unitCost) || 0))
        : Number(item.unitCost) || 0;
      const maxUnitCost = pricedSuppliers.length > 0
        ? Math.max(...pricedSuppliers.map(s => Number(s.unitCost) || 0))
        : Number(item.unitCost) || 0;
      const effectiveUnitCost = Number(item.unitCost) || primarySupplier?.unitCost || 0;
      const totalValue = (Number(item.quantityInStock) || 0) * effectiveUnitCost;
      return {
        ...item,
        assignedQty,
        availableQty,
        minStock,
        isOut,
        isLow,
        suggestedReorderQty,
        totalValue,
        normalizedSuppliers,
        primarySupplier,
        cheapestSupplier,
        minUnitCost,
        maxUnitCost,
        effectiveUnitCost
      };
    });
  }, [stockItems, assignedQtyByItem]);

  // Known suppliers aggregated across supplier directory, stock items and purchase orders
  const knownSuppliers = useMemo(() => {
    const map = new Map<string, { name: string; email?: string; phone?: string; leadTimeDays?: number }>();
    const register = (name?: string, email?: string, phone?: string, leadTimeDays?: number) => {
      const trimmed = (name || '').trim();
      if (!trimmed) return;
      const key = trimmed.toLowerCase();
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          name: trimmed,
          email: email?.trim() || undefined,
          phone: phone?.trim() || undefined,
          leadTimeDays
        });
      } else {
        if (!existing.email && email?.trim()) existing.email = email.trim();
        if (!existing.phone && phone?.trim()) existing.phone = phone.trim();
        if (existing.leadTimeDays === undefined && leadTimeDays !== undefined) existing.leadTimeDays = leadTimeDays;
      }
    };
    suppliers.forEach(s => register(s.name, s.email, s.phone, s.leadTimeDays));
    stockItems.forEach(item => {
      getItemSuppliers(item).forEach(s => register(s.supplierName, s.supplierEmail, s.supplierPhone, s.leadTimeDays));
    });
    purchaseOrders.forEach(po => register(po.supplierName, po.supplierEmail, po.supplierPhone));
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }, [suppliers, stockItems, purchaseOrders]);

  // Suppliers referenced on items/POs that are not yet saved in the Suppliers directory
  const unregisteredLegacySuppliers = useMemo(() => {
    const dirKeys = new Set(suppliers.map(s => s.name.trim().toLowerCase()));
    return knownSuppliers.filter(k => !dirKeys.has(k.name.trim().toLowerCase()));
  }, [suppliers, knownSuppliers]);

  // Enriched suppliers with linked items & purchase order stats
  const enrichedSuppliers = useMemo(() => {
    return suppliers
      .map(sup => {
        const key = sup.name.trim().toLowerCase();
        const linkedItems = enrichedItems.filter(item =>
          item.normalizedSuppliers.some(s => s.supplierName.trim().toLowerCase() === key)
        );
        const linkedOrders = purchaseOrders.filter(
          po => po.supplierName.trim().toLowerCase() === key
        );
        const totalOrdered = linkedOrders
          .filter(po => po.status !== 'annulee')
          .reduce((sum, po) => {
            const sub = po.lines.reduce((acc, l) => acc + (Number(l.quantity) || 0) * (Number(l.unitCost) || 0), 0);
            const rates = getTaxRates(po.taxProvince || companyInfo.province || 'QC');
            const tax = rates.isHST ? sub * rates.hst : sub * (rates.gst + rates.pst);
            return sum + sub + tax;
          }, 0);
        return {
          ...sup,
          linkedItems,
          linkedOrdersCount: linkedOrders.length,
          totalOrdered
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }, [suppliers, enrichedItems, purchaseOrders, companyInfo.province]);

  const filteredSuppliers = useMemo(() => {
    const q = supplierSearchQuery.trim().toLowerCase();
    if (!q) return enrichedSuppliers;
    return enrichedSuppliers.filter(s => {
      const hay = `${s.name} ${s.contactName || ''} ${s.email || ''} ${s.phone || ''} ${s.address || ''} ${s.notes || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [enrichedSuppliers, supplierSearchQuery]);

  const filteredMovements = useMemo(() => {
    const q = movementSearchQuery.trim().toLowerCase();
    return [...stockMovements]
      .filter(m => {
        if (movementTypeFilter !== 'all' && m.type !== movementTypeFilter) return false;
        if (movementProjectFilter !== 'all' && m.projectId !== movementProjectFilter) return false;
        if (q) {
          const hay = `${m.itemName} ${m.sku || ''} ${m.supplierName || ''} ${m.projectName || ''} ${m.reference || ''} ${m.notes || ''} ${m.performedByName || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dDiff = new Date(b.date || b.createdAt).getTime() - new Date(a.date || a.createdAt).getTime();
        if (dDiff !== 0) return dDiff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [stockMovements, movementTypeFilter, movementProjectFilter, movementSearchQuery]);

  const selectedMovementItem = useMemo(
    () => enrichedItems.find(i => i.id === movementForm.stockItemId) || null,
    [enrichedItems, movementForm.stockItemId]
  );

  const availableCategories = useMemo(() => {
    const set = new Set<string>(DEFAULT_STOCK_CATEGORIES);
    categories.forEach(c => {
      if (c.fr) set.add(c.fr);
    });
    stockItems.forEach(i => {
      if (i.category) set.add(i.category);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [categories, stockItems]);

  const kpis = useMemo(() => {
    const materialsCount = enrichedItems.filter(i => i.type === 'materiau').length;
    const equipmentCount = enrichedItems.filter(i => i.type === 'materiel').length;
    const lowStockCount = enrichedItems.filter(i => i.isLow).length;
    const outStockCount = enrichedItems.filter(i => i.isOut).length;
    const totalValuation = enrichedItems.reduce((sum, i) => sum + i.totalValue, 0);
    const activeAssignedUnits = equipmentAssignments
      .filter(a => a.status === 'affecte')
      .reduce((sum, a) => sum + (Number(a.quantity) || 0), 0);
    const openOrdersCount = purchaseOrders.filter(
      o => o.status === 'brouillon' || o.status === 'envoyee'
    ).length;

    return {
      totalItems: enrichedItems.length,
      materialsCount,
      equipmentCount,
      lowStockCount,
      outStockCount,
      totalValuation,
      activeAssignedUnits,
      openOrdersCount
    };
  }, [enrichedItems, equipmentAssignments, purchaseOrders]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedItems.filter(item => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (alertFilter === 'low' && !item.isLow) return false;
      if (alertFilter === 'out' && !item.isOut) return false;
      if (q) {
        const supplierHay = item.normalizedSuppliers
          .map(s => `${s.supplierName} ${s.supplierSku || ''}`)
          .join(' ');
        const hay = `${item.name} ${item.sku || ''} ${item.category} ${item.supplierName || ''} ${supplierHay} ${item.location || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedItems, searchQuery, typeFilter, categoryFilter, alertFilter]);

  const lowStockItems = useMemo(
    () => enrichedItems.filter(i => i.isLow),
    [enrichedItems]
  );

  // Projects eligible for equipment assignment (non-cancelled, prioritize ones with teamMembers)
  const assignableProjects = useMemo(() => {
    return projects
      .filter(p => p.status !== ProjectStatus.CANCELLED)
      .sort((a, b) => {
        const aHasTeam = (a.teamMembers?.length || 0) > 0 ? 1 : 0;
        const bHasTeam = (b.teamMembers?.length || 0) > 0 ? 1 : 0;
        if (aHasTeam !== bHasTeam) return bHasTeam - aHasTeam;
        return a.name.localeCompare(b.name, 'fr');
      });
  }, [projects]);

  const selectedAssignProject = useMemo(
    () => assignableProjects.find(p => p.id === assignForm.projectId) || null,
    [assignableProjects, assignForm.projectId]
  );

  const selectedProjectTeamMembers = useMemo(() => {
    if (!selectedAssignProject) return [];
    return (selectedAssignProject.teamMembers || []).map(member => {
      const email = typeof member === 'string' ? member : member.userEmail;
      const u = users.find(usr => usr.email?.toLowerCase().trim() === email.toLowerCase().trim());
      const roleLabel =
        u?.role === 'admin'
          ? 'Admin'
          : u?.role === 'vendeur'
            ? 'Vendeur'
            : u?.role === 'team_leader'
              ? "Chef d'équipe"
              : 'Ouvrier';
      return {
        email,
        name: u?.name || email,
        roleLabel
      };
    });
  }, [selectedAssignProject, users]);

  const assignableEquipmentItems = useMemo(
    () => enrichedItems.filter(i => i.type === 'materiel'),
    [enrichedItems]
  );

  const selectedAssignStockItem = useMemo(
    () => assignableEquipmentItems.find(i => i.id === assignForm.stockItemId) || null,
    [assignableEquipmentItems, assignForm.stockItemId]
  );

  const filteredPurchaseOrders = useMemo(() => {
    const q = poSearchQuery.trim().toLowerCase();
    return [...purchaseOrders]
      .filter(po => {
        if (poStatusFilter !== 'all' && po.status !== poStatusFilter) return false;
        if (q) {
          const linkedProj = projects.find(p => p.id === po.projectId);
          const hay = `${po.poNumber} ${po.supplierName} ${linkedProj?.name || ''} ${po.lines.map(l => l.itemName).join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [purchaseOrders, poStatusFilter, poSearchQuery, projects]);

  const filteredAssignments = useMemo(() => {
    const q = assignSearchQuery.trim().toLowerCase();
    return [...equipmentAssignments]
      .filter(a => {
        if (assignStatusFilter !== 'all' && a.status !== assignStatusFilter) return false;
        if (assignProjectFilter !== 'all' && a.projectId !== assignProjectFilter) return false;
        if (q) {
          const hay = `${a.itemName} ${a.projectName} ${a.teamMemberName} ${a.teamMemberEmail}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [equipmentAssignments, assignStatusFilter, assignProjectFilter, assignSearchQuery]);

  // --- CRUD HANDLERS: STOCK ITEMS ---
  const openAddItemModal = (defaultType: StockItemType = 'materiau') => {
    setEditingItemId(null);
    setItemForm({
      name: '',
      sku: '',
      type: defaultType,
      category: defaultType === 'materiel' ? 'Outillage' : availableCategories[0] || 'Gros Œuvre',
      unit: 'unité',
      quantityInStock: 0,
      minStockMode: 'auto',
      manualMinStock: 2,
      avgDailyUsage: defaultType === 'materiel' ? 0.5 : 2,
      leadTimeDays: 3,
      safetyMarginDays: 2,
      unitCost: 0,
      supplierName: '',
      supplierEmail: '',
      supplierPhone: '',
      suppliers: [],
      location: 'Entrepôt principal',
      notes: ''
    });
    setShowItemModal(true);
  };

  const openEditItemModal = (item: StockItem) => {
    setEditingItemId(item.id);
    const existingSuppliers = getItemSuppliers(item).map(s => ({ ...s }));
    setItemForm({
      name: item.name,
      sku: item.sku || '',
      type: item.type,
      category: item.category,
      unit: item.unit,
      quantityInStock: item.quantityInStock,
      minStockMode: item.minStockMode,
      manualMinStock: item.manualMinStock,
      avgDailyUsage: item.avgDailyUsage,
      leadTimeDays: item.leadTimeDays,
      safetyMarginDays: item.safetyMarginDays,
      unitCost: item.unitCost,
      supplierName: item.supplierName || '',
      supplierEmail: item.supplierEmail || '',
      supplierPhone: item.supplierPhone || '',
      suppliers: existingSuppliers,
      location: item.location || '',
      notes: item.notes || ''
    });
    setShowItemModal(true);
  };

  const addSupplierRowToItemForm = () => {
    setItemForm(prev => {
      const isFirst = prev.suppliers.length === 0;
      const newSupplier: StockItemSupplier = {
        id: `SUP-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        supplierName: '',
        supplierEmail: '',
        supplierPhone: '',
        supplierSku: '',
        unitCost: isFirst ? Number(prev.unitCost) || 0 : 0,
        leadTimeDays: prev.leadTimeDays || 3,
        isPreferred: isFirst
      };
      return { ...prev, suppliers: [...prev.suppliers, newSupplier] };
    });
  };

  const updateSupplierRowInItemForm = (id: string, patch: Partial<StockItemSupplier>) => {
    setItemForm(prev => {
      const nextSuppliers = prev.suppliers.map(s => {
        if (s.id !== id) return s;
        const updated = { ...s, ...patch };
        if (patch.supplierName !== undefined) {
          const known = knownSuppliers.find(
            k => k.name.toLowerCase() === patch.supplierName!.trim().toLowerCase()
          );
          if (known) {
            if (!updated.supplierEmail && known.email) updated.supplierEmail = known.email;
            if (!updated.supplierPhone && known.phone) updated.supplierPhone = known.phone;
          }
        }
        return updated;
      });
      const preferred = getPrimarySupplier(nextSuppliers);
      const nextUnitCost =
        patch.unitCost !== undefined && preferred?.id === id
          ? Math.max(0, Number(patch.unitCost) || 0)
          : prev.unitCost;
      return {
        ...prev,
        suppliers: nextSuppliers,
        unitCost: nextUnitCost
      };
    });
  };

  const setPreferredSupplierInItemForm = (id: string) => {
    setItemForm(prev => {
      const nextSuppliers = prev.suppliers.map(s => ({ ...s, isPreferred: s.id === id }));
      const chosen = nextSuppliers.find(s => s.id === id);
      return {
        ...prev,
        suppliers: nextSuppliers,
        unitCost: chosen && Number(chosen.unitCost) > 0 ? Number(chosen.unitCost) : prev.unitCost
      };
    });
  };

  const removeSupplierRowFromItemForm = (id: string) => {
    setItemForm(prev => {
      const remaining = prev.suppliers.filter(s => s.id !== id);
      if (remaining.length > 0 && !remaining.some(s => s.isPreferred)) {
        remaining[0] = { ...remaining[0], isPreferred: true };
      }
      return { ...prev, suppliers: remaining };
    });
  };

  const handleSaveItem = () => {
    if (!itemForm.name.trim()) return;
    const now = new Date().toISOString();
    const cleanedSuppliers: StockItemSupplier[] = itemForm.suppliers
      .filter(s => s.supplierName.trim())
      .map((s, idx) => ({
        id: s.id || `SUP-${Date.now()}-${idx}`,
        supplierName: s.supplierName.trim(),
        supplierEmail: s.supplierEmail?.trim() || undefined,
        supplierPhone: s.supplierPhone?.trim() || undefined,
        supplierSku: s.supplierSku?.trim() || undefined,
        unitCost: Math.max(0, Number(s.unitCost) || 0),
        leadTimeDays: s.leadTimeDays !== undefined && s.leadTimeDays !== null ? Math.max(0, Number(s.leadTimeDays) || 0) : undefined,
        isPreferred: Boolean(s.isPreferred),
        lastPurchaseDate: s.lastPurchaseDate
      }));

    if (cleanedSuppliers.length > 0 && !cleanedSuppliers.some(s => s.isPreferred)) {
      cleanedSuppliers[0].isPreferred = true;
    }

    const primarySup = getPrimarySupplier(cleanedSuppliers);
    const resolvedUnitCost =
      Number(itemForm.unitCost) > 0
        ? Math.max(0, Number(itemForm.unitCost) || 0)
        : primarySup
          ? primarySup.unitCost
          : 0;

    if (editingItemId) {
      const next = stockItems.map(item =>
        item.id === editingItemId
          ? {
              ...item,
              name: itemForm.name.trim(),
              sku: itemForm.sku.trim() || undefined,
              type: itemForm.type,
              category: itemForm.category.trim() || 'Général',
              unit: itemForm.unit || 'unité',
              quantityInStock: Math.max(0, Number(itemForm.quantityInStock) || 0),
              minStockMode: itemForm.minStockMode,
              manualMinStock: Math.max(0, Number(itemForm.manualMinStock) || 0),
              avgDailyUsage: Math.max(0, Number(itemForm.avgDailyUsage) || 0),
              leadTimeDays: Math.max(0, Number(itemForm.leadTimeDays) || 0),
              safetyMarginDays: Math.max(0, Number(itemForm.safetyMarginDays) || 0),
              unitCost: resolvedUnitCost,
              supplierName: primarySup?.supplierName,
              supplierEmail: primarySup?.supplierEmail,
              supplierPhone: primarySup?.supplierPhone,
              suppliers: cleanedSuppliers.length > 0 ? cleanedSuppliers : undefined,
              location: itemForm.location.trim() || undefined,
              notes: itemForm.notes.trim() || undefined,
              updatedAt: now
            }
          : item
      );
      onStockItemsChange(next);
      showNotice('success', `Article « ${itemForm.name.trim()} » mis à jour.`);
    } else {
      const newItem: StockItem = {
        id: `STK-${Date.now()}`,
        name: itemForm.name.trim(),
        sku: itemForm.sku.trim() || undefined,
        type: itemForm.type,
        category: itemForm.category.trim() || 'Général',
        unit: itemForm.unit || 'unité',
        quantityInStock: Math.max(0, Number(itemForm.quantityInStock) || 0),
        minStockMode: itemForm.minStockMode,
        manualMinStock: Math.max(0, Number(itemForm.manualMinStock) || 0),
        avgDailyUsage: Math.max(0, Number(itemForm.avgDailyUsage) || 0),
        leadTimeDays: Math.max(0, Number(itemForm.leadTimeDays) || 0),
        safetyMarginDays: Math.max(0, Number(itemForm.safetyMarginDays) || 0),
        unitCost: resolvedUnitCost,
        supplierName: primarySup?.supplierName,
        supplierEmail: primarySup?.supplierEmail,
        supplierPhone: primarySup?.supplierPhone,
        suppliers: cleanedSuppliers.length > 0 ? cleanedSuppliers : undefined,
        location: itemForm.location.trim() || undefined,
        notes: itemForm.notes.trim() || undefined,
        createdAt: now,
        updatedAt: now
      };
      onStockItemsChange([newItem, ...stockItems]);
      showNotice('success', `Article « ${newItem.name} » ajouté au stock.`);
    }
    setShowItemModal(false);
  };

  // --- CRUD HANDLERS: SUPPLIERS ---
  const openAddSupplierModal = () => {
    setEditingSupplierId(null);
    setSupplierForm({
      name: '',
      contactName: '',
      email: '',
      phone: '',
      address: '',
      website: '',
      paymentTerms: 'Net 30 jours',
      leadTimeDays: 3,
      notes: ''
    });
    setShowSupplierModal(true);
  };

  const openEditSupplierModal = (sup: Supplier) => {
    setEditingSupplierId(sup.id);
    setSupplierForm({
      name: sup.name,
      contactName: sup.contactName || '',
      email: sup.email || '',
      phone: sup.phone || '',
      address: sup.address || '',
      website: sup.website || '',
      paymentTerms: sup.paymentTerms || '',
      leadTimeDays: sup.leadTimeDays ?? 3,
      notes: sup.notes || ''
    });
    setShowSupplierModal(true);
  };

  const handleSaveSupplier = () => {
    const trimmedName = supplierForm.name.trim();
    if (!trimmedName) return;
    const duplicate = suppliers.find(
      s => s.id !== editingSupplierId && s.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicate) {
      showNotice('error', `Un fournisseur nommé « ${trimmedName} » existe déjà.`);
      return;
    }
    const now = new Date().toISOString();
    if (editingSupplierId) {
      const next = suppliers.map(s =>
        s.id === editingSupplierId
          ? {
              ...s,
              name: trimmedName,
              contactName: supplierForm.contactName.trim() || undefined,
              email: supplierForm.email.trim() || undefined,
              phone: supplierForm.phone.trim() || undefined,
              address: supplierForm.address.trim() || undefined,
              website: supplierForm.website.trim() || undefined,
              paymentTerms: supplierForm.paymentTerms.trim() || undefined,
              leadTimeDays: Number.isFinite(Number(supplierForm.leadTimeDays))
                ? Math.max(0, Number(supplierForm.leadTimeDays))
                : undefined,
              notes: supplierForm.notes.trim() || undefined,
              updatedAt: now
            }
          : s
      );
      onSuppliersChange(next);
      showNotice('success', `Fournisseur « ${trimmedName} » mis à jour.`);
    } else {
      const created: Supplier = {
        id: `FNS-${Date.now()}`,
        name: trimmedName,
        contactName: supplierForm.contactName.trim() || undefined,
        email: supplierForm.email.trim() || undefined,
        phone: supplierForm.phone.trim() || undefined,
        address: supplierForm.address.trim() || undefined,
        website: supplierForm.website.trim() || undefined,
        paymentTerms: supplierForm.paymentTerms.trim() || undefined,
        leadTimeDays: Number.isFinite(Number(supplierForm.leadTimeDays))
          ? Math.max(0, Number(supplierForm.leadTimeDays))
          : undefined,
        notes: supplierForm.notes.trim() || undefined,
        createdAt: now,
        updatedAt: now
      };
      onSuppliersChange([created, ...suppliers]);
      showNotice('success', `Fournisseur « ${trimmedName} » ajouté.`);
    }
    setShowSupplierModal(false);
  };

  const handleImportLegacySuppliers = () => {
    if (unregisteredLegacySuppliers.length === 0) return;
    const now = new Date().toISOString();
    const imported: Supplier[] = unregisteredLegacySuppliers.map((sup, idx) => ({
      id: `FNS-${Date.now()}-${idx}`,
      name: sup.name,
      email: sup.email,
      phone: sup.phone,
      leadTimeDays: sup.leadTimeDays,
      createdAt: now,
      updatedAt: now
    }));
    onSuppliersChange([...imported, ...suppliers]);
    showNotice('success', `${imported.length} fournisseur(s) importé(s) dans le répertoire.`);
  };

  const handleDeleteSupplier = (sup: Supplier) => {
    setConfirmAction({
      title: 'Supprimer ce fournisseur',
      message: `Voulez-vous vraiment supprimer « ${sup.name} » du répertoire fournisseurs ? Les articles et bons de commande existants conserveront leur historique.`,
      confirmLabel: 'Supprimer',
      tone: 'danger',
      onConfirm: () => {
        onSuppliersChange(suppliers.filter(s => s.id !== sup.id));
        setConfirmAction(null);
        showNotice('info', `Fournisseur « ${sup.name} » supprimé.`);
      }
    });
  };

  // --- CRUD HANDLERS: STOCK MOVEMENTS (ENTRÉES & SORTIES) ---
  const openMovementModal = (defaultType: StockMovementType = 'entree', presetItemId?: string) => {
    const targetItem =
      (presetItemId && enrichedItems.find(i => i.id === presetItemId)) ||
      enrichedItems[0] ||
      null;
    setMovementForm({
      type: defaultType,
      stockItemId: targetItem?.id || '',
      quantity: 1,
      unitCost: targetItem?.effectiveUnitCost || 0,
      supplierName: defaultType === 'entree' ? (targetItem?.primarySupplier?.supplierName || '') : '',
      projectId: '',
      reference: '',
      date: todayIso(),
      notes: '',
      updateSupplierPrice: true
    });
    setShowMovementModal(true);
  };

  const handleSaveMovement = () => {
    if (!selectedMovementItem) return;
    const rawQty = Number(movementForm.quantity);
    if (!Number.isFinite(rawQty) || rawQty === 0) return;

    const absQty = Math.abs(Math.round(rawQty));
    if (absQty <= 0) return;

    const now = new Date().toISOString();
    const assigned = assignedQtyByItem[selectedMovementItem.id] || 0;
    const oldQty = Math.max(0, Number(selectedMovementItem.quantityInStock) || 0);
    const oldCost = Math.max(0, Number(selectedMovementItem.unitCost) || 0);

    let delta = 0;
    if (movementForm.type === 'entree') {
      delta = absQty;
    } else if (movementForm.type === 'sortie') {
      if (absQty > selectedMovementItem.availableQty) {
        showNotice(
          'error',
          `Stock disponible insuffisant : seulement ${selectedMovementItem.availableQty} ${selectedMovementItem.unit} disponible(s).`
        );
        return;
      }
      delta = -absQty;
    } else {
      // ajustement : valeur signée autorisée (positive ou négative)
      delta = Math.round(rawQty);
      if (oldQty + delta < assigned) {
        showNotice(
          'error',
          `Impossible de descendre sous la quantité actuellement affectée sur chantier (${assigned} ${selectedMovementItem.unit}).`
        );
        return;
      }
    }

    const nextQty = Math.max(assigned, oldQty + delta);
    const entryCost = Math.max(0, Number(movementForm.unitCost) || 0);
    const supName = movementForm.supplierName.trim();
    const linkedProj = projects.find(p => p.id === movementForm.projectId);

    const nextStock = stockItems.map(item => {
      if (item.id !== selectedMovementItem.id) return item;
      let nextUnitCost = oldCost;
      let nextSuppliers = item.suppliers;
      let nextSupName = item.supplierName;
      let nextSupEmail = item.supplierEmail;
      let nextSupPhone = item.supplierPhone;

      if (movementForm.type === 'entree') {
        if (entryCost > 0 && nextQty > 0) {
          nextUnitCost = Number((((oldQty * oldCost) + (absQty * entryCost)) / nextQty).toFixed(2));
        }
        if (supName && movementForm.updateSupplierPrice) {
          const currentSuppliers = getItemSuppliers(item).map(s => ({ ...s }));
          const key = supName.toLowerCase();
          const known = knownSuppliers.find(k => k.name.toLowerCase() === key);
          const idx = currentSuppliers.findIndex(s => s.supplierName.trim().toLowerCase() === key);
          if (idx >= 0) {
            currentSuppliers[idx] = {
              ...currentSuppliers[idx],
              unitCost: entryCost > 0 ? entryCost : currentSuppliers[idx].unitCost,
              supplierEmail: currentSuppliers[idx].supplierEmail || known?.email,
              supplierPhone: currentSuppliers[idx].supplierPhone || known?.phone,
              lastPurchaseDate: movementForm.date || todayIso()
            };
          } else {
            currentSuppliers.push({
              id: `SUP-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              supplierName: supName,
              supplierEmail: known?.email,
              supplierPhone: known?.phone,
              unitCost: entryCost,
              isPreferred: currentSuppliers.length === 0,
              lastPurchaseDate: movementForm.date || todayIso()
            });
          }
          const primarySup = getPrimarySupplier(currentSuppliers);
          nextSuppliers = currentSuppliers;
          nextSupName = primarySup?.supplierName || item.supplierName;
          nextSupEmail = primarySup?.supplierEmail || item.supplierEmail;
          nextSupPhone = primarySup?.supplierPhone || item.supplierPhone;
        }
      }

      return {
        ...item,
        quantityInStock: nextQty,
        unitCost: nextUnitCost,
        supplierName: nextSupName,
        supplierEmail: nextSupEmail,
        supplierPhone: nextSupPhone,
        suppliers: nextSuppliers,
        updatedAt: now
      };
    });

    const newMovement: StockMovement = {
      id: `MOV-${Date.now()}`,
      stockItemId: selectedMovementItem.id,
      itemName: selectedMovementItem.name,
      sku: selectedMovementItem.sku,
      unit: selectedMovementItem.unit,
      type: movementForm.type,
      quantity: movementForm.type === 'ajustement' ? delta : absQty,
      unitCost: movementForm.type === 'entree' ? entryCost : selectedMovementItem.effectiveUnitCost,
      supplierName: movementForm.type === 'entree' ? (supName || undefined) : undefined,
      projectId: linkedProj?.id,
      projectName: linkedProj?.name,
      reference: movementForm.reference.trim() || undefined,
      date: movementForm.date || todayIso(),
      performedByName: currentUserName || currentUserEmail || undefined,
      notes: movementForm.notes.trim() || undefined,
      createdAt: now,
      updatedAt: now
    };

    onStockItemsChange(nextStock);
    onStockMovementsChange([newMovement, ...stockMovements]);
    setShowMovementModal(false);
    setMovementsSubTab('journal');
    showNotice(
      'success',
      movementForm.type === 'entree'
        ? `Entrée enregistrée : +${absQty} ${selectedMovementItem.unit} de « ${selectedMovementItem.name} ».`
        : movementForm.type === 'sortie'
          ? `Sortie enregistrée : -${absQty} ${selectedMovementItem.unit} de « ${selectedMovementItem.name} ».`
          : `Ajustement enregistré (${delta > 0 ? `+${delta}` : delta} ${selectedMovementItem.unit}) pour « ${selectedMovementItem.name} ».`
    );
  };

  const handleDeleteMovement = (mov: StockMovement) => {
    setConfirmAction({
      title: 'Supprimer ce mouvement',
      message: `Retirer cette ligne d'historique (« ${mov.itemName} », ${mov.date}) ? Note : cela ne modifie pas la quantité actuelle en stock.`,
      confirmLabel: 'Supprimer',
      tone: 'danger',
      onConfirm: () => {
        onStockMovementsChange(stockMovements.filter(m => m.id !== mov.id));
        setConfirmAction(null);
        showNotice('info', 'Mouvement supprimé de l’historique.');
      }
    });
  };

  const handleAdjustQuantity = (itemId: string, delta: number) => {
    const target = stockItems.find(i => i.id === itemId);
    if (!target) return;
    const now = new Date().toISOString();
    const assigned = assignedQtyByItem[itemId] || 0;
    const oldQty = Number(target.quantityInStock) || 0;
    const nextQty = Math.max(assigned, oldQty + delta);
    const actualDelta = nextQty - oldQty;
    if (actualDelta === 0) return;

    const next = stockItems.map(item =>
      item.id === itemId ? { ...item, quantityInStock: nextQty, updatedAt: now } : item
    );
    onStockItemsChange(next);

    const quickMov: StockMovement = {
      id: `MOV-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      stockItemId: target.id,
      itemName: target.name,
      sku: target.sku,
      unit: target.unit,
      type: actualDelta > 0 ? 'entree' : 'sortie',
      quantity: Math.abs(actualDelta),
      unitCost: Number(target.unitCost) || 0,
      date: todayIso(),
      performedByName: currentUserName || currentUserEmail || undefined,
      notes: 'Ajustement rapide depuis État de stock',
      createdAt: now,
      updatedAt: now
    };
    onStockMovementsChange([quickMov, ...stockMovements]);
  };

  const handleDeleteItem = (item: StockItem) => {
    const activeAssigned = assignedQtyByItem[item.id] || 0;
    if (activeAssigned > 0) {
      showNotice('error', `Impossible de supprimer « ${item.name} » tant que ${activeAssigned} unité(s) sont affectées sur un chantier.`);
      return;
    }
    setConfirmAction({
      title: 'Supprimer cet article',
      message: `Voulez-vous vraiment retirer « ${item.name} » de l'inventaire ?`,
      confirmLabel: 'Supprimer',
      tone: 'danger',
      onConfirm: () => {
        onStockItemsChange(stockItems.filter(i => i.id !== item.id));
        setConfirmAction(null);
        showNotice('info', `Article « ${item.name} » supprimé.`);
      }
    });
  };

  // --- CRUD & GENERATION: PURCHASE ORDERS ---
  const applySupplierToPoForm = (supplierName: string, overrideEmail?: string, overridePhone?: string) => {
    const trimmed = supplierName.trim();
    const known = knownSuppliers.find(k => k.name.toLowerCase() === trimmed.toLowerCase());
    setPoForm(prev => {
      const nextLines = prev.lines.map(line => {
        if (!line.stockItemId) return line;
        const linked = stockItems.find(i => i.id === line.stockItemId);
        if (!linked) return line;
        const offer = findSupplierOffer(linked, trimmed);
        if (!offer) return line;
        return {
          ...line,
          unitCost: offer.unitCost,
          sku: offer.supplierSku || linked.sku || line.sku
        };
      });
      return {
        ...prev,
        supplierName,
        supplierEmail: overrideEmail !== undefined ? overrideEmail : (known?.email || prev.supplierEmail),
        supplierPhone: overridePhone !== undefined ? overridePhone : (known?.phone || prev.supplierPhone),
        lines: nextLines
      };
    });
  };

  const openCreatePoModal = (prefillItems?: typeof enrichedItems, presetSupplier?: Supplier) => {
    setEditingPoId(null);
    const itemsToPreload = prefillItems || [];
    const primaryItem = itemsToPreload.find(i => i.primarySupplier) || itemsToPreload[0];
    const defaultSup = primaryItem?.primarySupplier;
    const defaultSupName = presetSupplier?.name || defaultSup?.supplierName || '';

    const initialLines: PurchaseOrderLine[] = itemsToPreload.map((item, idx) => {
      const matchedOffer = defaultSupName ? findSupplierOffer(item, defaultSupName) : item.primarySupplier;
      return {
        id: `POL-${Date.now()}-${idx}`,
        stockItemId: item.id,
        itemName: item.name,
        sku: matchedOffer?.supplierSku || item.sku,
        type: item.type,
        unit: item.unit,
        quantity: Math.max(1, item.suggestedReorderQty || 1),
        unitCost: matchedOffer ? matchedOffer.unitCost : (item.effectiveUnitCost || 0)
      };
    });

    setPoForm({
      poNumber: getNextPoNumber(purchaseOrders),
      supplierName: defaultSupName,
      supplierEmail: presetSupplier?.email || defaultSup?.supplierEmail || '',
      supplierPhone: presetSupplier?.phone || defaultSup?.supplierPhone || '',
      status: 'brouillon',
      orderDate: todayIso(),
      expectedDate: '',
      projectId: '',
      taxProvince: companyInfo.province || 'QC',
      notes: itemsToPreload.length > 0 ? 'Réapprovisionnement suite aux alertes de stock minimum.' : '',
      lines: initialLines
    });
    setPoCatalogPickId('');
    setShowPoModal(true);
  };

  const openEditPoModal = (po: PurchaseOrder) => {
    setEditingPoId(po.id);
    setPoForm({
      poNumber: po.poNumber,
      supplierName: po.supplierName,
      supplierEmail: po.supplierEmail || '',
      supplierPhone: po.supplierPhone || '',
      status: po.status,
      orderDate: po.orderDate,
      expectedDate: po.expectedDate || '',
      projectId: po.projectId || '',
      taxProvince: po.taxProvince || companyInfo.province || 'QC',
      notes: po.notes || '',
      lines: po.lines.map(l => ({ ...l }))
    });
    setPoCatalogPickId('');
    setShowPoModal(true);
  };

  const addCatalogItemToPo = () => {
    if (!poCatalogPickId) return;
    const item = enrichedItems.find(i => i.id === poCatalogPickId);
    if (!item) return;

    const currentSupName = poForm.supplierName.trim();
    const matchedOffer = currentSupName
      ? findSupplierOffer(item, currentSupName)
      : item.primarySupplier;

    const newLine: PurchaseOrderLine = {
      id: `POL-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      stockItemId: item.id,
      itemName: item.name,
      sku: matchedOffer?.supplierSku || item.sku,
      type: item.type,
      unit: item.unit,
      quantity: Math.max(1, item.suggestedReorderQty || 1),
      unitCost: matchedOffer ? matchedOffer.unitCost : (item.effectiveUnitCost || 0)
    };
    setPoForm(prev => ({
      ...prev,
      supplierName: prev.supplierName || item.primarySupplier?.supplierName || '',
      supplierEmail: prev.supplierEmail || item.primarySupplier?.supplierEmail || '',
      supplierPhone: prev.supplierPhone || item.primarySupplier?.supplierPhone || '',
      lines: [...prev.lines, newLine]
    }));
    setPoCatalogPickId('');
  };

  const addCustomLineToPo = () => {
    const newLine: PurchaseOrderLine = {
      id: `POL-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      itemName: '',
      type: 'materiau',
      unit: 'unité',
      quantity: 1,
      unitCost: 0
    };
    setPoForm(prev => ({ ...prev, lines: [...prev.lines, newLine] }));
  };

  const handleSavePo = () => {
    if (!poForm.supplierName.trim() || poForm.lines.length === 0) return;
    const validLines = poForm.lines
      .filter(l => l.itemName.trim() && l.quantity > 0)
      .map(l => ({
        ...l,
        itemName: l.itemName.trim(),
        quantity: Math.max(1, Number(l.quantity) || 1),
        unitCost: Math.max(0, Number(l.unitCost) || 0)
      }));
    if (validLines.length === 0) return;

    const now = new Date().toISOString();
    if (editingPoId) {
      const next = purchaseOrders.map(po =>
        po.id === editingPoId
          ? {
              ...po,
              poNumber: poForm.poNumber.trim() || po.poNumber,
              supplierName: poForm.supplierName.trim(),
              supplierEmail: poForm.supplierEmail.trim() || undefined,
              supplierPhone: poForm.supplierPhone.trim() || undefined,
              status: poForm.status,
              orderDate: poForm.orderDate,
              expectedDate: poForm.expectedDate || undefined,
              projectId: poForm.projectId || undefined,
              taxProvince: poForm.taxProvince || 'QC',
              notes: poForm.notes.trim() || undefined,
              lines: validLines,
              updatedAt: now
            }
          : po
      );
      onPurchaseOrdersChange(next);
      showNotice('success', `Bon de commande ${poForm.poNumber} mis à jour.`);
    } else {
      const newPo: PurchaseOrder = {
        id: `PO-${Date.now()}`,
        poNumber: poForm.poNumber.trim() || getNextPoNumber(purchaseOrders),
        supplierName: poForm.supplierName.trim(),
        supplierEmail: poForm.supplierEmail.trim() || undefined,
        supplierPhone: poForm.supplierPhone.trim() || undefined,
        status: poForm.status,
        orderDate: poForm.orderDate || todayIso(),
        expectedDate: poForm.expectedDate || undefined,
        projectId: poForm.projectId || undefined,
        taxProvince: poForm.taxProvince || 'QC',
        notes: poForm.notes.trim() || undefined,
        lines: validLines,
        createdByEmail: currentUserEmail || undefined,
        createdByName: currentUserName || undefined,
        createdAt: now,
        updatedAt: now
      };
      onPurchaseOrdersChange([newPo, ...purchaseOrders]);
      changeSection('orders');
      showNotice('success', `Bon de commande ${newPo.poNumber} généré.`);
    }
    setShowPoModal(false);
  };

  const handleReceivePo = (po: PurchaseOrder) => {
    if (po.status === 'recue' || po.status === 'annulee') return;
    setConfirmAction({
      title: `Réceptionner ${po.poNumber}`,
      message: `Marquer ce bon de commande comme reçu, créditer les quantités en stock et mettre à jour le tarif du fournisseur « ${po.supplierName} » pour chaque article lié ?`,
      confirmLabel: 'Réceptionner et créditer le stock',
      tone: 'primary',
      onConfirm: () => {
        const now = new Date().toISOString();
        const receivedDate = todayIso();
        const receivedByItem: Record<string, { qty: number; unitCost: number; sku?: string }> = {};
        po.lines.forEach(line => {
          if (line.stockItemId) {
            const prev = receivedByItem[line.stockItemId];
            const lineQty = Number(line.quantity) || 0;
            const lineCost = Math.max(0, Number(line.unitCost) || 0);
            receivedByItem[line.stockItemId] = {
              qty: (prev?.qty || 0) + lineQty,
              unitCost: lineCost,
              sku: line.sku || prev?.sku
            };
          }
        });
        if (Object.keys(receivedByItem).length > 0) {
          const poSupKey = po.supplierName.trim().toLowerCase();
          const nextStock = stockItems.map(item => {
            const rec = receivedByItem[item.id];
            if (!rec) return item;
            const oldQty = Math.max(0, Number(item.quantityInStock) || 0);
            const oldCost = Math.max(0, Number(item.unitCost) || 0);
            const nextQty = oldQty + rec.qty;
            // Weighted average unit cost (CUMP) for stock valuation when unitCost is provided
            const nextUnitCost =
              rec.unitCost > 0 && nextQty > 0
                ? Number((((oldQty * oldCost) + (rec.qty * rec.unitCost)) / nextQty).toFixed(2))
                : oldCost;

            const currentSuppliers = getItemSuppliers(item).map(s => ({ ...s }));
            const existingIdx = currentSuppliers.findIndex(
              s => s.supplierName.trim().toLowerCase() === poSupKey
            );
            if (existingIdx >= 0) {
              currentSuppliers[existingIdx] = {
                ...currentSuppliers[existingIdx],
                unitCost: rec.unitCost,
                supplierEmail: po.supplierEmail || currentSuppliers[existingIdx].supplierEmail,
                supplierPhone: po.supplierPhone || currentSuppliers[existingIdx].supplierPhone,
                supplierSku: rec.sku || currentSuppliers[existingIdx].supplierSku,
                lastPurchaseDate: receivedDate
              };
            } else if (po.supplierName.trim()) {
              currentSuppliers.push({
                id: `SUP-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                supplierName: po.supplierName.trim(),
                supplierEmail: po.supplierEmail,
                supplierPhone: po.supplierPhone,
                supplierSku: rec.sku,
                unitCost: rec.unitCost,
                isPreferred: currentSuppliers.length === 0,
                lastPurchaseDate: receivedDate
              });
            }
            const primarySup = getPrimarySupplier(currentSuppliers);

            return {
              ...item,
              quantityInStock: nextQty,
              unitCost: nextUnitCost,
              supplierName: primarySup?.supplierName || item.supplierName,
              supplierEmail: primarySup?.supplierEmail || item.supplierEmail,
              supplierPhone: primarySup?.supplierPhone || item.supplierPhone,
              suppliers: currentSuppliers.length > 0 ? currentSuppliers : item.suppliers,
              updatedAt: now
            };
          });
          onStockItemsChange(nextStock);

          // Log automatic stock entry movements for each received stock item
          const linkedProj = projects.find(p => p.id === po.projectId);
          const receivedMovements: StockMovement[] = [];
          Object.entries(receivedByItem).forEach(([stockItemId, rec], idx) => {
            const matchedItem = stockItems.find(i => i.id === stockItemId);
            if (!matchedItem || rec.qty <= 0) return;
            receivedMovements.push({
              id: `MOV-${Date.now()}-${idx}`,
              stockItemId: matchedItem.id,
              itemName: matchedItem.name,
              sku: rec.sku || matchedItem.sku,
              unit: matchedItem.unit,
              type: 'entree',
              quantity: rec.qty,
              unitCost: rec.unitCost,
              supplierName: po.supplierName,
              projectId: linkedProj?.id,
              projectName: linkedProj?.name,
              reference: po.poNumber,
              date: receivedDate,
              performedByName: currentUserName || currentUserEmail || undefined,
              notes: `Réception bon de commande ${po.poNumber}`,
              createdAt: now,
              updatedAt: now
            });
          });
          if (receivedMovements.length > 0) {
            onStockMovementsChange([...receivedMovements, ...stockMovements]);
          }
        }
        const nextOrders = purchaseOrders.map(o =>
          o.id === po.id
            ? { ...o, status: 'recue' as PurchaseOrderStatus, receivedDate, updatedAt: now }
            : o
        );
        onPurchaseOrdersChange(nextOrders);
        setConfirmAction(null);
        showNotice('success', `Commande ${po.poNumber} réceptionnée, stock, entrées et tarifs fournisseurs mis à jour.`);
      }
    });
  };

  const handleDeletePo = (po: PurchaseOrder) => {
    setConfirmAction({
      title: `Supprimer ${po.poNumber}`,
      message: `Voulez-vous supprimer le bon de commande ${po.poNumber} (${po.supplierName}) ?`,
      confirmLabel: 'Supprimer',
      tone: 'danger',
      onConfirm: () => {
        onPurchaseOrdersChange(purchaseOrders.filter(o => o.id !== po.id));
        if (previewPo?.id === po.id) setPreviewPo(null);
        setConfirmAction(null);
        showNotice('info', `Bon de commande ${po.poNumber} supprimé.`);
      }
    });
  };

  const getPoTotals = (po: Pick<PurchaseOrder, 'lines' | 'taxProvince'>) => {
    const subTotal = po.lines.reduce((sum, l) => sum + (Number(l.quantity) || 0) * (Number(l.unitCost) || 0), 0);
    const rates = getTaxRates(po.taxProvince || companyInfo.province || 'QC');
    const gst = rates.isHST ? 0 : subTotal * rates.gst;
    const pst = rates.isHST ? 0 : subTotal * rates.pst;
    const hst = rates.isHST ? subTotal * rates.hst : 0;
    const total = subTotal + gst + pst + hst;
    return { subTotal, rates, gst, pst, hst, total };
  };

  const handleDownloadPoPdf = async (po: PurchaseOrder) => {
    if (!poPrintRef.current) return;
    setIsExportingPoPdf(true);
    try {
      const opt = {
        margin: [0.35, 0.4, 0.35, 0.4],
        filename: `${po.poNumber}_${po.supplierName.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, logging: false },
        jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' as const }
      };
      const mod: any = await import('html2pdf.js');
      const html2pdf = mod.default || mod || (window as any).html2pdf;
      await html2pdf().set(opt).from(poPrintRef.current).save();
      showNotice('success', `PDF ${po.poNumber} téléchargé.`);
    } catch {
      showNotice('error', 'Erreur lors de la génération du PDF.');
    } finally {
      setIsExportingPoPdf(false);
    }
  };

  // --- EQUIPMENT ASSIGNMENT TO PROJECT TEAMS ---
  const openAssignModal = (presetItemId?: string) => {
    const firstProj = assignableProjects[0];
    const firstTeamMember = firstProj?.teamMembers?.[0];
    const firstMemberEmail = firstTeamMember
      ? typeof firstTeamMember === 'string'
        ? firstTeamMember
        : firstTeamMember.userEmail
      : '';
    const defaultItem =
      (presetItemId && assignableEquipmentItems.find(i => i.id === presetItemId)) ||
      assignableEquipmentItems.find(i => i.availableQty > 0) ||
      assignableEquipmentItems[0];

    setAssignForm({
      projectId: firstProj?.id || '',
      teamMemberEmail: firstMemberEmail,
      stockItemId: defaultItem?.id || '',
      quantity: 1,
      assignedDate: todayIso(),
      expectedReturnDate: '',
      notes: ''
    });
    setShowAssignModal(true);
  };

  const handleCreateAssignment = () => {
    if (!selectedAssignProject || !assignForm.teamMemberEmail || !selectedAssignStockItem) return;
    const qty = Math.max(1, Math.round(Number(assignForm.quantity) || 1));
    if (qty > selectedAssignStockItem.availableQty) {
      showNotice('error', `Quantité indisponible : seulement ${selectedAssignStockItem.availableQty} ${selectedAssignStockItem.unit} disponible(s).`);
      return;
    }
    const memberInfo = selectedProjectTeamMembers.find(m => m.email === assignForm.teamMemberEmail);
    const now = new Date().toISOString();
    const newAssignment: EquipmentAssignment = {
      id: `EQA-${Date.now()}`,
      stockItemId: selectedAssignStockItem.id,
      itemName: selectedAssignStockItem.name,
      quantity: qty,
      projectId: selectedAssignProject.id,
      projectName: selectedAssignProject.name,
      teamMemberEmail: assignForm.teamMemberEmail,
      teamMemberName: memberInfo?.name || assignForm.teamMemberEmail,
      assignedDate: assignForm.assignedDate || todayIso(),
      expectedReturnDate: assignForm.expectedReturnDate || undefined,
      status: 'affecte',
      notes: assignForm.notes.trim() || undefined,
      createdAt: now,
      updatedAt: now
    };
    onEquipmentAssignmentsChange([newAssignment, ...equipmentAssignments]);
    setShowAssignModal(false);
    changeSection('movements');
    setMovementsSubTab('assignments');
    showNotice('success', `${qty} × ${selectedAssignStockItem.name} affecté(s) à ${newAssignment.teamMemberName} (${selectedAssignProject.name}).`);
  };

  const handleConfirmReturnAssignment = () => {
    if (!returningAssignment) return;
    const now = new Date().toISOString();
    const next = equipmentAssignments.map(a =>
      a.id === returningAssignment.id
        ? {
            ...a,
            status: 'retourne' as const,
            returnedDate: todayIso(),
            conditionOnReturn: returnConditionNote.trim() || 'Bon état',
            updatedAt: now
          }
        : a
    );
    onEquipmentAssignmentsChange(next);
    showNotice('success', `Retour enregistré pour « ${returningAssignment.itemName} ».`);
    setReturningAssignment(null);
  };

  const handleDeleteAssignment = (assignment: EquipmentAssignment) => {
    setConfirmAction({
      title: "Supprimer l'affectation",
      message: `Supprimer l'enregistrement d'affectation de « ${assignment.itemName} » pour ${assignment.teamMemberName} ?`,
      confirmLabel: 'Supprimer',
      tone: 'danger',
      onConfirm: () => {
        onEquipmentAssignmentsChange(equipmentAssignments.filter(a => a.id !== assignment.id));
        setConfirmAction(null);
        showNotice('info', 'Affectation supprimée.');
      }
    });
  };

  const liveModalMinStock = useMemo(
    () =>
      calculateMinStock({
        minStockMode: itemForm.minStockMode,
        manualMinStock: itemForm.manualMinStock,
        avgDailyUsage: itemForm.avgDailyUsage,
        leadTimeDays: itemForm.leadTimeDays,
        safetyMarginDays: itemForm.safetyMarginDays
      }),
    [itemForm.minStockMode, itemForm.manualMinStock, itemForm.avgDailyUsage, itemForm.leadTimeDays, itemForm.safetyMarginDays]
  );

  const poFormTotals = useMemo(
    () => getPoTotals({ lines: poForm.lines, taxProvince: poForm.taxProvince }),
    [poForm.lines, poForm.taxProvince]
  );

  const getPoStatusMeta = (status: PurchaseOrderStatus) => {
    switch (status) {
      case 'brouillon':
        return { label: 'Brouillon', className: 'text-slate-600' };
      case 'envoyee':
        return { label: 'Envoyée', className: 'text-amber-700' };
      case 'recue':
        return { label: 'Reçue', className: 'text-emerald-700' };
      case 'annulee':
        return { label: 'Annulée', className: 'text-red-600' };
    }
  };

  const sectionMeta: Record<StockSection, { title: string; subtitle: string }> = {
    suppliers: {
      title: 'Gestion des fournisseurs',
      subtitle: 'Répertoire des fournisseurs, coordonnées, délais de livraison et historique des commandes.'
    },
    items: {
      title: 'Gestion des articles',
      subtitle: 'Catalogue des matériaux et équipements, seuils minimums et grilles tarifaires multi-fournisseurs.'
    },
    status: {
      title: 'État de stock',
      subtitle: 'Quantités disponibles en temps réel, alertes de stock minimum et valorisation de l’inventaire.'
    },
    movements: {
      title: 'Entrées & Sorties',
      subtitle: 'Journal des entrées, sorties, ajustements de stock et affectations de matériel sur chantier.'
    },
    orders: {
      title: 'Bons de Commandes',
      subtitle: 'Création, suivi, export PDF et réception des bons de commande fournisseurs.'
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in pb-16">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-slate-900 rounded-xl text-white shrink-0">
            <Boxes className="w-7 h-7" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#FF6B35]">
              Gestion de stock
            </div>
            <h1 className="text-2xl lg:text-3xl font-black text-slate-900 tracking-tight">
              {sectionMeta[section].title}
            </h1>
            <p className="text-slate-500 text-sm font-medium mt-1">
              {sectionMeta[section].subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {section === 'movements' && movementsSubTab === 'journal' ? (
            <>
              <Button
                variant="secondary"
                onClick={() => openMovementModal('sortie')}
                disabled={stockItems.length === 0}
                className="border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0"
              >
                <ArrowUpCircle className="w-4 h-4 text-amber-700" />
                Nouvelle sortie
              </Button>
              <Button
                onClick={() => openMovementModal('entree')}
                disabled={stockItems.length === 0}
                className="whitespace-nowrap shrink-0"
              >
                <ArrowDownCircle className="w-4 h-4" />
                Nouvelle entrée
              </Button>
            </>
          ) : (
            <>
              {lowStockItems.length > 0 && section !== 'suppliers' && (
                <Button
                  variant="secondary"
                  onClick={() => openCreatePoModal(lowStockItems)}
                  className="border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0"
                >
                  <ShoppingCart className="w-4 h-4 text-amber-700" />
                  Commander les ruptures ({lowStockItems.length})
                </Button>
              )}
              <Button
                onClick={() => {
                  if (section === 'suppliers') openAddSupplierModal();
                  else if (section === 'orders') openCreatePoModal();
                  else if (section === 'movements' && movementsSubTab === 'assignments') openAssignModal();
                  else openAddItemModal('materiau');
                }}
                className="whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                {section === 'suppliers'
                  ? 'Nouveau fournisseur'
                  : section === 'orders'
                    ? 'Nouveau bon de commande'
                    : section === 'movements' && movementsSubTab === 'assignments'
                      ? 'Affecter du matériel'
                      : 'Nouvel article'}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Inline Feedback Notice */}
      {feedbackMessage && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm font-medium ${
            feedbackMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : feedbackMessage.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-slate-100 border-slate-200 text-slate-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedbackMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : feedbackMessage.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            ) : (
              <Package className="w-4 h-4 text-slate-600 shrink-0" />
            )}
            <span>{feedbackMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMessage(null)}
            className="text-slate-400 hover:text-slate-700 p-1"
            aria-label="Fermer le message"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 4 KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => changeSection('items')}
          className="text-left bg-white border border-slate-200 rounded-2xl p-5 hover:bg-slate-50 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Articles en inventaire</span>
            <Package className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2 font-mono tabular-nums">
            {kpis.totalItems}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {kpis.materialsCount} matériaux · {kpis.equipmentCount} matériel(s)
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            changeSection('status');
            setAlertFilter(alertFilter === 'low' ? 'all' : 'low');
          }}
          className={`text-left bg-white border rounded-2xl p-5 transition-colors ${
            kpis.lowStockCount > 0 ? 'border-amber-300 hover:bg-amber-50/40' : 'border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Alertes stock minimum</span>
            <AlertTriangle className={`w-4 h-4 ${kpis.lowStockCount > 0 ? 'text-amber-600' : 'text-slate-400'}`} />
          </div>
          <p className={`text-2xl font-black mt-2 font-mono tabular-nums ${kpis.lowStockCount > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
            {kpis.lowStockCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {kpis.outStockCount} en rupture · Cliquez pour filtrer
          </p>
        </button>

        <button
          type="button"
          onClick={() => changeSection('orders')}
          className="text-left bg-white border border-slate-200 rounded-2xl p-5 hover:bg-slate-50 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Valeur totale du stock</span>
            <ClipboardList className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2 font-mono tabular-nums">
            {formatCurrency(kpis.totalValuation)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {kpis.openOrdersCount} bon(s) de commande en cours
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            changeSection('suppliers');
          }}
          className="text-left bg-white border border-slate-200 rounded-2xl p-5 hover:bg-slate-50 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Fournisseurs & Mouvements</span>
            <Building2 className="w-4 h-4 text-[#FF6B35]" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2 font-mono tabular-nums">
            {suppliers.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {stockMovements.length} mouvement(s) · {kpis.activeAssignedUnits} en chantier
          </p>
        </button>
      </div>

      {/* 5 Segmented Navigation Tabs (synced with Sidebar Sub-Menus) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200 w-full overflow-x-auto">
          <button
            type="button"
            onClick={() => changeSection('suppliers')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
              section === 'suppliers'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="w-4 h-4 text-[#FF6B35]" />
            Gestion des fournisseurs ({suppliers.length})
          </button>
          <button
            type="button"
            onClick={() => changeSection('items')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
              section === 'items'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Package className="w-4 h-4 text-[#FF6B35]" />
            Gestion des articles ({stockItems.length})
          </button>
          <button
            type="button"
            onClick={() => changeSection('status')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
              section === 'status'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Activity className="w-4 h-4 text-[#FF6B35]" />
            État de stock ({kpis.lowStockCount > 0 ? `${kpis.lowStockCount} alerte${kpis.lowStockCount > 1 ? 's' : ''}` : stockItems.length})
          </button>
          <button
            type="button"
            onClick={() => changeSection('movements')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
              section === 'movements'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowLeftRight className="w-4 h-4 text-[#FF6B35]" />
            Entrées & Sorties ({stockMovements.length})
          </button>
          <button
            type="button"
            onClick={() => changeSection('orders')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
              section === 'orders'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Truck className="w-4 h-4 text-[#FF6B35]" />
            Bons de Commandes ({purchaseOrders.length})
          </button>
        </div>
      </div>

      {/* SECTION 1: GESTION DES FOURNISSEURS */}
      {section === 'suppliers' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={supplierSearchQuery}
                onChange={(e) => setSupplierSearchQuery(e.target.value)}
                placeholder="Rechercher un fournisseur par nom, contact, courriel ou téléphone..."
                className="w-full pl-10 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#FF6B35]"
              />
              {supplierSearchQuery && (
                <button
                  type="button"
                  onClick={() => setSupplierSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                  aria-label="Effacer la recherche"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {unregisteredLegacySuppliers.length > 0 && (
              <Button
                variant="secondary"
                onClick={handleImportLegacySuppliers}
                className="border-orange-200 bg-orange-50 text-orange-900 hover:bg-orange-100 whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4 text-[#FF6B35]" />
                Importer {unregisteredLegacySuppliers.length} fournisseur(s) détecté(s)
              </Button>
            )}
          </div>

          {filteredSuppliers.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-4">
              <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-400">
                <Building2 className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {suppliers.length === 0 ? 'Aucun fournisseur enregistré' : 'Aucun fournisseur ne correspond à votre recherche'}
                </h3>
                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                  Centralisez vos fournisseurs de matériaux et d’équipements pour comparer leurs tarifs par article et générer vos bons de commande en un clic.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                {unregisteredLegacySuppliers.length > 0 && (
                  <Button
                    variant="secondary"
                    onClick={handleImportLegacySuppliers}
                    className="whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" /> Importer les fournisseurs existants ({unregisteredLegacySuppliers.length})
                  </Button>
                )}
                <Button onClick={openAddSupplierModal} className="whitespace-nowrap">
                  <Plus className="w-4 h-4" /> Ajouter un fournisseur
                </Button>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden overflow-x-auto">
              <table className="w-full text-left min-w-[880px]">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="px-5 py-3.5">Fournisseur & Contact</th>
                    <th className="px-4 py-3.5">Coordonnées</th>
                    <th className="px-4 py-3.5">Articles liés</th>
                    <th className="px-4 py-3.5 text-right">Bons de commande</th>
                    <th className="px-4 py-3.5">Délai & Conditions</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredSuppliers.map(sup => (
                    <tr key={sup.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-bold text-slate-900">{sup.name}</div>
                        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                          {sup.contactName && <span>{sup.contactName}</span>}
                          {sup.contactName && sup.address && <span aria-hidden="true">·</span>}
                          {sup.address && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-slate-400" />
                              {sup.address}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-xs text-slate-600 space-y-0.5">
                        {sup.phone && (
                          <div className="flex items-center gap-1.5 font-mono tabular-nums">
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            {sup.phone}
                          </div>
                        )}
                        {sup.email && (
                          <div className="flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-slate-400" />
                            {sup.email}
                          </div>
                        )}
                        {sup.website && (
                          <div className="flex items-center gap-1.5 text-slate-500">
                            <Globe className="w-3.5 h-3.5 text-slate-400" />
                            {sup.website}
                          </div>
                        )}
                        {!sup.phone && !sup.email && !sup.website && (
                          <span className="text-slate-400">Non renseigné</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-xs">
                        <div className="font-bold text-slate-800 font-mono tabular-nums">
                          {sup.linkedItems.length} article(s)
                        </div>
                        {sup.linkedItems.length > 0 && (
                          <div className="text-slate-500 truncate max-w-[200px] mt-0.5">
                            {sup.linkedItems.slice(0, 2).map(i => i.name).join(', ')}
                            {sup.linkedItems.length > 2 ? ` +${sup.linkedItems.length - 2}` : ''}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                        <div className="font-bold text-slate-900">{sup.linkedOrdersCount} BC</div>
                        <div className="text-xs text-slate-500">
                          {formatCurrency(sup.totalOrdered)}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <div className="font-semibold text-slate-800">
                          {sup.leadTimeDays !== undefined ? `${sup.leadTimeDays} jour(s)` : 'Délai n/d'}
                        </div>
                        {sup.paymentTerms && (
                          <div className="text-slate-500 mt-0.5">{sup.paymentTerms}</div>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openCreatePoModal(undefined, sup)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold whitespace-nowrap flex items-center gap-1"
                            title="Créer un bon de commande pour ce fournisseur"
                          >
                            <ShoppingCart className="w-3.5 h-3.5" /> Nouveau BC
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditSupplierModal(sup)}
                            className="p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                            title="Modifier"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSupplier(sup)}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                            title="Supprimer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: GESTION DES ARTICLES */}
      {section === 'items' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un article par nom, référence SKU, fournisseur ou emplacement..."
                className="w-full pl-10 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#FF6B35]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                  aria-label="Effacer la recherche"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setTypeFilter('all')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap ${
                    typeFilter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tous
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter('materiau')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap ${
                    typeFilter === 'materiau' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Matériaux
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter('materiel')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap ${
                    typeFilter === 'materiel' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Matériel
                </button>
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filtrer par catégorie"
                className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-[#FF6B35]"
              >
                <option value="all">Toutes catégories</option>
                {availableCategories.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-4">
              <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-400">
                <Package className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {stockItems.length === 0 ? 'Aucun article enregistré' : 'Aucun article ne correspond aux filtres'}
                </h3>
                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                  {stockItems.length === 0
                    ? 'Créez vos matériaux de chantier et vos équipements avec leurs seuils minimums et tarifs fournisseurs.'
                    : 'Modifiez votre recherche ou vos filtres pour afficher les articles.'}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                <Button onClick={() => openAddItemModal('materiau')} className="whitespace-nowrap">
                  <Plus className="w-4 h-4" /> Ajouter un matériau
                </Button>
                <Button variant="secondary" onClick={() => openAddItemModal('materiel')} className="whitespace-nowrap">
                  <Wrench className="w-4 h-4" /> Ajouter du matériel
                </Button>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden overflow-x-auto">
              <table className="w-full text-left min-w-[900px]">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="px-5 py-3.5">Article / Catégorie</th>
                    <th className="px-4 py-3.5 text-right">Stock actuel</th>
                    <th className="px-4 py-3.5 text-right">Seuil minimum</th>
                    <th className="px-4 py-3.5 text-right">Coût unit.</th>
                    <th className="px-4 py-3.5">Fournisseurs & Tarifs</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredItems.map(item => (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-bold text-slate-900">{item.name}</div>
                        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span>{item.type === 'materiel' ? 'Matériel' : 'Matériau'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.category}</span>
                          {item.sku && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">{item.sku}</span>
                            </>
                          )}
                          {item.location && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{item.location}</span>
                            </>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                        <div className="font-bold text-slate-900">
                          {item.quantityInStock} {item.unit}
                        </div>
                        {item.assignedQty > 0 && (
                          <div className="text-[11px] text-slate-500">
                            {item.availableQty} disp. · {item.assignedQty} affecté
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <div className="font-mono tabular-nums font-bold text-slate-800">
                          {item.minStock} {item.unit}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {item.minStockMode === 'auto'
                            ? `Auto: ${item.avgDailyUsage}/j × (${item.leadTimeDays}+${item.safetyMarginDays}j)`
                            : 'Seuil manuel'}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                        <div className="font-semibold text-slate-800">
                          {formatCurrency(item.effectiveUnitCost)}
                        </div>
                        {item.normalizedSuppliers.length > 1 && item.minUnitCost !== item.maxUnitCost && (
                          <div className="text-[11px] text-slate-500 whitespace-nowrap">
                            {formatCurrency(item.minUnitCost)} – {formatCurrency(item.maxUnitCost)}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {item.normalizedSuppliers.length === 0 ? (
                          <span className="text-slate-400">Non renseigné</span>
                        ) : (
                          <div className="space-y-0.5">
                            <div className="font-semibold text-slate-800">
                              {item.primarySupplier?.supplierName}
                              {item.normalizedSuppliers.length > 1 && (
                                <span className="text-slate-400 font-normal ml-1">
                                  (+{item.normalizedSuppliers.length - 1})
                                </span>
                              )}
                            </div>
                            {item.normalizedSuppliers.length > 1 && item.cheapestSupplier && (
                              <div className="text-[11px] text-emerald-700 font-medium">
                                Meilleur : {item.cheapestSupplier.supplierName} ({formatCurrency(item.cheapestSupplier.unitCost)})
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditItemModal(item)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold whitespace-nowrap flex items-center gap-1"
                            title="Modifier la fiche article et ses fournisseurs"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Modifier
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item)}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                            title="Supprimer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: ÉTAT DE STOCK */}
      {section === 'status' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher par nom, référence SKU, fournisseur ou emplacement..."
                className="w-full pl-10 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#FF6B35]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                  aria-label="Effacer la recherche"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setTypeFilter('all')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap ${
                    typeFilter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tous
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter('materiau')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap ${
                    typeFilter === 'materiau' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Matériaux
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter('materiel')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap ${
                    typeFilter === 'materiel' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Matériel
                </button>
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filtrer par catégorie"
                className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-[#FF6B35]"
              >
                <option value="all">Toutes catégories</option>
                {availableCategories.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>

              <select
                value={alertFilter}
                onChange={(e) => setAlertFilter(e.target.value as 'all' | 'low' | 'out')}
                aria-label="Filtrer par niveau de stock"
                className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-[#FF6B35]"
              >
                <option value="all">Tous les niveaux</option>
                <option value="low">Sous le stock minimum</option>
                <option value="out">En rupture (0)</option>
              </select>
            </div>
          </div>

          {/* Inventory Data Grid */}
          {filteredItems.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-4">
              <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-400">
                <Package className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {stockItems.length === 0 ? 'Aucun article en stock' : 'Aucun article ne correspond aux filtres'}
                </h3>
                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                  {stockItems.length === 0
                    ? 'Ajoutez vos matériaux de chantier et vos équipements pour suivre les quantités, calculer les stocks minimums et générer des bons de commande.'
                    : 'Essayez de modifier votre recherche ou vos filtres pour afficher les articles.'}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                <Button onClick={() => openAddItemModal('materiau')} className="whitespace-nowrap">
                  <Plus className="w-4 h-4" /> Ajouter un matériau
                </Button>
                <Button variant="secondary" onClick={() => openAddItemModal('materiel')} className="whitespace-nowrap">
                  <Wrench className="w-4 h-4" /> Ajouter du matériel
                </Button>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden overflow-x-auto">
              <table className="w-full text-left min-w-[920px]">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="px-5 py-3.5">Article / Catégorie</th>
                    <th className="px-4 py-3.5 text-right">Stock disponible</th>
                    <th className="px-4 py-3.5 text-right">Stock minimum</th>
                    <th className="px-4 py-3.5">État</th>
                    <th className="px-4 py-3.5 text-right">Coût unit.</th>
                    <th className="px-4 py-3.5">Fournisseur</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredItems.map(item => (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-bold text-slate-900">{item.name}</div>
                        <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <span>{item.type === 'materiel' ? 'Matériel' : 'Matériau'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.category}</span>
                          {item.sku && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">{item.sku}</span>
                            </>
                          )}
                          {item.location && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{item.location}</span>
                            </>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleAdjustQuantity(item.id, -1)}
                            disabled={item.quantityInStock <= item.assignedQty}
                            className="p-1 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"
                            title="Retirer 1 du stock"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <div className="min-w-[68px] text-right">
                            <span className="font-mono tabular-nums font-bold text-slate-900">
                              {item.availableQty} {item.unit}
                            </span>
                            {item.type === 'materiel' && item.assignedQty > 0 && (
                              <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                                {item.assignedQty} affecté · {item.quantityInStock} total
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAdjustQuantity(item.id, 1)}
                            className="p-1 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title="Ajouter 1 au stock"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <div className="font-mono tabular-nums font-bold text-slate-800">
                          {item.minStock} {item.unit}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {item.minStockMode === 'auto'
                            ? `Auto: ${item.avgDailyUsage}/j × (${item.leadTimeDays}+${item.safetyMarginDays}j)`
                            : 'Seuil manuel'}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        {item.isOut ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700 whitespace-nowrap">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            Rupture
                          </span>
                        ) : item.isLow ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 whitespace-nowrap">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            Stock bas
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 whitespace-nowrap">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            Normal
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                        <div className="font-semibold text-slate-800">
                          {formatCurrency(item.effectiveUnitCost)}
                        </div>
                        {item.normalizedSuppliers.length > 1 && item.minUnitCost !== item.maxUnitCost && (
                          <div className="text-[11px] text-slate-500 whitespace-nowrap">
                            {formatCurrency(item.minUnitCost)} – {formatCurrency(item.maxUnitCost)}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {item.normalizedSuppliers.length === 0 ? (
                          <span className="text-slate-400">Non renseigné</span>
                        ) : (
                          <div className="space-y-0.5">
                            <div className="font-semibold text-slate-800">
                              {item.primarySupplier?.supplierName}
                              {item.normalizedSuppliers.length > 1 && (
                                <span className="text-slate-400 font-normal ml-1">
                                  (+{item.normalizedSuppliers.length - 1})
                                </span>
                              )}
                            </div>
                            {item.normalizedSuppliers.length > 1 && item.cheapestSupplier && (
                              <div className="text-[11px] text-emerald-700 font-medium">
                                Meilleur : {item.cheapestSupplier.supplierName} ({formatCurrency(item.cheapestSupplier.unitCost)})
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {item.isLow && (
                            <button
                              type="button"
                              onClick={() => openCreatePoModal([item])}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 text-xs font-bold whitespace-nowrap flex items-center gap-1"
                              title="Générer un bon de commande"
                            >
                              <ShoppingCart className="w-3.5 h-3.5" /> Commander
                            </button>
                          )}
                          {item.type === 'materiel' && item.availableQty > 0 && (
                            <button
                              type="button"
                              onClick={() => openAssignModal(item.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold whitespace-nowrap flex items-center gap-1"
                              title="Affecter à une équipe projet"
                            >
                              <HardHat className="w-3.5 h-3.5" /> Affecter
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openMovementModal('entree', item.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold whitespace-nowrap flex items-center gap-1"
                            title="Enregistrer une entrée ou sortie"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" /> Mouvement
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditItemModal(item)}
                            className="p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                            title="Modifier"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item)}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                            title="Supprimer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SECTION 5: BONS DE COMMANDES */}
      {section === 'orders' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={poSearchQuery}
                onChange={(e) => setPoSearchQuery(e.target.value)}
                placeholder="Rechercher par numéro BC, fournisseur, projet ou article..."
                className="w-full pl-10 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#FF6B35]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 overflow-x-auto">
                {(['all', 'brouillon', 'envoyee', 'recue', 'annulee'] as const).map(st => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setPoStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap ${
                      poStatusFilter === st ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st === 'all'
                      ? 'Tous'
                      : st === 'brouillon'
                        ? 'Brouillons'
                        : st === 'envoyee'
                          ? 'Envoyées'
                          : st === 'recue'
                            ? 'Reçues'
                            : 'Annulées'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredPurchaseOrders.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-4">
              <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-400">
                <Truck className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Aucun bon de commande</h3>
                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                  Créez un bon de commande manuel ou générez-en un automatiquement à partir des articles sous leur stock minimum.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                {lowStockItems.length > 0 && (
                  <Button
                    variant="secondary"
                    onClick={() => openCreatePoModal(lowStockItems)}
                    className="border-amber-300 bg-amber-50 text-amber-900 whitespace-nowrap"
                  >
                    <ShoppingCart className="w-4 h-4" /> Générer depuis alertes ({lowStockItems.length})
                  </Button>
                )}
                <Button onClick={() => openCreatePoModal()} className="whitespace-nowrap">
                  <Plus className="w-4 h-4" /> Nouveau bon de commande
                </Button>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden overflow-x-auto">
              <table className="w-full text-left min-w-[860px]">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="px-5 py-3.5">N° Bon / Date</th>
                    <th className="px-4 py-3.5">Fournisseur</th>
                    <th className="px-4 py-3.5">Projet lié</th>
                    <th className="px-4 py-3.5 text-right">Articles</th>
                    <th className="px-4 py-3.5 text-right">Total TTC</th>
                    <th className="px-4 py-3.5">Statut</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredPurchaseOrders.map(po => {
                    const totals = getPoTotals(po);
                    const linkedProj = projects.find(p => p.id === po.projectId);
                    const statusMeta = getPoStatusMeta(po.status);
                    return (
                      <tr key={po.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-3.5">
                          <div className="font-mono font-bold text-slate-900">{po.poNumber}</div>
                          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                            {po.orderDate}
                            {po.expectedDate ? ` · Livraison : ${po.expectedDate}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-bold text-slate-800">{po.supplierName}</div>
                          {(po.supplierEmail || po.supplierPhone) && (
                            <div className="text-xs text-slate-500 mt-0.5">
                              {[po.supplierPhone, po.supplierEmail].filter(Boolean).join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600">
                          {linkedProj ? linkedProj.name : <span className="text-slate-400">Stock général</span>}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700">
                          {po.lines.length} ligne(s)
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums font-bold text-slate-900">
                          {formatCurrency(totals.total)}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={`text-xs font-bold ${statusMeta.className}`}>
                            {statusMeta.label}
                          </span>
                          {po.receivedDate && (
                            <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                              Reçue le {po.receivedDate}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewPo(po)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold whitespace-nowrap flex items-center gap-1"
                              title="Aperçu et export PDF"
                            >
                              <Eye className="w-3.5 h-3.5" /> PDF / Aperçu
                            </button>
                            {(po.status === 'brouillon' || po.status === 'envoyee') && (
                              <button
                                type="button"
                                onClick={() => handleReceivePo(po)}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 text-xs font-bold whitespace-nowrap flex items-center gap-1"
                                title="Réceptionner et mettre à jour le stock"
                              >
                                <Check className="w-3.5 h-3.5" /> Réceptionner
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditPoModal(po)}
                              className="p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                              title="Modifier"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePo(po)}
                              className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                              title="Supprimer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SECTION 4: ENTRÉES & SORTIES (JOURNAL + AFFECTATIONS MATÉRIEL) */}
      {section === 'movements' && (
        <div className="space-y-4">
          {/* Sub-switch between Stock Movements Journal and Project Equipment Assignments */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-white rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setMovementsSubTab('journal')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                  movementsSubTab === 'journal'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Mouvements de stock ({stockMovements.length})
              </button>
              <button
                type="button"
                onClick={() => setMovementsSubTab('assignments')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                  movementsSubTab === 'assignments'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <HardHat className="w-3.5 h-3.5" />
                Affectations matériel chantiers ({equipmentAssignments.filter(a => a.status === 'affecte').length})
              </button>
            </div>
          </div>

          {movementsSubTab === 'journal' && (
            <>
              <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={movementSearchQuery}
                    onChange={(e) => setMovementSearchQuery(e.target.value)}
                    placeholder="Rechercher par article, référence, fournisseur, projet ou note..."
                    className="w-full pl-10 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#FF6B35]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                    {(['all', 'entree', 'sortie', 'ajustement'] as const).map(t => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setMovementTypeFilter(t)}
                        className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap ${
                          movementTypeFilter === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {t === 'all'
                          ? 'Tous'
                          : t === 'entree'
                            ? 'Entrées'
                            : t === 'sortie'
                              ? 'Sorties'
                              : 'Ajustements'}
                      </button>
                    ))}
                  </div>

                  <select
                    value={movementProjectFilter}
                    onChange={(e) => setMovementProjectFilter(e.target.value)}
                    aria-label="Filtrer les mouvements par projet"
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-[#FF6B35] max-w-[220px]"
                  >
                    <option value="all">Tous les chantiers</option>
                    {assignableProjects.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredMovements.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-4">
                  <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-400">
                    <ArrowLeftRight className="w-7 h-7" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Aucun mouvement de stock enregistré</h3>
                    <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                      Enregistrez vos entrées de marchandises, sorties vers les chantiers et ajustements d’inventaire. Les réceptions de bons de commande s’ajoutent automatiquement ici.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                    <Button
                      onClick={() => openMovementModal('entree')}
                      disabled={stockItems.length === 0}
                      className="whitespace-nowrap"
                    >
                      <ArrowDownCircle className="w-4 h-4" /> Nouvelle entrée
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => openMovementModal('sortie')}
                      disabled={stockItems.length === 0}
                      className="whitespace-nowrap"
                    >
                      <ArrowUpCircle className="w-4 h-4" /> Nouvelle sortie
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden overflow-x-auto">
                  <table className="w-full text-left min-w-[900px]">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        <th className="px-5 py-3.5">Date</th>
                        <th className="px-4 py-3.5">Type</th>
                        <th className="px-4 py-3.5">Article</th>
                        <th className="px-4 py-3.5 text-right">Quantité</th>
                        <th className="px-4 py-3.5 text-right">Valeur</th>
                        <th className="px-4 py-3.5">Fournisseur / Chantier</th>
                        <th className="px-4 py-3.5">Référence & Notes</th>
                        <th className="px-5 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredMovements.map(mov => {
                        const linkedProj = mov.projectId ? projects.find(p => p.id === mov.projectId) : undefined;
                        const qtySign =
                          mov.type === 'entree'
                            ? '+'
                            : mov.type === 'sortie'
                              ? '-'
                              : mov.quantity > 0
                                ? '+'
                                : '';
                        const lineVal = Math.abs(Number(mov.quantity) || 0) * (Number(mov.unitCost) || 0);
                        return (
                          <tr key={mov.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="px-5 py-3.5 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                              {mov.date}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              {mov.type === 'entree' ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                                  <ArrowDownCircle className="w-3.5 h-3.5" />
                                  Entrée
                                </span>
                              ) : mov.type === 'sortie' ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700">
                                  <ArrowUpCircle className="w-3.5 h-3.5" />
                                  Sortie
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600">
                                  <ArrowLeftRight className="w-3.5 h-3.5" />
                                  Ajustement
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-bold text-slate-900">{mov.itemName}</div>
                              {mov.sku && <div className="text-[11px] font-mono text-slate-400">{mov.sku}</div>}
                            </td>
                            <td className="px-4 py-3.5 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                              <span
                                className={
                                  mov.type === 'entree' || (mov.type === 'ajustement' && mov.quantity > 0)
                                    ? 'text-emerald-700'
                                    : 'text-amber-700'
                                }
                              >
                                {qtySign}{mov.quantity} {mov.unit}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right font-mono tabular-nums text-xs">
                              <div className="font-semibold text-slate-800">{formatCurrency(lineVal)}</div>
                              {mov.unitCost ? (
                                <div className="text-[11px] text-slate-400">{formatCurrency(mov.unitCost)} / {mov.unit}</div>
                              ) : null}
                            </td>
                            <td className="px-4 py-3.5 text-xs text-slate-600">
                              {mov.supplierName && (
                                <div className="font-semibold text-slate-800">{mov.supplierName}</div>
                              )}
                              {linkedProj ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenProject(linkedProj)}
                                  className="font-bold text-slate-800 hover:text-[#FF6B35] text-left"
                                >
                                  {linkedProj.name}
                                </button>
                              ) : mov.projectName ? (
                                <div className="font-semibold text-slate-700">{mov.projectName}</div>
                              ) : !mov.supplierName ? (
                                <span className="text-slate-400">Stock général</span>
                              ) : null}
                            </td>
                            <td className="px-4 py-3.5 text-xs text-slate-600">
                              {mov.reference && <div className="font-mono font-bold text-slate-800">{mov.reference}</div>}
                              {mov.notes && <div className="text-slate-500">{mov.notes}</div>}
                              {mov.performedByName && (
                                <div className="text-[11px] text-slate-400 mt-0.5">Par {mov.performedByName}</div>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleDeleteMovement(mov)}
                                className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                                title="Supprimer de l'historique"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {movementsSubTab === 'assignments' && (
            <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={assignSearchQuery}
                onChange={(e) => setAssignSearchQuery(e.target.value)}
                placeholder="Rechercher par matériel, projet ou membre d'équipe..."
                className="w-full pl-10 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#FF6B35]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setAssignStatusFilter('affecte')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap ${
                    assignStatusFilter === 'affecte' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  En chantier
                </button>
                <button
                  type="button"
                  onClick={() => setAssignStatusFilter('retourne')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap ${
                    assignStatusFilter === 'retourne' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Retournés
                </button>
                <button
                  type="button"
                  onClick={() => setAssignStatusFilter('all')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap ${
                    assignStatusFilter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tous
                </button>
              </div>

              <select
                value={assignProjectFilter}
                onChange={(e) => setAssignProjectFilter(e.target.value)}
                aria-label="Filtrer par projet"
                className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-[#FF6B35] max-w-[240px]"
              >
                <option value="all">Tous les projets</option>
                {assignableProjects.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>

          {filteredAssignments.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-4">
              <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-400">
                <HardHat className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Aucune affectation de matériel</h3>
                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                  Affectez votre matériel et outillage aux membres d'équipes déjà assignés sur vos projets actifs.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                {assignableEquipmentItems.length === 0 && (
                  <Button variant="secondary" onClick={() => openAddItemModal('materiel')} className="whitespace-nowrap">
                    <Wrench className="w-4 h-4" /> Ajouter d'abord du matériel
                  </Button>
                )}
                <Button onClick={() => openAssignModal()} className="whitespace-nowrap">
                  <Plus className="w-4 h-4" /> Affecter du matériel
                </Button>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden overflow-x-auto">
              <table className="w-full text-left min-w-[860px]">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="px-5 py-3.5">Matériel</th>
                    <th className="px-4 py-3.5 text-right">Qté</th>
                    <th className="px-4 py-3.5">Projet</th>
                    <th className="px-4 py-3.5">Membre d'équipe</th>
                    <th className="px-4 py-3.5">Dates</th>
                    <th className="px-4 py-3.5">Statut</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredAssignments.map(a => {
                    const proj = projects.find(p => p.id === a.projectId);
                    const isOverdue = Boolean(
                      a.status === 'affecte' && a.expectedReturnDate && a.expectedReturnDate < todayIso()
                    );
                    return (
                      <tr key={a.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-3.5">
                          <div className="font-bold text-slate-900">{a.itemName}</div>
                          {a.notes && <div className="text-xs text-slate-500 mt-0.5">{a.notes}</div>}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums font-bold text-slate-900">
                          {a.quantity}
                        </td>
                        <td className="px-4 py-3.5">
                          {proj ? (
                            <button
                              type="button"
                              onClick={() => onOpenProject(proj)}
                              className="font-bold text-slate-800 hover:text-[#FF6B35] text-left"
                            >
                              {a.projectName}
                            </button>
                          ) : (
                            <span className="font-bold text-slate-700">{a.projectName}</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-slate-800">{a.teamMemberName}</div>
                          <div className="text-xs text-slate-400">{a.teamMemberEmail}</div>
                        </td>
                        <td className="px-4 py-3.5 text-xs font-mono tabular-nums text-slate-600">
                          <div>Sortie : {a.assignedDate}</div>
                          {a.returnedDate ? (
                            <div className="text-emerald-700">Retourné : {a.returnedDate}</div>
                          ) : a.expectedReturnDate ? (
                            <div className={isOverdue ? 'text-red-600 font-bold' : 'text-slate-500'}>
                              Prévu : {a.expectedReturnDate}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-4 py-3.5">
                          {a.status === 'affecte' ? (
                            <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${isOverdue ? 'text-red-700' : 'text-amber-700'}`}>
                              <Calendar className="w-3.5 h-3.5" />
                              {isOverdue ? 'Retard retour' : 'En chantier'}
                            </span>
                          ) : (
                            <div>
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Retourné
                              </span>
                              {a.conditionOnReturn && (
                                <div className="text-[11px] text-slate-500">{a.conditionOnReturn}</div>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {a.status === 'affecte' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReturningAssignment(a);
                                  setReturnConditionNote('Bon état');
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 text-xs font-bold whitespace-nowrap flex items-center gap-1"
                              >
                                <RotateCcw className="w-3.5 h-3.5" /> Retourner
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteAssignment(a)}
                              className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                              title="Supprimer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
            </div>
          )}
        </div>
      )}

      {/* MODAL: AJOUTER / MODIFIER ARTICLE + CALCULATEUR STOCK MINIMUM */}
      {showItemModal && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowItemModal(false)}></div>
          <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
              <h3 className="text-lg font-black text-slate-900">
                {editingItemId ? 'Modifier l’article en stock' : 'Nouvel article en stock'}
              </h3>
              <button
                type="button"
                onClick={() => setShowItemModal(false)}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {/* Type selector */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setItemForm(prev => ({ ...prev, type: 'materiau' }))}
                  className={`p-3 rounded-xl border text-left transition-colors flex items-center gap-3 ${
                    itemForm.type === 'materiau'
                      ? 'border-[#FF6B35] bg-orange-50/70 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Package className={`w-5 h-5 ${itemForm.type === 'materiau' ? 'text-[#FF6B35]' : 'text-slate-400'}`} />
                  <div>
                    <div className="text-sm font-bold">Matériau</div>
                    <div className="text-xs text-slate-500">Consommables, tuyaux, agrégats...</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setItemForm(prev => ({ ...prev, type: 'materiel' }))}
                  className={`p-3 rounded-xl border text-left transition-colors flex items-center gap-3 ${
                    itemForm.type === 'materiel'
                      ? 'border-[#FF6B35] bg-orange-50/70 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Wrench className={`w-5 h-5 ${itemForm.type === 'materiel' ? 'text-[#FF6B35]' : 'text-slate-400'}`} />
                  <div>
                    <div className="text-sm font-bold">Matériel / Équipement</div>
                    <div className="text-xs text-slate-500">Outils, pompes, équipements affectables</div>
                  </div>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <Input
                    label="Désignation *"
                    placeholder="Ex: Pompe de puisard PS-C22 ou Tuyau PVC 4 po"
                    value={itemForm.name}
                    onChange={(e) => setItemForm(prev => ({ ...prev, name: e.target.value }))}
                    autoFocus
                  />
                </div>
                <Input
                  label="Référence / SKU"
                  placeholder="Ex: MAT-042"
                  value={itemForm.sku}
                  onChange={(e) => setItemForm(prev => ({ ...prev, sku: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="flex flex-col gap-2 sm:col-span-2">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">Catégorie</label>
                  <select
                    value={itemForm.category}
                    onChange={(e) => setItemForm(prev => ({ ...prev, category: e.target.value }))}
                    className="px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-[#FF6B35]"
                  >
                    {availableCategories.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">Unité</label>
                  <select
                    value={itemForm.unit}
                    onChange={(e) => setItemForm(prev => ({ ...prev, unit: e.target.value }))}
                    className="px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-[#FF6B35]"
                  >
                    {STOCK_UNITS.map(u => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
                <Input
                  label="Qté en stock"
                  type="number"
                  min={0}
                  value={itemForm.quantityInStock}
                  onChange={(e) => setItemForm(prev => ({ ...prev, quantityInStock: Number(e.target.value) }))}
                />
              </div>

              {/* Calculateur de stock minimum */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-[#FF6B35]" />
                    <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                      Calcul du stock minimum
                    </span>
                  </div>
                  <div className="flex items-center gap-1 p-1 bg-white rounded-lg border border-slate-200 w-fit">
                    <button
                      type="button"
                      onClick={() => setItemForm(prev => ({ ...prev, minStockMode: 'auto' }))}
                      className={`px-3 py-1 rounded text-xs font-bold ${
                        itemForm.minStockMode === 'auto' ? 'bg-slate-900 text-white' : 'text-slate-600'
                      }`}
                    >
                      Calcul automatique
                    </button>
                    <button
                      type="button"
                      onClick={() => setItemForm(prev => ({ ...prev, minStockMode: 'manual' }))}
                      className={`px-3 py-1 rounded text-xs font-bold ${
                        itemForm.minStockMode === 'manual' ? 'bg-slate-900 text-white' : 'text-slate-600'
                      }`}
                    >
                      Seuil manuel
                    </button>
                  </div>
                </div>

                {itemForm.minStockMode === 'auto' ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Input
                        label="Utilisation moy. / jour"
                        type="number"
                        min={0}
                        step="0.5"
                        value={itemForm.avgDailyUsage}
                        onChange={(e) => setItemForm(prev => ({ ...prev, avgDailyUsage: Number(e.target.value) }))}
                      />
                      <Input
                        label="Délai livraison (jours)"
                        type="number"
                        min={0}
                        value={itemForm.leadTimeDays}
                        onChange={(e) => setItemForm(prev => ({ ...prev, leadTimeDays: Number(e.target.value) }))}
                      />
                      <Input
                        label="Marge sécurité (jours)"
                        type="number"
                        min={0}
                        value={itemForm.safetyMarginDays}
                        onChange={(e) => setItemForm(prev => ({ ...prev, safetyMarginDays: Number(e.target.value) }))}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 text-xs">
                      <span className="text-slate-600">
                        Formule : ⌈ {itemForm.avgDailyUsage || 0}/j × ({itemForm.leadTimeDays || 0}j + {itemForm.safetyMarginDays || 0}j) ⌉
                      </span>
                      <span className="font-mono tabular-nums font-black text-slate-900 text-sm">
                        Stock minimum calculé : {liveModalMinStock} {itemForm.unit}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                    <Input
                      label={`Seuil minimum manuel (${itemForm.unit})`}
                      type="number"
                      min={0}
                      value={itemForm.manualMinStock}
                      onChange={(e) => setItemForm(prev => ({ ...prev, manualMinStock: Number(e.target.value) }))}
                    />
                    <div className="text-xs text-slate-500 pb-3">
                      Une alerte sera déclenchée dès que le stock disponible atteint ou descend sous ce seuil.
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Coût unitaire de référence / moyen ($ CAD)"
                  type="number"
                  min={0}
                  step="0.01"
                  value={itemForm.unitCost}
                  onChange={(e) => setItemForm(prev => ({ ...prev, unitCost: Number(e.target.value) }))}
                />
                <Input
                  label="Emplacement"
                  placeholder="Ex: Entrepôt Laval / Camion 2"
                  value={itemForm.location}
                  onChange={(e) => setItemForm(prev => ({ ...prev, location: e.target.value }))}
                />
              </div>

              {/* Multi-fournisseurs & Tarifs unitaires */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Truck className="w-4 h-4 text-[#FF6B35]" />
                      <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                        Fournisseurs & Tarifs unitaires ({itemForm.suppliers.length})
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Associez plusieurs fournisseurs avec leurs prix unitaires respectifs pour cet article.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={addSupplierRowToItemForm}
                    className="!py-2 !px-3.5 text-xs whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> Ajouter un fournisseur
                  </Button>
                </div>

                <datalist id="known-stock-suppliers-list">
                  {knownSuppliers.map(s => (
                    <option key={s.name} value={s.name} />
                  ))}
                </datalist>

                {itemForm.suppliers.length === 0 ? (
                  <div className="py-5 px-4 text-center bg-white rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
                    Aucun fournisseur configuré. Cliquez sur « Ajouter un fournisseur » pour enregistrer un ou plusieurs tarifs.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {(() => {
                      const validPrices = itemForm.suppliers
                        .filter(s => s.supplierName.trim())
                        .map(s => Number(s.unitCost) || 0);
                      const minPrice = validPrices.length > 1 ? Math.min(...validPrices) : null;
                      return itemForm.suppliers.map((sup, idx) => {
                        const isCheapest =
                          minPrice !== null &&
                          sup.supplierName.trim() !== '' &&
                          (Number(sup.unitCost) || 0) === minPrice;
                        return (
                          <div
                            key={sup.id}
                            className={`p-3.5 rounded-xl border bg-white space-y-3 ${
                              sup.isPreferred ? 'border-[#FF6B35]/50' : 'border-slate-200'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-xs">
                                <button
                                  type="button"
                                  onClick={() => setPreferredSupplierInItemForm(sup.id)}
                                  className={`inline-flex items-center gap-1 font-bold transition-colors ${
                                    sup.isPreferred ? 'text-[#FF6B35]' : 'text-slate-400 hover:text-slate-700'
                                  }`}
                                  title="Définir comme fournisseur principal"
                                >
                                  <Star className={`w-3.5 h-3.5 ${sup.isPreferred ? 'fill-[#FF6B35]' : ''}`} />
                                  {sup.isPreferred ? 'Principal' : `Fournisseur #${idx + 1}`}
                                </button>
                                {isCheapest && (
                                  <>
                                    <span aria-hidden="true" className="text-slate-300">·</span>
                                    <span className="font-bold text-emerald-700">Meilleur tarif</span>
                                  </>
                                )}
                                {sup.lastPurchaseDate && (
                                  <>
                                    <span aria-hidden="true" className="text-slate-300">·</span>
                                    <span className="text-slate-400 tabular-nums">
                                      Dernier achat : {sup.lastPurchaseDate}
                                    </span>
                                  </>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => removeSupplierRowFromItemForm(sup.id)}
                                className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                                title="Retirer ce fournisseur"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                              <div className="sm:col-span-5">
                                <Input
                                  label="Fournisseur *"
                                  list="known-stock-suppliers-list"
                                  placeholder="Ex: Matériaux Québec"
                                  value={sup.supplierName}
                                  onChange={(e) =>
                                    updateSupplierRowInItemForm(sup.id, { supplierName: e.target.value })
                                  }
                                />
                              </div>
                              <div className="sm:col-span-3">
                                <Input
                                  label="Prix unit. ($)"
                                  type="number"
                                  min={0}
                                  step="0.01"
                                  value={sup.unitCost}
                                  onChange={(e) =>
                                    updateSupplierRowInItemForm(sup.id, { unitCost: Number(e.target.value) })
                                  }
                                />
                              </div>
                              <div className="sm:col-span-2">
                                <Input
                                  label="Réf. fourn."
                                  placeholder="SKU"
                                  value={sup.supplierSku || ''}
                                  onChange={(e) =>
                                    updateSupplierRowInItemForm(sup.id, { supplierSku: e.target.value })
                                  }
                                />
                              </div>
                              <div className="sm:col-span-2">
                                <Input
                                  label="Délai (j)"
                                  type="number"
                                  min={0}
                                  value={sup.leadTimeDays ?? ''}
                                  onChange={(e) =>
                                    updateSupplierRowInItemForm(sup.id, {
                                      leadTimeDays: e.target.value === '' ? undefined : Number(e.target.value)
                                    })
                                  }
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <Input
                                label="Courriel fournisseur"
                                type="email"
                                placeholder="commandes@fournisseur.ca"
                                value={sup.supplierEmail || ''}
                                onChange={(e) =>
                                  updateSupplierRowInItemForm(sup.id, { supplierEmail: e.target.value })
                                }
                              />
                              <Input
                                label="Téléphone fournisseur"
                                placeholder="(514) 555-0199"
                                value={sup.supplierPhone || ''}
                                onChange={(e) =>
                                  updateSupplierRowInItemForm(sup.id, { supplierPhone: e.target.value })
                                }
                              />
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-3 shrink-0">
              <Button variant="secondary" onClick={() => setShowItemModal(false)}>
                Annuler
              </Button>
              <Button onClick={handleSaveItem} disabled={!itemForm.name.trim()}>
                <Check className="w-4 h-4" />
                {editingItemId ? 'Enregistrer' : 'Ajouter au stock'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CRÉER / MODIFIER BON DE COMMANDE */}
      {showPoModal && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowPoModal(false)}></div>
          <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
              <h3 className="text-lg font-black text-slate-900">
                {editingPoId ? `Modifier ${poForm.poNumber}` : `Nouveau bon de commande (${poForm.poNumber})`}
              </h3>
              <button
                type="button"
                onClick={() => setShowPoModal(false)}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {knownSuppliers.length > 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <label className="text-[11px] font-bold text-slate-600 whitespace-nowrap">
                    Fournisseur existant :
                  </label>
                  <select
                    value={
                      knownSuppliers.some(
                        k => k.name.toLowerCase() === poForm.supplierName.trim().toLowerCase()
                      )
                        ? knownSuppliers.find(
                            k => k.name.toLowerCase() === poForm.supplierName.trim().toLowerCase()
                          )?.name || ''
                        : ''
                    }
                    onChange={(e) => {
                      if (!e.target.value) return;
                      const chosen = knownSuppliers.find(k => k.name === e.target.value);
                      applySupplierToPoForm(
                        e.target.value,
                        chosen?.email || '',
                        chosen?.phone || ''
                      );
                    }}
                    className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 outline-none focus:border-[#FF6B35]"
                  >
                    <option value="">Choisir un fournisseur pour appliquer ses tarifs automatiquement...</option>
                    {knownSuppliers.map(s => (
                      <option key={s.name} value={s.name}>
                        {s.name}{s.phone ? ` · ${s.phone}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Input
                  label="Fournisseur *"
                  placeholder="Nom du fournisseur"
                  value={poForm.supplierName}
                  onChange={(e) => applySupplierToPoForm(e.target.value)}
                  autoFocus
                />
                <Input
                  label="Courriel fournisseur"
                  type="email"
                  placeholder="commandes@fournisseur.ca"
                  value={poForm.supplierEmail}
                  onChange={(e) => setPoForm(prev => ({ ...prev, supplierEmail: e.target.value }))}
                />
                <Input
                  label="Téléphone fournisseur"
                  placeholder="(514) 555-0199"
                  value={poForm.supplierPhone}
                  onChange={(e) => setPoForm(prev => ({ ...prev, supplierPhone: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <Input
                  label="N° Bon de commande"
                  value={poForm.poNumber}
                  onChange={(e) => setPoForm(prev => ({ ...prev, poNumber: e.target.value }))}
                />
                <Input
                  label="Date commande"
                  type="date"
                  value={poForm.orderDate}
                  onChange={(e) => setPoForm(prev => ({ ...prev, orderDate: e.target.value }))}
                />
                <Input
                  label="Livraison souhaitée"
                  type="date"
                  value={poForm.expectedDate}
                  onChange={(e) => setPoForm(prev => ({ ...prev, expectedDate: e.target.value }))}
                />
                <div className="flex flex-col gap-2">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">Statut</label>
                  <select
                    value={poForm.status}
                    onChange={(e) => setPoForm(prev => ({ ...prev, status: e.target.value as PurchaseOrderStatus }))}
                    className="px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-[#FF6B35]"
                  >
                    <option value="brouillon">Brouillon</option>
                    <option value="envoyee">Envoyée</option>
                    <option value="recue">Reçue</option>
                    <option value="annulee">Annulée</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">
                    Projet associé (optionnel)
                  </label>
                  <select
                    value={poForm.projectId}
                    onChange={(e) => setPoForm(prev => ({ ...prev, projectId: e.target.value }))}
                    className="px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-[#FF6B35]"
                  >
                    <option value="">Stock général (entrepôt)</option>
                    {assignableProjects.map(p => (
                      <option key={p.id} value={p.id}>{p.name} — {p.clientName}</option>
                    ))}
                  </select>
                </div>
                <Input
                  label="Notes / Instructions de livraison"
                  placeholder="Ex: Livrer au dépôt avant 8h"
                  value={poForm.notes}
                  onChange={(e) => setPoForm(prev => ({ ...prev, notes: e.target.value }))}
                />
              </div>

              {/* Add line bar */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={poCatalogPickId}
                    onChange={(e) => setPoCatalogPickId(e.target.value)}
                    className="flex-1 px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-[#FF6B35]"
                  >
                    <option value="">Sélectionner un article de l’inventaire...</option>
                    {enrichedItems.map(i => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.availableQty}/{i.minStock} {i.unit}{i.isLow ? ' — Stock bas' : ''})
                      </option>
                    ))}
                  </select>
                  <Button variant="secondary" onClick={addCatalogItemToPo} disabled={!poCatalogPickId} className="whitespace-nowrap">
                    <Plus className="w-4 h-4" /> Ajouter du stock
                  </Button>
                  <Button variant="secondary" onClick={addCustomLineToPo} className="whitespace-nowrap">
                    <Plus className="w-4 h-4" /> Ligne libre
                  </Button>
                </div>

                {poForm.lines.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-4">
                    Ajoutez au moins un article depuis votre inventaire ou via une ligne libre.
                  </p>
                ) : (
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[600px]">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                        <tr>
                          <th className="px-3 py-2.5">Article</th>
                          <th className="px-3 py-2.5 w-24">Unité</th>
                          <th className="px-3 py-2.5 w-24 text-right">Qté</th>
                          <th className="px-3 py-2.5 w-28 text-right">Prix unit. ($)</th>
                          <th className="px-3 py-2.5 w-28 text-right">Total HT</th>
                          <th className="w-10"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {poForm.lines.map(line => {
                          const linkedStock = line.stockItemId
                            ? enrichedItems.find(i => i.id === line.stockItemId)
                            : undefined;
                          const itemSuppliers = linkedStock?.normalizedSuppliers || [];
                          return (
                          <tr key={line.id}>
                            <td className="px-3 py-2">
                              <input
                                type="text"
                                value={line.itemName}
                                placeholder="Désignation article"
                                onChange={(e) =>
                                  setPoForm(prev => ({
                                    ...prev,
                                    lines: prev.lines.map(l => (l.id === line.id ? { ...l, itemName: e.target.value } : l))
                                  }))
                                }
                                className="w-full px-2 py-1.5 border border-slate-200 rounded-lg font-medium text-slate-800 outline-none focus:border-[#FF6B35]"
                              />
                              {itemSuppliers.length > 0 && (
                                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                                  <span className="font-semibold text-slate-400">Tarifs :</span>
                                  {itemSuppliers.map((sup, sIdx) => {
                                    const isCurrent =
                                      poForm.supplierName.trim().toLowerCase() ===
                                      sup.supplierName.trim().toLowerCase();
                                    return (
                                      <button
                                        key={sup.id}
                                        type="button"
                                        onClick={() =>
                                          applySupplierToPoForm(
                                            sup.supplierName,
                                            sup.supplierEmail || '',
                                            sup.supplierPhone || ''
                                          )
                                        }
                                        className={`hover:underline font-mono tabular-nums ${
                                          isCurrent ? 'font-bold text-[#FF6B35]' : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                        title={`Passer la commande chez ${sup.supplierName} (${formatCurrency(sup.unitCost)})`}
                                      >
                                        {sIdx > 0 ? '· ' : ''}
                                        {sup.supplierName} {formatCurrency(sup.unitCost)}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="text"
                                value={line.unit}
                                onChange={(e) =>
                                  setPoForm(prev => ({
                                    ...prev,
                                    lines: prev.lines.map(l => (l.id === line.id ? { ...l, unit: e.target.value } : l))
                                  }))
                                }
                                className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-slate-700 outline-none focus:border-[#FF6B35]"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min={1}
                                value={line.quantity}
                                onChange={(e) =>
                                  setPoForm(prev => ({
                                    ...prev,
                                    lines: prev.lines.map(l =>
                                      l.id === line.id ? { ...l, quantity: Number(e.target.value) } : l
                                    )
                                  }))
                                }
                                className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-right font-mono tabular-nums font-bold outline-none focus:border-[#FF6B35]"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                value={line.unitCost}
                                onChange={(e) =>
                                  setPoForm(prev => ({
                                    ...prev,
                                    lines: prev.lines.map(l =>
                                      l.id === line.id ? { ...l, unitCost: Number(e.target.value) } : l
                                    )
                                  }))
                                }
                                className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-right font-mono tabular-nums outline-none focus:border-[#FF6B35]"
                              />
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums font-bold text-slate-900">
                              {formatCurrency((Number(line.quantity) || 0) * (Number(line.unitCost) || 0))}
                            </td>
                            <td className="px-2 py-2 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  setPoForm(prev => ({
                                    ...prev,
                                    lines: prev.lines.filter(l => l.id !== line.id)
                                  }))
                                }
                                className="p-1.5 text-slate-400 hover:text-red-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <div className="w-full sm:w-72 space-y-1 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Sous-total HT</span>
                      <span className="font-mono tabular-nums font-bold">{formatCurrency(poFormTotals.subTotal)}</span>
                    </div>
                    {poFormTotals.rates.isHST ? (
                      <div className="flex justify-between text-slate-500">
                        <span>TVH</span>
                        <span className="font-mono tabular-nums">{formatCurrency(poFormTotals.hst)}</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex justify-between text-slate-500">
                          <span>TPS ({(poFormTotals.rates.gst * 100).toFixed(0)}%)</span>
                          <span className="font-mono tabular-nums">{formatCurrency(poFormTotals.gst)}</span>
                        </div>
                        {poFormTotals.rates.pst > 0 && (
                          <div className="flex justify-between text-slate-500">
                            <span>{poFormTotals.rates.pstName}</span>
                            <span className="font-mono tabular-nums">{formatCurrency(poFormTotals.pst)}</span>
                          </div>
                        )}
                      </>
                    )}
                    <div className="flex justify-between text-sm font-black text-slate-900 pt-1.5 border-t border-slate-200">
                      <span>Total TTC</span>
                      <span className="font-mono tabular-nums">{formatCurrency(poFormTotals.total)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-3 shrink-0">
              <Button variant="secondary" onClick={() => setShowPoModal(false)}>
                Annuler
              </Button>
              <Button
                onClick={handleSavePo}
                disabled={!poForm.supplierName.trim() || poForm.lines.filter(l => l.itemName.trim()).length === 0}
              >
                <FileText className="w-4 h-4" />
                {editingPoId ? 'Enregistrer les modifications' : 'Générer le bon de commande'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: APERÇU & PDF BON DE COMMANDE */}
      {previewPo && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-sm" onClick={() => setPreviewPo(null)}></div>
          <div className="relative w-full max-w-4xl bg-slate-100 rounded-2xl shadow-2xl border border-slate-200 max-h-[94vh] flex flex-col overflow-hidden">
            <div className="bg-white px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="text-base font-black text-slate-900">Aperçu — {previewPo.poNumber}</h3>
                <p className="text-xs text-slate-500">{previewPo.supplierName}</p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={() => window.print()} className="whitespace-nowrap">
                  <Printer className="w-4 h-4" /> Imprimer
                </Button>
                <Button onClick={() => handleDownloadPoPdf(previewPo)} disabled={isExportingPoPdf} className="whitespace-nowrap">
                  {isExportingPoPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  Télécharger PDF
                </Button>
                <button
                  type="button"
                  onClick={() => setPreviewPo(null)}
                  className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto flex-1 flex justify-center">
              <div
                ref={poPrintRef}
                className="w-full max-w-[790px] bg-white p-10 shadow-lg text-slate-900 space-y-6"
              >
                {/* Header */}
                <div className="flex justify-between items-start border-b border-slate-200 pb-6">
                  <div>
                    <LogoGatt size="normal" />
                    <div className="mt-3 text-xs text-slate-600 space-y-0.5">
                      <p className="font-bold text-slate-900">{companyInfo.name}</p>
                      <p>{companyInfo.address}, {companyInfo.city}, {companyInfo.province} {companyInfo.postalCode}</p>
                      <p>{companyInfo.phone} · {companyInfo.email}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <h2 className="text-2xl font-black uppercase tracking-tight text-slate-900">Bon de commande</h2>
                    <p className="font-mono font-bold text-base text-[#FF6B35] mt-1">{previewPo.poNumber}</p>
                    <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
                      Date : {previewPo.orderDate}
                    </p>
                    {previewPo.expectedDate && (
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        Livraison souhaitée : {previewPo.expectedDate}
                      </p>
                    )}
                  </div>
                </div>

                {/* Supplier & Delivery */}
                <div className="grid grid-cols-2 gap-6 text-xs">
                  <div className="p-4 border border-slate-200 rounded-xl space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Fournisseur</p>
                    <p className="text-sm font-bold text-slate-900">{previewPo.supplierName}</p>
                    {previewPo.supplierPhone && <p className="text-slate-600 font-mono">{previewPo.supplierPhone}</p>}
                    {previewPo.supplierEmail && <p className="text-slate-600">{previewPo.supplierEmail}</p>}
                  </div>
                  <div className="p-4 border border-slate-200 rounded-xl space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Destination / Référence</p>
                    <p className="text-sm font-bold text-slate-900">
                      {projects.find(p => p.id === previewPo.projectId)?.name || 'Entrepôt principal'}
                    </p>
                    <p className="text-slate-600">
                      Responsable : {previewPo.createdByName || currentUserName || companyInfo.name}
                    </p>
                  </div>
                </div>

                {/* Lines table */}
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-900 text-white uppercase text-[10px] tracking-wider">
                      <th className="px-3 py-2.5">Description</th>
                      <th className="px-3 py-2.5 text-center">Unité</th>
                      <th className="px-3 py-2.5 text-right">Qté</th>
                      <th className="px-3 py-2.5 text-right">Prix unit.</th>
                      <th className="px-3 py-2.5 text-right">Total HT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {previewPo.lines.map(l => (
                      <tr key={l.id}>
                        <td className="px-3 py-2.5 font-semibold text-slate-900">
                          {l.itemName}
                          {l.sku && <span className="ml-2 text-slate-400 font-mono">({l.sku})</span>}
                        </td>
                        <td className="px-3 py-2.5 text-center text-slate-600">{l.unit}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold">{l.quantity}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatCurrency(l.unitCost)}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold">
                          {formatCurrency(l.quantity * l.unitCost)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Totals */}
                {(() => {
                  const t = getPoTotals(previewPo);
                  return (
                    <div className="flex flex-col sm:flex-row justify-between items-start gap-6 pt-2">
                      <div className="flex-1 text-xs text-slate-600">
                        {previewPo.notes && (
                          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                            <p className="font-bold text-slate-800 mb-1">Notes</p>
                            <p>{previewPo.notes}</p>
                          </div>
                        )}
                      </div>
                      <div className="w-full sm:w-64 space-y-1.5 text-xs">
                        <div className="flex justify-between text-slate-600">
                          <span>Sous-total HT</span>
                          <span className="font-mono tabular-nums font-bold">{formatCurrency(t.subTotal)}</span>
                        </div>
                        {t.rates.isHST ? (
                          <div className="flex justify-between text-slate-500">
                            <span>TVH</span>
                            <span className="font-mono tabular-nums">{formatCurrency(t.hst)}</span>
                          </div>
                        ) : (
                          <>
                            <div className="flex justify-between text-slate-500">
                              <span>TPS ({(t.rates.gst * 100).toFixed(0)}%)</span>
                              <span className="font-mono tabular-nums">{formatCurrency(t.gst)}</span>
                            </div>
                            {t.rates.pst > 0 && (
                              <div className="flex justify-between text-slate-500">
                                <span>{t.rates.pstName}</span>
                                <span className="font-mono tabular-nums">{formatCurrency(t.pst)}</span>
                              </div>
                            )}
                          </>
                        )}
                        <div className="flex justify-between text-sm font-black text-slate-900 pt-2 border-t-2 border-slate-900">
                          <span>TOTAL TTC</span>
                          <span className="font-mono tabular-nums">{formatCurrency(t.total)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <div className="pt-8 border-t border-slate-200 flex justify-between items-end text-[11px] text-slate-500">
                  <div>
                    <p>Signature autorisée : ____________________________</p>
                  </div>
                  <div className="font-mono">
                    {companyInfo.tps ? `TPS: ${companyInfo.tps}` : ''} {companyInfo.tvq ? `· TVQ: ${companyInfo.tvq}` : ''}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: AFFECTER DU MATÉRIEL À UNE ÉQUIPE AFFECTÉE À UN PROJET */}
      {showAssignModal && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowAssignModal(false)}></div>
          <div className="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
              <h3 className="text-lg font-black text-slate-900">Affecter du matériel à un chantier</h3>
              <button
                type="button"
                onClick={() => setShowAssignModal(false)}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {/* Project select */}
              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">
                  1. Projet *
                </label>
                <select
                  value={assignForm.projectId}
                  onChange={(e) => {
                    const nextProjId = e.target.value;
                    const proj = assignableProjects.find(p => p.id === nextProjId);
                    const firstMember = proj?.teamMembers?.[0];
                    const nextEmail = firstMember
                      ? typeof firstMember === 'string'
                        ? firstMember
                        : firstMember.userEmail
                      : '';
                    setAssignForm(prev => ({
                      ...prev,
                      projectId: nextProjId,
                      teamMemberEmail: nextEmail
                    }));
                  }}
                  className="px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-[#FF6B35]"
                >
                  <option value="">Sélectionner un projet...</option>
                  {assignableProjects.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {p.clientName} ({(p.teamMembers || []).length} membre(s))
                    </option>
                  ))}
                </select>
              </div>

              {/* Team member select from selected project */}
              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">
                  2. Membre de l’équipe affectée à ce projet *
                </label>
                {selectedAssignProject && selectedProjectTeamMembers.length === 0 ? (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-2">
                    <p className="font-bold">Aucune personne n’est encore affectée à ce projet.</p>
                    <p>Veuillez d’abord affecter au moins un membre d’équipe dans la fiche du projet.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAssignModal(false);
                        onOpenProject(selectedAssignProject);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-bold hover:bg-slate-800"
                    >
                      Ouvrir la fiche du projet
                    </button>
                  </div>
                ) : (
                  <select
                    value={assignForm.teamMemberEmail}
                    onChange={(e) => setAssignForm(prev => ({ ...prev, teamMemberEmail: e.target.value }))}
                    disabled={!selectedAssignProject}
                    className="px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-[#FF6B35] disabled:bg-slate-100"
                  >
                    <option value="">Sélectionner un membre d’équipe...</option>
                    {selectedProjectTeamMembers.map(m => (
                      <option key={m.email} value={m.email}>
                        {m.name} ({m.roleLabel})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Equipment select */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2 flex flex-col gap-2">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">
                    3. Matériel à affecter *
                  </label>
                  <select
                    value={assignForm.stockItemId}
                    onChange={(e) => setAssignForm(prev => ({ ...prev, stockItemId: e.target.value, quantity: 1 }))}
                    className="px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-[#FF6B35]"
                  >
                    <option value="">Sélectionner du matériel...</option>
                    {assignableEquipmentItems.map(item => (
                      <option key={item.id} value={item.id} disabled={item.availableQty <= 0}>
                        {item.name} — Disponible : {item.availableQty} / {item.quantityInStock} {item.unit}
                      </option>
                    ))}
                  </select>
                </div>

                <Input
                  label="Quantité"
                  type="number"
                  min={1}
                  max={selectedAssignStockItem ? Math.max(1, selectedAssignStockItem.availableQty) : undefined}
                  value={assignForm.quantity}
                  onChange={(e) => setAssignForm(prev => ({ ...prev, quantity: Number(e.target.value) }))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Date d’affectation"
                  type="date"
                  value={assignForm.assignedDate}
                  onChange={(e) => setAssignForm(prev => ({ ...prev, assignedDate: e.target.value }))}
                />
                <Input
                  label="Date de retour prévue"
                  type="date"
                  value={assignForm.expectedReturnDate}
                  onChange={(e) => setAssignForm(prev => ({ ...prev, expectedReturnDate: e.target.value }))}
                />
              </div>

              <Input
                label="Notes / État au départ"
                placeholder="Ex: Avec rallonge et mallette complète"
                value={assignForm.notes}
                onChange={(e) => setAssignForm(prev => ({ ...prev, notes: e.target.value }))}
              />
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-3 shrink-0">
              <Button variant="secondary" onClick={() => setShowAssignModal(false)}>
                Annuler
              </Button>
              <Button
                onClick={handleCreateAssignment}
                disabled={
                  !selectedAssignProject ||
                  !assignForm.teamMemberEmail ||
                  !selectedAssignStockItem ||
                  selectedAssignStockItem.availableQty < 1 ||
                  assignForm.quantity < 1 ||
                  assignForm.quantity > selectedAssignStockItem.availableQty
                }
              >
                <Check className="w-4 h-4" /> Confirmer l’affectation
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: RETOUR MATÉRIEL */}
      {returningAssignment && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setReturningAssignment(null)}></div>
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-lg font-black text-slate-900">Enregistrer le retour du matériel</h3>
            <p className="text-sm text-slate-600">
              <span className="font-bold text-slate-900">{returningAssignment.quantity} × {returningAssignment.itemName}</span>
              {' '}retourné par <span className="font-bold">{returningAssignment.teamMemberName}</span> ({returningAssignment.projectName}).
            </p>
            <Input
              label="État au retour / Remarque"
              value={returnConditionNote}
              onChange={(e) => setReturnConditionNote(e.target.value)}
              placeholder="Ex: Bon état, nettoyé"
            />
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="secondary" onClick={() => setReturningAssignment(null)}>
                Annuler
              </Button>
              <Button onClick={handleConfirmReturnAssignment}>
                <RotateCcw className="w-4 h-4" /> Valider le retour
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: AJOUTER / MODIFIER FOURNISSEUR */}
      {showSupplierModal && (
        <div className="fixed inset-0 z-[115] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowSupplierModal(false)}></div>
          <div className="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
              <h3 className="text-lg font-black text-slate-900">
                {editingSupplierId ? 'Modifier le fournisseur' : 'Nouveau fournisseur'}
              </h3>
              <button
                type="button"
                onClick={() => setShowSupplierModal(false)}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Nom du fournisseur *"
                  placeholder="Ex: Matériaux Laurentides Inc."
                  value={supplierForm.name}
                  onChange={(e) => setSupplierForm(prev => ({ ...prev, name: e.target.value }))}
                />
                <Input
                  label="Personne-ressource"
                  placeholder="Ex: Marc Bouchard"
                  value={supplierForm.contactName}
                  onChange={(e) => setSupplierForm(prev => ({ ...prev, contactName: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Téléphone"
                  placeholder="Ex: (514) 555-0199"
                  value={supplierForm.phone}
                  onChange={(e) => setSupplierForm(prev => ({ ...prev, phone: e.target.value }))}
                />
                <Input
                  label="Courriel"
                  type="email"
                  placeholder="commandes@fournisseur.ca"
                  value={supplierForm.email}
                  onChange={(e) => setSupplierForm(prev => ({ ...prev, email: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Adresse"
                  placeholder="Ex: 1200 boul. Industriel, Laval"
                  value={supplierForm.address}
                  onChange={(e) => setSupplierForm(prev => ({ ...prev, address: e.target.value }))}
                />
                <Input
                  label="Site web"
                  placeholder="Ex: www.fournisseur.ca"
                  value={supplierForm.website}
                  onChange={(e) => setSupplierForm(prev => ({ ...prev, website: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Délai moyen de livraison (jours)"
                  type="number"
                  min={0}
                  value={supplierForm.leadTimeDays}
                  onChange={(e) => setSupplierForm(prev => ({ ...prev, leadTimeDays: Number(e.target.value) }))}
                />
                <Input
                  label="Conditions de paiement"
                  placeholder="Ex: Net 30 jours"
                  value={supplierForm.paymentTerms}
                  onChange={(e) => setSupplierForm(prev => ({ ...prev, paymentTerms: e.target.value }))}
                />
              </div>

              <Input
                label="Notes"
                placeholder="Numéro de compte client, horaires d'entrepôt, escomptes..."
                value={supplierForm.notes}
                onChange={(e) => setSupplierForm(prev => ({ ...prev, notes: e.target.value }))}
              />
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-3 shrink-0">
              <Button variant="secondary" onClick={() => setShowSupplierModal(false)}>
                Annuler
              </Button>
              <Button onClick={handleSaveSupplier} disabled={!supplierForm.name.trim()}>
                <Check className="w-4 h-4" />
                {editingSupplierId ? 'Enregistrer' : 'Ajouter le fournisseur'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: NOUVELLE ENTRÉE / SORTIE DE STOCK */}
      {showMovementModal && (
        <div className="fixed inset-0 z-[115] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowMovementModal(false)}></div>
          <div className="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
              <h3 className="text-lg font-black text-slate-900">
                {movementForm.type === 'entree'
                  ? 'Nouvelle entrée de stock'
                  : movementForm.type === 'sortie'
                    ? 'Nouvelle sortie de stock'
                    : 'Ajustement d’inventaire'}
              </h3>
              <button
                type="button"
                onClick={() => setShowMovementModal(false)}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {/* Type selector */}
              <div className="grid grid-cols-3 gap-2">
                {([
                  { id: 'entree', label: 'Entrée (+)', icon: ArrowDownCircle, active: 'border-emerald-500 bg-emerald-50 text-emerald-900' },
                  { id: 'sortie', label: 'Sortie (-)', icon: ArrowUpCircle, active: 'border-amber-500 bg-amber-50 text-amber-900' },
                  { id: 'ajustement', label: 'Ajustement', icon: ArrowLeftRight, active: 'border-slate-900 bg-slate-100 text-slate-900' }
                ] as const).map(opt => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMovementForm(prev => ({ ...prev, type: opt.id }))}
                      className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                        movementForm.type === opt.id
                          ? opt.active
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">
                  Article concerné *
                </label>
                <select
                  value={movementForm.stockItemId}
                  onChange={(e) => {
                    const chosen = enrichedItems.find(i => i.id === e.target.value);
                    setMovementForm(prev => ({
                      ...prev,
                      stockItemId: e.target.value,
                      unitCost: chosen?.effectiveUnitCost || 0,
                      supplierName: prev.type === 'entree' ? (chosen?.primarySupplier?.supplierName || prev.supplierName) : prev.supplierName
                    }));
                  }}
                  className="px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-[#FF6B35]"
                >
                  <option value="">Sélectionner un article...</option>
                  {enrichedItems.map(item => (
                    <option key={item.id} value={item.id}>
                      {item.name} — Disponible : {item.availableQty} {item.unit}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label={movementForm.type === 'ajustement' ? 'Variation (+/-) *' : 'Quantité *'}
                  type="number"
                  min={movementForm.type === 'ajustement' ? undefined : 1}
                  max={movementForm.type === 'sortie' && selectedMovementItem ? Math.max(1, selectedMovementItem.availableQty) : undefined}
                  value={movementForm.quantity}
                  onChange={(e) => setMovementForm(prev => ({ ...prev, quantity: Number(e.target.value) }))}
                />
                <Input
                  label="Date du mouvement"
                  type="date"
                  value={movementForm.date}
                  onChange={(e) => setMovementForm(prev => ({ ...prev, date: e.target.value }))}
                />
              </div>

              {movementForm.type === 'entree' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-2">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">
                        Fournisseur
                      </label>
                      <input
                        list="movement-suppliers-datalist"
                        value={movementForm.supplierName}
                        onChange={(e) => {
                          const supVal = e.target.value;
                          const matchedOffer = selectedMovementItem ? findSupplierOffer(selectedMovementItem, supVal) : undefined;
                          setMovementForm(prev => ({
                            ...prev,
                            supplierName: supVal,
                            unitCost: matchedOffer ? matchedOffer.unitCost : prev.unitCost
                          }));
                        }}
                        placeholder="Ex: Matériaux Laurentides"
                        className="px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-[#FF6B35]"
                      />
                      <datalist id="movement-suppliers-datalist">
                        {knownSuppliers.map(s => (
                          <option key={s.name} value={s.name} />
                        ))}
                      </datalist>
                    </div>
                    <Input
                      label="Coût unitaire ($)"
                      type="number"
                      min={0}
                      step="0.01"
                      value={movementForm.unitCost}
                      onChange={(e) => setMovementForm(prev => ({ ...prev, unitCost: Number(e.target.value) }))}
                    />
                  </div>
                  {movementForm.supplierName.trim() && (
                    <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={movementForm.updateSupplierPrice}
                        onChange={(e) => setMovementForm(prev => ({ ...prev, updateSupplierPrice: e.target.checked }))}
                        className="rounded border-slate-300 text-[#FF6B35] focus:ring-[#FF6B35]"
                      />
                      Mettre à jour le tarif de « {movementForm.supplierName.trim()} » sur la fiche article
                    </label>
                  )}
                </>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">
                    Chantier / Projet (optionnel)
                  </label>
                  <select
                    value={movementForm.projectId}
                    onChange={(e) => setMovementForm(prev => ({ ...prev, projectId: e.target.value }))}
                    className="px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-[#FF6B35]"
                  >
                    <option value="">Stock général (aucun chantier)</option>
                    {assignableProjects.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <Input
                  label="Référence (BL / Facture / Bon)"
                  placeholder="Ex: BL-2026-042"
                  value={movementForm.reference}
                  onChange={(e) => setMovementForm(prev => ({ ...prev, reference: e.target.value }))}
                />
              </div>

              <Input
                label="Notes / Motif"
                placeholder="Ex: Livraison fournisseur ou sortie consommables chantier"
                value={movementForm.notes}
                onChange={(e) => setMovementForm(prev => ({ ...prev, notes: e.target.value }))}
              />
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-3 shrink-0">
              <Button variant="secondary" onClick={() => setShowMovementModal(false)}>
                Annuler
              </Button>
              <Button
                onClick={handleSaveMovement}
                disabled={
                  !selectedMovementItem ||
                  !movementForm.quantity ||
                  (movementForm.type === 'sortie' && Math.abs(Number(movementForm.quantity)) > selectedMovementItem.availableQty)
                }
              >
                <Check className="w-4 h-4" /> Enregistrer le mouvement
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CONFIRMATION ACTION */}
      {confirmAction && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setConfirmAction(null)}></div>
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-lg font-black text-slate-900">{confirmAction.title}</h3>
            <p className="text-sm text-slate-600">{confirmAction.message}</p>
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="secondary" onClick={() => setConfirmAction(null)}>
                Annuler
              </Button>
              <Button
                variant={confirmAction.tone === 'danger' ? 'danger' : 'primary'}
                onClick={confirmAction.onConfirm}
              >
                {confirmAction.confirmLabel}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StockManagementModule;
