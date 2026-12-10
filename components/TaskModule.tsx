
import React, { useState, useMemo } from 'react';
import { Task, GlobalTask, ConstructionUnit, UserRole, Category } from '../types';
import { Button, Input, Card, DatePicker } from './UI';
import { Plus, Trash2, Search, Edit3, X, LayoutList, Percent, Map, Tag, ChevronRight } from 'lucide-react';

interface TaskModuleProps {
  tasks: Task[];
  onTasksChange: (tasks: Task[]) => void;
  globalTasks?: GlobalTask[];
  categories?: Category[]; // Optionnel si on veut utiliser les catégories globales
  discount?: number;
  onDiscountChange?: (discount: number) => void;
  zone?: 'Catégorie A' | 'Catégorie B' | 'Catégorie C';
  onZoneChange?: (zone: 'Catégorie A' | 'Catégorie B' | 'Catégorie C') => void;
  role: UserRole;
  projectStartDate?: string;
}

const TaskModule: React.FC<TaskModuleProps> = ({ tasks, onTasksChange, globalTasks = [], categories = [], discount = 0, onDiscountChange, zone = 'Catégorie A', onZoneChange, role, projectStartDate }) => {
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [selectedCatalogCategory, setSelectedCatalogCategory] = useState<string>('');
  const [newTask, setNewTask] = useState<Partial<Task>>({
    title: '', materialCost: 0, equipmentCost: 0, laborDuration: 0, hourlyRate: 0, sellingPrice: 0, duration: '', materials: [], 
    personnelPerUnit: 1, quantity: 1, unit: 'pc',
    executionDate: '', startDate: '', endDate: '',
    assignedTo: '', category: ''
  });

  const filteredLibraryTasks = useMemo(() => {
    if (!selectedCatalogCategory) return [];
    return globalTasks
      .filter(gt => gt.category === selectedCatalogCategory)
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [globalTasks, selectedCatalogCategory]);

  const totalSellingPrice = useMemo(() => {
    return tasks.reduce((acc, task) => acc + (task.sellingPrice * task.quantity), 0);
  }, [tasks]);

  const getZoneRate = (z: string) => {
      if (z === 'Catégorie B' || z === 'Zone B' || z === 'Zone 2') return 0.05;
      if (z === 'Catégorie C' || z === 'Zone C' || z === 'Zone 3') return 0.10;
      return 0;
  };

  const zoneMarkupAmount = totalSellingPrice * getZoneRate(zone);
  const discountAmount = (totalSellingPrice * (discount || 0)) / 100;
  
  // Total = Subtotal + Markup - Discount
  const finalTotal = totalSellingPrice + zoneMarkupAmount - discountAmount;

  const handleLibrarySelection = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedId = e.target.value;
    if (!selectedId) return;
    const template = globalTasks.find(t => t.id === selectedId);
    if (template) {
      setNewTask({ 
        ...newTask, 
        title: template.title, 
        titleEn: template.titleEn,
        category: template.category,
        categoryEn: template.categoryEn,
        materialCost: template.defaultMaterialCost, 
        equipmentCost: template.defaultEquipmentCost,
        sellingPrice: template.defaultSellingPrice, 
        unit: template.unit 
      });
    }
  };

  const addTask = () => {
    if (!newTask.title) return;
    const task: Task = {
      id: Date.now().toString(),
      title: newTask.title!,
      titleEn: newTask.titleEn,
      category: newTask.category || 'Général',
      categoryEn: newTask.categoryEn,
      materialCost: Number(newTask.materialCost) || 0,
      equipmentCost: Number(newTask.equipmentCost) || 0,
      laborDuration: 0,
      hourlyRate: 0,
      sellingPrice: Number(newTask.sellingPrice) || 0,
      duration: 'N/A',
      materials: newTask.materials || [],
      personnelPerUnit: 1,
      quantity: Number(newTask.quantity) || 1,
      unit: (newTask.unit as ConstructionUnit) || 'unité',
      executionDate: newTask.executionDate || projectStartDate || '',
      startDate: newTask.startDate || projectStartDate || '',
      endDate: newTask.endDate || '',
      assignedTo: newTask.assignedTo || 'Équipe non assignée'
    };
    onTasksChange([...tasks, task]);
    setNewTask({ 
      title: '', materialCost: 0, equipmentCost: 0, laborDuration: 0, hourlyRate: 0, sellingPrice: 0, 
      duration: '', materials: [], personnelPerUnit: 1, quantity: 1, unit: 'pc',
      executionDate: '', startDate: '', endDate: '', 
      assignedTo: '', category: ''
    });
    setSelectedCatalogCategory('');
  };

  const saveEditedTask = () => {
    if (!editingTask) return;
    onTasksChange(tasks.map(t => t.id === editingTask.id ? { ...editingTask } : t));
    setEditingTask(null);
  };

  return (
    <Card className="p-4 lg:p-8">
      <h3 className="text-xl font-black text-slate-800 mb-6 flex items-center gap-3">
        <span className="p-2 rounded-lg text-[#FF6B35]"><LayoutList className="w-6 h-6" /></span>
        Production & Planning
      </h3>

      <div className="space-y-8">
        {/* Bibliothèque et Formulaire UNIQUEMENT POUR ADMIN */}
        {role === 'admin' && (
          <>
            {/* Bibliothèque 2 Étapes */}
            <div className="p-4 border border-orange-200 rounded-xl bg-orange-50/50">
              <div className="flex flex-col lg:flex-row items-end gap-4">
                 <div className="flex-1 w-full">
                    <label className="text-[10px] font-black text-[#FF6B35] block uppercase tracking-wider mb-2">1. Sélectionner Catégorie</label>
                    <select 
                      className="w-full px-4 py-2.5 bg-white border border-orange-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:ring-2 focus:ring-orange-500/20" 
                      value={selectedCatalogCategory}
                      onChange={(e) => setSelectedCatalogCategory(e.target.value)}
                    >
                      <option value="">Sélectionner une catégorie...</option>
                      {categories.map(c => <option key={c.id} value={c.fr}>{c.fr}</option>)}
                    </select>
                 </div>
                 
                 <div className="flex-1 w-full">
                    <label className="text-[10px] font-black text-[#FF6B35] block uppercase tracking-wider mb-2">2. Sélectionner Article</label>
                    <select 
                      className="w-full px-4 py-2.5 bg-white border border-orange-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:ring-2 focus:ring-orange-500/20 disabled:bg-slate-100 disabled:text-slate-400" 
                      onChange={handleLibrarySelection} 
                      value={newTask.title ? globalTasks.find(t => t.title === newTask.title)?.id || "" : ""}
                      disabled={!selectedCatalogCategory}
                    >
                      <option value="">Sélectionner un article...</option>
                      {filteredLibraryTasks.map(gt => (
                        <option key={gt.id} value={gt.id}>{gt.title}</option>
                      ))}
                    </select>
                 </div>
              </div>
            </div>
            
            {/* Formulaire de saisie rapide */}
            <div className="bg-slate-50/50 p-4 lg:p-6 rounded-2xl border border-slate-100 space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                
                <div className="col-span-1 lg:col-span-3">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1 mb-1 block">Désignation</label>
                    <input className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none focus:border-[#FF6B35] font-bold" value={newTask.title} onChange={(e) => setNewTask({...newTask, title: e.target.value})} />
                </div>
                
                <div className="col-span-1 lg:col-span-3">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1 mb-1 block">Catégorie (Saisie)</label>
                    <select 
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none"
                        value={newTask.category}
                        onChange={(e) => {
                            const cat = categories.find(c => c.fr === e.target.value);
                            setNewTask({...newTask, category: e.target.value, categoryEn: cat?.en || ''});
                        }}
                    >
                        <option value="">Sélectionner...</option>
                        {categories.map(c => <option key={c.id} value={c.fr}>{c.fr}</option>)}
                    </select>
                </div>

                <div className="col-span-1 lg:col-span-3">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1 mb-1 block">Unité</label>
                    <select className="w-full px-2 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none font-bold text-slate-700" value={newTask.unit} onChange={(e) => setNewTask({...newTask, unit: e.target.value as ConstructionUnit})}>
                        <option value="pc">pc</option><option value="pl">pl</option><option value="unité">unité</option><option value="p3">p3</option>
                    </select>
                </div>
                
                <div className="col-span-1 lg:col-span-3">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1 mb-1 block">Qté</label>
                    <input type="number" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold outline-none focus:border-[#FF6B35]" value={newTask.quantity} onChange={(e) => setNewTask({...newTask, quantity: Number(e.target.value)})} />
                </div>
                
                {role === 'admin' && (
                    <>
                        <div className="col-span-1 lg:col-span-4">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1 mb-1 block">Prix Vente ($)</label>
                            <input type="number" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold text-[#FF6B35] outline-none focus:border-[#FF6B35]" value={newTask.sellingPrice} onChange={(e) => setNewTask({...newTask, sellingPrice: Number(e.target.value)})} />
                        </div>

                        <div className="col-span-1 lg:col-span-4">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1 mb-1 block">Coût Matériaux/u ($)</label>
                            <input type="number" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none" value={newTask.materialCost} onChange={(e) => setNewTask({...newTask, materialCost: Number(e.target.value)})} />
                        </div>

                        <div className="col-span-1 lg:col-span-4">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1 mb-1 block">Coût Équipement/u ($)</label>
                            <input type="number" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none" value={newTask.equipmentCost} onChange={(e) => setNewTask({...newTask, equipmentCost: Number(e.target.value)})} />
                        </div>
                    </>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <Button onClick={addTask} className="bg-slate-900 text-white hover:bg-slate-800 px-6 py-3 font-bold text-sm rounded-lg flex items-center gap-2 shadow-lg shadow-slate-900/20 w-full lg:w-auto">
                   <Plus className="w-4 h-4" /> Ajouter au projet
                </Button>
              </div>
            </div>
          </>
        )}

        {/* Tableau Responsive */}
        <div className="mt-8">
          <div className="hidden md:flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 pb-4 mb-4 px-2">
             <div className="w-2/3">Tâche</div>
             {role === 'admin' && <div className="w-1/6 text-right">Vente Totale</div>}
             {role === 'admin' && <div className="w-1/6 text-right">Actions</div>}
          </div>
          
          <div className="space-y-4 md:space-y-6">
            {tasks.map((task) => (
              <div key={task.id} className="flex flex-col md:flex-row md:items-center justify-between group hover:bg-slate-50 p-3 md:p-2 rounded-lg transition-colors border border-slate-50 md:border-0 bg-white md:bg-transparent shadow-sm md:shadow-none">
                <div className="w-full md:w-2/3 mb-2 md:mb-0">
                   <div className="flex items-center gap-2 mb-1">
                        {task.category && (
                            <span className="text-[9px] font-bold text-white bg-slate-400 px-1.5 py-0.5 rounded uppercase tracking-wider flex items-center gap-1">
                                <Tag className="w-2 h-2" /> {task.category}
                            </span>
                        )}
                   </div>
                   <p className="font-bold text-slate-800">{task.title}</p>
                   {task.titleEn && <p className="text-[10px] italic text-slate-500">{task.titleEn}</p>}
                   <div className="flex items-center gap-2 mt-1">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">{task.quantity} {task.unit}</p>
                        <span className="text-slate-300">•</span>
                        <p className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">
                            <Map className="w-2.5 h-2.5" />
                            {task.startDate ? new Date(task.startDate).toLocaleDateString('fr-CA') : (projectStartDate ? new Date(projectStartDate).toLocaleDateString('fr-CA') : 'Date non définie')}
                        </p>
                   </div>
                </div>
                {role === 'admin' && (
                    <div className="w-full md:w-1/6 flex justify-between md:justify-end items-center mb-2 md:mb-0">
                        <span className="md:hidden text-xs text-slate-400 uppercase font-bold">Total:</span>
                        <span className="font-black text-slate-800 text-lg">
                            {((task.sellingPrice || 0) * (task.quantity || 0)).toLocaleString()} $
                        </span>
                    </div>
                )}
                
                {/* Actions: Admin Only */}
                {role === 'admin' && (
                  <div className="w-full md:w-1/6 flex justify-end gap-2 opacity-100 md:opacity-40 group-hover:opacity-100 transition-opacity border-t md:border-t-0 pt-2 md:pt-0 mt-2 md:mt-0 border-slate-100">
                     <button onClick={() => setEditingTask(task)} className="p-2"><Edit3 className="w-4 h-4 text-slate-400 hover:text-blue-500" /></button>
                     <button onClick={() => onTasksChange(tasks.filter(t => t.id !== task.id))} className="p-2"><Trash2 className="w-4 h-4 text-slate-400 hover:text-red-500" /></button>
                  </div>
                )}
              </div>
            ))}
             {tasks.length === 0 && (
                <p className="text-center text-slate-300 py-8 text-sm italic">Aucune tâche ajoutée</p>
            )}
          </div>
          
          {tasks.length > 0 && role === 'admin' && (
             <div className="flex flex-col items-end gap-4 mt-8 md:mt-12 pt-6 border-t border-slate-100">
                <div className="w-full md:w-1/3 space-y-3">
                   {/* Sous-total */}
                   <div className="flex justify-between items-center text-slate-400">
                      <span className="text-xs font-bold uppercase tracking-widest">SOUS-TOTAL (HT)</span>
                      <span className="text-lg font-bold">{totalSellingPrice.toLocaleString()} $</span>
                   </div>

                   {/* Gestion Zone renommée en Catégorie */}
                    <div className="flex justify-between items-center bg-slate-50 p-2 rounded-lg border border-slate-100">
                         <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1">
                                <Map className="w-3 h-3" /> Catégorie du projet
                            </span>
                            <select 
                                value={zone}
                                onChange={(e) => onZoneChange?.(e.target.value as any)}
                                className="text-xs font-bold bg-white border border-slate-200 rounded px-2 py-1 outline-none text-slate-700 cursor-pointer"
                            >
                                <option value="Catégorie A">Catégorie A</option>
                                <option value="Catégorie B">Catégorie B</option>
                                <option value="Catégorie C">Catégorie C</option>
                            </select>
                         </div>
                         <span className="text-sm font-bold text-slate-600">+ {zoneMarkupAmount.toLocaleString()} $</span>
                    </div>

                   {/* Gestion Rabais */}
                   <div className="flex justify-between items-center bg-orange-50 p-2 rounded-lg border border-orange-100">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#FF6B35] uppercase tracking-widest">RABAIS (%)</span>
                        <div className="relative w-16">
                           <input 
                              type="number" 
                              min="0" 
                              max="100" 
                              value={discount || ''} 
                              onChange={(e) => onDiscountChange?.(Number(e.target.value))}
                              className="w-full pl-2 pr-4 py-1 text-right text-sm font-bold text-[#FF6B35] bg-white border border-orange-200 rounded focus:outline-none focus:ring-1 focus:ring-[#FF6B35]"
                              placeholder="0"
                           />
                           <Percent className="w-3 h-3 text-[#FF6B35] absolute right-1 top-1.5" />
                        </div>
                      </div>
                      <span className="text-sm font-bold text-[#FF6B35]">- {discountAmount.toLocaleString()} $</span>
                   </div>

                   {/* Total Final */}
                   <div className="flex justify-between items-center border-t border-slate-200 pt-3">
                      <span className="text-sm font-black text-slate-800 uppercase tracking-widest">TOTAL PROJET (HT)</span>
                      <span className="text-3xl font-black text-[#FF6B35] tracking-tight">{finalTotal.toLocaleString()} $</span>
                   </div>
                </div>
             </div>
          )}
        </div>
      </div>

      {/* Modal Edition inchangée mais responsive - UNIQUEMENT ADMIN */}
      {editingTask && role === 'admin' && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setEditingTask(null)}></div>
          <Card className="relative w-full max-w-2xl bg-white shadow-2xl p-6 lg:p-8 overflow-y-auto max-h-[90vh]">
             <h3 className="text-xl font-bold mb-6">Modifier la Tâche</h3>
             <div className="space-y-6">
                <Input label="Libellé" value={editingTask.title} onChange={(e) => setEditingTask({...editingTask, title: e.target.value})} />
                <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1 mb-2 block">Catégorie</label>
                    <select 
                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm outline-none font-bold text-slate-700"
                        value={editingTask.category || ''}
                        onChange={(e) => {
                            const cat = categories.find(c => c.fr === e.target.value);
                            setEditingTask({...editingTask, category: e.target.value, categoryEn: cat?.en || ''});
                        }}
                    >
                        {categories.map(c => <option key={c.id} value={c.fr}>{c.fr}</option>)}
                    </select>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Input label="Unité" value={editingTask.unit} onChange={(e) => setEditingTask({...editingTask, unit: e.target.value as ConstructionUnit})} />
                    <Input label="Quantité" type="number" value={editingTask.quantity} onChange={(e) => setEditingTask({...editingTask, quantity: Number(e.target.value)})} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1 mb-2 block">Date de début</label>
                        <input 
                            type="date" 
                            className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm outline-none font-bold text-slate-700"
                            value={editingTask.startDate || ''}
                            onChange={(e) => setEditingTask({...editingTask, startDate: e.target.value})}
                        />
                    </div>
                    <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1 mb-2 block">Date d'exécution</label>
                        <input 
                            type="date" 
                            className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm outline-none font-bold text-slate-700"
                            value={editingTask.executionDate || ''}
                            onChange={(e) => setEditingTask({...editingTask, executionDate: e.target.value})}
                        />
                    </div>
                </div>

                {role === 'admin' && (
                    <Input label="Prix Vente Unitaire" type="number" value={editingTask.sellingPrice} onChange={(e) => setEditingTask({...editingTask, sellingPrice: Number(e.target.value)})} />
                )}
             </div>
             <div className="mt-8 flex justify-end gap-4 border-t border-slate-100 pt-6">
               <Button variant="secondary" onClick={() => setEditingTask(null)}>Annuler</Button>
               <Button onClick={saveEditedTask}>Sauvegarder Modifications</Button>
             </div>
          </Card>
        </div>
      )}
    </Card>
  );
};

export default TaskModule;
