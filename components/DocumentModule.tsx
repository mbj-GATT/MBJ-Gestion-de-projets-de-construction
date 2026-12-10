import React, { useState, useEffect, useMemo } from 'react';
import { Project, MediaStage, Task, CompanyInfo, ProjectMedia } from '../types';
import { Card, Button, LogoGatt, formatAddress, formatAddressLines, getTaxRates } from './UI';
import { FileText, Download, Receipt, Printer, Loader2, RefreshCw, ZoomIn, ZoomOut, User, Building2, FileCheck, ClipboardList, CreditCard, CheckCircle, Image as ImageIcon, ArrowRight, Clock, Info, AlignLeft } from 'lucide-react';
import { geminiService } from '../services/geminiService';
import { dbService } from '../services/dbService';
import { isDemoMode, DEMO_BRAND } from '../services/demoMode';

// --- GABARIT PAGE INDIVIDUELLE ---
const PageContainer: React.FC<{ 
  children: React.ReactNode; 
  pageNumber: number; 
  totalPages: number; 
  dateStr: string; 
  isFirst?: boolean; 
  isLast?: boolean; 
  isEn?: boolean;
  showInitials?: boolean;
  isExporting?: boolean;
  depositInfo?: { amount: string; label: string } | null;
  companyTaxes?: { tps: string; tvq: string } | null;
}> = ({ children, pageNumber, totalPages, dateStr, isFirst, isLast, isEn, showInitials, isExporting, depositInfo, companyTaxes }) => {
  const pageStyle = {
    width: isExporting ? '816px' : '8.5in',
    height: isExporting ? '1052px' : '11in', // Slightly less than 1056px (11in) to avoid blank pages in some PDF generators
    padding: isExporting ? '38.4px 48px' : '0.4in 0.5in',
    backgroundColor: 'white',
    position: 'relative' as const,
    boxSizing: 'border-box' as const,
    fontFamily: "'Inter', sans-serif",
    color: '#1a1a1a',
    fontSize: '10pt',
    lineHeight: '1.3',
    boxShadow: 'none',
    margin: isExporting ? '0' : '0 auto',
    overflow: 'hidden'
  };

  return (
    <div 
      style={{
        ...pageStyle,
        pageBreakAfter: isLast ? 'auto' : 'always'
      }} 
      className={`document-page ${isExporting ? '' : 'shadow-2xl mb-10'} last:mb-0 print:shadow-none print:m-0 print:mb-0`}
    >
      <div className="h-full flex flex-col">
        <div className="flex-1 min-h-0 pb-2">
          {children}
        </div>
        <div className="mt-auto pt-3 shrink-0 border-t border-gray-100 uppercase font-medium">
             <div className="flex justify-between items-center text-[7.5pt] text-gray-400 tracking-widest">
                 <div className="flex-1 text-left truncate">{dateStr}</div>
                 <div className="flex-1 text-center font-bold text-gray-500 whitespace-nowrap flex items-center justify-center gap-2">
                    {isEn ? `PAGE ${pageNumber} SUR ${totalPages}` : `PAGE ${pageNumber} SUR ${totalPages}`}
                 </div>
                 <div className="flex-1 text-right min-w-0">
                     {showInitials ? (
                       <div className="flex items-center justify-end gap-2 text-[7pt] text-gray-300 font-black">
                         <span>{isEn ? "INITIALS:" : "INITIALES :"}</span>
                         <span className="tracking-tighter">________ / ________</span>
                       </div>
                     ) : (
                       <div className="italic text-gray-200 font-normal">{isDemoMode() ? DEMO_BRAND.shortName.toUpperCase() : 'GATT INC.'}</div>
                     )}
                 </div>
             </div>
        </div>
      </div>
    </div>
  );
};

// --- GABARIT DOCUMENT UNIFIÉ ---
const DocumentTemplate: React.FC<{ 
  project: Project; 
  companyInfo: CompanyInfo; 
  docType: 'quote' | 'contract' | 'invoice' | 'summary' | 'receipt'; 
  resolvedPlanUrl?: string | null;
  resolvedMediaUrls?: Record<string, string>;
  aiContent?: string | null;
  isExporting?: boolean;
}> = ({ project, companyInfo, docType, resolvedPlanUrl, resolvedMediaUrls = {}, aiContent, isExporting }) => {
  const subTotal = project.tasks.reduce((acc, t) => acc + (t.sellingPrice * t.quantity), 0);
  const discountRate = project.discountPercentage || 0;
  const discountAmount = subTotal * (discountRate / 100);
  const totalAfterDiscount = subTotal - discountAmount;
  
  const rates = getTaxRates(project.taxProvince || 'QC');
  const tax1 = totalAfterDiscount * rates.gst; 
  const tax2 = totalAfterDiscount * rates.pst;
  const hst = totalAfterDiscount * rates.hst;
  const total = totalAfterDiscount + tax1 + tax2 + hst;
  
  const notesLines = useMemo(() => project.notes ? project.notes.split('\n').map(l => l.trim()).filter(l => l.length > 0) : [], [project.notes]);
  const estimatedNotesLines = useMemo(() => notesLines.reduce((acc, line) => acc + Math.ceil(line.length / 100), 0), [notesLines]);

  const lang = project.clientLanguage || 'fr';
  const isEn = lang === 'en';
  const parsedCreatedAt = project.createdAt ? new Date(project.createdAt) : null;
  const documentDate = docType === 'quote' && parsedCreatedAt && !Number.isNaN(parsedCreatedAt.getTime())
    ? parsedCreatedAt
    : new Date();
  const dateStr = documentDate.toLocaleDateString(isEn ? 'en-CA' : 'fr-CA', { year: 'numeric', month: 'long', day: 'numeric' });
  
  const getDocPrefix = () => {
    switch(docType) {
        case 'contract': return 'GTC';
        case 'invoice': return 'GTF';
        case 'summary': return 'GTR';
        case 'receipt': return 'GTP';
        default: return 'GTS';
    }
  };
  
  const docNumber = `${getDocPrefix()}-${project.id.slice(-5).toUpperCase()}`;
  const projectAddressLines = formatAddressLines(project.address);

  const groupedTasks = useMemo(() => {
    const groups: Record<string, Task[]> = {};
    project.tasks.forEach(task => {
      const cat = (isEn && task.categoryEn) ? task.categoryEn : (task.category || (isEn ? 'Miscellaneous' : 'Divers'));
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(task);
    });
    return Object.entries(groups);
  }, [project.tasks, isEn]);

  const allRows = useMemo(() => {
    const rows: { type: 'category' | 'task'; data: any }[] = [];
    groupedTasks.forEach(([category, tasks]) => {
      rows.push({ type: 'category', data: category });
      tasks.forEach(task => {
        rows.push({ type: 'task', data: task });
      });
    });
    return rows;
  }, [groupedTasks]);

  const taskPages = useMemo(() => {
    const pages: any[][] = [];
    const rowsToProcess = [...allRows];
    
    const countWrappedLines = (text: string, charsPerLine: number) => {
      if (!text) return 0;
      return text
        .split('\n')
        .reduce((sum, segment) => sum + Math.max(1, Math.ceil(segment.trim().length / charsPerLine)), 0);
    };

    const getRowHeightPx = (row: { type: 'category' | 'task'; data: any }) => {
      if (row.type === 'category') return 28;
      const titleText = isEn && row.data.titleEn ? row.data.titleEn : (row.data.title || '');
      const charsPerLine = (docType === 'invoice' || docType === 'receipt') ? 34 : 46;
      const lines = Math.max(1, Math.ceil(titleText.length / charsPerLine));
      return 12 + lines * 17;
    };

    if (docType === 'receipt') {
      const paymentsCount = (project.payments || []).length;
      const discountPx = discountRate > 0 ? 34 : 0;
      const notesVisualLines = estimatedNotesLines > 0 && estimatedNotesLines <= 4
        ? countWrappedLines(project.notes || '', 92)
        : 0;
      const notesPx = notesVisualLines > 0 ? (64 + notesVisualLines * 24) : 0;
      const rightSummaryPx = 210;
      const leftSummaryPx = 115 + paymentsCount * 24;
      const summaryPx = Math.max(rightSummaryPx, leftSummaryPx) + discountPx + notesPx + 36;

      const page1RowsBudget = 665;
      const nextPageRowsBudget = 870;

      while (rowsToProcess.length > 0) {
        const isFirstPage = pages.length === 0;
        const pageCapacity = isFirstPage ? page1RowsBudget : nextPageRowsBudget;
        const totalRemainingPx = rowsToProcess.reduce((sum, r) => sum + getRowHeightPx(r), 0);

        let budget = pageCapacity;
        if (totalRemainingPx + summaryPx <= pageCapacity) {
          budget = pageCapacity;
        } else if (totalRemainingPx <= pageCapacity) {
          budget = Math.max(56, totalRemainingPx - 68);
        }

        const currentPageRows: any[] = [];
        let usedPx = 0;
        while (rowsToProcess.length > 0) {
          const nextRow = rowsToProcess[0];
          const h = getRowHeightPx(nextRow);
          if (currentPageRows.length > 0 && usedPx + h > budget) {
            break;
          }
          if (
            nextRow.type === 'category' &&
            rowsToProcess.length > 1 &&
            usedPx + h + getRowHeightPx(rowsToProcess[1]) > budget &&
            currentPageRows.length > 0
          ) {
            break;
          }
          currentPageRows.push(rowsToProcess.shift()!);
          usedPx += h;
        }

        pages.push(currentPageRows);
      }

      return pages;
    }

    const extraAddressLines = Math.max(0, projectAddressLines.length - 2);
    const descText = aiContent || project.description || '';
    const descVisualLines = descText ? countWrappedLines(descText, 108) : 0;
    const descBoxPx = docType === 'invoice' ? 0 : (48 + descVisualLines * 17);
    const page1FixedPx = (docType === 'invoice' ? 240 : (258 + descBoxPx)) + extraAddressLines * 16;
    const page1RowsBudget = Math.max(240, 920 - page1FixedPx);
    const nextPageRowsBudget = 885;

    const discountPx = discountRate > 0 ? 34 : 0;
    const depositPx = (docType === 'quote' || docType === 'contract') ? 38 : 0;
    const notesVisualLines = estimatedNotesLines > 0 && estimatedNotesLines <= 4
      ? countWrappedLines(project.notes || '', 92)
      : 0;
    const notesPx = notesVisualLines > 0 ? (64 + notesVisualLines * 24) : 0;
    const thanksPx = docType === 'invoice' ? 36 : 0;
    const summaryPx = 158 + discountPx + depositPx + notesPx + thanksPx + 14;

    while (rowsToProcess.length > 0) {
      const isFirstPage = pages.length === 0;
      const pageCapacity = isFirstPage ? page1RowsBudget : nextPageRowsBudget;
      const totalRemainingPx = rowsToProcess.reduce((sum, r) => sum + getRowHeightPx(r), 0);

      let budget = pageCapacity;
      if (totalRemainingPx + summaryPx <= pageCapacity) {
        budget = pageCapacity;
      } else if (totalRemainingPx <= pageCapacity) {
        budget = Math.max(56, totalRemainingPx - 70);
      }

      const currentPageRows: any[] = [];
      let usedPx = 0;
      while (rowsToProcess.length > 0) {
        const nextRow = rowsToProcess[0];
        const h = getRowHeightPx(nextRow);
        if (currentPageRows.length > 0 && usedPx + h > budget) {
          break;
        }
        if (
          nextRow.type === 'category' &&
          rowsToProcess.length > 1 &&
          usedPx + h + getRowHeightPx(rowsToProcess[1]) > budget &&
          currentPageRows.length > 0
        ) {
          break;
        }
        currentPageRows.push(rowsToProcess.shift()!);
        usedPx += h;
      }

      pages.push(currentPageRows);
    }
    
    return pages;
  }, [allRows, docType, aiContent, project.description, project.notes, estimatedNotesLines, project.payments, discountRate, isEn, projectAddressLines.length]);

  const notesPages = useMemo(() => {
    if (!project.notes || estimatedNotesLines <= 4) return [];
    
    const pages: string[][] = [];
    let currentPage: string[] = [];
    let currentLineCount = 0;
    // Each page can hold up to around 38 visual lines (accounting for margins & title)
    const maxBudget = 38; 
    
    for (const line of notesLines) {
      const estimatedWeight = Math.max(1, Math.ceil(line.length / 100)) + 1;
      
      if (currentLineCount + estimatedWeight > maxBudget && currentPage.length > 0) {
        pages.push(currentPage);
        currentPage = [line];
        currentLineCount = estimatedWeight;
      } else {
        currentPage.push(line);
        currentLineCount += estimatedWeight;
      }
    }
    
    if (currentPage.length > 0) {
      pages.push(currentPage);
    }
    return pages;
  }, [project.notes, notesLines, estimatedNotesLines]);

  const conditionsPages = useMemo(() => {
    if (docType === 'invoice' || docType === 'receipt' || docType === 'summary') return [];
    
    const allConditions = Array.from(new Set(project.conditions || []));
    console.log('DEBUG: project.conditions:', project.conditions);
    console.log('DEBUG: allConditions (Set):', allConditions);
    
    const pages: string[][] = [];
    if (allConditions.length === 0 && !resolvedPlanUrl) {
      return [];
    }
    
    if (allConditions.length === 0 && resolvedPlanUrl) {
      pages.push([]); // Only the plan page
      return pages;
    }

    let currentPage: string[] = [];
    let currentLineCount = 0;
    
    // First page budget is smaller due to the 4.5in Plan box
    const firstPageBudget = 18; 
    const otherPageBudget = 42;
    
    let isFirstPage = true;
    
    for (const condition of allConditions) {
      const estimatedWeight = Math.max(1, Math.ceil(condition.length / 100)) + 1;
      const currentBudget = isFirstPage ? firstPageBudget : otherPageBudget;
      
      if (currentLineCount + estimatedWeight > currentBudget && currentPage.length > 0) {
        pages.push(currentPage);
        currentPage = [condition];
        currentLineCount = estimatedWeight;
        isFirstPage = false;
      } else {
        currentPage.push(condition);
        currentLineCount += estimatedWeight;
      }
    }
    
    if (currentPage.length > 0) {
      pages.push(currentPage);
    }
    
    return pages;
  }, [project.conditions, docType, resolvedPlanUrl]);

  const totalDocPages = useMemo(() => {
    let count = taskPages.length;
    
    // Pour les factures et reçus, on ne compte que les pages de tâches
    // car les notes sont intégrées à la dernière page (si courtes) et il n'y a pas de page de signature
    if (docType === 'invoice' || docType === 'receipt') {
      return Math.max(1, count);
    }

    if (notesPages.length > 0) count += notesPages.length;
    
    if (docType === 'summary') {
      count += 1; // Photos
      count += 1; // Page d'attestation
    } else {
      // Plan + Conditions (partagent les mêmes pages)
      count += conditionsPages.length;
      count += 1; // Une page combinée pour les Conditions Générales et Signature/Validité
    }
    return Math.max(1, count);
  }, [docType, taskPages.length, notesPages.length, conditionsPages.length]);

  const labels = {
    title: docType === 'contract' ? (isEn ? "SERVICE CONTRACT" : "CONTRAT DE SERVICE") :
           docType === 'invoice' ? (isEn ? "INVOICE" : "FACTURE") :
           docType === 'summary' ? (isEn ? "FINAL PROJECT REPORT" : "RAPPORT DE FIN DE PROJET") :
           docType === 'receipt' ? (isEn ? "PAYMENT RECEIPT" : "REÇU DE PAIEMENT") :
           (isEn ? "QUOTE" : "SOUMISSION"),
    docNo: isEn ? (
             docType === 'contract' ? "CONTRACT #" : 
             docType === 'invoice' ? "INVOICE #" : 
             docType === 'summary' ? "REPORT #" : 
             docType === 'receipt' ? "RECEIPT #" : "QUOTE #"
           ) : (
             docType === 'contract' ? "CONTRAT #" : 
             docType === 'invoice' ? "FACTURE #" : 
             docType === 'summary' ? "RAPPORT #" : 
             docType === 'receipt' ? "REÇU #" : "SOUMISSION #"
           ),
    descHeader: isEn ? (
                  docType === 'summary' ? "PROJECT ACHIEVEMENTS" : "SCOPE OF WORK"
                ) : (
                  docType === 'summary' ? "RÉSUMÉ DES RÉALISATIONS" : "OBJET DES TRAVAUX"
                ),
    contractor: isEn ? "THE CONTRACTOR" : "L'ENTREPRENEUR",
    client: isEn ? "THE CLIENT" : "LE CLIENT",
    witness: isEn ? "APPROVAL AND SIGNATURES" : "APPROBATION ET SIGNATURES",
    subtotal: isEn ? "Subtotal (Pre-tax)" : "Sous-total HT",
    netTotal: isEn ? "Net Total" : "Total HT (Net)",
    grandTotal: "TOTAL",
    discount: isEn ? "Exceptional Discount" : "Remise exceptionnelle",
    colDesc: isEn ? "DESCRIPTION" : "DESCRIPTION",
    colUnit: isEn ? "UNIT" : "UNITÉ",
    colPrice: isEn ? "UNIT PRICE" : "PRIX UNIT.",
    colQty: isEn ? "QTY" : "QTÉ",
    colTotal: isEn ? "TOTAL" : "TOTAL",
    colDate: isEn ? "DATE" : "DATE",
    colService: isEn ? "DESCRIPTION OF SERVICES" : "DESCRIPTION DES PRESTATIONS",
    interacTitle: isEn ? "Interac E-Transfer" : "Virement Interac",
    interacSend: isEn ? "Send to:" : "Envoyer à :",
    thanks: isDemoMode()
      ? (isEn
          ? `Thank you for your trust! — ${companyInfo.name || DEMO_BRAND.name} — ${companyInfo.website || DEMO_BRAND.website}`
          : `Merci pour votre confiance ! — ${companyInfo.name || DEMO_BRAND.name} — ${companyInfo.website || DEMO_BRAND.website}`)
      : (isEn ? "Thank you for your trust! — GATT Inc. — www.gattinc.ca" : "Merci pour votre confiance ! — GATT Inc. — www.gattinc.ca"),
    signName: isEn ? "Authorized Signatory:" : "Signataire Autorisé :",
    signClient: isEn ? "Client's signature" : "Signature du client",
    signContractor: isEn ? "Authorized signature" : "Signature autorisée",
    photoTitle: isEn ? "Project Photographic Documentation" : "Documentation Photographique des Travaux",
    photoBefore: isEn ? "Initial State (Before)" : "État Initial (Avant)",
    photoAfter: isEn ? "Final State (After)" : "État Final (Après)",
    photoNone: isEn ? "No documented photos" : "Aucune photo documentée",
    photoAttest: isEn ? "This comparison attests to the compliant completion of the services listed on page 1." : "Ce comparatif atteste de la réalisation conforme des prestations listées en page 1.",
    planTitle: isEn ? "TECHNICAL EXECUTION PLAN" : "PLAN d'EXÉCUTION TECHNIQUE",
    notesLabel: isEn ? "ADDITIONAL NOTES" : "NOTES COMPLÉMENTAIRES",
    notesTitle: isEn ? "SPECIAL NOTES AND CONDITIONS" : "NOTES ET CONDITIONS PARTICULIÈRES",
    notesNone: isEn ? "No special notes specified." : "Aucune note particulière spécifiée.",
    statusCompleted: isEn ? "WORK COMPLETED" : "TRAVAUX TERMINÉS",
    statusAttest: isDemoMode()
      ? (isEn
          ? `This report attests to the conformity of the work carried out according to ${companyInfo.name || DEMO_BRAND.name} standards.`
          : `Le présent rapport atteste de la conformité des travaux exécutés selon les standards ${companyInfo.name || DEMO_BRAND.name}.`)
      : (isEn ? "This report attests to the conformity of the work carried out according to GATT Inc. standards." : "Le présent rapport atteste de la conformité des travaux exécutés selon les standards GATT Inc."),
    quoteValidity: isEn ? "This quote is valid for 30 days. A signature will be required on the service contract once accepted by the client." : "Cette soumission est valide pendant 30 jours. Une signature sera requise sur le contrat une fois celle-ci acceptée par le client.",
    depositLabel: isEn ? "Deposit Required (30%)" : "Dépôt requis (30 %)",
    paymentHistory: isEn ? "PAYMENT HISTORY" : "HISTORIQUE DES PAIEMENTS",
    balanceDue: isEn ? "BALANCE DUE" : "SOLDE À PAYER",
    totalPaid: isEn ? "TOTAL PAID" : "TOTAL PAYÉ",
    paymentDate: isEn ? "DATE" : "DATE",
    paymentMethod: isEn ? "METHOD" : "MÉTHODE",
    paymentAmount: isEn ? "AMOUNT" : "MONTANT"
  };

  // Helper pour formater le montant avec $ et point comme séparateur des milliers (format spécifique demandé)
  const formatGattNumber = (val: number) => {
    return val.toLocaleString('de-DE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
  };

  const formatGattCurrency = (val: number) => {
    return formatGattNumber(val) + " $";
  };

  const formatCurrencyWithCode = (val: number) => {
    return formatGattNumber(val) + " $CA";
  };

  const showInitials = docType === 'contract' || docType === 'quote';
  const beforeMedia = project.media?.filter(m => m.stage === MediaStage.BEFORE && m.type === 'image').slice(0, 4) || [];
  const afterMedia = project.media?.filter(m => m.stage === MediaStage.AFTER && m.type === 'image').slice(0, 4) || [];

  const totalPaid = (project.payments || []).reduce((sum, p) => sum + p.amount, 0);
  const balanceDue = total - totalPaid;

  if (docType === 'invoice' || docType === 'receipt') {
    return (
      <div className={`document-container bg-transparent print:p-0 ${isExporting ? 'block' : 'flex flex-col items-center gap-10'}`}>
        {taskPages.map((pageRows, pageIdx) => (
          <PageContainer 
            key={pageIdx} 
            pageNumber={pageIdx + 1} 
            totalPages={totalDocPages} 
            dateStr={dateStr} 
            isFirst={pageIdx === 0} 
            isLast={pageIdx === taskPages.length - 1} 
            isEn={isEn} 
            showInitials={showInitials}
            isExporting={isExporting}
            depositInfo={pageIdx === 0 ? { amount: formatGattCurrency(total * 0.3), label: labels.depositLabel } : null}
            companyTaxes={{ tps: companyInfo.tps, tvq: companyInfo.tvq }}
          >
            {pageIdx === 0 && (
              <div className={`flex items-center justify-between border-b border-gray-200 ${docType === 'receipt' ? 'mb-5 pb-3' : 'mb-8 pb-4'}`}>
                  <LogoGatt size="large" />
                  <div className="text-right">
                      <h1 className="text-2xl font-black text-gray-900 leading-none mb-1 uppercase tracking-tight">{labels.title}</h1>
                      <p className="text-[10pt] font-bold text-gray-500 uppercase tracking-widest">{labels.docNo} <span className="text-gray-900">{docNumber}</span></p>
                      <p className="text-[7pt] font-black text-gray-400 uppercase tracking-widest mt-1">RBQ: {companyInfo.rbq}</p>
                      <p className="text-[7pt] font-black text-gray-400 uppercase tracking-widest mt-0.5">CMMTQ : 0019422</p>
                  </div>
              </div>
            )}

            {pageIdx === 0 && (
              <div className={`grid grid-cols-2 ${docType === 'receipt' ? 'gap-4 mb-5' : 'gap-6 mb-8'}`}>
                  <div className={`flex flex-col bg-white rounded-[20px] border border-slate-300 shadow-sm ${docType === 'receipt' ? 'p-4' : 'p-5'}`}>
                      <div className={`flex items-center gap-2 border-b border-slate-100 text-orange-500 ${docType === 'receipt' ? 'mb-2 pb-1.5' : 'mb-3 pb-2'}`}>
                          <Building2 className="w-4 h-4" />
                          <span className="text-[8pt] font-black text-slate-400 uppercase tracking-[0.2em]">{labels.contractor}</span>
                      </div>
                      <div className="space-y-0.5 text-gray-900">
                          <p className="text-[10.5pt] font-black uppercase tracking-tight">{companyInfo.name}</p>
                          <p className="text-[9pt] font-medium">{companyInfo.address}</p>
                          <p className="text-[9pt] font-medium">{companyInfo.city}, {companyInfo.province} {companyInfo.postalCode}</p>
                          <p className="text-[9pt]">{isDemoMode() ? (companyInfo.email || DEMO_BRAND.email) : 'info@gattinc.ca'}</p>
                          <p className="text-[9pt] font-bold mt-1">{companyInfo.phone}</p>
                      </div>
                  </div>

                  <div className={`flex flex-col bg-white rounded-[20px] border border-slate-300 shadow-sm ${docType === 'receipt' ? 'p-4' : 'p-5'}`}>
                      <div className={`flex items-center gap-2 border-b border-slate-100 text-orange-500 ${docType === 'receipt' ? 'mb-2 pb-1.5' : 'mb-3 pb-2'}`}>
                          <User className="w-4 h-4" />
                          <span className="text-[8pt] font-black text-slate-400 uppercase tracking-[0.2em]">{labels.client}</span>
                      </div>
                      <div className="space-y-0.5 text-gray-900">
                          <p className="text-[10.5pt] font-black uppercase tracking-tight">{project.clientName}</p>
                          {projectAddressLines.map((line, i) => (
                              <p key={i} className="text-[9pt] font-medium">{line}</p>
                          ))}
                          <p className="text-[9pt]">{project.clientEmail}</p>
                          <p className="text-[9pt] font-bold mt-1">{project.clientPhone || '—'}</p>
                      </div>
                  </div>
              </div>
            )}

            <table className="w-full border-collapse">
                  <thead>
                      <tr className="bg-gray-900 text-white">
                          <th className="py-2.5 px-4 text-left text-[7.5pt] font-black uppercase tracking-widest w-24">{labels.colDate}</th>
                          <th className="py-2.5 px-4 text-left text-[7.5pt] font-black uppercase tracking-widest">{labels.colService}</th>
                          <th className="py-2.5 px-4 text-center text-[7.5pt] font-black uppercase tracking-widest w-16">{labels.colUnit}</th>
                          <th className="py-2.5 px-4 text-right text-[7.5pt] font-black uppercase tracking-widest w-24">{labels.colPrice}</th>
                          <th className="py-2.5 px-4 text-right text-[7.5pt] font-black uppercase tracking-widest w-12">{labels.colQty}</th>
                          <th className="py-2.5 px-4 text-right text-[7.5pt] font-black uppercase tracking-widest w-32">{labels.colTotal}</th>
                      </tr>
                  </thead>
                  <tbody className="text-[9pt]">
                      {pageRows.map((row, idx) => (
                        row.type === 'category' ? (
                          <tr key={idx} className="bg-slate-100">
                              <td className="py-1.5 px-4 font-black text-[8pt] text-gray-900 uppercase border-y border-gray-200" colSpan={6}>{row.data}</td>
                          </tr>
                        ) : (
                          <tr key={idx} className="border-b border-gray-50">
                              <td className="py-1.5 px-4 text-gray-600 font-bold text-[8pt]">
                                  {(row.data.startDate || project.startDate) ? new Date(row.data.startDate || project.startDate).toLocaleDateString(isEn ? 'en-CA' : 'fr-CA') : '—'}
                              </td>
                              <td className="py-1.5 px-6 text-gray-800 font-semibold uppercase tracking-tight">{isEn && row.data.titleEn ? row.data.titleEn : row.data.title}</td>
                              <td className="py-1.5 px-4 text-center text-gray-500 font-bold uppercase">{row.data.unit}</td>
                              <td className="py-1.5 px-4 text-right text-gray-600">{formatGattNumber(row.data.sellingPrice)}</td>
                              <td className="py-1.5 px-4 text-right text-gray-900 font-bold">{row.data.quantity}</td>
                              <td className="py-1.5 px-4 text-right text-gray-900 font-black">{formatGattCurrency(row.data.sellingPrice * row.data.quantity)}</td>
                          </tr>
                        )
                      ))}
                      {pageIdx === taskPages.length - 1 && discountRate > 0 && (
                          <tr className="bg-orange-50">
                              <td className={`${docType === 'receipt' ? 'py-2' : 'py-3'} px-6 uppercase font-black text-orange-600 text-[8.5pt]`} colSpan={5}>{labels.discount} ({discountRate}%)</td>
                              <td className={`${docType === 'receipt' ? 'py-2' : 'py-3'} px-4 text-right text-orange-600 font-black`}>-{formatGattCurrency(discountAmount)}</td>
                          </tr>
                      )}
                  </tbody>
              </table>

            {pageIdx === taskPages.length - 1 && (
              <>
                <div className={`flex justify-between border-t-2 border-gray-900 pt-3 ${docType === 'receipt' ? 'mt-3 gap-6' : 'mt-4 gap-8'}`}>
                    <div className="flex-1">
                        {docType === 'receipt' && project.payments && project.payments.length > 0 && (
                          <div className="mb-3">
                            <h4 className="text-[8pt] font-black text-slate-900 uppercase tracking-widest mb-1.5 border-b border-slate-200 pb-1">{labels.paymentHistory}</h4>
                            <table className="w-full text-[8pt]">
                              <thead>
                                <tr className="text-slate-400 font-bold uppercase">
                                  <th className="text-left py-1">{labels.paymentDate}</th>
                                  <th className="text-left py-1">{labels.paymentMethod}</th>
                                  <th className="text-right py-1">{labels.paymentAmount}</th>
                                </tr>
                              </thead>
                              <tbody className="text-slate-700">
                                {project.payments.map((p, i) => (
                                  <tr key={i} className="border-b border-slate-50">
                                    <td className="py-1">{new Date(p.date).toLocaleDateString(isEn ? 'en-CA' : 'fr-CA')}</td>
                                    <td className="py-1">{p.method}</td>
                                    <td className="py-1 text-right font-bold">{formatGattCurrency(p.amount)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 flex items-center gap-3">
                            <div className="p-2 bg-emerald-100 rounded-full text-emerald-600 shrink-0"><CreditCard className="w-5 h-5" /></div>
                            <div className="min-w-0">
                                <p className="text-[8pt] font-black text-slate-900 uppercase mb-0.5">{labels.interacTitle}</p>
                                <p className="text-[8pt] text-slate-600 leading-tight">{labels.interacSend} <span className="font-bold text-slate-800">{companyInfo.email}</span></p>
                            </div>
                        </div>
                    </div>

                    <div className="w-[45%] space-y-1.5">
                        <div className="flex justify-between items-baseline text-gray-500 font-bold uppercase text-[8pt] tracking-wider">
                            <span>{labels.subtotal}</span>
                            <span className="text-[10.5pt] text-gray-800 font-black">{formatGattCurrency(totalAfterDiscount)}</span>
                        </div>
                        <div className="space-y-0.5 pb-1.5 border-b border-gray-100">
                            {!rates.isHST ? (
                                <>
                                    <div className="flex justify-between items-baseline text-gray-400 text-[8pt]">
                                        <span>TPS (5%)</span>
                                        <span className="font-medium text-gray-600">{formatGattCurrency(tax1)}</span>
                                    </div>
                                    <div className="flex justify-between items-baseline text-gray-400 text-[8pt]">
                                        <span>{rates.pstName} ({(rates.pst*100).toFixed(3)}%)</span>
                                        <span className="font-medium text-gray-600">{formatGattCurrency(tax2)}</span>
                                    </div>
                                </>
                            ) : (
                                <div className="flex justify-between items-baseline text-gray-400 text-[8pt]">
                                    <span>TVH ({rates.hst * 100}%)</span>
                                    <span className="font-medium text-gray-600">{formatGattCurrency(hst)}</span>
                                </div>
                            )}
                        </div>
                        <div className={`flex justify-between items-center px-4 bg-slate-100 border border-slate-300 rounded-2xl text-black shadow-sm ${docType === 'receipt' ? 'py-1.5 mt-1.5' : 'py-2 mt-2'}`}>
                            <span className="text-[9.5pt] font-black uppercase tracking-[0.2em]">{labels.grandTotal}</span>
                            <span className="text-[17pt] font-black tracking-tighter">{formatCurrencyWithCode(total)}</span>
                        </div>
                        
                        {docType === 'receipt' && (
                          <div className="space-y-1 mt-2 pt-2 border-t border-slate-200">
                            <div className="flex justify-between items-center text-emerald-600 font-black uppercase text-[9pt]">
                              <span>{labels.totalPaid}</span>
                              <span>{formatGattCurrency(totalPaid)}</span>
                            </div>
                            <div className={`flex justify-between items-center py-1.5 px-3 rounded-xl font-black uppercase text-[10pt] ${balanceDue <= 0 ? 'bg-blue-50 text-blue-700' : 'bg-orange-50 text-orange-700'}`}>
                              <span>{labels.balanceDue}</span>
                              <span>{formatGattCurrency(Math.max(0, balanceDue))}</span>
                            </div>
                          </div>
                        )}

                        <div className="flex justify-between items-center pt-1.5 text-[6pt] text-gray-800 font-black uppercase tracking-widest px-1">
                            <span>TPS: {companyInfo.tps}</span>
                            <span>TVQ: {companyInfo.tvq}</span>
                        </div>
                    </div>
                </div>
                
                {project.notes && estimatedNotesLines <= 4 && (
                  <div className={`${docType === 'receipt' ? 'mt-4 pt-3' : 'mt-8 pt-6'} border-t-2 border-gray-900 break-inside-avoid w-full`}>
                    <h2 className={`text-[10pt] font-black text-gray-900 border-b-2 border-gray-900 pb-1.5 uppercase tracking-[0.3em] ${docType === 'receipt' ? 'mb-3' : 'mb-5'}`}>{labels.notesLabel}</h2>
                    <div className={`${docType === 'receipt' ? 'space-y-2' : 'space-y-4'} text-gray-700 text-[9.5pt] font-medium leading-relaxed px-2`}>
                        {notesLines.map((line, index) => (
                            <div key={index} className="flex gap-4 items-start break-inside-avoid">
                                <div className="mt-2 w-2 h-2 rounded-full bg-slate-300 shrink-0"></div>
                                <p className="flex-1">{line}</p>
                            </div>
                        ))}
                    </div>
                  </div>
                )}

                <div className={`${docType === 'receipt' ? 'mt-4 pt-2.5' : 'mt-8 pt-4'} text-center opacity-40 border-t border-gray-50`}>
                    <p className="text-[7pt] font-black text-gray-800 uppercase tracking-widest">{labels.thanks}</p>
                </div>
              </>
            )}
          </PageContainer>
        ))}
      </div>
    );
  }

  return (
    <div className={`document-container bg-transparent print:p-0 ${isExporting ? 'block' : 'flex flex-col items-center gap-10'}`}>
      
      {taskPages.map((pageRows, pageIdx) => (
        <PageContainer 
          key={pageIdx} 
          pageNumber={pageIdx + 1} 
          totalPages={totalDocPages} 
          dateStr={dateStr} 
          isFirst={pageIdx === 0} 
          isLast={pageIdx === taskPages.length - 1}
          isEn={isEn} 
          showInitials={showInitials}
          isExporting={isExporting}
          depositInfo={pageIdx === 0 ? { amount: formatGattCurrency(total * 0.3), label: labels.depositLabel } : null}
          companyTaxes={{ tps: companyInfo.tps, tvq: companyInfo.tvq }}
        >
          {pageIdx === 0 && (
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-gray-200">
                <LogoGatt size="large" />
                <div className="text-right">
                    <h1 className="text-2xl font-black text-gray-900 leading-none mb-1 uppercase tracking-tight">{labels.title}</h1>
                    <p className="text-[10pt] font-bold text-gray-500 uppercase tracking-widest">{labels.docNo} <span className="text-gray-900">{docNumber}</span></p>
                    <p className="text-[7pt] font-black text-gray-400 uppercase tracking-widest mt-1">RBQ: {companyInfo.rbq}</p>
                    <p className="text-[7pt] font-black text-gray-400 uppercase tracking-widest mt-0.5">CMMTQ : 0019422</p>
                </div>
            </div>
          )}

          {pageIdx === 0 && (
            <div className="grid grid-cols-2 gap-4 mb-5">
                <div className="flex flex-col bg-white p-4 rounded-[20px] border border-slate-300 shadow-sm">
                    <div className="flex items-center gap-2 mb-2 border-b border-slate-100 pb-1.5 text-orange-500">
                        <Building2 className="w-4 h-4" />
                        <span className="text-[8pt] font-black text-slate-400 uppercase tracking-[0.2em]">{labels.contractor}</span>
                    </div>
                    <div className="space-y-0.5 text-gray-900">
                        <p className="text-[10.5pt] font-black uppercase tracking-tight">{companyInfo.name}</p>
                        <p className="text-[9pt] font-medium">{companyInfo.address}</p>
                        <p className="text-[9pt] font-medium">{companyInfo.city}, {companyInfo.province} {companyInfo.postalCode}</p>
                        <p className="text-[9pt]">{isDemoMode() ? (companyInfo.email || DEMO_BRAND.email) : 'info@gattinc.ca'}</p>
                        <p className="text-[9pt] font-bold mt-1">{companyInfo.phone}</p>
                    </div>
                </div>

                <div className="flex flex-col bg-white p-4 rounded-[20px] border border-slate-300 shadow-sm">
                    <div className="flex items-center gap-2 mb-2 border-b border-slate-100 pb-1.5 text-orange-500">
                        <User className="w-4 h-4" />
                        <span className="text-[8pt] font-black text-slate-400 uppercase tracking-[0.2em]">{labels.client}</span>
                    </div>
                    <div className="space-y-0.5 text-gray-900">
                        <p className="text-[10.5pt] font-black uppercase tracking-tight">{project.clientName}</p>
                        {projectAddressLines.map((line, i) => (
                            <p key={i} className="text-[9pt] font-medium">{line}</p>
                        ))}
                        <p className="text-[9pt]">{project.clientEmail}</p>
                        <p className="text-[9pt] font-bold mt-1">{project.clientPhone || '—'}</p>
                    </div>
                </div>
            </div>
          )}

          {pageIdx === 0 && (
            <div className="mb-4 bg-white border-l-4 border-orange-500 pl-5 py-1.5">
                <h3 className="text-[8pt] font-black text-gray-400 uppercase tracking-widest mb-1">{labels.descHeader}</h3>
                <p className="text-[11pt] font-black text-gray-900 uppercase leading-tight">{project.name}</p>
                {aiContent ? (
                    <div className="text-[9pt] text-gray-700 mt-2 leading-relaxed italic border-t border-gray-100 pt-2">
                        {aiContent}
                    </div>
                ) : project.description && (
                    <p className="text-[9pt] text-gray-600 mt-1 leading-snug italic">{project.description}</p>
                )}
            </div>
          )}

          <table className="w-full border-collapse">
                <thead>
                    <tr className="bg-gray-900 text-white">
                        <th className="py-2.5 px-4 text-left text-[7.5pt] font-black uppercase tracking-widest">{labels.colDesc}</th>
                        <th className="py-2.5 px-4 text-center text-[7.5pt] font-black uppercase tracking-widest w-16">{labels.colUnit}</th>
                        <th className="py-2.5 px-4 text-right text-[7.5pt] font-black uppercase tracking-widest w-24">{labels.colPrice}</th>
                        <th className="py-2.5 px-4 text-right text-[7.5pt] font-black uppercase tracking-widest w-12">{labels.colQty}</th>
                        <th className="py-2.5 px-4 text-right text-[7.5pt] font-black uppercase tracking-widest w-32">{labels.colTotal}</th>
                    </tr>
                </thead>
                <tbody className="text-[9pt]">
                    {pageRows.map((row, idx) => (
                      row.type === 'category' ? (
                        <tr key={idx} className="bg-slate-100">
                            <td className="py-1.5 px-4 font-black text-[8pt] text-gray-900 uppercase border-y border-gray-200" colSpan={5}>{row.data}</td>
                        </tr>
                      ) : (
                        <tr key={idx} className="border-b border-gray-50">
                            <td className="py-1.5 px-6 text-gray-800 font-semibold uppercase tracking-tight">{isEn && row.data.titleEn ? row.data.titleEn : row.data.title}</td>
                            <td className="py-1.5 px-4 text-center text-gray-500 font-bold uppercase">{row.data.unit}</td>
                            <td className="py-1.5 px-4 text-right text-gray-600">{formatGattNumber(row.data.sellingPrice)}</td>
                            <td className="py-1.5 px-4 text-right text-gray-900 font-bold">{row.data.quantity}</td>
                            <td className="py-1.5 px-4 text-right text-gray-900 font-black">{formatGattCurrency(row.data.sellingPrice * row.data.quantity)}</td>
                        </tr>
                      )
                    ))}
                    {pageIdx === taskPages.length - 1 && discountRate > 0 && (
                        <tr className="bg-orange-50">
                            <td className="py-2 px-6 uppercase font-black text-orange-600 text-[8.5pt]" colSpan={4}>{labels.discount} ({discountRate}%)</td>
                            <td className="py-2 px-4 text-right text-orange-600 font-black">-{formatGattCurrency(discountAmount)}</td>
                        </tr>
                    )}
                </tbody>
            </table>
            
            {pageIdx === taskPages.length - 1 && (
            <>
              <div className="flex justify-end mt-2 border-t-2 border-gray-900 pt-2 break-inside-avoid">
                  <div className="w-[45%] space-y-1">
                      <div className="flex justify-between items-baseline text-gray-500 font-bold uppercase text-[8pt] tracking-wider">
                          <span>{labels.subtotal}</span>
                          <span className="text-[10pt] text-gray-800 font-black">{formatGattCurrency(totalAfterDiscount)}</span>
                      </div>
                      <div className="space-y-0.5 pb-1.5 border-b border-gray-100">
                          {!rates.isHST ? (
                              <>
                                  <div className="flex justify-between items-baseline text-gray-400 text-[8pt]">
                                      <span>TPS (5%)</span>
                                      <span className="font-medium text-gray-600">{formatGattCurrency(tax1)}</span>
                                  </div>
                                  <div className="flex justify-between items-baseline text-gray-400 text-[8pt]">
                                      <span>{rates.pstName} ({(rates.pst*100).toFixed(3)}%)</span>
                                      <span className="font-medium text-gray-600">{formatGattCurrency(tax2)}</span>
                                  </div>
                              </>
                          ) : (
                              <div className="flex justify-between items-baseline text-gray-400 text-[8pt]">
                                  <span>TVH ({rates.hst * 100}%)</span>
                                  <span className="font-medium text-gray-600">{formatGattCurrency(hst)}</span>
                              </div>
                          )}
                      </div>
                      <div className="flex justify-between items-center py-1.5 px-4 bg-slate-100 border border-slate-300 rounded-xl text-black shadow-sm mt-1.5">
                          <span className="text-[9pt] font-black uppercase tracking-[0.2em]">{labels.grandTotal}</span>
                          <span className="text-[15pt] font-black tracking-tighter">{formatCurrencyWithCode(total)}</span>
                      </div>
                      {(docType === 'quote' || docType === 'contract') && (
                        <div className="flex justify-between items-center pt-1.5 px-1 border-t border-dashed border-gray-200 mt-1.5">
                            <span className="text-[8pt] font-bold text-orange-600 uppercase italic">{labels.depositLabel}</span>
                            <span className="text-[10pt] font-black text-orange-600">{formatGattCurrency(total * 0.3)}</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center pt-1 text-[5.5pt] text-gray-800 font-black uppercase tracking-widest px-1">
                          <span>TPS: {companyInfo.tps}</span>
                          <span>TVQ: {companyInfo.tvq}</span>
                      </div>
                  </div>
              </div>

              {project.notes && estimatedNotesLines <= 4 && (
                <div className="mt-5 pt-4 border-t-2 border-gray-900 break-inside-avoid w-full">
                  <h2 className="text-[10pt] font-black text-gray-900 border-b-2 border-gray-900 pb-1.5 mb-3 uppercase tracking-[0.3em]">{labels.notesLabel}</h2>
                  <div className="space-y-2.5 text-gray-700 text-[9.5pt] font-medium leading-relaxed px-2">
                      {notesLines.map((line, index) => (
                          <div key={index} className="flex gap-4 items-start break-inside-avoid">
                              <div className="mt-2 w-2 h-2 rounded-full bg-slate-300 shrink-0"></div>
                              <p className="flex-1">{line}</p>
                          </div>
                      ))}
                  </div>
                </div>
              )}
            </>)}
          
        </PageContainer>
      ))}

      {notesPages.map((lines, idx) => (
        <PageContainer 
          key={`notes-${idx}`}
          pageNumber={taskPages.length + idx + 1} 
          totalPages={totalDocPages} 
          dateStr={dateStr} 
          isEn={isEn} 
          showInitials={showInitials}
          isExporting={isExporting}
          depositInfo={null}
          companyTaxes={{ tps: companyInfo.tps, tvq: companyInfo.tvq }}
        >
          <div className="flex flex-col h-full">
            <h2 className="text-[10pt] font-black text-gray-900 border-b-2 border-gray-900 pb-1.5 mb-5 uppercase tracking-[0.3em]">{labels.notesLabel}</h2>
            <div className="space-y-4 text-gray-700 text-[9.5pt] font-medium leading-relaxed px-2">
                {lines.map((line, index) => (
                    <div key={index} className="flex gap-4 items-start break-inside-avoid">
                        <div className="mt-2 w-2 h-2 rounded-full bg-slate-300 shrink-0"></div>
                        <p className="flex-1">{line}</p>
                    </div>
                ))}
            </div>
          </div>
        </PageContainer>
      ))}

      {docType === 'summary' ? (
        <PageContainer 
          pageNumber={taskPages.length + notesPages.length + 1} 
          totalPages={totalDocPages} 
          dateStr={dateStr} 
          isEn={isEn} 
          showInitials={showInitials}
          isExporting={isExporting}
          depositInfo={null}
          companyTaxes={{ tps: companyInfo.tps, tvq: companyInfo.tvq }}
        >
          <div className="flex-1 flex flex-col">
            <h2 className="text-[10pt] font-black text-gray-900 border-b-2 border-gray-900 pb-1.5 mb-5 uppercase tracking-[0.3em] flex items-center gap-3">
                <ImageIcon className="w-5 h-5 text-orange-500" />
                {labels.photoTitle}
            </h2>
            
            <div className="grid grid-cols-2 gap-8 h-full pb-8">
                <div className="space-y-4">
                    <div className="bg-amber-500 text-white px-4 py-1.5 rounded-full text-[8pt] font-black uppercase tracking-[0.2em] w-fit shadow-md">{labels.photoBefore}</div>
                    <div className="grid grid-cols-1 gap-4">
                        {beforeMedia.length > 0 ? beforeMedia.map((m, i) => (
                            <div key={i} className="aspect-video bg-slate-50 border border-slate-200 rounded-2xl overflow-hidden shadow-sm flex items-center justify-center">
                                <img 
                                    src={resolvedMediaUrls[m.id] || ''} 
                                    className="max-w-full max-h-full w-auto h-auto block" 
                                    style={{ objectFit: 'contain' }}
                                    alt="Avant" 
                                    referrerPolicy="no-referrer" 
                                />
                            </div>
                        )) : (
                            <div className="aspect-video bg-slate-50 border border-dashed border-slate-200 rounded-2xl flex items-center justify-center italic text-slate-300 text-[8pt]">{labels.photoNone}</div>
                        )}
                    </div>
                </div>

                <div className="space-y-4">
                    <div className="bg-emerald-500 text-white px-4 py-1.5 rounded-full text-[8pt] font-black uppercase tracking-[0.2em] w-fit shadow-md">{labels.photoAfter}</div>
                    <div className="grid grid-cols-1 gap-4">
                        {afterMedia.length > 0 ? afterMedia.map((m, i) => (
                            <div key={i} className="aspect-video bg-slate-50 border border-slate-200 rounded-2xl overflow-hidden shadow-sm flex items-center justify-center">
                                <img 
                                    src={resolvedMediaUrls[m.id] || ''} 
                                    className="max-w-full max-h-full w-auto h-auto block" 
                                    style={{ objectFit: 'contain' }}
                                    alt="Après" 
                                    referrerPolicy="no-referrer" 
                                />
                            </div>
                        )) : (
                            <div className="aspect-video bg-slate-50 border border-dashed border-slate-200 rounded-2xl flex items-center justify-center italic text-slate-300 text-[8pt]">{labels.photoNone}</div>
                        )}
                    </div>
                </div>
            </div>
            
            <div className="mt-auto bg-slate-50 p-4 rounded-2xl border border-slate-100 flex items-center gap-3">
                <ArrowRight className="w-4 h-4 text-orange-500" />
                <p className="text-[8.5pt] font-medium text-slate-500 leading-relaxed italic">{labels.photoAttest}</p>
            </div>
          </div>
        </PageContainer>
      ) : (
        conditionsPages.map((pageItems, idx) => (
          <PageContainer 
            key={`conditions-${idx}`}
            pageNumber={taskPages.length + notesPages.length + 1 + idx} 
            totalPages={totalDocPages} 
            dateStr={dateStr} 
            isEn={isEn} 
            showInitials={showInitials}
            isExporting={isExporting}
            depositInfo={null}
            companyTaxes={{ tps: companyInfo.tps, tvq: companyInfo.tvq }}
          >
            <div className="flex flex-col h-full">
              {idx === 0 && (
                <div className="mb-8 h-[4.5in] flex flex-col shrink-0">
                  <h2 className="text-[10pt] font-black text-gray-900 border-b-2 border-gray-900 pb-1.5 mb-5 uppercase tracking-[0.3em]">{labels.planTitle}</h2>
                  <div className="bg-slate-50 border-2 border-dashed border-gray-200 flex-1 w-full flex items-center justify-center relative rounded-[32px] overflow-hidden p-4">
                      {resolvedPlanUrl ? (
                          <img 
                            src={resolvedPlanUrl}
                            className="max-w-full max-h-full w-auto h-auto block"
                            style={{ objectFit: 'contain' }}
                            alt="Plan d'exécution"
                            referrerPolicy="no-referrer"
                          />
                      ) : (
                          <div className="text-gray-300 font-black text-xl text-center px-12 uppercase tracking-[0.3em] opacity-30 select-none">Emplacement Document Technique</div>
                      )}
                  </div>
                </div>
              )}

              <div className="flex flex-col flex-1 min-h-0">
                <h2 className="text-[10pt] font-black text-gray-900 border-b-2 border-gray-900 pb-1.5 mb-5 uppercase tracking-[0.3em]">{labels.notesTitle}</h2>
                <div className="space-y-3 text-gray-700 text-[9pt] font-medium leading-relaxed px-2 overflow-hidden">
                    {/* Affichage des conditions du projet */}
                    {pageItems.length > 0 && pageItems.map((condition, index) => (
                        <div key={index} className="flex gap-4 items-start break-inside-avoid">
                            <div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#FF6B35] shrink-0"></div>
                            <p className="flex-1">{condition}</p>
                        </div>
                    ))}
                    
                    {pageItems.length === 0 && idx === 0 && (
                        <p className="italic text-gray-400 text-center py-10">{labels.notesNone}</p>
                    )}
                </div>
              </div>
            </div>
          </PageContainer>
        )))}

      {/* DERNIÈRE PAGE - CGV + SIGNATURES / ATTESTATION */}
      <PageContainer 
        pageNumber={totalDocPages} 
        totalPages={totalDocPages} 
        dateStr={dateStr} 
        isLast 
        isEn={isEn} 
        showInitials={showInitials}
        isExporting={isExporting}
        depositInfo={null}
        companyTaxes={{ tps: companyInfo.tps, tvq: companyInfo.tvq }}
      >
        <div className="h-full flex flex-col overflow-hidden">
            {docType === 'summary' ? (
                <div className="flex-1 flex flex-col justify-center">
                     <div className="bg-emerald-50 border-4 border-dashed border-emerald-100 rounded-[40px] py-16 flex flex-col items-center justify-center mx-10 text-center">
                          <div className="p-4 bg-white rounded-full text-emerald-500 shadow-xl mb-6"><CheckCircle className="w-12 h-12" /></div>
                          <p className="text-emerald-900 font-black uppercase tracking-[0.4em] text-3xl mb-4">{labels.statusCompleted}</p>
                          <p className="text-emerald-600 font-bold uppercase tracking-widest text-[10pt] px-12">{labels.statusAttest}</p>
                     </div>
                </div>
            ) : (
                <div className="flex-1 flex flex-col min-h-0">
                    {/* CONDITIONS GÉNÉRALES DE VENTE (Version compacte) */}
                    {(docType === 'quote' || docType === 'contract') && (
                      <div className="mb-6 shrink-0">
                        <h3 className="text-[9pt] font-black text-gray-900 border-b border-gray-200 pb-1 mb-3 uppercase tracking-[0.2em] flex items-center gap-2">
                          <div className="w-1.5 h-4 bg-slate-900 rounded-full"></div>
                          {isEn ? "General Terms and Conditions" : "Conditions Générales de Vente"}
                        </h3>
                        <div 
                          className="text-gray-600 grid grid-cols-2 gap-x-6 gap-y-1 text-justify"
                          style={{ fontSize: '5.5pt', lineHeight: '1.15' }}
                        >
                          {isEn ? (
                            <>
                              <section>
                                <p className="font-bold mb-0.5">1. SCOPE OF CONTRACT</p>
                                <p>1.1 This quote, including its appendices and joined documents, constitutes the entire agreement between the parties and replaces any prior discussion, estimate or agreement, whether oral or written.</p>
                                <p>1.2 The work will be executed in accordance with the rules of the art and applicable standards in the province of Quebec.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">2. PRICE AND PAYMENT TERMS</p>
                                <p>2.1 The client agrees to pay the contractor the total amount indicated in the quote.</p>
                                <p>2.2 The payment terms are as follows: a deposit of thirty percent (30 %) is required upon signing the contract to confirm acceptance of the quote and project planning. The balance of seventy percent (70 %) is payable at the end of the work, upon substantial completion of the project, unless otherwise stated in the quote.</p>
                                <p>2.3 Payments can be made by Interac transfer, certified check, credit card or cash, unless otherwise agreed.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">3. QUOTE VALIDITY</p>
                                <p>3.1 This quote is valid for a period of thirty (30) days from the date of issue.</p>
                                <p>3.2 After this period, the contractor reserves the right to adjust the price based on the evolution of material or labor costs.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">4. EXECUTION OF WORK</p>
                                <p>4.1 The contractor agrees to execute the work in accordance with the provisions of this contract, the rules of the art and current regulations.</p>
                                <p>4.2 Execution times are approximate and may vary according to site conditions, weather conditions, material availability or any circumstance beyond the contractor's control.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">5. HIDDEN CONDITIONS AND ADDITIONAL WORK</p>
                                <p>5.1 The submission is based on visible conditions during the initial inspection.</p>
                                <p>5.2 Any hidden or unpredictable condition, including contamination, significant presence of mold, non-visible structural defect or water infiltration not detected during inspection, may require additional work.</p>
                                <p>5.3 This additional work will be the subject of an addendum or a new additional quote.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">6. SITE ACCESS</p>
                                <p>6.1 The client must provide free, safe and cleared access to the work area, including the crawl space or basement.</p>
                                <p>6.2 The client must ensure that the areas are accessible before the start of work and that personal objects, materials or debris hindering the execution of the work are removed.</p>
                                <p>6.3 The client must also ensure the availability of a functional electrical power supply throughout the duration of the work.</p>
                                <p>6.4 Any delay caused by inadequate access may result in an adjustment of deadlines or additional fees.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">7. RESPONSIBILITY FOR EXISTING SYSTEMS</p>
                                <p>7.1 The contractor cannot be held responsible for the operation or state of existing systems including plumbing, drains, pumps, electrical installations or any other component not provided or installed by the contractor.</p>
                                <p>7.2 The contractor is not responsible for pre-existing damage to the structure, foundations, mechanical installations or finishes present before the start of work.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">8. DRAINAGE AND PUMP SYSTEMS</p>
                                <p>8.1 Drainage and pump systems are designed to reduce risks of water infiltration and improve crawl space or basement conditions.</p>
                                <p>8.2 However, the contractor cannot guarantee the total absence of water in all circumstances, particularly during extreme weather conditions, high water table levels or failure of systems not installed by the contractor.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">9. HUMIDITY AND ENVIRONMENTAL CONDITIONS</p>
                                <p>9.1 Work aimed at reducing humidity or improving environmental conditions of the crawl space aims to stabilize the environment and limit humidity accumulation.</p>
                                <p>9.2 However, the contractor cannot guarantee complete elimination of humidity or condensation in all circumstances, as these conditions are influenced by building ventilation, building use, weather conditions or building characteristics.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">10. STRUCTURAL WORK</p>
                                <p>10.1 Structural reinforcement work aims to improve the stability of elements concerned according to conditions observed during initial inspection.</p>
                                <p>10.2 The contractor cannot be held responsible for pre-existing structural problems not visible at the time of inspection or future building movements caused by soil conditions, natural settlement of the structure, building loads or work performed by third parties.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">11. LIMITATION OF LIABILITY</p>
                                <p>11.1 The contractor's liability is limited to the work described in the quote and cannot exceed the total value of the signed contract.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">12. WORK MODIFICATIONS</p>
                                <p>12.1 Any modification or addition to the work must be approved in writing by the client before execution.</p>
                                <p>12.2 These modifications may result in an adjustment of price and execution times.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">13. CANCELLATION OR POSTPONEMENT OF WORK</p>
                                <p>13.1 If the client cancels or postpones work less than three (3) working days before the scheduled date, the contractor may claim reasonable costs incurred for site preparation and team mobilization.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">14. SEASONAL WORK</p>
                                <p>14.1 Certain exterior work, including installation of discharge lines or components dependent on soil conditions, may be postponed when weather conditions or soil frost do not allow safe installation.</p>
                                <p>14.2 This work will be completed as soon as conditions allow their realization without affecting the substantial completion of the project or payment terms provided in the contract.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">15. WARRANTY</p>
                                <p>15.1 The contractor guarantees the quality of work execution for a period of five (5) years following project completion.</p>
                                <p>15.2 Installed materials may also be covered by manufacturers' warranties, which can reach twenty-five (25) years depending on the components installed and the manufacturer's conditions.</p>
                                <p>15.3 These warranties can be transferred to a future owner according to the manufacturer's terms.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">16. FORCE MAJEURE</p>
                                <p>16.1 The contractor cannot be held responsible for a delay or default in execution resulting from an event of force majeure.</p>
                                <p>16.2 Force majeure includes natural disasters, fires, pandemics, strikes, power outages, floods, ice storms or any government order preventing work execution.</p>
                                <p>16.3 In such a case, execution times will be adjusted accordingly.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">17. APPLICABLE LAW</p>
                                <p>17.1 This contract is governed by the laws applicable in the province of Quebec.</p>
                                <p>17.2 Any interpretation, execution or validity of the contract will be subject to these laws.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">18. ELECTRONIC SIGNATURE</p>
                                <p>18.1 The parties recognize that the contract can be signed by electronic signature or electronic transmission.</p>
                                <p>18.2 An electronic signature or transmitted by electronic means will have the same legal value as an original signature.</p>
                              </section>
                            </>
                          ) : (
                            <>
                              <section>
                                <p className="font-bold mb-0.5">1. PORTÉE DU CONTRAT</p>
                                <p>1.1 La présente soumission, incluant ses annexes et documents joints, constitue l'entente complète entre les parties et remplace toute discussion, estimation ou entente antérieure, verbale ou écrite.</p>
                                <p>1.2 Les travaux seront exécutés conformément aux règles de l'art et aux normes applicables dans la province de Québec.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">2. PRIX ET MODALITÉS DE PAIEMENT</p>
                                <p>2.1 Le client s'engage à payer à l'entrepreneur le montant total indiqué dans la soumission.</p>
                                <p>2.2 Les modalités de paiement sont les suivantes : un dépôt de trente pour cent (30 %) est requis à la signature du contrat afin de confirmer l'acceptation de la soumission et la planification des travaux. Le solde de soixante-dix pour cent (70 %) est payable à la fin des travaux, lors de la complétion substantielle du projet, sauf indication contraire dans la soumission.</p>
                                <p>2.3 Les paiements peuvent être effectués par transfert Interac, chèque certifié, carte de crédit ou argent comptant, sauf entente contraire.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">3. VALIDITÉ DE LA SOUMISSION</p>
                                <p>3.1 La présente soumission est valide pour une période de trente (30) jours à compter de la date d'émission.</p>
                                <p>3.2 Après cette période, l'entrepreneur se réserve le droit d'ajuster le prix en fonction de l'évolution des coûts des matériaux ou de la main-d'œuvre.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">4. EXÉCUTION DES TRAVAUX</p>
                                <p>4.1 L'entrepreneur s'engage à exécuter les travaux conformément aux dispositions du présent contrat, aux règles de l'art et à la réglementation en vigueur.</p>
                                <p>4.2 Les délais d'exécution sont approximatifs et peuvent varier selon les conditions réelles du chantier, les conditions météorologiques, la disponibilité des matériaux ou toute circonstance hors du contrôle de l'entrepreneur.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">5. CONDITIONS CACHÉES ET TRAVAUX ADDITIONNELS</p>
                                <p>5.1 La soumission est basée sur les conditions visibles lors de l'inspection initiale.</p>
                                <p>5.2 Toute condition cachée ou imprévisible, incluant notamment contamination, présence importante de moisissure, défaut structural non visible ou infiltration d'eau non détectée lors de l'inspection, pourra nécessiter des travaux supplémentaires.</p>
                                <p>5.3 Ces travaux additionnels feront l'objet d'un avenant ou d'une soumission additionnelle.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">6. ACCÈS AU CHANTIER</p>
                                <p>6.1 Le client doit fournir un accès libre, sécuritaire et dégagé à la zone de travail, incluant le vide sanitaire ou le sous-sol.</p>
                                <p>6.2 Le client doit s'assurer que les lieux sont accessibles avant le début des travaux et que les objets personnels, matériaux ou débris pouvant nuire à l'exécution des travaux sont retirés.</p>
                                <p>6.3 Le client doit également assurer la disponibilité d'une alimentation électrique fonctionnelle pendant toute la durée des travaux.</p>
                                <p>6.4 Tout retard causé par un accès inadéquat pourra entraîner un ajustement des délais ou des frais supplémentaires.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">7. RESPONSABILITÉ CONCERNANT LES SYSTÈMES EXISTANTS</p>
                                <p>7.1 L'entrepreneur ne peut être tenu responsable du fonctionnement ou de l'état des systèmes existants incluant notamment la plomberie, les drains, les pompes, les installations électriques ou toute autre composante qui n'est pas fournie ou installée par l'entrepreneur.</p>
                                <p>7.2 L'entrepreneur n'est pas responsable des dommages préexistants à la structure, aux fondations, aux installations mécaniques ou aux finis présents avant le début des travaux.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">8. SYSTÈMES DE DRAINAGE ET DE POMPE</p>
                                <p>8.1 Les systèmes de drainage et de pompe installés sont conçus afin de réduire les risques d'infiltration d'eau et d'améliorer les conditions du vide sanitaire ou du sous-sol.</p>
                                <p>8.2 Toutefois, l'entrepreneur ne peut garantir l'absence totale d'eau dans toutes les circonstances, notamment lors de conditions météorologiques extrêmes, d'un niveau élevé de la nappe phréatique ou de la défaillance de systèmes existants non installés par l'entrepreneur.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">9. CONDITIONS D'HUMIDITÉ ET ENVIRONNEMENTALES</p>
                                <p>9.1 Les travaux visant à réduire l'humidité ou améliorer les conditions environnementales du vide sanitaire ont pour objectif de stabiliser l'environnement et limiter l'accumulation d'humidité.</p>
                                <p>9.2 Cependant, l'entrepreneur ne peut garantir l'élimination complète de l'humidité ou de la condensation dans toutes les circonstances, notamment lorsque ces conditions sont influencées par la ventilation du bâtiment, l'utilisation du bâtiment, les conditions climatiques ou les caractéristiques du sol.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">10. TRAVAUX STRUCTURAUX</p>
                                <p>10.1 Les travaux de renforcement structural visent à améliorer la stabilité des éléments concernés selon les conditions observées lors de l'inspection initiale.</p>
                                <p>10.2 L'entrepreneur ne peut être tenu responsable de problèmes structuraux existants non visibles au moment de l'inspection ni de mouvements futurs du bâtiment causés par les conditions du sol, le tassement naturel de la structure, les charges du bâtiment ou des travaux effectués par des tiers.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">11. LIMITATION DE RESPONSABILITÉ</p>
                                <p>11.1 La responsabilité de l'entrepreneur est limitée aux travaux décrits dans la soumission et ne peut excéder la valeur totale du contrat signé.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">12. MODIFICATIONS AUX TRAVAUX</p>
                                <p>12.1 Toute modification ou ajout aux travaux devra être approuvé par écrit par le client avant l'exécution.</p>
                                <p>12.2 Ces modifications peuvent entraîner un ajustement du prix et des délais d'exécution.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">13. ANNULATION OU REPORT DES TRAVAUX</p>
                                <p>13.1 Si le client annule ou reporte les travaux moins de trois (3) jours ouvrables avant la date prévue pour le début du chantier, l'entrepreneur pourra réclamer les frais raisonnables engagés pour la préparation du chantier et la mobilisation de l'équipe.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">14. TRAVAUX SAISONNIERS</p>
                                <p>14.1 Certains travaux extérieurs, incluant notamment l'installation de conduites d'évacuation ou de composantes dépendantes des conditions du sol, peuvent être reportés lorsque les conditions météorologiques ou le gel du sol ne permettent pas leur installation sécuritaire.</p>
                                <p>14.2 Ces travaux seront complétés dès que les conditions permettront leur réalisation sans que cela n'affecte la complétion substantielle du projet ni les modalités de paiement prévues au contrat.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">15. GARANTIE</p>
                                <p>15.1 L'entrepreneur garantit la qualité d'exécution des travaux pour une période de cinq (5) ans suivant la complétion du projet.</p>
                                <p>15.2 Les matériaux installés peuvent également être couverts par les garanties des fabricants, pouvant atteindre vingt-cinq (25) ans selon les composantes installées et les conditions du fabricant.</p>
                                <p>15.3 Ces garanties peuvent être transférables à un futur propriétaire selon les modalités du fabricant.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">16. FORCE MAJEURE</p>
                                <p>16.1 L'entrepreneur ne peut être tenu responsable d'un retard ou d'un défaut d'exécution résultant d'un événement de force majeure.</p>
                                <p>16.2 La force majeure inclut notamment les catastrophes naturelles, incendies, pandémies, grèves, pannes d'électricité, inondations, verglas ou toute ordonnance gouvernementale empêchant l'exécution des travaux.</p>
                                <p>16.3 Dans un tel cas, les délais d'exécution seront ajustés en conséquence.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">17. DROIT APPLICABLE</p>
                                <p>17.1 Le présent contrat est régi par les lois applicables dans la province de Québec.</p>
                                <p>17.2 Toute interprétation, exécution ou validité du contrat sera assujettie à ces lois.</p>
                              </section>
                              <section>
                                <p className="font-bold mb-0.5">18. SIGNATURE ÉLECTRONIQUE</p>
                                <p>18.1 Les parties reconnaissent que le contrat peut être signé par signature électronique ou transmission électronique.</p>
                                <p>18.2 Une signature électronique ou transmise par voie électronique aura la même valeur juridique qu'une signature originale.</p>
                              </section>
                            </>
                          )}
                        </div>
                      </div>
                    )}

                    {/* MENTION DE VALIDITÉ POUR SOUMISSIONS */}
                    {docType === 'quote' && (
                      <div className="mt-auto mb-4 flex flex-col items-center">
                         <div className="bg-slate-50 border border-slate-100 rounded-[32px] p-10 flex flex-col items-center gap-6 max-w-2xl mx-auto shadow-sm relative overflow-hidden">
                            {/* Grand icône en filigrane */}
                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.03] pointer-events-none">
                               <Info className="w-64 h-64" />
                            </div>
                            
                            <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center text-slate-200 shadow-sm z-10">
                               <Info className="w-8 h-8" />
                            </div>
                            
                            <p className="text-[10pt] font-medium text-slate-400 uppercase tracking-[0.25em] leading-[1.8] text-center italic z-10">
                               {isEn 
                                 ? <>THIS QUOTE IS VALID FOR 30 DAYS.<br/>A SIGNATURE WILL BE REQUIRED ON THE CONTRACT ONCE<br/>ACCEPTED BY THE CLIENT.</>
                                 : <>CETTE SOUMISSION EST VALIDE PENDANT 30 JOURS.<br/>UNE SIGNATURE SERA REQUISE SUR LE CONTRAT UNE<br/>FOIS CELLE-CI ACCEPTÉE PAR LE CLIENT.</>
                               }
                            </p>
                         </div>
                      </div>
                    )}

                    {/* Espace pour les signatures */}
                    {docType === 'contract' && (
                      <div className="mt-auto mb-4 flex flex-col justify-center min-h-0">
                        <div className="flex items-center gap-4 mb-4">
                            <div className="h-px flex-1 bg-gray-200"></div>
                            <p className="font-black text-[6pt] text-gray-400 uppercase tracking-[0.4em] whitespace-nowrap">{labels.witness}</p>
                            <div className="h-px flex-1 bg-gray-200"></div>
                        </div>

                        <div className="grid grid-cols-2 gap-8 px-4 shrink-0">
                            <div className="space-y-2">
                                <h4 className="text-[8pt] font-black text-gray-900 uppercase border-l-4 border-gray-900 pl-2">{labels.contractor}</h4>
                                <div className="space-y-1">
                                    <p className="text-[7pt] text-gray-500 font-bold uppercase tracking-wider">{labels.signName} {project.createdByName || companyInfo.legalRepresentative || '................................................'}</p>
                                    <div className="h-16 bg-slate-50/50 border border-gray-200 rounded-xl relative flex items-end justify-center pb-1 italic text-gray-300 text-[6pt]">{labels.signContractor}</div>
                                    <p className="text-[7pt] text-gray-400 font-medium">Date: 20____ / ____ / ____</p>
                                </div>
                            </div>
                            <div className="space-y-2">
                                <h4 className="text-[8pt] font-black text-gray-900 uppercase border-l-4 border-gray-900 pl-2">{labels.client}</h4>
                                <div className="space-y-1">
                                    <p className="text-[7pt] text-gray-500 font-bold uppercase tracking-wider">{labels.signName} {project.clientName || '................................................'}</p>
                                    <div className="h-16 bg-slate-50/50 border border-gray-200 rounded-xl relative flex items-end justify-center pb-1 italic text-gray-300 text-[6pt]">{labels.signClient}</div>
                                    <p className="text-[7pt] text-gray-400 font-medium">Date: 20____ / ____ / ____</p>
                                </div>
                            </div>
                        </div>
                      </div>
                    )}
                    
                    <div className="mt-auto text-center pt-3 border-t border-gray-50 opacity-40 shrink-0">
                        <p className="text-[6.5pt] font-black text-gray-800 uppercase tracking-widest">
                            {isDemoMode()
                              ? (isEn
                                  ? `THANK YOU FOR YOUR TRUST ! — ${(companyInfo.name || DEMO_BRAND.name).toUpperCase()} — ${(companyInfo.website || DEMO_BRAND.website).toUpperCase()}`
                                  : `MERCI POUR VOTRE CONFIANCE ! — ${(companyInfo.name || DEMO_BRAND.name).toUpperCase()} — ${(companyInfo.website || DEMO_BRAND.website).toUpperCase()}`)
                              : (isEn ? "THANK YOU FOR YOUR TRUST ! — GATT INC. — WWW.GATTINC.CA" : "MERCI POUR VOTRE CONFIANCE ! — GATT INC. — WWW.GATTINC.CA")}
                        </p>
                    </div>
                </div>
            )}
        </div>
      </PageContainer>
    </div>
  );
};

const DocumentModule: React.FC<{ 
  project: Project; 
  companyInfo: CompanyInfo;
  initialDocType?: 'quote' | 'contract' | 'invoice' | 'summary' | 'receipt' | null;
}> = ({ project, companyInfo, initialDocType }) => {
  const [generating, setGenerating] = useState<string | null>(null);
  const [docType, setDocType] = useState<'quote' | 'contract' | 'invoice' | 'summary' | 'receipt' | null>(initialDocType || null);
  const [aiContent, setAiContent] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [zoom, setZoom] = useState(0.65);
  const [resolvedPlanUrl, setResolvedPlanUrl] = useState<string | null>(null);
  const [resolvedMediaUrls, setResolvedMediaUrls] = useState<Record<string, string>>({});

  // Reset state when project changes to avoid showing data from previous project
  useEffect(() => {
    setAiContent(null);
    setResolvedMediaUrls({});
    // If initialDocType is provided, use it, otherwise keep current docType if it's valid for this project
    if (initialDocType) {
      setDocType(initialDocType);
    }
  }, [project.id, initialDocType]);

  const handleZoomIn = () => setZoom(prev => Math.min(prev + 0.1, 1.5));
  const handleZoomOut = () => setZoom(prev => Math.max(prev - 0.1, 0.3));
  const resetZoom = () => setZoom(0.65);

  useEffect(() => {
    const resolvePlan = async () => {
      const planDoc = project.documents?.find(d => d.category === "Plan d'exécution" && d.fileType.startsWith('image/'));
      let targetUrl = planDoc?.url || project.media?.find(m => m.stage === MediaStage.BEFORE && m.type === 'image')?.url;

      if (targetUrl && targetUrl.startsWith('indexeddb:')) {
        try {
            const data = await dbService.getMedia(targetUrl.split(':')[1]);
            setResolvedPlanUrl(data);
        } catch (e) { setResolvedPlanUrl(null); }
      } else { setResolvedPlanUrl(targetUrl || null); }
    };
    resolvePlan();
  }, [project.documents, project.media]);

  const generateDoc = async (type: 'quote' | 'contract' | 'invoice' | 'summary' | 'receipt') => {
    setGenerating(type);
    setDocType(type);
    setAiContent(null);
    
    if (type === 'summary') {
        try {
            const mediaToResolve = project.media?.filter(m => m.type === 'image') || [];
            const newResolvedUrls: Record<string, string> = {};
            
            for (const m of mediaToResolve) {
                if (m.url.startsWith('indexeddb:')) {
                    const id = m.url.split(':')[1];
                    const data = await dbService.getMedia(id);
                    if (data) newResolvedUrls[m.id] = data;
                } else {
                    newResolvedUrls[m.id] = m.url;
                }
            }
            setResolvedMediaUrls(newResolvedUrls);
            
            const content = await geminiService.generateProjectSummary(project, companyInfo);
            setAiContent(content);
        } catch (err) { 
            setAiContent("Erreur de génération du rapport."); 
        }
    }
    
    setGenerating(null);
  };

  const handlePrint = () => {
    const printArea = document.getElementById('printable-document-content');
    if (!printArea) return;
    const printWindow = window.open('', '_blank', 'width=1000,height=1000');
    if (!printWindow) return;
    
    const demoPrintStyles = isDemoMode()
      ? `.bg-\\[\\#FF6B35\\] { background-color: #0066B3 !important; } .text-\\[\\#FF6B35\\], .text-orange-600 { color: #0066B3 !important; } .border-\\[\\#FF6B35\\], .border-orange-500 { border-color: #0066B3 !important; } .bg-orange-50 { background-color: #EBF5FC !important; } .border-orange-100 { border-color: #D6ECF9 !important; } .bg-slate-900 { background-color: #00274D !important; } .text-slate-900 { color: #00274D !important; }`
      : '';
    const fontFamily = isDemoMode() ? "'Plus Jakarta Sans', sans-serif" : "'Inter', sans-serif";
    const fontHref = isDemoMode()
      ? 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap'
      : 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;900&display=swap';
    const customStyles = `@page { size: letter; margin: 0; } body { margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; background-color: white; font-family: ${fontFamily}; } .document-page { box-shadow: none !important; margin: 0 !important; border: none !important; } .page-break-before-always { page-break-before: always !important; } .break-inside-avoid { break-inside: avoid; -webkit-column-break-inside: avoid; } ${demoPrintStyles}`;
    const printBrand = isDemoMode() ? (companyInfo.name || DEMO_BRAND.name).toUpperCase() : 'GATT INC';
    printWindow.document.write(`<html><head><title>${printBrand} - ${docType?.toUpperCase()}</title><link href="${fontHref}" rel="stylesheet"><script src="https://cdn.tailwindcss.com"></script><style>${customStyles}</style></head><body onload="setTimeout(() => { window.print(); window.close(); }, 500);">${printArea.innerHTML}</body></html>`);
    printWindow.document.close();
  };

  const handleDownloadPDF = () => {
    const element = document.getElementById('printable-document-content');
    if (!element) return;
    
    // Sauvegarder le zoom actuel et forcer à 1 pour la capture
    const originalZoom = zoom;
    setZoom(1);
    
    setIsDownloading(true);
    
    // Attendre que le re-rendu avec zoom=1 soit effectif
    setTimeout(() => {
        const generatePDF = () => {
           const lang = project.clientLanguage || 'fr';
           const brandCode = isDemoMode() ? 'MB' : 'GT';
           const prefix = docType === 'contract' ? `${brandCode}C` : 
                         docType === 'invoice' ? `${brandCode}F` : 
                         docType === 'summary' ? `${brandCode}R` : 
                         docType === 'receipt' ? `${brandCode}P` : `${brandCode}S`;
           const idPart = project.id.slice(-5).toUpperCase();
           const filename = `${prefix}-${lang}_${idPart}_${project.clientName}.pdf`;

           const opt = {
              margin: [0, 0, 0, 0],
              filename: filename,
              image: { type: 'jpeg', quality: 0.98 },
              html2canvas: { 
                scale: 2, 
                useCORS: true, 
                letterRendering: true,
                logging: false,
                windowWidth: 816, 
                scrollY: 0,
                scrollX: 0,
                x: 0,
                y: 0
              },
              jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' },
              pagebreak: { mode: ['css', 'legacy'] }
           };
           
           (window as any).html2pdf()
             .set(opt)
             .from(element)
             .save()
             .then(() => {
                setIsDownloading(false);
                setZoom(originalZoom);
             })
             .catch(() => {
                setIsDownloading(false);
                setZoom(originalZoom);
             });
        };

        if (typeof (window as any).html2pdf === 'undefined') {
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
            script.onload = generatePDF;
            document.body.appendChild(script);
        } else { generatePDF(); }
    }, 500);
  };

  useEffect(() => {
    if (initialDocType) {
      generateDoc(initialDocType);
    }
  }, [initialDocType, project.id]);

  return (
    <Card className="p-4 lg:p-8">
       <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4">
          <h3 className="text-xl font-black text-slate-800 flex items-center gap-3">
            <div className="p-2 bg-orange-100 rounded-lg text-orange-600"><FileText className="w-5 h-5" /></div>
            Documents du Projet
          </h3>
          <div className="flex flex-wrap gap-2 bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
              <button onClick={() => generateDoc('quote')} className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase transition-all flex items-center gap-2 ${docType === 'quote' ? 'bg-white text-slate-900 shadow-lg' : 'text-slate-400 hover:text-slate-600'}`}><FileText className="w-3.5 h-3.5" /> Soumission</button>
              <button onClick={() => generateDoc('contract')} className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase transition-all flex items-center gap-2 ${docType === 'contract' ? 'bg-white text-slate-900 shadow-lg' : 'text-slate-400 hover:text-slate-600'}`}><FileCheck className="w-3.5 h-3.5" /> Contrat</button>
              <button onClick={() => generateDoc('invoice')} className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase transition-all flex items-center gap-2 ${docType === 'invoice' ? 'bg-white text-slate-900 shadow-lg' : 'text-slate-400 hover:text-slate-600'}`}><Receipt className="w-3.5 h-3.5" /> Facture</button>
              <button onClick={() => generateDoc('receipt')} className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase transition-all flex items-center gap-2 ${docType === 'receipt' ? 'bg-white text-slate-900 shadow-lg' : 'text-slate-400 hover:text-slate-600'}`}><CheckCircle className="w-3.5 h-3.5" /> Reçu</button>
              <button onClick={() => generateDoc('summary')} className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase transition-all flex items-center gap-2 ${docType === 'summary' ? 'bg-white text-slate-900 shadow-lg' : 'text-slate-400 hover:text-slate-600'}`}><ClipboardList className="w-3.5 h-3.5" /> Rapport</button>
          </div>
       </div>
      
      <div className="relative min-h-[600px] flex flex-col rounded-[40px] bg-slate-200 overflow-hidden border border-slate-300 shadow-2xl">
        <div className="bg-white/90 backdrop-blur-xl px-8 py-5 border-b border-slate-200 flex justify-between items-center z-10 sticky top-0">
            <div className="flex items-center gap-8">
                <div className="flex items-center gap-3">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Gabarit Unifié</span>
                </div>
                {docType && (
                    <div className="flex items-center gap-1 bg-slate-100 rounded-2xl p-1 shadow-inner border border-slate-200">
                        <button onClick={handleZoomOut} className="p-2 hover:bg-white rounded-xl text-slate-400 hover:text-slate-900"><ZoomOut className="w-4 h-4" /></button>
                        <button onClick={resetZoom} className="px-4 py-1.5 hover:bg-white rounded-xl text-[10px] font-black text-slate-600 min-w-[65px] text-center">{Math.round(zoom * 100)}%</button>
                        <button onClick={handleZoomIn} className="p-2 hover:bg-white rounded-xl text-slate-400 hover:text-slate-900"><ZoomIn className="w-4 h-4" /></button>
                    </div>
                )}
            </div>
            {docType && (
              <div className="flex gap-4">
                  <Button onClick={handlePrint} variant="secondary" className="!h-12 !px-6 text-[11px] font-black uppercase !rounded-2xl border-slate-200 hover:bg-slate-50"><Printer className="w-4 h-4" /> Imprimer</Button>
                  <Button onClick={handleDownloadPDF} className="!h-12 !px-6 text-[11px] font-black uppercase !rounded-2xl bg-slate-900 text-white" disabled={isDownloading}>{isDownloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Exporter PDF</Button>
                  <button onClick={() => docType && generateDoc(docType)} className="p-2.5 text-slate-300 hover:text-orange-500 transition-all bg-slate-50 rounded-xl border border-slate-200" disabled={!!generating}><RefreshCw className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} /></button>
              </div>
            )}
        </div>
        
        <div className="flex-1 overflow-auto bg-slate-300/30 p-12 flex justify-center no-scrollbar">
            <div 
              id="printable-document-content" 
              className="origin-top transition-all duration-500 bg-white"
              style={{ 
                  transform: isDownloading ? 'none' : `scale(${zoom})`, 
                  width: '8.5in',
                  transformOrigin: 'top center',
                  height: 'auto',
                  marginBottom: isDownloading ? '0' : `calc(33in * ${zoom - 1})`
              }}
            >
              {generating ? (
                <div className="flex flex-col items-center justify-center h-[11in] w-[8.5in] bg-white rounded-lg">
                    <Loader2 className="w-16 h-16 text-orange-500 animate-spin mb-8" />
                    <p className="text-sm font-black text-slate-400 uppercase tracking-[0.4em]">Génération du document...</p>
                </div>
              ) : docType ? (
                <DocumentTemplate 
                    project={project} 
                    companyInfo={companyInfo} 
                    docType={docType} 
                    resolvedPlanUrl={resolvedPlanUrl}
                    resolvedMediaUrls={resolvedMediaUrls}
                    aiContent={aiContent}
                    isExporting={isDownloading}
                />
              ) : (
                <div className="flex flex-col items-center justify-center h-[11in] w-[8.5in] bg-white">
                  <p className="font-black text-slate-200 uppercase tracking-[0.6em] text-2xl text-center px-24 leading-loose">
                    {isDemoMode()
                      ? `Sélectionnez un type de document pour générer l'aperçu ${companyInfo.name || DEMO_BRAND.name}.`
                      : "Sélectionnez un type de document pour générer l'aperçu GATT Inc."}
                  </p>
                </div>
              )}
            </div>
        </div>
      </div>
    </Card>
  );
};

export default DocumentModule;