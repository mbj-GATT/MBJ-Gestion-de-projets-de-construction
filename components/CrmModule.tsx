import React, { useEffect, useMemo, useState } from 'react';
import {
  Address,
  AppUser,
  CrmCommunicationEntry,
  CrmCommunicationType,
  CrmContact,
  Project,
  ProjectStatus,
  UserRole
} from '../types';
import { AddressInputForm, Button, formatAddress, Input } from './UI';
import { isQuoteRecord } from '../services/statusUtils';
import {
  Bell,
  Briefcase,
  Building2,
  Calendar,
  ChevronRight,
  Clock,
  Edit3,
  FilePlus,
  FileText,
  Flame,
  LayoutGrid,
  List,
  Mail,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  Plus,
  Search,
  Snowflake,
  Trash2,
  User,
  UserCheck,
  Users,
  X
} from 'lucide-react';

export type CrmPrimaryCategory = 'clients' | 'warm' | 'cold';
export type CrmCategory = CrmPrimaryCategory | 'followups';

interface CrmModuleProps {
  activeCategory: CrmCategory;
  onCategoryChange: (category: CrmCategory) => void;
  contacts: CrmContact[];
  onContactsChange: (contacts: CrmContact[]) => void;
  projects: Project[];
  users: AppUser[];
  onOpenProject: (project: Project) => void;
  onCreateQuoteForContact: (contact: CrmContact) => void;
  currentUserEmail: string;
  currentUserName: string;
  role: UserRole;
  selectedContactIdToOpen?: string | null;
  onSelectedContactHandled?: () => void;
}

interface EnrichedCrmContact {
  contact: CrmContact;
  linkedProjects: Project[];
  staleQuotes: Project[];
  oldestStaleDays: number;
  category: CrmPrimaryCategory;
  signedCount: number;
  quotesCount: number;
  projectsCount: number;
  projectsValue: number;
  quotesOnlyCount: number;
  quotesValue: number;
  totalValue: number;
  isDerivedFromProject: boolean;
}

const SIGNED_CLIENT_STATUSES: ProjectStatus[] = [
  ProjectStatus.SUBMISSION_ACCEPTED,
  ProjectStatus.CONTRACT_SIGNED,
  ProjectStatus.WORKS_STARTED,
  ProjectStatus.WORKS_PAUSED,
  ProjectStatus.WORKS_FINISHED
];

const QUOTE_STATUSES: ProjectStatus[] = [
  ProjectStatus.QUOTE,
  ProjectStatus.DRAFT,
  ProjectStatus.SUBMISSION_SENT,
  ProjectStatus.SUBMISSION_ACCEPTED,
  ProjectStatus.CONTRACT_SENT
];

const PENDING_FOLLOWUP_STATUSES: ProjectStatus[] = [
  ProjectStatus.DRAFT,
  ProjectStatus.QUOTE,
  ProjectStatus.SUBMISSION_SENT,
  ProjectStatus.CONTRACT_SENT
];

const COMMUNICATION_TYPE_META: Record<CrmCommunicationType, { label: string; colorClass: string }> = {
  appel: { label: 'Appel', colorClass: 'text-[#FF6B35] bg-orange-50 border-orange-200' },
  courriel: { label: 'Courriel', colorClass: 'text-sky-700 bg-sky-50 border-sky-200' },
  rencontre: { label: 'Rencontre', colorClass: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  relance: { label: 'Relance', colorClass: 'text-amber-700 bg-amber-50 border-amber-200' },
  autre: { label: 'Autre', colorClass: 'text-slate-600 bg-slate-100 border-slate-200' }
};

const getTodayIsoDate = (): string => new Date().toISOString().split('T')[0];

const normalizeText = (value?: string): string =>
  (value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const normalizeEmail = (value?: string): string => (value || '').trim().toLowerCase();

const emptyAddress = (): Address => ({
  streetNumber: '',
  streetName: '',
  unit: '',
  city: '',
  province: 'QC',
  postalCode: ''
});

const toAddressObject = (addr?: Address | string): Address => {
  if (!addr) return emptyAddress();
  if (typeof addr === 'string') {
    return { streetNumber: '', streetName: addr, unit: '', city: '', province: 'QC', postalCode: '' };
  }
  return {
    streetNumber: addr.streetNumber || '',
    streetName: addr.streetName || '',
    unit: addr.unit || '',
    city: addr.city || '',
    province: addr.province || 'QC',
    postalCode: addr.postalCode || ''
  };
};

const computeProjectAmount = (project: Project): number => {
  const subtotal = (project.tasks || []).reduce(
    (sum, task) => sum + (Number(task.sellingPrice) || 0) * (Number(task.quantity) || 0),
    0
  );
  const discountRate = (Number(project.discountPercentage) || 0) / 100;
  return subtotal * (1 - discountRate);
};

const formatCurrency = (amount: number): string =>
  new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' }).format(amount);

const CATEGORY_META: Record<
  CrmCategory,
  {
    title: string;
    singular: string;
    description: string;
    emptyTitle: string;
    emptyHint: string;
    textColor: string;
    surfaceTint: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  clients: {
    title: 'Clients',
    singular: 'Client',
    description: 'Contacts ayant signé ou accepté au moins une soumission ou un contrat.',
    emptyTitle: 'Aucun client pour le moment',
    emptyHint: 'Un prospect devient automatiquement Client dès qu’une de ses soumissions est acceptée ou signée.',
    textColor: 'text-emerald-700',
    surfaceTint: 'bg-emerald-50 border-emerald-200',
    icon: UserCheck
  },
  warm: {
    title: 'Prospects Chauds',
    singular: 'Prospect Chaud',
    description: 'Contacts pour lesquels au moins une soumission a été créée, en attente de signature.',
    emptyTitle: 'Aucun prospect chaud',
    emptyHint: 'Créez une soumission pour un prospect froid afin qu’il passe automatiquement dans cette liste.',
    textColor: 'text-[#FF6B35]',
    surfaceTint: 'bg-orange-50 border-orange-200',
    icon: Flame
  },
  cold: {
    title: 'Prospects Froids',
    singular: 'Prospect Froid',
    description: 'Contacts enregistrés dans le CRM sans projet ni soumission active (y compris soumissions annulées).',
    emptyTitle: 'Aucun prospect froid',
    emptyHint: 'Ajoutez un nouveau prospect pour démarrer votre suivi commercial avant la création d’une soumission.',
    textColor: 'text-sky-700',
    surfaceTint: 'bg-sky-50 border-sky-200',
    icon: Snowflake
  },
  followups: {
    title: 'Relances',
    singular: 'À relancer',
    description: 'Contacts ayant au moins une soumission en attente datant de plus de 1 mois.',
    emptyTitle: 'Aucune relance en attente',
    emptyHint: 'Les contacts ayant des soumissions en attente de signature depuis plus de 1 mois apparaissent automatiquement ici.',
    textColor: 'text-amber-700',
    surfaceTint: 'bg-amber-50 border-amber-200',
    icon: Clock
  }
};

const CrmModule: React.FC<CrmModuleProps> = ({
  activeCategory,
  onCategoryChange,
  contacts,
  onContactsChange,
  projects,
  users,
  onOpenProject,
  onCreateQuoteForContact,
  currentUserEmail,
  currentUserName,
  role,
  selectedContactIdToOpen,
  onSelectedContactHandled
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [assignedFilter, setAssignedFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [showForm, setShowForm] = useState(false);
  const [editingEntry, setEditingEntry] = useState<EnrichedCrmContact | null>(null);
  const [detailEntry, setDetailEntry] = useState<EnrichedCrmContact | null>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'communication'>('overview');
  const [editingCommId, setEditingCommId] = useState<string | null>(null);
  const [commError, setCommError] = useState<string | null>(null);
  const [commForm, setCommForm] = useState<{
    date: string;
    type: CrmCommunicationType;
    callSummary: string;
    followUpDate: string;
    followUpTime: string;
    specificPoints: string;
  }>({
    date: getTodayIsoDate(),
    type: 'appel',
    callSummary: '',
    followUpDate: '',
    followUpTime: '',
    specificPoints: ''
  });
  const [createdNotice, setCreatedNotice] = useState<{ name: string; category: CrmCategory } | null>(null);
  const [assignmentNotice, setAssignmentNotice] = useState<{ contactName: string; assigneeName: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [formData, setFormData] = useState<{
    name: string;
    company: string;
    email: string;
    phone: string;
    language: 'fr' | 'en';
    assignedToEmail: string;
    address: Address;
    notes: string;
  }>({
    name: '',
    company: '',
    email: '',
    phone: '',
    language: 'fr',
    assignedToEmail: currentUserEmail || '',
    address: emptyAddress(),
    notes: ''
  });

  const assignableUsers = useMemo(() => {
    const map = new Map<string, { email: string; label: string; role: AppUser['role'] }>();
    users
      .filter(u => u.email && (u.role === 'admin' || u.role === 'vendeur'))
      .forEach(u => {
        const key = normalizeEmail(u.email);
        map.set(key, { email: u.email, label: u.name || u.email, role: u.role });
      });
    if (users.length === 0 && currentUserEmail) {
      const key = normalizeEmail(currentUserEmail);
      map.set(key, { email: currentUserEmail, label: currentUserName || currentUserEmail, role: 'admin' });
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label, 'fr'));
  }, [users, currentUserEmail, currentUserName]);

  const isAssignableEmail = (email?: string): boolean => {
    if (!email) return false;
    const normalized = normalizeEmail(email);
    return assignableUsers.some(u => normalizeEmail(u.email) === normalized);
  };

  const getEffectiveAssignedEmail = (contact: CrmContact): string => {
    if (contact.assignedToEmail && isAssignableEmail(contact.assignedToEmail)) {
      const matched = assignableUsers.find(u => normalizeEmail(u.email) === normalizeEmail(contact.assignedToEmail));
      return matched ? matched.email : contact.assignedToEmail;
    }
    if (!contact.assignedToEmail && contact.createdByEmail && isAssignableEmail(contact.createdByEmail)) {
      const matched = assignableUsers.find(u => normalizeEmail(u.email) === normalizeEmail(contact.createdByEmail));
      return matched ? matched.email : contact.createdByEmail;
    }
    return '';
  };

  const getAssignedLabel = (contact: CrmContact): string => {
    const targetEmail = getEffectiveAssignedEmail(contact);
    if (!targetEmail) return 'Non assigné';
    const matched = assignableUsers.find(u => normalizeEmail(u.email) === normalizeEmail(targetEmail));
    if (matched) return matched.label;
    if (contact.assignedToEmail && contact.assignedToName) return contact.assignedToName;
    if (!contact.assignedToEmail && contact.createdByName) return contact.createdByName;
    return targetEmail;
  };

  const enrichedContacts = useMemo<EnrichedCrmContact[]>(() => {
    const matchedProjectIds = new Set<string>();
    const results: EnrichedCrmContact[] = [];

    const nowMs = Date.now();
    const oneMonthCutoff = new Date(nowMs);
    oneMonthCutoff.setMonth(oneMonthCutoff.getMonth() - 1);
    const oneMonthCutoffMs = oneMonthCutoff.getTime();

    const classify = (linked: Project[]): CrmPrimaryCategory => {
      const activeLinked = linked.filter(p => p.status !== ProjectStatus.CANCELLED);
      if (activeLinked.some(p => SIGNED_CLIENT_STATUSES.includes(p.status))) return 'clients';
      if (activeLinked.length > 0) return 'warm';
      return 'cold';
    };

    const extractStaleQuotes = (linked: Project[]): { staleQuotes: Project[]; oldestStaleDays: number } => {
      const stale = linked.filter(p => {
        if (!PENDING_FOLLOWUP_STATUSES.includes(p.status)) return false;
        const createdMs = new Date(p.createdAt).getTime();
        return !isNaN(createdMs) && createdMs < oneMonthCutoffMs;
      });
      const oldestDays = stale.length > 0
        ? Math.max(...stale.map(q => Math.max(1, Math.floor((nowMs - new Date(q.createdAt).getTime()) / (1000 * 60 * 60 * 24)))))
        : 0;
      return { staleQuotes: stale, oldestStaleDays: oldestDays };
    };

    contacts.forEach(contact => {
      const cEmail = normalizeEmail(contact.email);
      const cName = normalizeText(contact.name);

      const linked = projects.filter(p => {
        const pEmail = normalizeEmail(p.clientEmail);
        const pName = normalizeText(p.clientName);
        const emailMatch = cEmail !== '' && pEmail !== '' && cEmail === pEmail;
        const nameMatch = cName !== '' && pName !== '' && cName === pName;
        return emailMatch || nameMatch;
      });

      linked.forEach(p => matchedProjectIds.add(p.id));

      const signedCount = linked.filter(p => SIGNED_CLIENT_STATUSES.includes(p.status)).length;
      const actualProjects = linked.filter(p => !isQuoteRecord(p));
      const actualQuotes = linked.filter(p => isQuoteRecord(p));
      const projectsValue = actualProjects.reduce((acc, p) => acc + computeProjectAmount(p), 0);
      const quotesValue = actualQuotes.reduce((acc, p) => acc + computeProjectAmount(p), 0);
      const totalValue = linked.reduce((acc, p) => acc + computeProjectAmount(p), 0);
      const { staleQuotes, oldestStaleDays } = extractStaleQuotes(linked);

      results.push({
        contact,
        linkedProjects: [...linked].sort(
          (a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
        ),
        staleQuotes,
        oldestStaleDays,
        category: classify(linked),
        signedCount,
        quotesCount: linked.length - signedCount,
        projectsCount: actualProjects.length,
        projectsValue,
        quotesOnlyCount: actualQuotes.length,
        quotesValue,
        totalValue,
        isDerivedFromProject: false
      });
    });

    const derivedMap = new Map<string, Project[]>();
    projects.forEach(p => {
      if (matchedProjectIds.has(p.id)) return;
      const emailKey = normalizeEmail(p.clientEmail);
      const nameKey = normalizeText(p.clientName);
      const key = emailKey ? `email:${emailKey}` : `name:${nameKey || p.id}`;
      const existing = derivedMap.get(key) || [];
      existing.push(p);
      derivedMap.set(key, existing);
    });

    derivedMap.forEach((groupProjects, key) => {
      const sorted = [...groupProjects].sort(
        (a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
      );
      const latest = sorted[0];
      const signedCount = sorted.filter(p => SIGNED_CLIENT_STATUSES.includes(p.status)).length;
      const actualProjects = sorted.filter(p => !isQuoteRecord(p));
      const actualQuotes = sorted.filter(p => isQuoteRecord(p));
      const projectsValue = actualProjects.reduce((acc, p) => acc + computeProjectAmount(p), 0);
      const quotesValue = actualQuotes.reduce((acc, p) => acc + computeProjectAmount(p), 0);
      const totalValue = sorted.reduce((acc, p) => acc + computeProjectAmount(p), 0);
      const { staleQuotes, oldestStaleDays } = extractStaleQuotes(sorted);

      const creatorCanBeAssigned = isAssignableEmail(latest.createdByEmail);
      const derivedContact: CrmContact = {
        id: `derived-${key}`,
        name: latest.clientName || 'Client sans nom',
        email: latest.clientEmail || '',
        phone: latest.clientPhone || '',
        address: latest.address || emptyAddress(),
        language: latest.clientLanguage || 'fr',
        notes: '',
        assignedToEmail: creatorCanBeAssigned ? latest.createdByEmail : undefined,
        assignedToName: creatorCanBeAssigned ? latest.createdByName : undefined,
        createdByEmail: latest.createdByEmail,
        createdByName: latest.createdByName,
        createdAt: latest.createdAt,
        updatedAt: latest.updatedAt
      };

      results.push({
        contact: derivedContact,
        linkedProjects: sorted,
        staleQuotes,
        oldestStaleDays,
        category: classify(sorted),
        signedCount,
        quotesCount: sorted.length - signedCount,
        projectsCount: actualProjects.length,
        projectsValue,
        quotesOnlyCount: actualQuotes.length,
        quotesValue,
        totalValue,
        isDerivedFromProject: true
      });
    });

    return results.sort((a, b) => a.contact.name.localeCompare(b.contact.name, 'fr'));
  }, [contacts, projects, assignableUsers]);

  const roleFilteredEntries = useMemo(() => {
    if (role !== 'admin' || assignedFilter === 'all') return enrichedContacts;
    return enrichedContacts.filter(entry => {
      const effectiveEmail = normalizeEmail(getEffectiveAssignedEmail(entry.contact));
      if (assignedFilter === '__unassigned__') return effectiveEmail === '';
      return effectiveEmail === assignedFilter;
    });
  }, [enrichedContacts, role, assignedFilter, assignableUsers]);

  const counts = useMemo(
    () => ({
      clients: roleFilteredEntries.filter(e => e.category === 'clients').length,
      warm: roleFilteredEntries.filter(e => e.category === 'warm').length,
      cold: roleFilteredEntries.filter(e => e.category === 'cold').length,
      followups: roleFilteredEntries.filter(e => e.staleQuotes.length > 0).length
    }),
    [roleFilteredEntries]
  );

  const visibleEntries = useMemo(() => {
    const q = normalizeText(searchQuery);
    const base = roleFilteredEntries
      .filter(entry =>
        activeCategory === 'followups'
          ? entry.staleQuotes.length > 0
          : entry.category === activeCategory
      )
      .filter(entry => {
        if (!q) return true;
        const fields = [
          entry.contact.name,
          entry.contact.company,
          entry.contact.email,
          entry.contact.phone,
          formatAddress(entry.contact.address),
          entry.contact.notes,
          entry.contact.nextFollowUpDate,
          getAssignedLabel(entry.contact),
          ...(entry.contact.communications || []).flatMap(cm => [cm.callSummary, cm.specificPoints, cm.followUpDate]),
          ...entry.linkedProjects.map(p => p.name)
        ];
        return fields.some(f => normalizeText(f).includes(q));
      });

    if (activeCategory === 'followups') {
      return [...base].sort((a, b) => b.oldestStaleDays - a.oldestStaleDays);
    }
    return base;
  }, [roleFilteredEntries, activeCategory, searchQuery, assignableUsers]);

  const getDefaultAssignedEmailForCurrentUser = (): string => {
    if (!currentUserEmail) return '';
    const matched = assignableUsers.find(u => normalizeEmail(u.email) === normalizeEmail(currentUserEmail));
    return matched ? matched.email : '';
  };

  const resetForm = () => {
    setFormData({
      name: '',
      company: '',
      email: '',
      phone: '',
      language: 'fr',
      assignedToEmail: getDefaultAssignedEmailForCurrentUser(),
      address: emptyAddress(),
      notes: ''
    });
    setEditingEntry(null);
    setFormError(null);
    setShowForm(false);
  };

  const openCreateModal = () => {
    setEditingEntry(null);
    setFormError(null);
    setFormData({
      name: '',
      company: '',
      email: '',
      phone: '',
      language: 'fr',
      assignedToEmail: getDefaultAssignedEmailForCurrentUser(),
      address: emptyAddress(),
      notes: ''
    });
    setShowForm(true);
  };

  const openEditModal = (entry: EnrichedCrmContact) => {
    setEditingEntry(entry);
    setFormError(null);
    setFormData({
      name: entry.contact.name || '',
      company: entry.contact.company || '',
      email: entry.contact.email || '',
      phone: entry.contact.phone || '',
      language: entry.contact.language || 'fr',
      assignedToEmail: getEffectiveAssignedEmail(entry.contact),
      address: toAddressObject(entry.contact.address),
      notes: entry.contact.notes || ''
    });
    setDetailEntry(null);
    setShowForm(true);
  };

  const resetCommForm = () => {
    setCommForm({
      date: getTodayIsoDate(),
      type: 'appel',
      callSummary: '',
      followUpDate: '',
      followUpTime: '',
      specificPoints: ''
    });
    setEditingCommId(null);
    setCommError(null);
  };

  const openDetailModal = (entry: EnrichedCrmContact) => {
    setDetailEntry(entry);
    setDetailTab('overview');
    resetCommForm();
  };

  useEffect(() => {
    if (!selectedContactIdToOpen) return;
    const target = enrichedContacts.find(entry => entry.contact.id === selectedContactIdToOpen);
    if (target) {
      setDetailEntry(target);
      setDetailTab('overview');
      setCommForm({
        date: getTodayIsoDate(),
        type: 'appel',
        callSummary: '',
        followUpDate: '',
        followUpTime: '',
        specificPoints: ''
      });
      setEditingCommId(null);
      setCommError(null);
      onSelectedContactHandled?.();
    }
  }, [selectedContactIdToOpen, enrichedContacts, onSelectedContactHandled]);

  const persistContactPatch = (entry: EnrichedCrmContact, patch: Partial<CrmContact>) => {
    const now = new Date().toISOString();
    if (entry.isDerivedFromProject) {
      const promotedContact: CrmContact = {
        ...entry.contact,
        id: `CRM-${Date.now()}`,
        ...patch,
        updatedAt: now
      };
      onContactsChange([promotedContact, ...contacts]);
      setDetailEntry({ ...entry, contact: promotedContact, isDerivedFromProject: false });
    } else {
      const updatedContact: CrmContact = {
        ...entry.contact,
        ...patch,
        updatedAt: now
      };
      onContactsChange(contacts.map(c => (c.id === entry.contact.id ? updatedContact : c)));
      setDetailEntry({ ...entry, contact: updatedContact });
    }
  };

  const handleAssignContactChange = (entry: EnrichedCrmContact, nextEmail: string) => {
    const cleanEmail = nextEmail.trim();
    const matched = cleanEmail
      ? assignableUsers.find(u => normalizeEmail(u.email) === normalizeEmail(cleanEmail))
      : undefined;
    const prevAssigned = getEffectiveAssignedEmail(entry.contact);
    const nextAssignedEmail = matched?.email;
    const hasChanged = normalizeEmail(nextAssignedEmail) !== normalizeEmail(prevAssigned);

    if (!matched) {
      persistContactPatch(entry, {
        assignedToEmail: undefined,
        assignedToName: undefined,
        assignedAt: undefined,
        assignedByEmail: undefined,
        assignedByName: undefined
      });
      setAssignmentNotice(null);
      return;
    }

    const now = new Date().toISOString();
    const isSelfAssign = normalizeEmail(matched.email) === normalizeEmail(currentUserEmail);
    persistContactPatch(entry, {
      assignedToEmail: matched.email,
      assignedToName: matched.label,
      ...(hasChanged && !isSelfAssign
        ? {
            assignedAt: now,
            assignedByEmail: currentUserEmail || undefined,
            assignedByName: currentUserName || currentUserEmail || undefined
          }
        : hasChanged && isSelfAssign
          ? {
              assignedAt: undefined,
              assignedByEmail: undefined,
              assignedByName: undefined
            }
          : {})
    });

    if (hasChanged && !isSelfAssign) {
      setAssignmentNotice({
        contactName: entry.contact.name,
        assigneeName: matched.label
      });
    }
  };

  const handleNextFollowUpDateChange = (nextDate: string) => {
    if (!detailEntry) return;
    const trimmed = nextDate.trim();
    persistContactPatch(detailEntry, {
      nextFollowUpDate: trimmed || undefined,
      ...(trimmed ? {} : { nextFollowUpTime: undefined })
    });
  };

  const handleNextFollowUpTimeChange = (nextTime: string) => {
    if (!detailEntry) return;
    persistContactPatch(detailEntry, {
      nextFollowUpTime: nextTime.trim() || undefined
    });
  };

  const handleCommFollowUpDateChange = (nextDate: string) => {
    setCommForm(prev => ({ ...prev, followUpDate: nextDate }));
    const trimmed = nextDate.trim();
    if (detailEntry && trimmed) {
      persistContactPatch(detailEntry, {
        nextFollowUpDate: trimmed,
        ...(commForm.followUpTime.trim() ? { nextFollowUpTime: commForm.followUpTime.trim() } : {})
      });
    }
  };

  const handleCommFollowUpTimeChange = (nextTime: string) => {
    setCommForm(prev => ({ ...prev, followUpTime: nextTime }));
    const trimmed = nextTime.trim();
    if (detailEntry && trimmed) {
      persistContactPatch(detailEntry, {
        nextFollowUpTime: trimmed
      });
    }
  };

  const handleSaveCommunication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailEntry) return;

    const trimmedSummary = commForm.callSummary.trim();
    const trimmedPoints = commForm.specificPoints.trim();
    const trimmedFollowUp = commForm.followUpDate.trim();
    const trimmedFollowUpTime = commForm.followUpTime.trim();

    if (!trimmedSummary && !trimmedPoints && !trimmedFollowUp) {
      setCommError('Veuillez saisir un résumé d’appel, des points spécifiques ou une date de relance.');
      return;
    }

    const now = new Date().toISOString();
    const existingList = detailEntry.contact.communications || [];
    const existingItem = editingCommId ? existingList.find(item => item.id === editingCommId) : undefined;

    const entryPayload: CrmCommunicationEntry = {
      id: editingCommId || `COMM-${Date.now()}`,
      date: commForm.date || getTodayIsoDate(),
      type: commForm.type,
      callSummary: trimmedSummary,
      followUpDate: trimmedFollowUp || undefined,
      followUpTime: trimmedFollowUpTime || undefined,
      specificPoints: trimmedPoints || undefined,
      createdByEmail: existingItem?.createdByEmail || currentUserEmail || undefined,
      createdByName: existingItem?.createdByName || currentUserName || undefined,
      createdAt: existingItem?.createdAt || now,
      updatedAt: now
    };

    const nextComms = editingCommId
      ? existingList.map(item => (item.id === editingCommId ? entryPayload : item))
      : [entryPayload, ...existingList];

    persistContactPatch(detailEntry, {
      communications: nextComms,
      ...(trimmedFollowUp ? { nextFollowUpDate: trimmedFollowUp } : {}),
      ...(trimmedFollowUpTime ? { nextFollowUpTime: trimmedFollowUpTime } : {})
    });

    resetCommForm();
  };

  const handleEditCommunication = (comm: CrmCommunicationEntry) => {
    setCommForm({
      date: comm.date || getTodayIsoDate(),
      type: comm.type || 'appel',
      callSummary: comm.callSummary || '',
      followUpDate: comm.followUpDate || '',
      followUpTime: comm.followUpTime || '',
      specificPoints: comm.specificPoints || ''
    });
    setEditingCommId(comm.id);
    setCommError(null);
  };

  const handleDeleteCommunication = (commId: string) => {
    if (!detailEntry) return;
    if (!window.confirm('Supprimer cette entrée de communication ?')) return;
    const nextComms = (detailEntry.contact.communications || []).filter(item => item.id !== commId);
    persistContactPatch(detailEntry, { communications: nextComms });
    if (editingCommId === commId) {
      resetCommForm();
    }
  };

  const handleSaveContact = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = formData.name.trim();
    if (!trimmedName) {
      setFormError('Le nom du prospect ou du client est obligatoire.');
      return;
    }

    const trimmedEmail = formData.email.trim();
    const editingId = editingEntry && !editingEntry.isDerivedFromProject ? editingEntry.contact.id : null;

    const duplicate = contacts.find(c => {
      if (editingId && c.id === editingId) return false;
      const emailDup = trimmedEmail && c.email && normalizeEmail(c.email) === normalizeEmail(trimmedEmail);
      const nameDup = normalizeText(c.name) === normalizeText(trimmedName);
      return Boolean(emailDup || (!trimmedEmail && !c.email && nameDup));
    });

    if (duplicate) {
      setFormError(`Un contact similaire (${duplicate.name}) existe déjà dans le CRM.`);
      return;
    }

    const now = new Date().toISOString();
    const creatorEmail = editingEntry?.contact.createdByEmail || currentUserEmail || undefined;
    const creatorName = editingEntry?.contact.createdByName || currentUserName || undefined;
    const selectedAssignable = formData.assignedToEmail.trim()
      ? assignableUsers.find(u => normalizeEmail(u.email) === normalizeEmail(formData.assignedToEmail))
      : undefined;
    const resolvedAssignedEmail = selectedAssignable?.email;
    const resolvedAssignedName = selectedAssignable?.label;
    const prevAssignedEmail = editingEntry ? getEffectiveAssignedEmail(editingEntry.contact) : '';
    const assignmentChanged = normalizeEmail(resolvedAssignedEmail) !== normalizeEmail(prevAssignedEmail);
    const isAssignedToOther = Boolean(
      resolvedAssignedEmail && normalizeEmail(resolvedAssignedEmail) !== normalizeEmail(currentUserEmail)
    );
    const isNewAssignmentToOther = isAssignedToOther && (!editingEntry || assignmentChanged);

    const savedContact: CrmContact = {
      id: editingId || `CRM-${Date.now()}`,
      name: trimmedName,
      company: formData.company.trim() || undefined,
      email: trimmedEmail || undefined,
      phone: formData.phone.trim() || undefined,
      language: formData.language,
      assignedToEmail: resolvedAssignedEmail,
      assignedToName: resolvedAssignedName,
      assignedAt: !resolvedAssignedEmail
        ? undefined
        : isNewAssignmentToOther
          ? now
          : assignmentChanged
            ? undefined
            : editingEntry?.contact.assignedAt,
      assignedByEmail: !resolvedAssignedEmail
        ? undefined
        : isNewAssignmentToOther
          ? (currentUserEmail || undefined)
          : assignmentChanged
            ? undefined
            : editingEntry?.contact.assignedByEmail,
      assignedByName: !resolvedAssignedEmail
        ? undefined
        : isNewAssignmentToOther
          ? (currentUserName || currentUserEmail || undefined)
          : assignmentChanged
            ? undefined
            : editingEntry?.contact.assignedByName,
      address: formData.address,
      notes: formData.notes.trim() || undefined,
      nextFollowUpDate: editingEntry?.contact.nextFollowUpDate,
      nextFollowUpTime: editingEntry?.contact.nextFollowUpTime,
      communications: editingEntry?.contact.communications,
      createdByEmail: creatorEmail,
      createdByName: creatorName,
      createdAt: editingEntry?.contact.createdAt || now,
      updatedAt: now
    };

    const nextContacts = editingId
      ? contacts.map(c => (c.id === editingId ? savedContact : c))
      : [savedContact, ...contacts];

    onContactsChange(nextContacts);

    if (isNewAssignmentToOther && resolvedAssignedName) {
      setAssignmentNotice({
        contactName: savedContact.name,
        assigneeName: resolvedAssignedName
      });
    }

    const hasLinkedSigned = projects.some(p => {
      if (p.status === ProjectStatus.CANCELLED) return false;
      const emailMatch = savedContact.email && p.clientEmail && normalizeEmail(savedContact.email) === normalizeEmail(p.clientEmail);
      const nameMatch = normalizeText(savedContact.name) === normalizeText(p.clientName);
      return (emailMatch || nameMatch) && SIGNED_CLIENT_STATUSES.includes(p.status);
    });
    const hasAnyProject = projects.some(p => {
      if (p.status === ProjectStatus.CANCELLED) return false;
      const emailMatch = savedContact.email && p.clientEmail && normalizeEmail(savedContact.email) === normalizeEmail(p.clientEmail);
      const nameMatch = normalizeText(savedContact.name) === normalizeText(p.clientName);
      return emailMatch || nameMatch;
    });
    const resolvedCategory: CrmCategory = hasLinkedSigned ? 'clients' : hasAnyProject ? 'warm' : 'cold';

    if (resolvedCategory !== activeCategory) {
      setCreatedNotice({ name: savedContact.name, category: resolvedCategory });
    } else {
      setCreatedNotice(null);
    }

    resetForm();
  };

  const handleDeleteContact = (entry: EnrichedCrmContact) => {
    if (entry.isDerivedFromProject) return;
    if (!window.confirm(`Supprimer la fiche CRM de « ${entry.contact.name} » ?`)) return;
    onContactsChange(contacts.filter(c => c.id !== entry.contact.id));
    if (detailEntry?.contact.id === entry.contact.id) {
      setDetailEntry(null);
    }
  };

  const openMap = (address?: Address | string) => {
    const str = formatAddress(address);
    if (!str) return;
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(str)}`, '_blank');
  };

  const activeMeta = CATEGORY_META[activeCategory];
  const ActiveIcon = activeMeta.icon;

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* En-tête */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="flex items-start gap-4">
          <div className={`p-3 rounded-xl border ${activeMeta.surfaceTint} ${activeMeta.textColor} shrink-0`}>
            <ActiveIcon className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
              <span>CRM</span>
              <span aria-hidden="true">/</span>
              <span className="text-slate-600">{activeMeta.title}</span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-black text-slate-900 tracking-tight mt-0.5">
              {activeMeta.title}
            </h1>
            <p className="text-slate-500 text-sm mt-1">{activeMeta.description}</p>
          </div>
        </div>

        <Button
          onClick={openCreateModal}
          className="bg-[#FF6B35] hover:bg-[#e85a20] text-white whitespace-nowrap shrink-0 h-11 px-5"
        >
          <Plus className="w-4 h-4" /> Nouveau Prospect / Client
        </Button>
      </div>

      {/* Bannière d'information après ajout dans une autre catégorie automatique */}
      {createdNotice && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm">
          <p className="text-slate-700">
            <strong className="text-slate-900">{createdNotice.name}</strong> a été enregistré et classé automatiquement dans{' '}
            <strong className={CATEGORY_META[createdNotice.category].textColor}>
              {CATEGORY_META[createdNotice.category].title}
            </strong>
            .
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                onCategoryChange(createdNotice.category);
                setCreatedNotice(null);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 whitespace-nowrap"
            >
              Voir dans {CATEGORY_META[createdNotice.category].title}
            </button>
            <button
              onClick={() => setCreatedNotice(null)}
              className="p-1 text-slate-400 hover:text-slate-600"
              aria-label="Fermer la notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Bannière d'information lorsqu'un contact est affecté à un vendeur */}
      {assignmentNotice && (
        <div className="flex items-center justify-between gap-3 bg-orange-50 border border-orange-200 rounded-xl px-4 py-3 text-sm">
          <div className="flex items-center gap-2.5 text-slate-800">
            <Bell className="w-4 h-4 text-[#FF6B35] shrink-0" />
            <p>
              <strong className="text-slate-900">{assignmentNotice.contactName}</strong> a été affecté à{' '}
              <strong className="text-[#FF6B35]">{assignmentNotice.assigneeName}</strong>. Une notification lui sera affichée automatiquement.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAssignmentNotice(null)}
            className="p-1 text-slate-400 hover:text-slate-600 shrink-0"
            aria-label="Fermer la notification d'affectation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Barre de navigation des 3 segments + recherche */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200 overflow-x-auto">
          {(['clients', 'warm', 'cold', 'followups'] as CrmCategory[]).map(cat => {
            const meta = CATEGORY_META[cat];
            const Icon = meta.icon;
            const isSelected = activeCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => {
                  onCategoryChange(cat);
                  setCreatedNotice(null);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isSelected ? meta.textColor : 'text-slate-400'}`} />
                <span>{meta.title}</span>
                <span className="font-mono tabular-nums text-[11px] text-slate-400">
                  ({counts[cat]})
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          <div className="relative flex-1 min-w-[200px] lg:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher nom, courriel, ville..."
              className="w-full pl-10 pr-8 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#FF6B35]"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                aria-label="Effacer la recherche"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {role === 'admin' && (
            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2.5 shrink-0">
              <User className="w-4 h-4 text-[#FF6B35] shrink-0" />
              <select
                value={assignedFilter}
                onChange={(e) => setAssignedFilter(e.target.value)}
                aria-label="Filtrer par affectation"
                className="text-xs font-bold text-slate-700 bg-transparent outline-none cursor-pointer pr-1"
              >
                <option value="all">Affecté à : Tous</option>
                {assignableUsers.map(u => (
                  <option key={u.email} value={normalizeEmail(u.email)}>
                    {u.label} ({u.role === 'admin' ? 'Admin' : 'Vendeur'})
                  </option>
                ))}
                <option value="__unassigned__">Non assigné</option>
              </select>
              {assignedFilter !== 'all' && (
                <button
                  onClick={() => setAssignedFilter('all')}
                  className="text-slate-400 hover:text-[#FF6B35] p-0.5"
                  title="Réinitialiser le filtre d'affectation"
                  aria-label="Réinitialiser le filtre d'affectation"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          <div className="flex bg-white rounded-xl p-1 border border-slate-200 shrink-0">
            <button
              onClick={() => setViewMode('table')}
              className={`p-2 rounded-lg transition-colors ${viewMode === 'table' ? 'bg-[#FF6B35] text-white' : 'text-slate-400 hover:text-slate-600'}`}
              title="Vue tableau"
              aria-label="Vue tableau"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-lg transition-colors ${viewMode === 'grid' ? 'bg-[#FF6B35] text-white' : 'text-slate-400 hover:text-slate-600'}`}
              title="Vue cartes"
              aria-label="Vue cartes"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Liste / Tableau CRM */}
      {visibleEntries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center">
          <ActiveIcon className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">{activeMeta.emptyTitle}</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto mt-1 mb-6">
            {searchQuery || (role === 'admin' && assignedFilter !== 'all')
              ? 'Aucun contact ne correspond à vos filtres dans cette catégorie.'
              : activeMeta.emptyHint}
          </p>
          <Button onClick={openCreateModal} className="mx-auto">
            <Plus className="w-4 h-4" /> Ajouter un prospect / client
          </Button>
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden overflow-x-auto">
          <table className="w-full text-left min-w-[820px]">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Contact</th>
                <th className="px-5 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Statut</th>
                <th className="px-5 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Coordonnées</th>
                <th className="px-5 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Adresse</th>
                <th className="px-5 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Projets / Soumissions</th>
                <th className="px-5 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleEntries.map(entry => {
                const { contact, staleQuotes, oldestStaleDays, projectsCount, projectsValue, quotesOnlyCount, quotesValue, category, isDerivedFromProject } = entry;
                const catMeta = CATEGORY_META[category];
                const StatusIcon = catMeta.icon;
                const formattedAddress = formatAddress(contact.address);
                const staleValue = staleQuotes.reduce((sum, q) => sum + computeProjectAmount(q), 0);
                return (
                  <tr
                    key={contact.id}
                    onClick={() => openDetailModal(entry)}
                    className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                  >
                    <td className="px-5 py-3.5 align-middle">
                      <div className="font-bold text-sm text-slate-900">{contact.name}</div>
                      {contact.company && (
                        <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                          <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{contact.company}</span>
                        </div>
                      )}
                      <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                        <User className="w-3 h-3 shrink-0" />
                        <span>Affecté à : {getAssignedLabel(contact)}</span>
                      </div>
                      {contact.nextFollowUpDate && (
                        <div className="text-[11px] font-mono tabular-nums font-bold text-[#FF6B35] flex items-center gap-1 mt-0.5">
                          <Calendar className="w-3 h-3 shrink-0" />
                          <span>
                            À contacter le : {contact.nextFollowUpDate}
                            {contact.nextFollowUpTime ? ` à ${contact.nextFollowUpTime}` : ''}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 align-middle">
                      <div className={`inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap ${catMeta.textColor}`}>
                        <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{catMeta.singular}</span>
                      </div>
                      {staleQuotes.length > 0 && (
                        <div className="text-[11px] font-mono tabular-nums font-bold text-amber-700 mt-0.5">
                          À relancer · +{oldestStaleDays} j
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 align-middle text-xs text-slate-600 space-y-1">
                      {contact.email ? (
                        <div className="truncate max-w-[200px]">{contact.email}</div>
                      ) : (
                        <span className="text-slate-300">Sans courriel</span>
                      )}
                      {contact.phone && <div className="font-mono tabular-nums text-slate-500">{contact.phone}</div>}
                    </td>
                    <td className="px-5 py-3.5 align-middle text-xs text-slate-500 max-w-[220px]">
                      <span className="line-clamp-2">{formattedAddress || 'Non renseignée'}</span>
                    </td>
                    <td className="px-5 py-3.5 align-middle text-right">
                      {activeCategory === 'followups' ? (
                        <>
                          <div className="font-mono tabular-nums text-sm font-bold text-amber-700">
                            {formatCurrency(staleValue)}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-500">
                            {staleQuotes.length} soumission{staleQuotes.length > 1 ? 's' : ''} &gt; 1 mois
                          </div>
                        </>
                      ) : projectsCount === 0 && quotesOnlyCount === 0 ? (
                        <>
                          <div className="font-mono tabular-nums text-sm font-bold text-slate-400">—</div>
                          <div className="text-[11px] text-slate-400">Aucun dossier</div>
                        </>
                      ) : (
                        <div className="space-y-1">
                          {projectsCount > 0 && (
                            <div className="flex items-center justify-end gap-2 font-mono tabular-nums text-xs">
                              <span className="font-bold text-emerald-700">
                                {projectsCount} projet{projectsCount > 1 ? 's' : ''}
                              </span>
                              <span className="font-bold text-slate-900">
                                {formatCurrency(projectsValue)}
                              </span>
                            </div>
                          )}
                          {quotesOnlyCount > 0 && (
                            <div className="flex items-center justify-end gap-2 font-mono tabular-nums text-xs">
                              <span className="font-bold text-[#FF6B35]">
                                {quotesOnlyCount} soumission{quotesOnlyCount > 1 ? 's' : ''}
                              </span>
                              <span className="font-bold text-slate-700">
                                {formatCurrency(quotesValue)}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 align-middle text-right" onClick={e => e.stopPropagation()}>
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => onCreateQuoteForContact(contact)}
                          className="px-2.5 py-1.5 rounded-lg bg-orange-50 text-[#FF6B35] hover:bg-orange-100 text-xs font-bold whitespace-nowrap flex items-center gap-1"
                          title="Créer une soumission pour ce contact"
                        >
                          <FilePlus className="w-3.5 h-3.5" /> Soumission
                        </button>
                        <button
                          onClick={() => openEditModal(entry)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                          title="Modifier la fiche"
                          aria-label="Modifier la fiche"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {!isDerivedFromProject && (
                          <button
                            onClick={() => handleDeleteContact(entry)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                            title="Supprimer du CRM"
                            aria-label="Supprimer du CRM"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleEntries.map(entry => {
            const { contact, staleQuotes, oldestStaleDays, projectsCount, projectsValue, quotesOnlyCount, quotesValue, category, isDerivedFromProject } = entry;
            const catMeta = CATEGORY_META[category];
            const StatusIcon = catMeta.icon;
            const formattedAddress = formatAddress(contact.address);
            const staleValue = staleQuotes.reduce((sum, q) => sum + computeProjectAmount(q), 0);

            return (
              <div
                key={contact.id}
                onClick={() => openDetailModal(entry)}
                className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-[#FF6B35] transition-colors cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <div className={`inline-flex items-center gap-1.5 text-xs font-bold ${catMeta.textColor}`}>
                          <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{catMeta.singular}</span>
                        </div>
                        {staleQuotes.length > 0 && (
                          <span className="text-[11px] font-mono tabular-nums font-bold text-amber-700">
                            · Relance +{oldestStaleDays} j
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-black text-slate-900 truncate">{contact.name}</h3>
                      {contact.company && (
                        <p className="text-xs text-slate-500 font-medium truncate">{contact.company}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
                      <button
                        onClick={() => openEditModal(entry)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                        title="Modifier"
                        aria-label="Modifier"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {!isDerivedFromProject && (
                        <button
                          onClick={() => handleDeleteContact(entry)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                          title="Supprimer"
                          aria-label="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600">
                    {contact.email && (
                      <div className="flex items-center gap-2 truncate">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{contact.email}</span>
                      </div>
                    )}
                    {contact.phone && (
                      <div className="flex items-center gap-2 font-mono tabular-nums">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{contact.phone}</span>
                      </div>
                    )}
                    {formattedAddress && (
                      <div className="flex items-start gap-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span className="line-clamp-2">{formattedAddress}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-slate-500">
                      <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">Affecté à : {getAssignedLabel(contact)}</span>
                    </div>
                    {contact.nextFollowUpDate && (
                      <div className="flex items-center gap-2 font-mono tabular-nums font-bold text-[#FF6B35]">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          À contacter le : {contact.nextFollowUpDate}
                          {contact.nextFollowUpTime ? ` à ${contact.nextFollowUpTime}` : ''}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="text-xs font-mono tabular-nums space-y-0.5 min-w-0">
                    {activeCategory === 'followups' ? (
                      <div className="text-amber-700 font-bold">
                        {staleQuotes.length} soumission{staleQuotes.length > 1 ? 's' : ''} · {formatCurrency(staleValue)}
                      </div>
                    ) : projectsCount === 0 && quotesOnlyCount === 0 ? (
                      <div className="text-slate-400 font-sans">Aucun projet ni soumission</div>
                    ) : (
                      <>
                        {projectsCount > 0 && (
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-emerald-700">
                              {projectsCount} projet{projectsCount > 1 ? 's' : ''}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span className="font-bold text-slate-900">{formatCurrency(projectsValue)}</span>
                          </div>
                        )}
                        {quotesOnlyCount > 0 && (
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-[#FF6B35]">
                              {quotesOnlyCount} soumission{quotesOnlyCount > 1 ? 's' : ''}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span className="font-bold text-slate-700">{formatCurrency(quotesValue)}</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onCreateQuoteForContact(contact);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-orange-50 text-[#FF6B35] hover:bg-orange-100 text-xs font-bold whitespace-nowrap flex items-center gap-1"
                  >
                    <FilePlus className="w-3.5 h-3.5" /> Soumission
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Fiche Détaillée */}
      {detailEntry && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setDetailEntry(null)} />
          <div className="relative w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4">
              <div>
                <div className={`inline-flex items-center gap-1.5 text-xs font-bold mb-1 ${CATEGORY_META[detailEntry.category].textColor}`}>
                  {React.createElement(CATEGORY_META[detailEntry.category].icon, { className: 'w-3.5 h-3.5' })}
                  <span>{CATEGORY_META[detailEntry.category].singular}</span>
                </div>
                <h2 className="text-2xl font-black text-slate-900">{detailEntry.contact.name}</h2>
                {detailEntry.contact.company && (
                  <p className="text-sm text-slate-500 font-medium">{detailEntry.contact.company}</p>
                )}
              </div>
              <button
                onClick={() => setDetailEntry(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Onglets de la fiche client / prospect */}
            <div className="px-6 bg-slate-50 border-b border-slate-200 flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDetailTab('overview')}
                className={`px-4 py-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
                  detailTab === 'overview'
                    ? 'border-[#FF6B35] text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Fiche & Dossiers</span>
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('communication')}
                className={`px-4 py-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
                  detailTab === 'communication'
                    ? 'border-[#FF6B35] text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#FF6B35]" />
                <span>Communication / prospection</span>
                <span className="font-mono tabular-nums text-[11px] text-slate-400">
                  ({(detailEntry.contact.communications || []).length})
                </span>
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              {detailTab === 'overview' ? (
                <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Coordonnées</p>
                  {detailEntry.contact.email ? (
                    <a
                      href={`mailto:${detailEntry.contact.email}`}
                      className="flex items-center gap-2 text-slate-700 hover:text-[#FF6B35] font-medium break-all"
                    >
                      <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                      {detailEntry.contact.email}
                    </a>
                  ) : (
                    <p className="text-xs text-slate-400">Aucun courriel</p>
                  )}
                  {detailEntry.contact.phone ? (
                    <a
                      href={`tel:${detailEntry.contact.phone}`}
                      className="flex items-center gap-2 text-slate-700 hover:text-[#FF6B35] font-mono tabular-nums font-medium"
                    >
                      <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                      {detailEntry.contact.phone}
                    </a>
                  ) : (
                    <p className="text-xs text-slate-400">Aucun téléphone</p>
                  )}
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Adresse</p>
                  {formatAddress(detailEntry.contact.address) ? (
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-slate-700 font-medium">{formatAddress(detailEntry.contact.address)}</p>
                      <button
                        onClick={() => openMap(detailEntry.contact.address)}
                        className="p-1.5 rounded-lg bg-white border border-slate-200 text-[#FF6B35] hover:bg-orange-50 shrink-0"
                        title="Ouvrir dans Google Maps"
                      >
                        <Navigation className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">Adresse non renseignée</p>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                    <User className="w-4 h-4 text-[#FF6B35] shrink-0" />
                    <span>Affecté à :</span>
                  </div>
                  <select
                    value={getEffectiveAssignedEmail(detailEntry.contact)}
                    onChange={(e) => handleAssignContactChange(detailEntry, e.target.value)}
                    aria-label="Affecté à"
                    className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-800 outline-none focus:border-[#FF6B35] cursor-pointer sm:min-w-[240px]"
                  >
                    <option value="">Non assigné</option>
                    {assignableUsers.map(u => (
                      <option key={u.email} value={u.email}>
                        {u.label} ({u.role === 'admin' ? 'Admin' : 'Vendeur'})
                      </option>
                    ))}
                  </select>
                </div>
                {assignmentNotice && assignmentNotice.contactName === detailEntry.contact.name && (
                  <p className="text-xs font-medium text-[#FF6B35] flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5 shrink-0" />
                    <span>Notification enregistrée pour {assignmentNotice.assigneeName}.</span>
                  </p>
                )}
              </div>

              {detailEntry.contact.notes && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Notes</p>
                  <p className="text-sm text-slate-700 whitespace-pre-line">{detailEntry.contact.notes}</p>
                </div>
              )}

              {(() => {
                const clientProjects = detailEntry.linkedProjects.filter(p => !isQuoteRecord(p));
                const clientQuotes = detailEntry.linkedProjects.filter(p => isQuoteRecord(p));
                const projectsTotal = clientProjects.reduce((sum, p) => sum + computeProjectAmount(p), 0);
                const quotesTotal = clientQuotes.reduce((sum, p) => sum + computeProjectAmount(p), 0);

                return (
                  <div className="space-y-6">
                    {/* Section Projets */}
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                          <Briefcase className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>Projets ({clientProjects.length})</span>
                        </h3>
                        <span className="text-xs font-mono tabular-nums font-bold text-slate-500">
                          Total : {formatCurrency(projectsTotal)}
                        </span>
                      </div>
                      {clientProjects.length === 0 ? (
                        <div className="p-4 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                          Aucun projet associé pour ce contact.
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                          {clientProjects.map(proj => (
                            <button
                              key={proj.id}
                              onClick={() => {
                                setDetailEntry(null);
                                onOpenProject(proj);
                              }}
                              className="w-full px-4 py-3 bg-white hover:bg-slate-50 flex items-center justify-between gap-3 text-left transition-colors"
                            >
                              <div className="min-w-0">
                                <p className="font-bold text-sm text-slate-900 truncate">{proj.name}</p>
                                <p className="text-xs text-slate-500">
                                  <span className="font-semibold text-emerald-700">{proj.status}</span> ·{' '}
                                  <span className="font-mono tabular-nums">{new Date(proj.createdAt).toLocaleDateString('fr-CA')}</span>
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-mono tabular-nums text-xs font-bold text-slate-700">
                                  {formatCurrency(computeProjectAmount(proj))}
                                </span>
                                <ChevronRight className="w-4 h-4 text-slate-400" />
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Section Soumissions */}
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                          <FileText className="w-4 h-4 text-[#FF6B35] shrink-0" />
                          <span>Soumissions ({clientQuotes.length})</span>
                        </h3>
                        <span className="text-xs font-mono tabular-nums font-bold text-slate-500">
                          Total : {formatCurrency(quotesTotal)}
                        </span>
                      </div>
                      {clientQuotes.length === 0 ? (
                        <div className="p-4 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                          Aucune soumission associée pour ce contact.
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                          {clientQuotes.map(quote => {
                            const isStale = detailEntry.staleQuotes.some(sq => sq.id === quote.id);
                            const ageDays = Math.max(1, Math.floor((Date.now() - new Date(quote.createdAt).getTime()) / (1000 * 60 * 60 * 24)));
                            return (
                              <button
                                key={quote.id}
                                onClick={() => {
                                  setDetailEntry(null);
                                  onOpenProject(quote);
                                }}
                                className="w-full px-4 py-3 bg-white hover:bg-slate-50 flex items-center justify-between gap-3 text-left transition-colors"
                              >
                                <div className="min-w-0">
                                  <p className="font-bold text-sm text-slate-900 truncate">{quote.name}</p>
                                  <p className="text-xs text-slate-500">
                                    {quote.status} · <span className="font-mono tabular-nums">{new Date(quote.createdAt).toLocaleDateString('fr-CA')}</span>
                                    {isStale && (
                                      <span className="text-amber-700 font-bold ml-1.5 font-mono tabular-nums">
                                        · À relancer (+{ageDays} j)
                                      </span>
                                    )}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="font-mono tabular-nums text-xs font-bold text-slate-700">
                                    {formatCurrency(computeProjectAmount(quote))}
                                  </span>
                                  <ChevronRight className="w-4 h-4 text-slate-400" />
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
                </>
              ) : (
                (() => {
                  const communications = [...(detailEntry.contact.communications || [])].sort((a, b) => {
                    const dateDiff = (b.date || '').localeCompare(a.date || '');
                    if (dateDiff !== 0) return dateDiff;
                    return (b.createdAt || '').localeCompare(a.createdAt || '');
                  });
                  const todayStr = getTodayIsoDate();
                  const nextDate = detailEntry.contact.nextFollowUpDate || '';
                  const nextTime = detailEntry.contact.nextFollowUpTime || '';
                  const isOverdue = Boolean(nextDate && nextDate < todayStr);
                  const isToday = Boolean(nextDate && nextDate === todayStr);

                  return (
                    <div className="space-y-6">
                      {/* Prochaine date de relance : À contacter le */}
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider">
                            <Calendar className="w-4 h-4 text-[#FF6B35] shrink-0" />
                            <span>À contacter le :</span>
                          </div>
                          {nextDate ? (
                            <p
                              className={`text-xs font-bold ${
                                isOverdue
                                  ? 'text-red-600'
                                  : isToday
                                    ? 'text-[#FF6B35]'
                                    : 'text-emerald-700'
                              }`}
                            >
                              {isOverdue
                                ? 'Relance en retard'
                                : isToday
                                  ? 'À contacter aujourd’hui'
                                  : 'Prochaine relance planifiée'}
                              {nextTime ? ` · ${nextTime}` : ''}
                            </p>
                          ) : (
                            <p className="text-xs text-slate-400">Aucune date de relance définie</p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="date"
                            value={nextDate}
                            onChange={(e) => handleNextFollowUpDateChange(e.target.value)}
                            aria-label="À contacter le"
                            className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm font-mono tabular-nums font-bold text-slate-800 outline-none focus:border-[#FF6B35]"
                          />
                          <input
                            type="time"
                            value={nextTime}
                            onChange={(e) => handleNextFollowUpTimeChange(e.target.value)}
                            aria-label="Heure à contacter"
                            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-mono tabular-nums font-bold text-slate-800 outline-none focus:border-[#FF6B35]"
                          />
                          {(nextDate || nextTime) && (
                            <button
                              type="button"
                              onClick={() => handleNextFollowUpDateChange('')}
                              className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                              title="Effacer la date de relance"
                              aria-label="Effacer la date de relance"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Formulaire de saisie d'un échange / appel */}
                      <form
                        onSubmit={handleSaveCommunication}
                        className="p-5 rounded-xl bg-white border border-slate-200 space-y-4"
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                            <Phone className="w-4 h-4 text-[#FF6B35]" />
                            <span>
                              {editingCommId
                                ? 'Modifier l’échange'
                                : 'Nouvelle note d’appel / prospection'}
                            </span>
                          </h3>
                          {editingCommId && (
                            <button
                              type="button"
                              onClick={resetCommForm}
                              className="text-xs font-bold text-slate-500 hover:text-slate-800"
                            >
                              Annuler la modification
                            </button>
                          )}
                        </div>

                        {commError && (
                          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
                            {commError}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">
                              Type d’échange
                            </label>
                            <select
                              value={commForm.type}
                              onChange={(e) =>
                                setCommForm({ ...commForm, type: e.target.value as CrmCommunicationType })
                              }
                              className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-[#FF6B35]"
                            >
                              <option value="appel">Appel</option>
                              <option value="courriel">Courriel</option>
                              <option value="rencontre">Rencontre</option>
                              <option value="relance">Relance</option>
                              <option value="autre">Autre</option>
                            </select>
                          </div>

                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">
                              Date de l’échange
                            </label>
                            <input
                              type="date"
                              value={commForm.date}
                              onChange={(e) => setCommForm({ ...commForm, date: e.target.value })}
                              className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono tabular-nums font-bold text-slate-800 outline-none focus:border-[#FF6B35]"
                            />
                          </div>

                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">
                              À contacter le
                            </label>
                            <input
                              type="date"
                              value={commForm.followUpDate}
                              onChange={(e) => handleCommFollowUpDateChange(e.target.value)}
                              className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono tabular-nums font-bold text-slate-800 outline-none focus:border-[#FF6B35]"
                            />
                          </div>

                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">
                              Heure
                            </label>
                            <input
                              type="time"
                              value={commForm.followUpTime}
                              onChange={(e) => handleCommFollowUpTimeChange(e.target.value)}
                              className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono tabular-nums font-bold text-slate-800 outline-none focus:border-[#FF6B35]"
                            />
                          </div>
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">
                            Résumé d’appel / échange
                          </label>
                          <textarea
                            value={commForm.callSummary}
                            onChange={(e) => setCommForm({ ...commForm, callSummary: e.target.value })}
                            placeholder="Ce qui a été discuté, intérêt du client, décisions..."
                            className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 outline-none focus:border-[#FF6B35] min-h-[80px]"
                          />
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">
                            Points spécifiques
                          </label>
                          <textarea
                            value={commForm.specificPoints}
                            onChange={(e) => setCommForm({ ...commForm, specificPoints: e.target.value })}
                            placeholder="Budget, contraintes techniques, délais souhaités, points à vérifier..."
                            className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 outline-none focus:border-[#FF6B35] min-h-[68px]"
                          />
                        </div>

                        <div className="flex justify-end">
                          <Button type="submit" className="h-10 px-5 text-xs bg-[#FF6B35] hover:bg-[#e85a20] text-white">
                            <Plus className="w-3.5 h-3.5" />
                            {editingCommId ? 'Mettre à jour' : 'Enregistrer l’échange'}
                          </Button>
                        </div>
                      </form>

                      {/* Historique des communications */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-bold text-slate-900">
                            Historique des échanges ({communications.length})
                          </h3>
                        </div>

                        {communications.length === 0 ? (
                          <div className="p-6 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                            Aucun appel ou suivi enregistré pour le moment. Utilisez le formulaire ci-dessus pour consigner vos échanges.
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {communications.map(comm => {
                              const typeMeta = COMMUNICATION_TYPE_META[comm.type] || COMMUNICATION_TYPE_META.autre;
                              return (
                                <div
                                  key={comm.id}
                                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span
                                        className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${typeMeta.colorClass}`}
                                      >
                                        {typeMeta.label}
                                      </span>
                                      <span className="text-xs font-mono tabular-nums font-bold text-slate-700">
                                        {comm.date}
                                      </span>
                                      {comm.createdByName && (
                                        <span className="text-xs text-slate-400">
                                          · par {comm.createdByName}
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => handleEditCommunication(comm)}
                                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white"
                                        title="Modifier"
                                        aria-label="Modifier l'échange"
                                      >
                                        <Edit3 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteCommunication(comm.id)}
                                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                                        title="Supprimer"
                                        aria-label="Supprimer l'échange"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  {comm.followUpDate && (
                                    <div className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums font-bold text-[#FF6B35]">
                                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                                      <span>
                                        À contacter le : {comm.followUpDate}
                                        {comm.followUpTime ? ` à ${comm.followUpTime}` : ''}
                                      </span>
                                    </div>
                                  )}

                                  {comm.callSummary && (
                                    <div>
                                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">
                                        Résumé
                                      </p>
                                      <p className="text-sm text-slate-800 whitespace-pre-line">
                                        {comm.callSummary}
                                      </p>
                                    </div>
                                  )}

                                  {comm.specificPoints && (
                                    <div className="p-3 rounded-lg bg-white border border-slate-200">
                                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">
                                        Points spécifiques
                                      </p>
                                      <p className="text-xs text-slate-700 whitespace-pre-line">
                                        {comm.specificPoints}
                                      </p>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={() => openEditModal(detailEntry)} className="h-10 px-4 text-xs">
                  <Edit3 className="w-3.5 h-3.5" /> Modifier
                </Button>
                {!detailEntry.isDerivedFromProject && (
                  <Button
                    variant="danger"
                    onClick={() => handleDeleteContact(detailEntry)}
                    className="h-10 px-4 text-xs"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Supprimer
                  </Button>
                )}
              </div>
              <Button
                onClick={() => {
                  const contact = detailEntry.contact;
                  setDetailEntry(null);
                  onCreateQuoteForContact(contact);
                }}
                className="h-10 px-5 text-xs"
              >
                <FileText className="w-3.5 h-3.5" /> Créer une soumission
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ajout / Édition Contact CRM */}
      {showForm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={resetForm} />
          <div className="relative w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-[#FF6B35]" />
                {editingEntry ? 'Modifier la fiche CRM' : 'Nouveau Prospect / Client'}
              </h2>
              <button
                onClick={resetForm}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveContact} className="p-6 overflow-y-auto space-y-5">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
                Le statut CRM est calculé automatiquement : sans projet → <strong className="text-sky-700">Prospect Froid</strong> · avec soumission créée → <strong className="text-[#FF6B35]">Prospect Chaud</strong> · avec soumission signée → <strong className="text-emerald-700">Client</strong>.
              </div>

              {formError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Nom complet *"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="ex: Jean Tremblay"
                  required
                />
                <Input
                  label="Entreprise (optionnel)"
                  value={formData.company}
                  onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                  placeholder="ex: Construction Tremblay Inc."
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Courriel"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="client@exemple.com"
                />
                <Input
                  label="Téléphone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="(514) 555-0199"
                />
                <div className="flex flex-col gap-2 w-full">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">Langue</label>
                  <select
                    value={formData.language}
                    onChange={(e) => setFormData({ ...formData, language: e.target.value as 'fr' | 'en' })}
                    className="px-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF6B35]/10 focus:border-[#FF6B35] text-sm font-medium"
                  >
                    <option value="fr">Français</option>
                    <option value="en">Anglais</option>
                  </select>
                </div>
                <div className="flex flex-col gap-2 w-full">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">Affecté à :</label>
                  <select
                    value={formData.assignedToEmail}
                    onChange={(e) => setFormData({ ...formData, assignedToEmail: e.target.value })}
                    className="px-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF6B35]/10 focus:border-[#FF6B35] text-sm font-medium"
                  >
                    <option value="">Non assigné</option>
                    {assignableUsers.map(u => (
                      <option key={u.email} value={u.email}>
                        {u.label} ({u.role === 'admin' ? 'Admin' : 'Vendeur'})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <AddressInputForm
                label="Adresse"
                value={formData.address}
                onChange={(addr) => setFormData({ ...formData, address: addr })}
                vertical
              />

              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">Notes CRM</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Besoins du client, source du prospect, suivi à prévoir..."
                  className="px-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF6B35]/10 focus:border-[#FF6B35] text-sm min-h-[90px]"
                />
              </div>

              <div className="pt-4 border-t border-slate-100 flex justify-end gap-3">
                <Button variant="secondary" onClick={resetForm} className="h-11 px-5">
                  Annuler
                </Button>
                <Button type="submit" className="h-11 px-6 bg-[#FF6B35] hover:bg-[#e85a20] text-white">
                  Enregistrer
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CrmModule;
