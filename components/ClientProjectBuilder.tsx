import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Project, ProjectStatus, Task, GlobalTask, ConstructionUnit, CompanyInfo, ProjectMedia, MediaStage, ProjectDocument, Address, Category, ProjectCondition, ProspectAppointment, CrmContact } from '../types';
import { Card, Button, Input, LogoGatt, AddressInputForm, formatAddress, CANADIAN_PROVINCES, getTaxRates } from './UI';
import { User, UserPlus, Users, MapPin, ArrowRight, ArrowLeft, Check, Plus, Trash2, Search, FileText, Calculator, Eye, EyeOff, Percent, Edit3, X, Globe, Receipt, Map, Navigation, Library, PenTool, Loader2, FileCheck, Printer, Layers, Camera, FolderOpen, Upload, Paperclip, File, ChevronRight, Save, FileType, AlignLeft, Sparkles, RefreshCw, TrendingUp, Calendar, AlertTriangle } from 'lucide-react';
import DocumentModule from './DocumentModule';
import MediaModule from './MediaModule';
import FinancialForecastModule from './FinancialForecastModule';
import { dbService } from '../services/dbService';
import { generateNextProjectId } from '../services/idService';
import { QUOTE_STATUSES, isCancelledQuote } from '../services/statusUtils';
import { isDemoMode, DEMO_DRAFT_KEY } from '../services/demoMode';

const PROJECT_DRAFT_KEY = isDemoMode() ? DEMO_DRAFT_KEY : 'gatt_project_draft_v5';

interface ClientProjectBuilderProps {
  onProjectCreate: (project: Project, newCrmContact?: CrmContact) => void;
  onCancel: () => void;
  globalTasks: GlobalTask[];
  categories: Category[];
  globalConditions: ProjectCondition[];
  onGlobalTaskAdd?: (task: GlobalTask) => void;
  companyInfo?: CompanyInfo;
  customTitle?: string;
  initialProject?: Project; // Pour l'édition
  initialProspect?: ProspectAppointment; // Pour la conversion
  currentUserName: string;
  currentUserEmail: string;
  projects: Project[];
  crmContacts?: CrmContact[];
  clientProjects?: Project[];
}

const TABS = [
    { id: 1, label: "Infos Client", icon: User },
    { id: 2, label: "Estimation", icon: Calculator },
    { id: 3, label: "Notes", icon: AlignLeft },
    { id: 4, label: "Conditions", icon: FileCheck },
    { id: 5, label: "Aperçu & PDF", icon: FileText },
    { id: 6, label: "DOCUMENTS & MÉDIAS", icon: FolderOpen }
];

const ClientProjectBuilder: React.FC<ClientProjectBuilderProps> = ({ onProjectCreate, onCancel, globalTasks, categories, globalConditions, onGlobalTaskAdd, companyInfo, customTitle, initialProject, initialProspect, currentUserName, currentUserEmail, projects, crmContacts = [], clientProjects }) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [showPriceDetails, setShowPriceDetails] = useState(true);
  const [showDocumentModal, setShowDocumentModal] = useState(false);
  const [showMediaModal, setShowMediaModal] = useState(false); 
  const [showForecast, setShowForecast] = useState(false);
  const [isPDFMode, setIsPDFMode] = useState(false); // Nouveau state pour le mode PDF en étape 4

  // State du projet
  const [projectData, setProjectData] = useState({
    name: '',
    description: '', // Champ Objet des travaux
    notes: '', // Nouveau champ notes libres
    clientName: '',
    clientEmail: '',
    clientPhone: '',
    clientLanguage: 'fr',
    duration: undefined as number | undefined,
    startDate: ''
  });

  // State pour les adresses (OBJETS)
  const [addressDetails, setAddressDetails] = useState<Address>({
    streetNumber: '', streetName: '', unit: '', city: '', province: 'QC', postalCode: ''
  });
  const [billingAddressDetails, setBillingAddressDetails] = useState<Address>({
    streetNumber: '', streetName: '', unit: '', city: '', province: 'QC', postalCode: ''
  });
  const [sameAsSiteAddress, setSameAsSiteAddress] = useState(true);

  // State local pour le statut
  const [projectStatus, setProjectStatus] = useState<ProjectStatus>(
      initialProject 
        ? initialProject.status 
        : (customTitle?.includes("Soumission") ? ProjectStatus.QUOTE : ProjectStatus.DRAFT)
  );

  const [projectMedia, setProjectMedia] = useState<ProjectMedia[]>([]);
  const [projectDocuments, setProjectDocuments] = useState<ProjectDocument[]>([]);
  
  const [selectedConditions, setSelectedConditions] = useState<string[]>([]);
  const [customCondition, setCustomCondition] = useState('');

  const [docCategory, setDocCategory] = useState<'Contrat Signé' | 'Facture Interne' | 'Facture Externe' | 'Plan d\'exécution' | 'Autre'>('Contrat Signé');
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const docInputRef = useRef<HTMLInputElement>(null);

  const [discount, setDiscount] = useState<number>(0);
  const [zone, setZone] = useState<'Catégorie A' | 'Catégorie B' | 'Catégorie C'>('Catégorie A');
  const [isCcq, setIsCcq] = useState<boolean>(false);
  const [taxProvince, setTaxProvince] = useState<string>('QC');

  const [selectedTasks, setSelectedTasks] = useState<Task[]>([]);
  const [isDraftSaved, setIsDraftSaved] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const [availableDraft, setAvailableDraft] = useState<any | null>(null);
  const [clientEntryMode, setClientEntryMode] = useState<'new' | 'existing'>(initialProspect ? 'existing' : 'new');
  const [clientSearchQuery, setClientSearchQuery] = useState('');
  const [selectedExistingClientId, setSelectedExistingClientId] = useState<string | null>(initialProspect ? initialProspect.id : null);
  const [isClientListVisible, setIsClientListVisible] = useState(!initialProspect);
  const [saveNewClientToCrm, setSaveNewClientToCrm] = useState(true);
  const [dismissedDuplicateSignature, setDismissedDuplicateSignature] = useState<string>('');
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [duplicateModalSource, setDuplicateModalSource] = useState<'input' | 'next-step'>('input');
  const alertedDuplicateSignatureRef = useRef<string>('');

  // Initialisation lors de l'édition ou chargement du brouillon
  useEffect(() => {
    const savedDraft = localStorage.getItem(PROJECT_DRAFT_KEY);
    if (savedDraft) setHasDraft(true);

    if (initialProject) {
        // ... existing logic ...
        setProjectData({
            name: initialProject.name,
            description: initialProject.description || '',
            notes: initialProject.notes || '',
            clientName: initialProject.clientName,
            clientEmail: initialProject.clientEmail,
            clientPhone: initialProject.clientPhone || '',
            clientLanguage: initialProject.clientLanguage || 'fr',
            duration: initialProject.duration,
            startDate: initialProject.startDate || ''
        });
        
        setProjectStatus(initialProject.status);

        if (typeof initialProject.address === 'string') {
            setAddressDetails({
                streetNumber: '', streetName: initialProject.address, unit: '', city: '', province: 'QC', postalCode: ''
            });
        } else {
            setAddressDetails(initialProject.address);
            if (initialProject.address.province && !initialProject.taxProvince) {
                setTaxProvince(initialProject.address.province);
            }
        }
        
        if (initialProject.billingAddress) {
            setSameAsSiteAddress(false);
            if (typeof initialProject.billingAddress === 'string') {
                 setBillingAddressDetails({
                    streetNumber: '', streetName: initialProject.billingAddress, unit: '', city: '', province: 'QC', postalCode: ''
                });
            } else {
                setBillingAddressDetails(initialProject.billingAddress);
            }
        } else {
            setSameAsSiteAddress(true);
        }

        if (initialProject.taxProvince) setTaxProvince(initialProject.taxProvince);

        let initialZone: any = initialProject.zone;
        if (initialZone === 'Zone 1' || initialZone === 'Zone A') initialZone = 'Catégorie A';
        if (initialZone === 'Zone 2' || initialZone === 'Zone B') initialZone = 'Catégorie B';
        if (initialZone === 'Zone 3' || initialZone === 'Zone C') initialZone = 'Catégorie C';
        setZone(initialZone || 'Catégorie A');

        const pZone = initialProject.zone as any;
        const prevZoneRate = (pZone === 'Catégorie B' || pZone === 'Zone B' || pZone === 'Zone 2') ? 0.05 : ((pZone === 'Catégorie C' || pZone === 'Zone C' || pZone === 'Zone 3') ? 0.10 : 0);
        const prevIsCcq = Boolean(initialProject.isCcq);
        const prevPriceMultiplier = (1 + prevZoneRate) * (prevIsCcq ? 1.25 : 1);

        setIsCcq(prevIsCcq);
        
        const baseTasks = initialProject.tasks.map(t => ({
            ...t,
            sellingPrice: t.sellingPrice / prevPriceMultiplier
        }));

        setSelectedTasks(baseTasks);
        setDiscount(initialProject.discountPercentage || 0);
        
        if (initialProject.conditions) setSelectedConditions(initialProject.conditions);
        if (initialProject.media) setProjectMedia(initialProject.media);
        if (initialProject.documents) setProjectDocuments(initialProject.documents);
    } else if (initialProspect) {
        setProjectData({
            name: `Projet - ${initialProspect.clientName}`,
            description: initialProspect.notes || '',
            notes: '',
            clientName: initialProspect.clientName,
            clientEmail: initialProspect.clientEmail || '',
            clientPhone: initialProspect.clientPhone || '',
            clientLanguage: 'fr',
            duration: undefined,
            startDate: initialProspect.date
        });

        if (typeof initialProspect.address === 'string') {
            setAddressDetails({
                streetNumber: '', streetName: initialProspect.address, unit: '', city: '', province: 'QC', postalCode: ''
            });
        } else {
            setAddressDetails(initialProspect.address || { streetNumber: '', streetName: '', unit: '', city: '', province: 'QC', postalCode: '' });
            if (initialProspect.address?.province) {
                setTaxProvince(initialProspect.address.province);
            }
        }
        setSameAsSiteAddress(true);
    } else {
        // Ne pas pré-remplir automatiquement : proposer le brouillon uniquement s'il contient des données
        const savedDraft = localStorage.getItem(PROJECT_DRAFT_KEY);
        if (savedDraft) {
            try {
                const draft = JSON.parse(savedDraft);
                const hasContent = Boolean(
                    draft?.projectData?.name ||
                    draft?.projectData?.clientName ||
                    draft?.projectData?.clientEmail ||
                    draft?.projectData?.clientPhone ||
                    (Array.isArray(draft?.selectedTasks) && draft.selectedTasks.length > 0)
                );
                if (hasContent) {
                    setAvailableDraft(draft);
                    setHasDraft(true);
                } else {
                    setAvailableDraft(null);
                    setHasDraft(false);
                }
            } catch (e) {
                console.error("Erreur lecture brouillon", e);
            }
        }
    }
  }, [initialProject, initialProspect]);

  const applySavedDraft = () => {
    if (!availableDraft) return;
    setProjectData(availableDraft.projectData || {
      name: '',
      description: '',
      notes: '',
      clientName: '',
      clientEmail: '',
      clientPhone: '',
      clientLanguage: 'fr',
      duration: undefined,
      startDate: ''
    });
    setAddressDetails(availableDraft.addressDetails || { streetNumber: '', streetName: '', unit: '', city: '', province: 'QC', postalCode: '' });
    setBillingAddressDetails(availableDraft.billingAddressDetails || { streetNumber: '', streetName: '', unit: '', city: '', province: 'QC', postalCode: '' });
    setSameAsSiteAddress(availableDraft.sameAsSiteAddress ?? true);
    setProjectStatus(availableDraft.projectStatus || (customTitle?.includes("Soumission") ? ProjectStatus.QUOTE : ProjectStatus.DRAFT));
    setSelectedTasks(availableDraft.selectedTasks || []);
    setDiscount(availableDraft.discount || 0);
    setZone(availableDraft.zone || 'Catégorie A');
    setIsCcq(Boolean(availableDraft.isCcq));
    setTaxProvince(availableDraft.taxProvince || 'QC');
    setSelectedConditions(availableDraft.selectedConditions || []);
    setStep(availableDraft.step || 1);
    setAvailableDraft(null);
  };

  const handleSaveDraft = () => {
    const draft = {
        projectData,
        addressDetails,
        billingAddressDetails,
        sameAsSiteAddress,
        projectStatus,
        selectedTasks,
        discount,
        zone,
        isCcq,
        taxProvince,
        selectedConditions,
        step
    };
    localStorage.setItem(PROJECT_DRAFT_KEY, JSON.stringify(draft));
    setIsDraftSaved(true);
    setHasDraft(true);
    setTimeout(() => setIsDraftSaved(false), 2000);
  };

  const clearDraft = (reload = false) => {
    localStorage.removeItem(PROJECT_DRAFT_KEY);
    setHasDraft(false);
    setAvailableDraft(null);
    if (reload && !initialProject) {
        window.location.reload();
    }
  };

  // Auto-save debounced uniquement lorsque l'utilisateur a commencé à saisir
  useEffect(() => {
    if (initialProject || initialProspect) return;
    const hasContent = Boolean(
      projectData.name.trim() ||
      projectData.clientName.trim() ||
      projectData.clientEmail.trim() ||
      projectData.clientPhone.trim() ||
      selectedTasks.length > 0
    );
    if (!hasContent) return;

    const timer = setTimeout(() => {
        const draft = {
            projectData,
            addressDetails,
            billingAddressDetails,
            sameAsSiteAddress,
            projectStatus,
            selectedTasks,
            discount,
            zone,
            isCcq,
            taxProvince,
            selectedConditions,
            step
        };
        localStorage.setItem(PROJECT_DRAFT_KEY, JSON.stringify(draft));
        setHasDraft(true);
    }, 2000);

    return () => clearTimeout(timer);
  }, [projectData, addressDetails, billingAddressDetails, sameAsSiteAddress, projectStatus, selectedTasks, discount, zone, isCcq, taxProvince, selectedConditions, step, initialProject, initialProspect]);

  useEffect(() => {
    if (sameAsSiteAddress) {
        setBillingAddressDetails(addressDetails);
    }
  }, [addressDetails, sameAsSiteAddress]);

  // --- HELPER MAPS ---
  const openMap = (address: Address | string) => {
    const str = formatAddress(address);
    if (!str) return;
    const encoded = encodeURIComponent(str);
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${encoded}`, '_blank');
  };

  const defaultConditions = useMemo(() => {
      const isEn = projectData.clientLanguage === 'en';
      return globalConditions.map(c => isEn ? c.en : c.fr);
  }, [projectData.clientLanguage, globalConditions]);

  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editingTaskDisplayPrice, setEditingTaskDisplayPrice] = useState<string>('');
  const [taskSelector, setTaskSelector] = useState<{ category: string, globalTaskId: string, quantity: number }>({ category: '', globalTaskId: '', quantity: 1 });
  
  const [isManualEntry, setIsManualEntry] = useState(false);
  const [manualTask, setManualTask] = useState({
      title: '',
      category: categories[0]?.fr || 'Général',
      unit: 'pc' as ConstructionUnit,
      sellingPrice: 0,
      quantity: 1
  });

  const getZoneRate = (z: string) => {
      if (z === 'Catégorie B' || z === 'Zone B' || z === 'Zone 2') return 0.05;
      if (z === 'Catégorie C' || z === 'Zone C' || z === 'Zone 3') return 0.10;
      return 0;
  };

  const zoneRate = getZoneRate(zone);
  const ccqMultiplier = isCcq ? 1.25 : 1;
  const priceMultiplier = (1 + zoneRate) * ccqMultiplier;

  const subTotal = useMemo(() => {
    return selectedTasks.reduce((acc, t) => {
        const adjustedPrice = t.sellingPrice * priceMultiplier;
        return acc + (adjustedPrice * t.quantity);
    }, 0);
  }, [selectedTasks, priceMultiplier]);

  const discountAmount = (subTotal * discount) / 100;
  const totalAfterDiscount = subTotal - discountAmount;
  
  const rates = getTaxRates(taxProvince);
  const tax1 = totalAfterDiscount * rates.gst;
  const tax2 = totalAfterDiscount * rates.pst;
  const hst = totalAfterDiscount * rates.hst;
  const grandTotal = totalAfterDiscount + tax1 + tax2 + hst;

  const handleNextStep = () => {
      if (step === 1 && !initialProject && clientEntryMode === 'new' && duplicateClientMatches.length > 0 && !isDuplicateDismissed) {
          setDuplicateModalSource('next-step');
          alertedDuplicateSignatureRef.current = currentDuplicateSignature;
          setShowDuplicateModal(true);
          return;
      }
      if (step === 4 && customCondition.trim()) {
          const val = customCondition.trim();
          if (!selectedConditions.includes(val)) {
             setSelectedConditions(prev => [...prev, val]);
          }
          setCustomCondition('');
      }
      setStep(step + 1 as any);
  };

  const autoGenerateDescription = () => {
    if (selectedTasks.length === 0) return;
    const isEn = projectData.clientLanguage === 'en';
    const text = selectedTasks.map(t => `- ${isEn && t.titleEn ? t.titleEn : t.title} (${t.quantity} ${t.unit})`).join('\n');
    setProjectData(prev => ({ ...prev, description: text }));
  };

  const handleAddTask = () => {
    if (isManualEntry) {
        if (!manualTask.title) return;
        
        const catObj = categories.find(c => c.fr === manualTask.category);
        const newGlobalId = Date.now().toString();
        if (onGlobalTaskAdd) {
            onGlobalTaskAdd({
                id: newGlobalId,
                title: manualTask.title,
                titleEn: '',
                category: manualTask.category,
                categoryEn: catObj?.en || '',
                unit: manualTask.unit,
                defaultMaterialCost: 0,
                defaultEquipmentCost: 0,
                defaultSellingPrice: manualTask.sellingPrice,
                defaultDurationHours: 0,
                defaultHourlyRate: 0
            });
        }

        const newTask: Task = {
            id: Date.now().toString(),
            title: manualTask.title,
            materialCost: 0,
            equipmentCost: 0,
            laborDuration: 0,
            hourlyRate: 0,
            sellingPrice: manualTask.sellingPrice,
            duration: '',
            materials: [],
            personnelPerUnit: 1,
            quantity: manualTask.quantity,
            unit: manualTask.unit,
            startDate: projectData.startDate || '',
            endDate: '',
            executionDate: projectData.startDate || new Date().toISOString().split('T')[0],
            assignedTo: '',
            category: manualTask.category,
            categoryEn: catObj?.en || ''
        };
        setSelectedTasks([...selectedTasks, newTask]);
        setManualTask({ ...manualTask, title: '', sellingPrice: 0, quantity: 1 });

    } else {
        if (!taskSelector.globalTaskId) return;
        const template = globalTasks.find(t => t.id === taskSelector.globalTaskId);
        if (!template) return;

        const newTask: Task = {
            id: Date.now().toString(),
            title: template.title,
            titleEn: template.titleEn,
            categoryEn: template.categoryEn,
            materialCost: template.defaultMaterialCost,
            equipmentCost: template.defaultEquipmentCost,
            laborDuration: template.defaultDurationHours,
            hourlyRate: template.defaultHourlyRate,
            sellingPrice: template.defaultSellingPrice,
            duration: '',
            materials: [],
            personnelPerUnit: 1,
            quantity: taskSelector.quantity,
            unit: template.unit,
            startDate: projectData.startDate || '',
            endDate: '',
            executionDate: projectData.startDate || new Date().toISOString().split('T')[0],
            assignedTo: '',
            category: template.category
        };

        setSelectedTasks([...selectedTasks, newTask]);
        setTaskSelector({ ...taskSelector, globalTaskId: '', quantity: 1 });
    }
  };

  const removeTask = (id: string) => {
    setSelectedTasks(selectedTasks.filter(t => t.id !== id));
  };

  const saveEditedTask = () => {
    if (!editingTask) return;
    setSelectedTasks(selectedTasks.map(t => t.id === editingTask.id ? editingTask : t));
    setEditingTask(null);
  };

  const toggleCondition = (condition: string) => {
      if (selectedConditions.includes(condition)) {
          setSelectedConditions(selectedConditions.filter(c => c !== condition));
      } else {
          setSelectedConditions([...selectedConditions, condition]);
      }
  };

  const addCustomCondition = () => {
      if (customCondition && !selectedConditions.includes(customCondition)) {
          setSelectedConditions([...selectedConditions, customCondition]);
          setCustomCondition('');
      }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = event.target.files;
      if (!files || !files.length) return;
      setIsUploadingDoc(true);

      const newDocs: ProjectDocument[] = [];
      for (const file of Array.from(files) as File[]) {
          const dataUrl = await new Promise<string>(res => {
              const reader = new FileReader();
              reader.onload = () => res(reader.result as string);
              reader.readAsDataURL(file);
          });
          const id = `doc-${Date.now()}-${file.name}`;
          try {
              await dbService.saveMedia(id, dataUrl); 
              newDocs.push({
                  id: id, name: file.name, category: docCategory, url: `indexeddb:${id}`, uploadDate: new Date().toISOString(), fileType: file.type
              });
          } catch (e) {
              console.error("Erreur sauvegarde document", e);
              alert("Erreur lors de la sauvegarde du document.");
          }
      }
      setProjectDocuments([...projectDocuments, ...newDocs]);
      setIsUploadingDoc(false);
      if (docInputRef.current) docInputRef.current.value = '';
  };

  const deleteDocument = async (id: string) => {
      if (confirm('Supprimer ce document ?')) {
          const docId = id.replace('indexeddb:', '');
          await dbService.deleteMedia(docId);
          setProjectDocuments(projectDocuments.filter(d => d.id !== id));
      }
  };

  const viewDocument = async (doc: ProjectDocument) => {
      let url = doc.url;
      if (url.startsWith('indexeddb:')) {
          const id = url.split(':')[1];
          const data = await dbService.getMedia(id);
          if (data) url = data;
      }
      if (url) {
          const win = window.open();
          if (win) {
              win.document.write(`<iframe src="${url}" frameborder="0" style="border:0; top:0px; left:0px; bottom:0px; right:0px; width:100%; height:100%;" allowfullscreen></iframe>`);
          }
      }
  };

  const getTempProject = (): Project => {
    const tasksWithMarkup = selectedTasks.map(t => ({
        ...t,
        sellingPrice: t.sellingPrice * priceMultiplier
    }));

    // Capturer la condition personnalisée si elle n'a pas été validée par le bouton "Plus"
    let finalConditions = [...selectedConditions];
    if (step === 4 && customCondition.trim() && !finalConditions.includes(customCondition.trim())) {
        finalConditions.push(customCondition.trim());
    }

    console.log('DEBUG: selectedConditions in getTempProject:', selectedConditions);
    console.log('DEBUG: finalConditions in getTempProject:', finalConditions);

    let cancelledFrom: 'quote' | 'project' | undefined;
    if (projectStatus === ProjectStatus.CANCELLED) {
      if (initialProject) {
        if (initialProject.status === ProjectStatus.CANCELLED) {
          cancelledFrom = initialProject.cancelledFrom ?? (isCancelledQuote(initialProject) ? 'quote' : 'project');
        } else {
          cancelledFrom = QUOTE_STATUSES.includes(initialProject.status) ? 'quote' : 'project';
        }
      } else {
        cancelledFrom = customTitle?.includes('Soumission') ? 'quote' : 'project';
      }
    }

    return {
      id: initialProject ? initialProject.id : `TEMP-${Date.now()}`,
      name: projectData.name || 'Projet Sans Titre',
      clientName: projectData.clientName || 'Client',
      clientEmail: projectData.clientEmail,
      clientPhone: projectData.clientPhone,
      clientLanguage: projectData.clientLanguage as 'fr' | 'en',
      address: addressDetails, 
      billingAddress: sameAsSiteAddress ? addressDetails : billingAddressDetails, 
      status: projectStatus,
      cancelledFrom,
      tasks: tasksWithMarkup,
      media: projectMedia, 
      documents: projectDocuments, 
      expenses: initialProject ? initialProject.expenses : [],
      startDate: projectData.startDate,
      createdAt: initialProject ? initialProject.createdAt : new Date().toISOString(),
      discountPercentage: discount,
      zone: zone,
      isCcq: isCcq,
      taxProvince: taxProvince,
      notes: projectData.notes,
      conditions: finalConditions,
      duration: projectData.duration,
      description: projectData.description || tasksWithMarkup.map(t => `- ${t.title} (${t.quantity} ${t.unit})`).join('\n'),
      createdByEmail: initialProject?.createdByEmail || currentUserEmail,
      createdByName: initialProject?.createdByName || currentUserName
    };
  };

  const normalizeClientText = (value?: string) =>
    (value || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const normalizeClientEmail = (value?: string) => (value || '').trim().toLowerCase();

  const normalizeClientPhone = (value?: string) => {
    const digits = (value || '').replace(/\D/g, '');
    if (digits.length === 11 && digits.startsWith('1')) return digits.slice(1);
    return digits;
  };

  const toAddressObj = (addr?: Address | string): Address => {
    if (!addr) return { streetNumber: '', streetName: '', unit: '', city: '', province: 'QC', postalCode: '' };
    if (typeof addr === 'string') return { streetNumber: '', streetName: addr, unit: '', city: '', province: 'QC', postalCode: '' };
    return {
      streetNumber: addr.streetNumber || '',
      streetName: addr.streetName || '',
      unit: addr.unit || '',
      city: addr.city || '',
      province: addr.province || 'QC',
      postalCode: addr.postalCode || ''
    };
  };

  const allClientsAndProspects = useMemo(() => {
    const sourceProjects = clientProjects || projects;
    const signedStatuses = [
      ProjectStatus.CONTRACT_SIGNED,
      ProjectStatus.WORKS_STARTED,
      ProjectStatus.WORKS_PAUSED,
      ProjectStatus.WORKS_FINISHED
    ];

    const list: Array<{
      id: string;
      name: string;
      company?: string;
      email?: string;
      phone?: string;
      address?: Address | string;
      language: 'fr' | 'en';
      categoryLabel: 'Client' | 'Prospect Chaud' | 'Prospect Froid';
    }> = [];

    const matchedKeys = new Set<string>();

    crmContacts.forEach(c => {
      const cEmail = normalizeClientEmail(c.email);
      const cName = normalizeClientText(c.name);
      if (cEmail) matchedKeys.add(`e:${cEmail}`);
      if (cName) matchedKeys.add(`n:${cName}`);

      const linked = sourceProjects.filter(p => {
        const pEmail = normalizeClientEmail(p.clientEmail);
        const pName = normalizeClientText(p.clientName);
        return (cEmail && pEmail && cEmail === pEmail) || (cName && pName && cName === pName);
      });

      const activeLinked = linked.filter(p => p.status !== ProjectStatus.CANCELLED);
      const categoryLabel: 'Client' | 'Prospect Chaud' | 'Prospect Froid' = activeLinked.some(p => signedStatuses.includes(p.status))
        ? 'Client'
        : activeLinked.length > 0
          ? 'Prospect Chaud'
          : 'Prospect Froid';

      list.push({
        id: c.id,
        name: c.name,
        company: c.company,
        email: c.email,
        phone: c.phone,
        address: c.address,
        language: c.language || 'fr',
        categoryLabel
      });
    });

    const projectBuckets: Record<string, Project[]> = {};
    sourceProjects.forEach(p => {
      const pEmail = normalizeClientEmail(p.clientEmail);
      const pName = normalizeClientText(p.clientName);
      if ((pEmail && matchedKeys.has(`e:${pEmail}`)) || (pName && matchedKeys.has(`n:${pName}`))) {
        return;
      }
      const key = pEmail ? `e:${pEmail}` : pName ? `n:${pName}` : `id:${p.id}`;
      if (!projectBuckets[key]) projectBuckets[key] = [];
      projectBuckets[key].push(p);
    });

    Object.entries(projectBuckets).forEach(([key, group]) => {
      const latest = [...group].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
      const activeGroup = group.filter(p => p.status !== ProjectStatus.CANCELLED);
      const isSigned = activeGroup.some(p => signedStatuses.includes(p.status));
      const categoryLabel: 'Client' | 'Prospect Chaud' | 'Prospect Froid' = isSigned
        ? 'Client'
        : activeGroup.length > 0
          ? 'Prospect Chaud'
          : 'Prospect Froid';
      list.push({
        id: `proj-${key}`,
        name: latest.clientName,
        email: latest.clientEmail,
        phone: latest.clientPhone,
        address: latest.address,
        language: latest.clientLanguage || 'fr',
        categoryLabel
      });
    });

    return list.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }, [crmContacts, clientProjects, projects]);

  const filteredClientsAndProspects = useMemo(() => {
    const q = normalizeClientText(clientSearchQuery);
    if (!q) return allClientsAndProspects;
    return allClientsAndProspects.filter(item => {
      const hay = normalizeClientText([
        item.name,
        item.company || '',
        item.email || '',
        item.phone || '',
        formatAddress(item.address),
        item.categoryLabel
      ].join(' '));
      return hay.includes(q);
    });
  }, [allClientsAndProspects, clientSearchQuery]);

  const currentDuplicateSignature = useMemo(() => {
    if (initialProject || clientEntryMode !== 'new') return '';
    return `${normalizeClientEmail(projectData.clientEmail)}|${normalizeClientPhone(projectData.clientPhone)}`;
  }, [initialProject, clientEntryMode, projectData.clientEmail, projectData.clientPhone]);

  const duplicateClientMatches = useMemo(() => {
    if (initialProject || clientEntryMode !== 'new') return [];
    const inputEmail = normalizeClientEmail(projectData.clientEmail);
    const inputPhone = normalizeClientPhone(projectData.clientPhone);
    if (!inputEmail && inputPhone.length < 7) return [];

    return allClientsAndProspects
      .map(item => {
        const matchedByEmail = Boolean(inputEmail && normalizeClientEmail(item.email) === inputEmail);
        const itemPhone = normalizeClientPhone(item.phone);
        const matchedByPhone = Boolean(inputPhone.length >= 7 && itemPhone.length >= 7 && itemPhone === inputPhone);
        if (!matchedByEmail && !matchedByPhone) return null;
        return { item, matchedByEmail, matchedByPhone };
      })
      .filter((entry): entry is { item: (typeof allClientsAndProspects)[number]; matchedByEmail: boolean; matchedByPhone: boolean } => entry !== null);
  }, [initialProject, clientEntryMode, projectData.clientEmail, projectData.clientPhone, allClientsAndProspects]);

  const hasEmailDuplicate = duplicateClientMatches.some(m => m.matchedByEmail);
  const hasPhoneDuplicate = duplicateClientMatches.some(m => m.matchedByPhone);
  const isDuplicateDismissed = Boolean(currentDuplicateSignature && dismissedDuplicateSignature === currentDuplicateSignature);

  const openDuplicateModalFromInput = () => {
    if (initialProject || clientEntryMode !== 'new') return;
    if (duplicateClientMatches.length === 0 || isDuplicateDismissed || !currentDuplicateSignature) return;
    if (alertedDuplicateSignatureRef.current === currentDuplicateSignature) return;
    alertedDuplicateSignatureRef.current = currentDuplicateSignature;
    setDuplicateModalSource('input');
    setShowDuplicateModal(true);
  };

  useEffect(() => {
    if (initialProject || clientEntryMode !== 'new' || duplicateClientMatches.length === 0) {
      if (duplicateClientMatches.length === 0) {
        alertedDuplicateSignatureRef.current = '';
      }
      return;
    }
    if (isDuplicateDismissed || !currentDuplicateSignature) return;
    if (alertedDuplicateSignatureRef.current === currentDuplicateSignature) return;

    const inputPhone = normalizeClientPhone(projectData.clientPhone);
    if (hasPhoneDuplicate && inputPhone.length >= 10) {
      alertedDuplicateSignatureRef.current = currentDuplicateSignature;
      setDuplicateModalSource('input');
      setShowDuplicateModal(true);
      return;
    }

    const timer = setTimeout(() => {
      if (alertedDuplicateSignatureRef.current !== currentDuplicateSignature && !isDuplicateDismissed) {
        alertedDuplicateSignatureRef.current = currentDuplicateSignature;
        setDuplicateModalSource('input');
        setShowDuplicateModal(true);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [
    initialProject,
    clientEntryMode,
    duplicateClientMatches.length,
    isDuplicateDismissed,
    currentDuplicateSignature,
    hasPhoneDuplicate,
    projectData.clientPhone
  ]);

  const handleSelectExistingClient = (item: (typeof allClientsAndProspects)[number]) => {
    const nextAddr = toAddressObj(item.address);
    const isQuoteMode = projectStatus === ProjectStatus.QUOTE || Boolean(customTitle?.includes('Soumission'));
    const prefix = isQuoteMode ? 'Soumission' : 'Projet';
    const prevSelected = selectedExistingClientId
      ? allClientsAndProspects.find(c => c.id === selectedExistingClientId)
      : undefined;
    const isAutoTitle =
      !projectData.name.trim() ||
      (prevSelected && (projectData.name === `Soumission - ${prevSelected.name}` || projectData.name === `Projet - ${prevSelected.name}`));

    setClientEntryMode('existing');
    setSelectedExistingClientId(item.id);
    setIsClientListVisible(false);
    setClientSearchQuery('');
    setDismissedDuplicateSignature('');
    alertedDuplicateSignatureRef.current = '';
    setShowDuplicateModal(false);
    setProjectData(prev => ({
      ...prev,
      name: isAutoTitle ? `${prefix} - ${item.name}` : prev.name,
      clientName: item.name,
      clientEmail: item.email || '',
      clientPhone: item.phone || '',
      clientLanguage: item.language || 'fr'
    }));
    setAddressDetails(nextAddr);
    setBillingAddressDetails(nextAddr);
    setSameAsSiteAddress(true);
    if (nextAddr.province) {
      setTaxProvince(nextAddr.province);
    }
  };

  const handleSwitchToNewClientMode = () => {
    const prevSelected = selectedExistingClientId
      ? allClientsAndProspects.find(c => c.id === selectedExistingClientId)
      : undefined;
    const isAutoTitle =
      prevSelected && (projectData.name === `Soumission - ${prevSelected.name}` || projectData.name === `Projet - ${prevSelected.name}`);

    setClientEntryMode('new');
    setSelectedExistingClientId(null);
    setIsClientListVisible(true);
    setClientSearchQuery('');
    setDismissedDuplicateSignature('');
    alertedDuplicateSignatureRef.current = '';
    setShowDuplicateModal(false);
    setProjectData(prev => ({
      ...prev,
      name: isAutoTitle ? '' : prev.name,
      clientName: '',
      clientEmail: '',
      clientPhone: '',
      clientLanguage: 'fr'
    }));
    const emptyAddr: Address = { streetNumber: '', streetName: '', unit: '', city: '', province: 'QC', postalCode: '' };
    setAddressDetails(emptyAddr);
    setBillingAddressDetails(emptyAddr);
    setSameAsSiteAddress(true);
  };

  const handleFinalize = () => {
    const projectPayload = getTempProject();
    let newCrmContact: CrmContact | undefined;
    if (!initialProject) {
        projectPayload.id = generateNextProjectId(projects);
        clearDraft();

        if (!initialProspect && clientEntryMode === 'new' && saveNewClientToCrm && projectData.clientName.trim()) {
          const cEmail = normalizeClientEmail(projectData.clientEmail);
          const cPhone = normalizeClientPhone(projectData.clientPhone);
          const cName = normalizeClientText(projectData.clientName);
          const alreadyExists = crmContacts.some(c => {
            const eMatch = cEmail !== '' && normalizeClientEmail(c.email) === cEmail;
            const pMatch = cPhone.length >= 7 && normalizeClientPhone(c.phone) === cPhone;
            const nMatch = cName !== '' && normalizeClientText(c.name) === cName;
            return eMatch || pMatch || nMatch;
          });
          if (!alreadyExists) {
            const now = new Date().toISOString();
            newCrmContact = {
              id: `CRM-${Date.now()}`,
              name: projectData.clientName.trim(),
              email: projectData.clientEmail.trim() || undefined,
              phone: projectData.clientPhone.trim() || undefined,
              address: addressDetails,
              language: (projectData.clientLanguage as 'fr' | 'en') || 'fr',
              assignedToEmail: currentUserEmail || undefined,
              assignedToName: currentUserName || undefined,
              createdByEmail: currentUserEmail || undefined,
              createdByName: currentUserName || undefined,
              createdAt: now,
              updatedAt: now
            };
          }
        }
    }
    onProjectCreate(projectPayload, newCrmContact);
  };

  const filteredCatalogTasks = useMemo(() => {
      if (!taskSelector.category) return [];
      return globalTasks.filter(t => t.category === taskSelector.category);
  }, [globalTasks, taskSelector.category]);

  const handleOpenEditModal = (task: Task) => {
      setEditingTask(task);
      const markedUpPrice = task.sellingPrice * priceMultiplier;
      setEditingTaskDisplayPrice(markedUpPrice.toFixed(2));
  };

  const handleEditPriceChange = (valueStr: string) => {
      setEditingTaskDisplayPrice(valueStr);
      const newVal = Number(valueStr);
      if (!isNaN(newVal) && editingTask) {
          setEditingTask({ ...editingTask, sellingPrice: newVal / priceMultiplier });
      }
  };

  // Logic de traduction locale pour l'aperçu rapide
  const isEn = projectData.clientLanguage === 'en';
  const previewLabels = {
      provisional: isEn ? "Provisional Quote" : "Soumission Provisoire",
      date: isEn ? "Date" : "Date",
      for: isEn ? "For:" : "Pour :",
      project: isEn ? "Project:" : "Projet :",
      description: isEn ? "Description" : "Description",
      total: isEn ? "Total" : "Total",
      grandTotal: isEn ? "TOTAL" : "TOTAL",
      officialBtn: isEn ? "Official PDF" : "PDF Officiel",
      officialTitle: isEn ? "Official PDF Generation" : "Génération PDF Officiel",
      backToQuick: isEn ? "Back to quick preview" : "Retour à l'aperçu rapide"
  };

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 animate-in slide-in-from-bottom-4 duration-300">
      <div className="mb-8">
         <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
                <button 
                    onClick={onCancel} 
                    className="p-2 -ml-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
                    title="Retour"
                >
                    <ArrowLeft className="w-6 h-6" />
                </button>
                <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight">{customTitle || "Nouveau Projet"}</h2>
            </div>

            <div className="flex items-center gap-2">
                <Button 
                    onClick={() => setShowForecast(true)}
                    variant="secondary"
                    className="h-10 px-4 text-[10px] font-black uppercase tracking-widest flex items-center gap-2 border-slate-200 hover:bg-slate-50"
                >
                    <TrendingUp className="w-4 h-4 text-emerald-500" />
                    Prévisions
                </Button>
                
                {!initialProject && (
                <div className="flex items-center gap-2">
                    <span className={`h-2 w-8 rounded-full transition-colors ${step >= 1 ? 'bg-[#FF6B35]' : 'bg-slate-200'}`}></span>
                    <span className={`h-2 w-8 rounded-full transition-colors ${step >= 2 ? 'bg-[#FF6B35]' : 'bg-slate-200'}`}></span>
                    <span className={`h-2 w-8 rounded-full transition-colors ${step >= 3 ? 'bg-[#FF6B35]' : 'bg-slate-200'}`}></span>
                    <span className={`h-2 w-8 rounded-full transition-colors ${step >= 4 ? 'bg-[#FF6B35]' : 'bg-slate-200'}`}></span>
                    <span className={`h-2 w-8 rounded-full transition-colors ${step >= 5 ? 'bg-[#FF6B35]' : 'bg-slate-200'}`}></span>
                </div>
            )}
            </div>
         </div>

         {initialProject ? (
             <div className="flex bg-slate-100 p-1 rounded-xl mb-6 overflow-x-auto border border-slate-200 no-scrollbar">
                 {TABS.map(tab => (
                     <button
                        key={tab.id}
                        onClick={() => { setStep(tab.id as any); setIsPDFMode(false); }}
                        className={`flex-1 py-3 px-4 rounded-lg flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wide transition-all whitespace-nowrap min-w-fit
                            ${step === tab.id 
                                ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200' 
                                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                            }`}
                     >
                         <tab.icon className={`w-4 h-4 ${step === tab.id ? 'text-[#FF6B35]' : ''}`} />
                         {tab.label}
                     </button>
                 ))}
             </div>
         ) : (
             <p className="text-slate-500 text-sm">
                {step === 1 && "Étape 1 : Informations Client"}
                {step === 2 && "Étape 2 : Estimation des travaux"}
                {step === 3 && "Étape 3 : Notes Complémentaires"}
                {step === 4 && "Étape 4 : Conditions Spécifiques"}
                {step === 5 && "Étape 5 : Aperçu & PDF"}
             </p>
         )}
      </div>

      <Card className="p-8 shadow-xl min-h-[400px] flex flex-col">
        {step === 1 && (
            <div className="space-y-6 flex-1">
                {availableDraft && !initialProject && !initialProspect && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-orange-50/80 border border-orange-200 rounded-xl text-sm">
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <Save className="w-4 h-4 text-[#FF6B35] shrink-0" />
                      <span>
                        Un brouillon non finalisé est disponible
                        {availableDraft?.projectData?.clientName ? ` (${availableDraft.projectData.clientName})` : ''}.
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={applySavedDraft}
                        className="px-3 py-1.5 rounded-lg bg-[#FF6B35] text-white text-xs font-bold hover:bg-[#e65a25] transition-colors"
                      >
                        Reprendre le brouillon
                      </button>
                      <button
                        type="button"
                        onClick={() => clearDraft(false)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 text-xs font-bold hover:text-slate-700 transition-colors"
                      >
                        Ignorer
                      </button>
                    </div>
                  </div>
                )}

                {!initialProject && (
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 text-slate-700">
                        <User className="w-5 h-5 text-[#FF6B35] shrink-0" />
                        <span className="text-sm font-bold">Client / Prospect</span>
                      </div>
                      <div className="flex bg-white p-1 rounded-xl border border-slate-200 w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={handleSwitchToNewClientMode}
                          className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
                            clientEntryMode === 'new'
                              ? 'bg-[#FF6B35] text-white shadow-sm'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          Nouveau client / prospect
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (clientEntryMode === 'existing' && selectedExistingClientId) {
                              setIsClientListVisible(prev => !prev);
                            } else {
                              setClientEntryMode('existing');
                              setIsClientListVisible(!selectedExistingClientId);
                            }
                          }}
                          className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
                            clientEntryMode === 'existing'
                              ? 'bg-slate-900 text-white shadow-sm'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          <Users className="w-3.5 h-3.5" />
                          Client / Prospect existant ({allClientsAndProspects.length})
                        </button>
                      </div>
                    </div>

                    {clientEntryMode === 'existing' && (
                      <div className="space-y-3 pt-2 border-t border-slate-200/70">
                        {selectedExistingClientId && (
                          <div className="flex items-center justify-between gap-3 bg-white border border-orange-200 rounded-xl px-4 py-2.5 text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <Check className="w-4 h-4 text-[#FF6B35] shrink-0" />
                              <span className="font-bold text-slate-800 truncate">
                                Sélectionné : {projectData.clientName}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              {!isClientListVisible && (
                                <button
                                  type="button"
                                  onClick={() => setIsClientListVisible(true)}
                                  className="text-[#FF6B35] hover:underline font-bold"
                                >
                                  Changer
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={handleSwitchToNewClientMode}
                                className="text-slate-400 hover:text-red-600 font-bold flex items-center gap-1"
                              >
                                <X className="w-3.5 h-3.5" /> Vider
                              </button>
                            </div>
                          </div>
                        )}

                        {(isClientListVisible || !selectedExistingClientId) && (
                          <>
                            <div className="relative">
                              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                value={clientSearchQuery}
                                onChange={(e) => setClientSearchQuery(e.target.value)}
                                placeholder="Rechercher un client ou prospect par nom, courriel, téléphone ou ville..."
                                className="w-full pl-10 pr-8 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#FF6B35]"
                              />
                              {clientSearchQuery && (
                                <button
                                  type="button"
                                  onClick={() => setClientSearchQuery('')}
                                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                                  aria-label="Effacer la recherche"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            <div className="max-h-56 overflow-y-auto bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                              {filteredClientsAndProspects.length === 0 ? (
                                <div className="py-6 px-4 text-center text-xs text-slate-400">
                                  Aucun client ou prospect trouvé. Passez à l’onglet « Nouveau client / prospect » pour en créer un.
                                </div>
                              ) : (
                                filteredClientsAndProspects.map(item => {
                                  const isSelected = selectedExistingClientId === item.id;
                                  const badgeColor =
                                    item.categoryLabel === 'Client'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : item.categoryLabel === 'Prospect Chaud'
                                        ? 'bg-orange-50 text-[#FF6B35]'
                                        : 'bg-sky-50 text-sky-700';
                                  const formattedAddr = formatAddress(item.address);
                                  return (
                                    <button
                                      key={item.id}
                                      type="button"
                                      onClick={() => handleSelectExistingClient(item)}
                                      className={`w-full px-4 py-2.5 text-left transition-colors flex items-center justify-between gap-3 ${
                                        isSelected ? 'bg-orange-50/70' : 'hover:bg-slate-50'
                                      }`}
                                    >
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                          <span className="font-bold text-sm text-slate-900 truncate">{item.name}</span>
                                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${badgeColor}`}>
                                            {item.categoryLabel}
                                          </span>
                                        </div>
                                        <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5">
                                          {item.phone && <span className="font-mono tabular-nums">{item.phone}</span>}
                                          {item.email && <span className="truncate">{item.email}</span>}
                                          {formattedAddr && <span className="truncate text-slate-400">{formattedAddr}</span>}
                                        </div>
                                      </div>
                                      {isSelected && <Check className="w-4 h-4 text-[#FF6B35] shrink-0" />}
                                    </button>
                                  );
                                })
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {initialProject && (
                  <div className="flex items-center gap-3 mb-6 p-4 bg-slate-50 rounded-xl border border-slate-100 text-slate-500">
                      <User className="w-6 h-6" />
                      <p className="text-sm font-medium">Saisissez les informations du client.</p>
                  </div>
                )}
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Input 
                        label="Nom du Projet (Titre Interne)" 
                        placeholder="Ex: Rénovation Cuisine - M. Tremblay" 
                        value={projectData.name}
                        onChange={(e) => setProjectData({...projectData, name: e.target.value})}
                        autoFocus
                    />
                    <div>
                        <div className="flex flex-col gap-2 w-full">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1 flex items-center gap-1">
                                <Layers className="w-3 h-3" /> Statut du Projet
                            </label>
                            <select 
                                className="px-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF6B35]/10 focus:border-[#FF6B35] transition-all text-sm font-medium"
                                value={projectStatus}
                                onChange={(e) => setProjectStatus(e.target.value as ProjectStatus)}
                            >
                                {Object.values(ProjectStatus).map(s => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <Input 
                        label="Nom du Client" 
                        placeholder="Jean Tremblay" 
                        value={projectData.clientName}
                        onChange={(e) => setProjectData({...projectData, clientName: e.target.value})}
                    />
                    <Input 
                        label="Email Client" 
                        type="email"
                        placeholder="client@email.com" 
                        value={projectData.clientEmail}
                        onChange={(e) => setProjectData({...projectData, clientEmail: e.target.value})}
                        onBlur={openDuplicateModalFromInput}
                        onKeyDown={(e) => { if (e.key === 'Enter') openDuplicateModalFromInput(); }}
                        className={hasEmailDuplicate && !isDuplicateDismissed ? 'border-amber-400 bg-amber-50/40 focus:border-amber-500' : ''}
                    />
                    <Input 
                        label="Téléphone Client" 
                        placeholder="(514) 555-0000" 
                        value={projectData.clientPhone}
                        onChange={(e) => setProjectData({...projectData, clientPhone: e.target.value})}
                        onBlur={openDuplicateModalFromInput}
                        onKeyDown={(e) => { if (e.key === 'Enter') openDuplicateModalFromInput(); }}
                        className={hasPhoneDuplicate && !isDuplicateDismissed ? 'border-amber-400 bg-amber-50/40 focus:border-amber-500' : ''}
                    />
                </div>

                {!initialProject && clientEntryMode === 'new' && duplicateClientMatches.length > 0 && !isDuplicateDismissed && (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl space-y-3 animate-in fade-in slide-in-from-top-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm font-black text-amber-900">
                            Client ou prospect déjà existant détecté
                          </p>
                          <p className="text-xs text-amber-800 mt-0.5">
                            {hasEmailDuplicate && hasPhoneDuplicate
                              ? 'Cette adresse courriel et ce numéro de téléphone correspondent déjà à un dossier existant.'
                              : hasEmailDuplicate
                                ? 'Cette adresse courriel correspond déjà à un dossier existant.'
                                : 'Ce numéro de téléphone correspond déjà à un dossier existant.'}{' '}
                            Souhaitez-vous sélectionner le client existant ?
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDismissedDuplicateSignature(currentDuplicateSignature)}
                        className="text-xs font-bold text-amber-700 hover:text-amber-900 underline self-start sm:self-center shrink-0"
                      >
                        Ignorer et créer quand même
                      </button>
                    </div>

                    <div className="space-y-2">
                      {duplicateClientMatches.map(({ item, matchedByEmail, matchedByPhone }) => {
                        const badgeColor =
                          item.categoryLabel === 'Client'
                            ? 'bg-emerald-100 text-emerald-800'
                            : item.categoryLabel === 'Prospect Chaud'
                              ? 'bg-orange-100 text-[#FF6B35]'
                              : 'bg-sky-100 text-sky-800';
                        const matchReason =
                          matchedByEmail && matchedByPhone
                            ? 'Courriel et téléphone identiques'
                            : matchedByEmail
                              ? 'Courriel identique'
                              : 'Téléphone identique';
                        const formattedAddr = formatAddress(item.address);
                        return (
                          <div
                            key={item.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-amber-200/80 rounded-xl px-4 py-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-sm text-slate-900 truncate">{item.name}</span>
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${badgeColor}`}>
                                  {item.categoryLabel}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                                  {matchReason}
                                </span>
                              </div>
                              <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1">
                                {item.phone && <span className="font-mono tabular-nums">{item.phone}</span>}
                                {item.email && <span className="truncate">{item.email}</span>}
                                {formattedAddr && <span className="truncate text-slate-400">{formattedAddr}</span>}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleSelectExistingClient(item)}
                              className="px-4 py-2 rounded-xl bg-[#FF6B35] hover:bg-[#e85a20] text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shrink-0 shadow-sm"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Sélectionner ce client
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {!initialProject && !initialProspect && clientEntryMode === 'new' && (
                  <label className="flex items-center gap-2.5 text-xs font-medium text-slate-600 cursor-pointer w-fit">
                    <input
                      type="checkbox"
                      checked={saveNewClientToCrm}
                      onChange={(e) => setSaveNewClientToCrm(e.target.checked)}
                      className="w-4 h-4 text-[#FF6B35] rounded focus:ring-[#FF6B35]"
                    />
                    <span>Enregistrer également ce nouveau client / prospect dans le CRM</span>
                  </label>
                )}
                
                <div className="flex items-center justify-between mb-1 mt-2">
                    <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-[#FF6B35]" />
                        <span className="text-xs font-bold uppercase text-slate-500 tracking-wider">Adresse du Chantier</span>
                    </div>
                </div>
                <AddressInputForm value={addressDetails} onChange={(addr) => {
                    setAddressDetails(addr);
                    if (!initialProject && addr.province) {
                        setTaxProvince(addr.province);
                    }
                }} />

                <div className="flex items-center justify-between mb-1 mt-4">
                    <div className="flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-[#FF6B35]" />
                        <span className="text-xs font-bold uppercase text-slate-500 tracking-wider">Adresse de Facturation</span>
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer">
                        <input 
                            type="checkbox" 
                            checked={sameAsSiteAddress}
                            onChange={(e) => setSameAsSiteAddress(e.target.checked)}
                            className="w-4 h-4 text-[#FF6B35] rounded focus:ring-[#FF6B35]"
                        />
                        <span className="text-xs font-medium text-slate-600">Même adresse que le chantier</span>
                    </label>
                </div>
                
                {!sameAsSiteAddress && (
                    <div className="animate-in fade-in slide-in-from-top-2">
                        <AddressInputForm value={billingAddressDetails} onChange={setBillingAddressDetails} />
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-4">
                    <div className="md:col-span-3">
                         <div className="flex flex-col gap-2 w-full">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1 flex items-center gap-1">
                                <Globe className="w-3 h-3" /> Langue Préférée
                            </label>
                            <select 
                                className="px-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF6B35]/10 focus:border-[#FF6B35] transition-all text-sm font-medium"
                                value={projectData.clientLanguage}
                                onChange={(e) => setProjectData({...projectData, clientLanguage: e.target.value})}
                            >
                                <option value="fr">Français</option>
                                <option value="en">English</option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>
        )}

        {step === 2 && (
            <div className="flex-1 flex flex-col">
                <div className="flex flex-wrap items-center justify-between mb-6 gap-4">
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2 text-slate-500">
                            <Calculator className="w-5 h-5" />
                            <span className="text-xs font-bold uppercase tracking-wider">Estimation</span>
                        </div>
                        
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                                <Map className="w-3 h-3" /> Catégorie du projet :
                            </span>
                            <select
                                value={zone}
                                onChange={(e) => setZone(e.target.value as any)}
                                className="bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-bold px-2 py-1 rounded cursor-pointer outline-none"
                            >
                                <option value="Catégorie A">Catégorie A</option>
                                <option value="Catégorie B">Catégorie B</option>
                                <option value="Catégorie C">Catégorie C</option>
                            </select>
                        </div>

                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                                <Globe className="w-3 h-3" /> Prov (Taxes) :
                            </span>
                            <select
                                value={taxProvince}
                                onChange={(e) => setTaxProvince(e.target.value)}
                                className="bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-bold px-2 py-1 rounded cursor-pointer outline-none"
                            >
                                {CANADIAN_PROVINCES.map(p => (
                                    <option key={p.code} value={p.code}>{p.code}</option>
                                ))}
                            </select>
                        </div>

                        <label
                            className={`flex items-center gap-2 px-2.5 py-1 rounded-lg border cursor-pointer transition-all select-none ${
                                isCcq
                                    ? 'bg-orange-50 border-[#FF6B35] text-[#FF6B35] shadow-xs'
                                    : 'bg-slate-100 border-slate-200 text-slate-700 hover:border-slate-300'
                            }`}
                            title="CCQ"
                        >
                            <input
                                type="checkbox"
                                checked={isCcq}
                                onChange={(e) => setIsCcq(e.target.checked)}
                                className="w-3.5 h-3.5 accent-[#FF6B35] rounded cursor-pointer"
                            />
                            <span className="text-[10px] font-black uppercase tracking-wider">CCQ</span>
                        </label>
                    </div>
                    <button 
                        onClick={() => setShowPriceDetails(!showPriceDetails)}
                        className="flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-[#FF6B35] transition-colors"
                    >
                        {showPriceDetails ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        {showPriceDetails ? 'Masquer prix unitaires' : 'Afficher prix unitaires'}
                    </button>
                </div>

                {/* BLOC INFOS PROJET (DURÉE & DÉBUT) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                    <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider pl-1 mb-2 block flex items-center gap-2">
                            <Calendar className="w-3 h-3 text-[#FF6B35]" /> Date de début estimée
                        </label>
                        <input 
                            type="date"
                            className="w-full px-4 py-2 bg-slate-50 border border-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF6B35]/10 focus:border-[#FF6B35] transition-all text-sm font-bold text-slate-700"
                            value={projectData.startDate}
                            onChange={(e) => {
                                const newDate = e.target.value;
                                setProjectData({...projectData, startDate: newDate});
                                // Mettre à jour toutes les tâches sélectionnées avec la nouvelle date
                                setSelectedTasks(selectedTasks.map(t => ({
                                    ...t,
                                    startDate: newDate,
                                    executionDate: newDate
                                })));
                            }}
                        />
                    </div>
                    <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider pl-1 mb-2 block flex items-center gap-2">
                            <ArrowRight className="w-3 h-3 text-[#FF6B35]" /> Durée des travaux (jours)
                        </label>
                        <input 
                            type="number"
                            className="w-full px-4 py-2 bg-slate-50 border border-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF6B35]/10 focus:border-[#FF6B35] transition-all text-sm font-bold text-slate-700"
                            placeholder="Ex: 5"
                            value={projectData.duration || ''}
                            onChange={(e) => setProjectData({...projectData, duration: e.target.value ? Number(e.target.value) : undefined})}
                        />
                    </div>
                </div>

                {/* BLOC OBJET DES TRAVAUX - POSITIONNÉ ICI DANS L'ONGLET 2 */}
                <div className="flex flex-col gap-2 mb-6 p-4 bg-orange-50/50 border border-orange-100 rounded-2xl">
                    <div className="flex items-center justify-between mb-1">
                        <label className="text-[10px] font-black text-orange-600 uppercase tracking-wider pl-1 flex items-center gap-2">
                            <AlignLeft className="w-3 h-3" /> Objet des travaux (Texte affiché sur le PDF)
                        </label>
                        <button 
                            onClick={autoGenerateDescription}
                            className="text-[10px] font-black text-[#FF6B35] hover:text-orange-700 flex items-center gap-1 uppercase transition-colors bg-white px-2 py-1 rounded-lg border border-orange-200 shadow-sm"
                            title="Générer à partir des items saisis"
                        >
                            <Sparkles className="w-3 h-3" /> Auto-remplissage
                        </button>
                    </div>
                    <textarea 
                        className="px-4 py-3 bg-white border border-orange-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF6B35]/10 focus:border-[#FF6B35] transition-all text-sm font-medium min-h-[80px]"
                        placeholder="Ex: Travaux de rénovation complète de la salle de bain incluant plomberie et électricité..."
                        value={projectData.description}
                        onChange={(e) => setProjectData({...projectData, description: e.target.value})}
                    />
                </div>

                <div className="flex gap-2 mb-4 bg-slate-50 p-1 rounded-xl border border-slate-200 w-fit">
                    <button onClick={() => setIsManualEntry(false)} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${!isManualEntry ? 'bg-white shadow-sm text-slate-800' : 'text-slate-400 hover:text-slate-600'}`}>
                        <Library className="w-3 h-3" /> Catalogue
                    </button>
                    <button onClick={() => setIsManualEntry(true)} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${isManualEntry ? 'bg-white shadow-sm text-[#FF6B35]' : 'text-slate-400 hover:text-slate-600'}`}>
                        <PenTool className="w-3 h-3" /> Création Manuelle
                    </button>
                </div>

                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl mb-6">
                    {isManualEntry ? (
                         <div className="grid grid-cols-12 gap-4 items-end animate-in fade-in">
                            <div className="col-span-12 md:col-span-4">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 block">Titre de la tâche</label>
                                <input 
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-[#FF6B35]"
                                    placeholder="Ex: Pose céramique spéciale"
                                    value={manualTask.title}
                                    onChange={(e) => setManualTask({...manualTask, title: e.target.value})}
                                />
                            </div>
                            <div className="col-span-6 md:col-span-3">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 block">Catégorie</label>
                                <select 
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none"
                                    value={manualTask.category}
                                    onChange={(e) => setManualTask({...manualTask, category: e.target.value})}
                                >
                                    {categories.map(c => <option key={c.id} value={c.fr}>{c.fr}</option>)}
                                </select>
                            </div>
                             <div className="col-span-3 md:col-span-2">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 block">Prix ($)</label>
                                <input type="number" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none" value={manualTask.sellingPrice} onChange={(e) => setManualTask({...manualTask, sellingPrice: Number(e.target.value)})} />
                            </div>
                             <div className="col-span-3 md:col-span-1">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 block">Unité</label>
                                <select className="w-full px-2 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none" value={manualTask.unit} onChange={(e) => setManualTask({...manualTask, unit: e.target.value as ConstructionUnit})}>
                                    <option value="pc">pc</option><option value="pl">pl</option><option value="unité">unit</option><option value="p3">p3</option>
                                </select>
                            </div>
                             <div className="col-span-6 md:col-span-1">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 block">Qté</label>
                                <input type="number" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none" value={manualTask.quantity} onChange={(e) => setManualTask({...manualTask, quantity: Number(e.target.value)})} />
                            </div>
                             <div className="col-span-6 md:col-span-1">
                                <button onClick={handleAddTask} disabled={!manualTask.title} className="w-full py-2 h-[42px] px-0 bg-[#FF6B35] text-white rounded-lg flex items-center justify-center">
                                    <Plus className="w-5 h-5" />
                                </button>
                            </div>
                         </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end animate-in fade-in">
                            <div className="md:col-span-4">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 block">1. Sélectionner Catégorie</label>
                                <select 
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-[#FF6B35]"
                                    value={taskSelector.category}
                                    onChange={(e) => setTaskSelector({...taskSelector, category: e.target.value, globalTaskId: ''})}
                                >
                                    <option value="">Sélectionner catégorie...</option>
                                    {categories.map(c => <option key={c.id} value={c.fr}>{c.fr}</option>)}
                                </select>
                            </div>
                            <div className="md:col-span-4">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 block">2. Sélectionner Article</label>
                                <select 
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-[#FF6B35] disabled:bg-slate-100 disabled:text-slate-400"
                                    value={taskSelector.globalTaskId}
                                    onChange={(e) => setTaskSelector({...taskSelector, globalTaskId: e.target.value})}
                                    disabled={!taskSelector.category}
                                >
                                    <option value="">Sélectionner article...</option>
                                    {filteredCatalogTasks.map(t => (
                                        <option key={t.id} value={t.id}>{t.title}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="md:col-span-2">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 block">Qté</label>
                                <input type="number" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none" value={taskSelector.quantity} onChange={(e) => setTaskSelector({...taskSelector, quantity: Number(e.target.value)})} />
                            </div>
                            <div className="md:col-span-2">
                                <Button onClick={handleAddTask} disabled={!taskSelector.globalTaskId} className="w-full py-2 h-[42px]">
                                    <Plus className="w-5 h-5" /> Ajouter
                                </Button>
                            </div>
                        </div>
                    )}
                </div>

                <div className="flex-1 overflow-y-auto mb-4 border rounded-xl border-slate-100 min-h-[200px]">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider sticky top-0">
                            <tr>
                                <th className="px-4 py-3">Description</th>
                                <th className="px-4 py-3 text-center">Qté</th>
                                {showPriceDetails && <th className="px-4 py-3 text-right">P.U.</th>}
                                <th className="px-4 py-3 text-right">Total</th>
                                <th className="w-16"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {selectedTasks.map(task => {
                                const adjustedPrice = task.sellingPrice * priceMultiplier;
                                return (
                                <tr key={task.id} className="group hover:bg-slate-50">
                                    <td className="px-4 py-3 font-medium text-slate-700">
                                        <div>{task.title}</div>
                                        {task.titleEn && <div className="text-[10px] text-slate-400 italic">{task.titleEn}</div>}
                                    </td>
                                    <td className="px-4 py-3 text-center bg-slate-50/50 font-bold">{task.quantity} <span className="text-[10px] text-slate-400 uppercase font-normal">{task.unit}</span></td>
                                    {showPriceDetails && <td className="px-4 py-3 text-right text-slate-500">{adjustedPrice.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})} $</td>}
                                    <td className="px-4 py-3 text-right font-black text-slate-800">{(adjustedPrice * task.quantity).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})} $</td>
                                    <td className="px-4 py-3 text-right flex items-center justify-end gap-1">
                                        <button onClick={() => handleOpenEditModal(task)} className="p-1.5 text-slate-300 hover:text-blue-500"><Edit3 className="w-4 h-4" /></button>
                                        <button onClick={() => removeTask(task.id)} className="p-1.5 text-slate-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                                    </td>
                                </tr>
                            )})}
                        </tbody>
                    </table>
                </div>
                
                <div className="flex flex-col items-end gap-3 pt-4 border-t border-slate-100">
                    <div className="flex justify-between items-center w-full md:w-1/2 text-slate-500 text-sm">
                        <span className="font-bold">Sous-total (HT)</span>
                        <span>{subTotal.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})} $</span>
                    </div>

                    <div className="flex justify-between items-center w-full md:w-1/2 bg-orange-50 p-2 rounded-lg border border-orange-100">
                         <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-[#FF6B35] uppercase tracking-widest">Rabais</span>
                            <div className="relative w-16">
                                <input type="number" min="0" max="100" value={discount || ''} onChange={(e) => setDiscount(Math.min(100, Math.max(0, Number(e.target.value))))} className="w-full pl-2 pr-5 py-1 text-right text-sm font-bold text-[#FF6B35] bg-white border border-orange-200 rounded focus:outline-none focus:ring-1 focus:ring-[#FF6B35] appearance-none" placeholder="0" />
                                <Percent className="w-3 h-3 text-[#FF6B35] absolute right-1 top-1.5 pointer-events-none" />
                            </div>
                         </div>
                         <span className="text-sm font-bold text-[#FF6B35]">- {discountAmount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})} $</span>
                    </div>
                    
                    <div className="flex flex-col w-full md:w-1/2 space-y-1">
                        <div className="flex justify-between items-center text-slate-400 text-[10px] font-bold uppercase">
                            <span>Total HT (Net)</span>
                            <span>{totalAfterDiscount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})} $</span>
                        </div>
                        {rates.isHST ? (
                             <div className="flex justify-between items-center text-slate-400 text-[10px] font-bold uppercase">
                                <span>TVH ({rates.hst * 100}%)</span>
                                <span>{hst.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})} $</span>
                            </div>
                        ) : (
                            <>
                                <div className="flex justify-between items-center text-slate-400 text-[10px] font-bold uppercase">
                                    <span>TPS ({(rates.gst * 100).toFixed(0)}%)</span>
                                    <span>{tax1.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})} $</span>
                                </div>
                                {rates.pst > 0 && (
                                    <div className="flex justify-between items-center text-slate-400 text-[10px] font-bold uppercase">
                                        <span>{rates.pstName} ({(rates.pst * 100).toFixed(3)}%)</span>
                                        <span>{tax2.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})} $</span>
                                    </div>
                                )}
                            </>
                        )}
                    </div>

                    <div className="flex justify-between items-center w-full md:w-1/2 border-t border-slate-200 pt-3">
                        <span className="text-sm font-black text-slate-800 uppercase tracking-widest">Total TTC</span>
                        <span className="text-3xl font-black text-slate-800">{grandTotal.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})} $</span>
                    </div>
                </div>
            </div>
        )}

        {step === 3 && (
            <div className="flex-1 flex flex-col space-y-6">
                <div className="flex items-center gap-3 mb-2 p-4 bg-slate-50 rounded-xl border border-slate-100 text-slate-500">
                    <AlignLeft className="w-6 h-6" />
                    <p className="text-sm font-medium">Saisissez des notes complémentaires ou des précisions libres pour ce projet.</p>
                </div>
                
                <div className="flex-1 flex flex-col">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2 block pl-1">Notes Additionnelles</label>
                    <textarea 
                        className="flex-1 w-full px-6 py-4 bg-white border border-slate-200 rounded-[24px] text-slate-700 text-sm font-medium outline-none focus:ring-2 focus:ring-[#FF6B35]/10 focus:border-[#FF6B35] transition-all min-h-[300px] resize-none"
                        placeholder="Saisissez ici vos notes, précisions techniques ou commentaires libres..."
                        value={projectData.notes}
                        onChange={(e) => setProjectData({...projectData, notes: e.target.value})}
                    />
                </div>
            </div>
        )}

        {step === 4 && (
            <div className="flex-1 flex flex-col space-y-6">
                <div className="flex items-center gap-3 mb-2 p-4 bg-slate-50 rounded-xl border border-slate-100 text-slate-500">
                    <FileCheck className="w-6 h-6" />
                    <p className="text-sm font-medium">Sélectionnez les conditions spécifiques à inclure dans l'annexe de la soumission.</p>
                </div>

                <div className="flex-1 overflow-y-auto pr-2 space-y-4">
                    <div className="space-y-2">
                        {defaultConditions.map((condition, index) => (
                            <label key={index} className="flex items-start gap-3 p-4 bg-white border border-slate-200 rounded-xl cursor-pointer hover:border-[#FF6B35] transition-all group">
                                <div className="relative flex items-center justify-center shrink-0 mt-0.5">
                                    <input type="checkbox" checked={selectedConditions.includes(condition)} onChange={() => toggleCondition(condition)} className="peer w-5 h-5 border-2 border-slate-300 rounded appearance-none transition-colors" />
                                    <Check className="w-3.5 h-3.5 text-white absolute opacity-0 peer-checked:opacity-100 pointer-events-none" />
                                </div>
                                <span className={`text-sm ${selectedConditions.includes(condition) ? 'text-slate-900 font-bold' : 'text-slate-600'}`}>{condition}</span>
                            </label>
                        ))}
                    </div>
                    <div className="pt-4 border-t border-slate-100">
                        <p className="text-xs font-bold text-slate-400 uppercase mb-2">Condition personnalisée</p>
                        <div className="flex gap-2">
                            <input className="flex-1 px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm outline-none" placeholder="Ex: Accès électricité requis..." value={customCondition} onChange={(e) => setCustomCondition(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addCustomCondition()} />
                            <Button onClick={addCustomCondition} disabled={!customCondition} className="h-auto"><Plus className="w-4 h-4" /></Button>
                        </div>
                    </div>
                </div>
            </div>
        )}

        {step === 5 && (
            <div className="flex-1 flex flex-col">
                {isPDFMode ? (
                    <div className="flex-1 flex flex-col animate-in fade-in">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-lg font-black text-slate-800 uppercase flex items-center gap-2">
                                <FileType className="w-5 h-5 text-[#FF6B35]" /> {previewLabels.officialTitle}
                            </h3>
                            <button 
                                onClick={() => setIsPDFMode(false)}
                                className="text-xs font-bold text-slate-400 hover:text-[#FF6B35] uppercase flex items-center gap-1"
                            >
                                <ArrowLeft className="w-3 h-3" /> {previewLabels.backToQuick}
                            </button>
                        </div>
                        <div className="flex-1 border rounded-xl overflow-hidden shadow-inner bg-slate-100">
                            <DocumentModule project={getTempProject()} companyInfo={companyInfo || {} as CompanyInfo} />
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col flex-1">
                        <div className="flex justify-end mb-4">
                            <Button 
                                onClick={() => setIsPDFMode(true)}
                                className="bg-slate-900 text-white flex items-center gap-2 shadow-lg"
                            >
                                <FileType className="w-4 h-4" /> {previewLabels.officialBtn}
                            </Button>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 p-8 rounded-xl flex-1 overflow-y-auto mb-6 relative">
                            <div className="flex justify-between items-start mb-8 border-b border-slate-200 pb-6">
                                <LogoGatt size="normal" />
                                <div className="text-right mt-10 md:mt-0">
                                    <h3 className="text-xl font-black text-slate-800 uppercase">{previewLabels.provisional}</h3>
                                    <p className="text-sm text-slate-500 mt-1">
                                      {previewLabels.date}: {(() => {
                                        const created = initialProject?.createdAt ? new Date(initialProject.createdAt) : null;
                                        const displayDate = created && !Number.isNaN(created.getTime()) ? created : new Date();
                                        return displayDate.toLocaleDateString(isEn ? 'en-CA' : 'fr-CA');
                                      })()}
                                    </p>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-8 mb-8">
                                <div>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{previewLabels.for}</p>
                                    <p className="font-bold text-slate-800 text-lg">{projectData.clientName}</p>
                                    <p className="text-sm text-slate-500">{formatAddress(sameAsSiteAddress ? addressDetails : billingAddressDetails)}</p>
                                </div>
                                <div className="text-right">
                                     <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{previewLabels.project}</p>
                                     <p className="font-bold text-slate-800">{projectData.name}</p>
                                </div>
                            </div>
                            <table className="w-full mb-8">
                                <thead className="border-b-2 border-slate-800">
                                    <tr>
                                        <th className="text-left py-2 font-black text-xs uppercase">{previewLabels.description}</th>
                                        <th className="text-right py-2 font-black text-xs uppercase">{previewLabels.total}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {selectedTasks.map(t => (
                                        <tr key={t.id}>
                                            <td className="py-3 text-sm">
                                                <span className="font-bold block">{isEn && t.titleEn ? t.titleEn : t.title}</span>
                                                <span className="text-slate-500 text-xs">{t.quantity} {t.unit}</span>
                                            </td>
                                            <td className="py-3 text-right font-medium">{(t.sellingPrice * priceMultiplier * t.quantity).toLocaleString(undefined, {minimumFractionDigits: 2})} $</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            <div className="flex justify-end border-t border-slate-800 pt-4">
                                <div className="w-1/2 space-y-2">
                                     <div className="flex justify-between text-xl font-black">
                                        <span>{previewLabels.grandTotal}</span>
                                        <span className="text-[#FF6B35]">{grandTotal.toLocaleString(undefined, {minimumFractionDigits: 2})} $</span>
                                     </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        )}

        {step === 6 && (
            <div className="flex-1 flex flex-col space-y-8 overflow-y-auto pr-2">
                {/* SECTION DOCUMENTS */}
                <section>
                    <div className="flex items-center gap-3 mb-4 p-4 bg-slate-50 rounded-xl border border-slate-100 text-slate-500">
                        <FolderOpen className="w-6 h-6" />
                        <p className="text-sm font-medium">Documents contractuels du projet (Factures, Plans d'exécution, etc.)</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="bg-white rounded-[20px] border-2 border-dashed border-slate-200 p-8 flex flex-col items-center justify-center text-center">
                            <input type="file" ref={docInputRef} className="hidden" onChange={handleFileChange} accept=".pdf,image/*" multiple />
                            <div className="p-4 bg-blue-50 rounded-full text-blue-500 mb-4"><Upload className="w-8 h-8" /></div>
                            
                            <div className="w-full mb-3 text-left">
                                <select 
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 outline-none cursor-pointer"
                                    value={docCategory}
                                    onChange={(e) => setDocCategory(e.target.value as any)}
                                >
                                    <option value="Contrat Signé">Contrat Signé</option>
                                    <option value="Facture Interne">Facture Interne</option>
                                    <option value="Facture Externe">Facture Externe</option>
                                    <option value="Plan d'exécution">Plan d'exécution</option>
                                    <option value="Autre">Autre</option>
                                </select>
                            </div>

                            <Button onClick={() => docInputRef.current?.click()} disabled={isUploadingDoc} className="w-full max-w-xs">{isUploadingDoc ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Sélectionner Fichier</Button>
                        </div>
                        <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2">
                            {projectDocuments.map(doc => (
                                <div key={doc.id} className="flex items-center justify-between p-4 bg-white border border-slate-200 rounded-xl hover:border-orange-200 transition-all">
                                    <div className="min-w-0">
                                        <p className="font-bold text-slate-800 text-sm truncate max-w-[150px]">{doc.name}</p>
                                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{doc.category}</p>
                                    </div>
                                    <div className="flex gap-2">
                                        <button onClick={() => viewDocument(doc)} className="p-2 text-slate-400 hover:text-[#FF6B35]"><Eye className="w-4 h-4" /></button>
                                        <button onClick={() => deleteDocument(doc.id)} className="p-2 text-slate-400 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                                    </div>
                                </div>
                            ))}
                            {projectDocuments.length === 0 && (
                                <div className="flex flex-col items-center justify-center h-40 text-slate-300 gap-2 border border-dashed border-slate-100 rounded-xl bg-slate-50/50">
                                    <Paperclip className="w-6 h-6 opacity-50" />
                                    <p className="text-xs font-bold italic">Aucun document archivé</p>
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                <div className="h-px bg-slate-100 w-full"></div>

                {/* SECTION MÉDIAS (AVANT) */}
                <section>
                    <div className="flex items-center gap-3 mb-4 p-4 bg-slate-50 rounded-xl border border-slate-100 text-slate-500">
                        <Camera className="w-6 h-6" />
                        <p className="text-sm font-medium">Médias (Photos/Vidéos) de l'état des lieux avant exécution.</p>
                    </div>
                    <MediaModule 
                        media={projectMedia} 
                        onMediaChange={setProjectMedia} 
                        role="admin" 
                        singleStageMode={MediaStage.BEFORE} 
                    />
                </section>
            </div>
        )}

        <div className="pt-6 border-t border-slate-100 flex justify-between items-center mt-auto">
            <div className="flex gap-2">
                <Button variant="ghost" onClick={onCancel}>Annuler</Button>
                {!initialProject && (
                    <div className="flex gap-1">
                        <Button 
                            variant="ghost" 
                            onClick={handleSaveDraft}
                            className={`text-xs uppercase font-black tracking-widest ${isDraftSaved ? 'text-emerald-500' : 'text-slate-400'}`}
                        >
                            {isDraftSaved ? <Check className="w-4 h-4 mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                            {isDraftSaved ? 'Brouillon enregistré' : 'Enregistrer brouillon'}
                        </Button>
                        {hasDraft && (
                            <Button 
                                variant="ghost" 
                                onClick={() => { if(confirm('Effacer le brouillon et recommencer à zéro ?')) clearDraft(true); }}
                                className="text-xs uppercase font-black tracking-widest text-red-400 hover:text-red-500"
                            >
                                <Trash2 className="w-4 h-4 mr-2" /> Réinitialiser
                            </Button>
                        )}
                    </div>
                )}
            </div>
            <div className="flex gap-3">
                {step > 1 && <Button variant="secondary" onClick={() => { setStep(step - 1 as any); setIsPDFMode(false); }}><ArrowLeft className="w-4 h-4" /> Retour</Button>}
                {initialProject ? (
                    <Button onClick={handleFinalize} className="bg-slate-900 text-white" disabled={step === 1 && !projectData.name}>
                        <Save className="w-4 h-4" /> Enregistrer
                    </Button>
                ) : (
                    step < 6 ? (
                        <Button onClick={handleNextStep} disabled={step === 1 && !projectData.name}>
                            Suivant <ArrowRight className="w-4 h-4" />
                        </Button>
                    ) : (
                        <Button onClick={handleFinalize} className="bg-slate-900 text-white">
                            Finaliser
                        </Button>
                    )
                )}
            </div>
        </div>
      </Card>

      {showForecast && (
        <FinancialForecastModule 
          project={getTempProject()} 
          onClose={() => setShowForecast(false)} 
        />
      )}

      {editingTask && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
           <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setEditingTask(null)}></div>
           <Card className="relative w-full max-w-lg bg-white shadow-2xl p-6">
                <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-4">
                    <h3 className="text-lg font-black uppercase text-slate-800 flex items-center gap-2"><Edit3 className="w-5 h-5 text-[#FF6B35]" /> Modifier prestation</h3>
                    <button onClick={() => setEditingTask(null)} className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400"><X className="w-5 h-5" /></button>
                </div>
                <div className="space-y-4">
                    <Input label="Description" value={editingTask.title} onChange={(e) => setEditingTask({...editingTask, title: e.target.value})} />
                    <div className="grid grid-cols-2 gap-4">
                        <Input label="Quantité" type="number" value={editingTask.quantity} onChange={(e) => setEditingTask({...editingTask, quantity: Number(e.target.value)})} />
                        <Input label="Unité" value={editingTask.unit} onChange={(e) => setEditingTask({...editingTask, unit: e.target.value as ConstructionUnit})} />
                    </div>
                     <Input label="Prix Unitaire ($)" type="number" value={editingTaskDisplayPrice} onChange={(e) => handleEditPriceChange(e.target.value)} />
                </div>
                <div className="flex justify-end gap-3 mt-6">
                    <Button variant="secondary" onClick={() => setEditingTask(null)}>Annuler</Button>
                    <Button onClick={saveEditedTask}>Valider</Button>
                </div>
           </Card>
        </div>
      )}
      {showDuplicateModal && duplicateClientMatches.length > 0 && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowDuplicateModal(false)}></div>
          <Card className="relative w-full max-w-lg bg-white shadow-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-amber-100 text-amber-700 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black uppercase text-slate-800">Client existant détecté</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {hasEmailDuplicate && hasPhoneDuplicate
                      ? 'Un client ou prospect avec ce courriel et ce numéro de téléphone existe déjà.'
                      : hasEmailDuplicate
                        ? 'Un client ou prospect avec cette adresse courriel existe déjà.'
                        : 'Un client ou prospect avec ce numéro de téléphone existe déjà.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDuplicateModal(false)}
                className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5 max-h-60 overflow-y-auto">
              {duplicateClientMatches.map(({ item, matchedByEmail, matchedByPhone }) => {
                const matchReason =
                  matchedByEmail && matchedByPhone
                    ? 'Courriel & téléphone identiques'
                    : matchedByEmail
                      ? 'Courriel identique'
                      : 'Téléphone identique';
                const formattedAddr = formatAddress(item.address);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-slate-900 truncate">{item.name}</span>
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                          {matchReason}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1">
                        {item.phone && <span className="font-mono tabular-nums">{item.phone}</span>}
                        {item.email && <span className="truncate">{item.email}</span>}
                        {formattedAddr && <span className="truncate text-slate-400">{formattedAddr}</span>}
                      </div>
                    </div>
                    <Button
                      onClick={() => handleSelectExistingClient(item)}
                      className="px-4 py-2 text-xs shrink-0"
                    >
                      <Check className="w-4 h-4" /> Sélectionner
                    </Button>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2 border-t border-slate-100">
              <Button variant="secondary" onClick={() => setShowDuplicateModal(false)}>
                Modifier les infos
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setDismissedDuplicateSignature(currentDuplicateSignature);
                  setShowDuplicateModal(false);
                  if (duplicateModalSource === 'next-step') {
                    setStep(2);
                  }
                }}
                className="text-slate-600 hover:bg-slate-100"
              >
                Créer un nouveau quand même
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

export default ClientProjectBuilder;