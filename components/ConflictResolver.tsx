
import React, { useState, useMemo } from 'react';
import { Project, ProspectAppointment, GlobalTask, CompanyInfo, Task, Expense, ProjectMedia, ProjectDocument } from '../types';
import { Card, Button } from './UI';
// Fix: Added missing 'Info' import from lucide-react
import { X, GitMerge, Check, Cloud, Monitor, ChevronRight, AlertCircle, Calendar, Briefcase, Book, Settings, Clock, ArrowRight, PlusSquare, Split, Info, Users, Package } from 'lucide-react';

interface ConflictResolverProps {
  localData: any;
  cloudData: any;
  onResolve: (resolvedData: any) => void;
  onCancel: () => void;
  mode?: 'save' | 'load';
}

interface ConflictItem {
  id: string;
  name: string;
  type: 'project' | 'appointment' | 'globalTask' | 'companyInfo' | 'crmContact' | 'stockItem' | 'purchaseOrder' | 'equipmentAssignment';
  localTime?: string;
  cloudTime?: string;
  localObj: any;
  cloudObj: any;
}

const ConflictResolver: React.FC<ConflictResolverProps> = ({ localData, cloudData, onResolve, onCancel, mode = 'save' }) => {
  const conflicts = useMemo(() => {
    const list: ConflictItem[] = [];

    // 1. Projets
    const allProjectIds = Array.from(new Set([...(localData.projects || []).map((p: any) => p.id), ...(cloudData.projects || []).map((p: any) => p.id)]));
    allProjectIds.forEach(id => {
      const lp = (localData.projects || []).find((p: any) => p.id === id);
      const cp = (cloudData.projects || []).find((p: any) => p.id === id);
      if (lp && cp) {
        if (JSON.stringify(lp) !== JSON.stringify(cp)) {
          list.push({ id, name: lp.name, type: 'project', localTime: lp.updatedAt || lp.createdAt, cloudTime: cp.updatedAt || cp.createdAt, localObj: lp, cloudObj: cp });
        }
      } else if (!lp && cp) {
        list.push({ id, name: cp.name, type: 'project', localTime: undefined, cloudTime: cp.updatedAt || cp.createdAt, localObj: null, cloudObj: cp });
      }
    });

    // 2. Rendez-vous
    const allRDVIds = Array.from(new Set([...(localData.prospectAppointments || []).map((a: any) => a.id), ...(cloudData.prospectAppointments || []).map((a: any) => a.id)]));
    allRDVIds.forEach(id => {
        const la = localData.prospectAppointments?.find((a: any) => a.id === id);
        const ca = cloudData.prospectAppointments?.find((a: any) => a.id === id);
        if (la && ca && JSON.stringify(la) !== JSON.stringify(ca)) {
            list.push({ id, name: la.clientName, type: 'appointment', localTime: la.updatedAt || la.createdAt, cloudTime: ca.updatedAt || ca.createdAt, localObj: la, cloudObj: ca });
        } else if (!la && ca) {
            list.push({ id, name: ca.clientName, type: 'appointment', localTime: undefined, cloudTime: ca.updatedAt || ca.createdAt, localObj: null, cloudObj: ca });
        }
    });

    // 3. Catalogue (GlobalTasks)
    const allTaskIds = Array.from(new Set([...(localData.globalTasks || []).map((t: any) => t.id), ...(cloudData.globalTasks || []).map((t: any) => t.id)]));
    allTaskIds.forEach(id => {
        const lt = localData.globalTasks?.find((t: any) => t.id === id);
        const ct = cloudData.globalTasks?.find((t: any) => t.id === id);
        if (lt && ct && JSON.stringify(lt) !== JSON.stringify(ct)) {
            list.push({ id, name: lt.title, type: 'globalTask', localTime: lt.updatedAt, cloudTime: ct.updatedAt, localObj: lt, cloudObj: ct });
        } else if (!lt && ct) {
            list.push({ id, name: ct.title, type: 'globalTask', localTime: undefined, cloudTime: ct.updatedAt, localObj: null, cloudObj: ct });
        }
    });

    // 4. Contacts CRM
    const allCrmIds = Array.from(new Set([...(localData.crmContacts || []).map((c: any) => c.id), ...(cloudData.crmContacts || []).map((c: any) => c.id)]));
    allCrmIds.forEach(id => {
        const lc = localData.crmContacts?.find((c: any) => c.id === id);
        const cc = cloudData.crmContacts?.find((c: any) => c.id === id);
        if (lc && cc && JSON.stringify(lc) !== JSON.stringify(cc)) {
            list.push({ id, name: lc.name, type: 'crmContact', localTime: lc.updatedAt || lc.createdAt, cloudTime: cc.updatedAt || cc.createdAt, localObj: lc, cloudObj: cc });
        } else if (!lc && cc) {
            list.push({ id, name: cc.name, type: 'crmContact', localTime: undefined, cloudTime: cc.updatedAt || cc.createdAt, localObj: null, cloudObj: cc });
        }
    });

    // 5. Stock & Achats & Affectations matériel
    const allStockIds = Array.from(new Set([...(localData.stockItems || []).map((s: any) => s.id), ...(cloudData.stockItems || []).map((s: any) => s.id)]));
    allStockIds.forEach(id => {
      const ls = localData.stockItems?.find((s: any) => s.id === id);
      const cs = cloudData.stockItems?.find((s: any) => s.id === id);
      if (ls && cs && JSON.stringify(ls) !== JSON.stringify(cs)) {
        list.push({ id, name: ls.name, type: 'stockItem', localTime: ls.updatedAt || ls.createdAt, cloudTime: cs.updatedAt || cs.createdAt, localObj: ls, cloudObj: cs });
      } else if (!ls && cs) {
        list.push({ id, name: cs.name, type: 'stockItem', localTime: undefined, cloudTime: cs.updatedAt || cs.createdAt, localObj: null, cloudObj: cs });
      }
    });

    const allPoIds = Array.from(new Set([...(localData.purchaseOrders || []).map((o: any) => o.id), ...(cloudData.purchaseOrders || []).map((o: any) => o.id)]));
    allPoIds.forEach(id => {
      const lo = localData.purchaseOrders?.find((o: any) => o.id === id);
      const co = cloudData.purchaseOrders?.find((o: any) => o.id === id);
      if (lo && co && JSON.stringify(lo) !== JSON.stringify(co)) {
        list.push({ id, name: `${lo.poNumber} - ${lo.supplierName}`, type: 'purchaseOrder', localTime: lo.updatedAt || lo.createdAt, cloudTime: co.updatedAt || co.createdAt, localObj: lo, cloudObj: co });
      } else if (!lo && co) {
        list.push({ id, name: `${co.poNumber} - ${co.supplierName}`, type: 'purchaseOrder', localTime: undefined, cloudTime: co.updatedAt || co.createdAt, localObj: null, cloudObj: co });
      }
    });

    const allAssignIds = Array.from(new Set([...(localData.equipmentAssignments || []).map((a: any) => a.id), ...(cloudData.equipmentAssignments || []).map((a: any) => a.id)]));
    allAssignIds.forEach(id => {
      const la = localData.equipmentAssignments?.find((a: any) => a.id === id);
      const ca = cloudData.equipmentAssignments?.find((a: any) => a.id === id);
      if (la && ca && JSON.stringify(la) !== JSON.stringify(ca)) {
        list.push({ id, name: `${la.itemName} (${la.projectName})`, type: 'equipmentAssignment', localTime: la.updatedAt || la.createdAt, cloudTime: ca.updatedAt || ca.createdAt, localObj: la, cloudObj: ca });
      } else if (!la && ca) {
        list.push({ id, name: `${ca.itemName} (${ca.projectName})`, type: 'equipmentAssignment', localTime: undefined, cloudTime: ca.updatedAt || ca.createdAt, localObj: null, cloudObj: ca });
      }
    });

    return list;
  }, [localData, cloudData]);

  // État des choix : 'local' | 'cloud' | 'merge'
  const [selections, setSelections] = useState<Record<string, 'local' | 'cloud' | 'merge'>>(() => {
    const initial: Record<string, 'local' | 'cloud' | 'merge'> = {};
    conflicts.forEach(c => {
        if (!c.localObj && c.cloudObj) {
          initial[c.id] = 'cloud';
        } else {
          // Par défaut, on propose la fusion pour les projets si les deux ont été modifiés
          initial[c.id] = c.type === 'project' ? 'merge' : 'local';
        }
    });
    return initial;
  });

  // Fonction de fusion profonde pour un projet
  const deepMergeProject = (localP: Project, cloudP: Project): Project => {
      const isLocalNewer = new Date(localP.updatedAt || 0).getTime() >= new Date(cloudP.updatedAt || 0).getTime();
      const base = isLocalNewer ? localP : cloudP;

      // Union des tableaux par ID unique
      const mergeArrays = <T extends { id: string }>(arr1: T[] = [], arr2: T[] = []): T[] => {
          const map = new Map<string, T>();
          [...arr1, ...arr2].forEach(item => {
              const existing = map.get(item.id);
              if (!existing || (item as any).updatedAt > (existing as any).updatedAt) {
                  map.set(item.id, item);
              }
          });
          return Array.from(map.values());
      };

      return {
          ...base,
          tasks: mergeArrays(localP.tasks, cloudP.tasks),
          expenses: mergeArrays(localP.expenses, cloudP.expenses),
          media: mergeArrays(localP.media, cloudP.media),
          documents: mergeArrays(localP.documents || [], cloudP.documents || []),
          updatedAt: new Date().toISOString()
      };
  };

  const handleConfirm = () => {
    const finalProjects = [...(localData.projects || [])];
    const finalRDV = [...(localData.prospectAppointments || [])];
    const finalGT = [...(localData.globalTasks || [])];
    const finalCRM = [...(localData.crmContacts || [])];
    const finalStock = [...(localData.stockItems || [])];
    const finalPO = [...(localData.purchaseOrders || [])];
    const finalAssign = [...(localData.equipmentAssignments || [])];

    Object.entries(selections).forEach(([id, choice]) => {
        const item = conflicts.find(c => c.id === id);
        if (!item) return;

        if (item.type === 'project') {
            const idx = finalProjects.findIndex(p => p.id === id);
            if (choice === 'cloud') {
                if (idx !== -1) finalProjects[idx] = item.cloudObj;
                else finalProjects.push(item.cloudObj);
            } else if (choice === 'merge') {
                const merged = deepMergeProject(item.localObj, item.cloudObj);
                if (idx !== -1) finalProjects[idx] = merged;
                else finalProjects.push(merged);
            }
            // Si 'local', on ne fait rien car c'est déjà la base
        } else if (item.type === 'appointment') {
            const idx = finalRDV.findIndex(a => a.id === id);
            if (choice === 'cloud') {
                if (idx !== -1) finalRDV[idx] = item.cloudObj;
                else finalRDV.push(item.cloudObj);
            }
        } else if (item.type === 'globalTask') {
            const idx = finalGT.findIndex(t => t.id === id);
            if (choice === 'cloud') {
                if (idx !== -1) finalGT[idx] = item.cloudObj;
                else finalGT.push(item.cloudObj);
            }
        } else if (item.type === 'crmContact') {
            const idx = finalCRM.findIndex(c => c.id === id);
            if (choice === 'cloud') {
                if (idx !== -1) finalCRM[idx] = item.cloudObj;
                else finalCRM.push(item.cloudObj);
            }
        } else if (item.type === 'stockItem') {
            const idx = finalStock.findIndex(s => s.id === id);
            if (choice === 'cloud') {
                if (idx !== -1) finalStock[idx] = item.cloudObj;
                else finalStock.push(item.cloudObj);
            }
        } else if (item.type === 'purchaseOrder') {
            const idx = finalPO.findIndex(o => o.id === id);
            if (choice === 'cloud') {
                if (idx !== -1) finalPO[idx] = item.cloudObj;
                else finalPO.push(item.cloudObj);
            }
        } else if (item.type === 'equipmentAssignment') {
            const idx = finalAssign.findIndex(a => a.id === id);
            if (choice === 'cloud') {
                if (idx !== -1) finalAssign[idx] = item.cloudObj;
                else finalAssign.push(item.cloudObj);
            }
        }
    });

    onResolve({
      ...localData,
      projects: finalProjects,
      prospectAppointments: finalRDV,
      globalTasks: finalGT,
      crmContacts: finalCRM,
      stockItems: finalStock,
      purchaseOrders: finalPO,
      equipmentAssignments: finalAssign,
      lastUpdated: new Date().toISOString()
    });
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/90 backdrop-blur-md animate-in fade-in duration-300">
      <Card className="w-full max-w-6xl bg-white p-0 overflow-hidden shadow-2xl flex flex-col max-h-[95vh]">
        <div className="bg-slate-900 p-6 text-white flex justify-between items-center shrink-0">
          <div className="flex items-center gap-4">
            <div className="p-2.5 bg-blue-500 rounded-xl shadow-lg shadow-blue-500/20">
               <Split className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-black uppercase tracking-tight font-logo">Fusion de Données</h2>
              <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">
                Combinez vos travaux avec ceux du cloud ({conflicts.length} conflits)
              </p>
            </div>
          </div>
          <button onClick={onCancel} className="p-2 hover:bg-white/10 rounded-full transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
           <div className="space-y-4">
               <div className="flex items-center gap-3 text-blue-700 bg-blue-50 p-4 rounded-2xl border border-blue-100 mb-6">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    <span className="text-sm font-bold leading-tight">
                        L'option "Fusionner" permet de combiner les nouvelles dépenses, tâches ou photos des deux côtés sans rien supprimer.
                    </span>
               </div>

               <div className="space-y-3">
                  {conflicts.map(item => {
                      const selection = selections[item.id];
                      return (
                        <div key={item.id} className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
                            {/* INFOS ÉLÉMENT */}
                            <div className="lg:col-span-3 flex items-center gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                                <div className="p-2 bg-slate-50 rounded-lg border border-slate-100">
                                    {item.type === 'project' ? <Briefcase className="w-4 h-4 text-blue-600" /> : 
                                     item.type === 'appointment' ? <Calendar className="w-4 h-4 text-orange-500" /> : 
                                     item.type === 'crmContact' ? <Users className="w-4 h-4 text-purple-500" /> :
                                     item.type === 'stockItem' || item.type === 'purchaseOrder' || item.type === 'equipmentAssignment' ? <Package className="w-4 h-4 text-amber-600" /> :
                                     <Book className="w-4 h-4 text-emerald-500" />}
                                </div>
                                <div className="min-w-0">
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{item.type}</p>
                                    <h4 className="font-black text-slate-800 text-xs truncate" title={item.name}>{item.name}</h4>
                                </div>
                            </div>

                            {/* CHOIX LOCALE */}
                            <button 
                                onClick={() => setSelections({...selections, [item.id]: 'local'})}
                                className={`lg:col-span-3 p-3 rounded-2xl border-2 transition-all text-left relative
                                    ${selection === 'local' ? 'border-blue-500 bg-blue-50 ring-4 ring-blue-500/10' : 'border-white bg-white hover:border-slate-200'}
                                `}
                            >
                                <div className="flex items-center gap-2 mb-1">
                                    <Monitor className="w-3 h-3 text-slate-400" />
                                    <span className="text-[9px] font-black uppercase text-slate-500">Version Locale</span>
                                </div>
                                <p className="text-[10px] font-bold text-slate-400">
                                  {item.localObj ? (item.localTime ? new Date(item.localTime).toLocaleString() : 'Présent localement') : 'Absent localement'}
                                </p>
                            </button>

                            {/* CHOIX FUSION (PROJETS EXISTANTS DES DEUX CÔTÉS UNIQUEMENT) */}
                            {item.type === 'project' && item.localObj && item.cloudObj ? (
                                <button 
                                    onClick={() => setSelections({...selections, [item.id]: 'merge'})}
                                    className={`lg:col-span-3 p-3 rounded-2xl border-2 transition-all flex flex-col justify-center items-center gap-1
                                        ${selection === 'merge' ? 'border-emerald-500 bg-emerald-50 ring-4 ring-emerald-500/10' : 'border-white bg-white hover:border-slate-200'}
                                    `}
                                >
                                    <GitMerge className={`w-5 h-5 ${selection === 'merge' ? 'text-emerald-600' : 'text-slate-400'}`} />
                                    <span className={`text-[10px] font-black uppercase ${selection === 'merge' ? 'text-emerald-700' : 'text-slate-500'}`}>Fusionner Contenus</span>
                                    <p className="text-[8px] font-bold text-emerald-600/60 uppercase">Recommandé</p>
                                </button>
                            ) : (
                                <div className="lg:col-span-3 flex items-center justify-center text-slate-300 italic text-[10px]">
                                  {!item.localObj ? 'Nouveau sur le Cloud' : 'Fusion non dispo.'}
                                </div>
                            )}

                            {/* CHOIX CLOUD */}
                            <button 
                                onClick={() => setSelections({...selections, [item.id]: 'cloud'})}
                                className={`lg:col-span-3 p-3 rounded-2xl border-2 transition-all text-left relative
                                    ${selection === 'cloud' ? 'border-orange-500 bg-orange-50 ring-4 ring-orange-500/10' : 'border-white bg-white hover:border-slate-200'}
                                `}
                            >
                                <div className="flex items-center gap-2 mb-1">
                                    <Cloud className="w-3 h-3 text-slate-400" />
                                    <span className="text-[9px] font-black uppercase text-slate-500">Version Cloud</span>
                                </div>
                                <p className="text-[10px] font-bold text-slate-400">
                                  {item.cloudObj ? (item.cloudTime ? new Date(item.cloudTime).toLocaleString() : 'Présent sur le Cloud') : 'Absent du Cloud'}
                                </p>
                            </button>
                        </div>
                      );
                  })}
               </div>
           </div>
        </div>

        <div className="p-6 bg-white border-t border-slate-200 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
          <div className="text-slate-400 text-xs font-bold flex items-center gap-2 uppercase">
              <Info className="w-4 h-4 text-blue-500" />
              {mode === 'load'
                ? 'Les données fusionnées seront enregistrées localement sans modifier le Cloud.'
                : 'Toutes les données fusionnées seront enregistrées sur le Cloud.'}
          </div>
          <div className="flex gap-3 w-full md:w-auto">
            <Button variant="secondary" onClick={onCancel} className="h-12 px-6 uppercase font-bold text-slate-500 text-xs">Annuler</Button>
            <Button onClick={handleConfirm} className="h-12 px-8 bg-slate-900 text-white shadow-xl flex items-center gap-2">
              <Check className="w-5 h-5 text-[#FF6B35]" />
              <span className="uppercase font-black text-xs tracking-widest">
                {mode === 'load' ? 'Valider & Appliquer en local' : 'Valider & Synchroniser'}
              </span>
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default ConflictResolver;
