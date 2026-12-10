
import React, { useState, useMemo } from 'react';
import { GlobalTask, ConstructionUnit, Category } from '../types';
import { Card, Button, Input } from './UI';
import { isDemoMode } from '../services/demoMode';
import { Plus, Trash2, BookOpen, Tag, X, Edit3, Archive, LayoutGrid, List as ListIcon, Check, Settings, Clock, Truck, Calculator, Languages, Save, Globe } from 'lucide-react';

const TaskLibrary: React.FC<{
  globalTasks: GlobalTask[];
  onGlobalTasksChange: (tasks: GlobalTask[]) => void;
  categories: Category[];
  onCategoriesChange: (cats: Category[]) => void;
}> = ({ globalTasks, onGlobalTasksChange, categories, onCategoriesChange }) => {
  const [editingTask, setEditingTask] = useState<GlobalTask | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid');
  const [isManageCategoriesOpen, setIsManageCategoriesOpen] = useState(false);
  const [newCategory, setNewCategory] = useState({ fr: '', en: '' });
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editCategoryData, setEditCategoryData] = useState({ fr: '', en: '' });
  
  const [newTask, setNewTask] = useState<Partial<GlobalTask>>({
    title: '', titleEn: '', defaultMaterialCost: 0, defaultEquipmentCost: 0, defaultSellingPrice: 0,
    defaultDurationHours: 0, defaultHourlyRate: 0, category: categories[0]?.fr || '', categoryEn: categories[0]?.en || '', unit: 'pc'
  });

  const addTask = () => {
    if (!newTask.title) return;
    onGlobalTasksChange([...globalTasks, { ...newTask, id: Date.now().toString() } as GlobalTask]);
    setNewTask({ 
        title: '', titleEn: '', defaultMaterialCost: 0, defaultEquipmentCost: 0, defaultSellingPrice: 0,
        defaultDurationHours: 0, defaultHourlyRate: 0, category: categories[0]?.fr || '', categoryEn: categories[0]?.en || '', unit: 'pc' 
    });
  };

  const handleCategorySelection = (fr: string) => {
      const cat = categories.find(c => c.fr === fr);
      setNewTask({ ...newTask, category: fr, categoryEn: cat?.en || '' });
  };

  const addCategory = () => {
    if(newCategory.fr) {
        onCategoriesChange([...categories, { id: String(Date.now()), fr: newCategory.fr, en: newCategory.en || newCategory.fr }]);
        setNewCategory({ fr: '', en: '' });
    }
  };

  const startEditingCategory = (cat: Category) => {
      setEditingCategoryId(cat.id);
      setEditCategoryData({ fr: cat.fr, en: cat.en });
  };

  const saveEditedCategory = (id: string) => {
      const oldCat = categories.find(c => c.id === id);
      if (!oldCat) return;

      const nextCategories = categories.map(c => c.id === id ? { ...c, fr: editCategoryData.fr, en: editCategoryData.en } : c);
      onCategoriesChange(nextCategories);
      
      // Propagation automatique du renommage et de la traduction dans le catalogue d'articles
      const nextTasks = globalTasks.map(t => {
          if (t.category === oldCat.fr) {
              return { ...t, category: editCategoryData.fr, categoryEn: editCategoryData.en };
          }
          return t;
      });
      onGlobalTasksChange(nextTasks);

      setEditingCategoryId(null);
  };

  const deleteCategory = (cat: Category) => {
    if (confirm(`Supprimer la catégorie "${cat.fr}" ? Les articles liés resteront mais leur lien de catégorie sera rompu.`)) {
        onCategoriesChange(categories.filter(c => c.id !== cat.id));
    }
  };

  const saveEditedTask = () => {
    if (!editingTask) return;
    onGlobalTasksChange(globalTasks.map(t => t.id === editingTask.id ? editingTask : t));
    setEditingTask(null);
  };
  
  const groupedTasks = useMemo(() => {
    return categories.reduce((acc, cat) => {
      acc[cat.fr] = globalTasks.filter(t => t.category === cat.fr);
      return acc;
    }, {} as Record<string, GlobalTask[]>);
  }, [globalTasks, categories]);

  return (
    <div className="space-y-8 animate-in fade-in">
      
      <div className="flex justify-between items-center -mt-4 mb-8">
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
          {isDemoMode() ? 'CATALOGUE MBJBS' : 'CATALOGUE GATT'}
        </span>
        <div className="flex items-center gap-2">
           <div className="w-2 h-2 rounded-full bg-emerald-400"></div>
           <div className="p-1.5 rounded-full border border-slate-200 text-slate-400">
             <Calculator className="w-3 h-3" />
           </div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row justify-between items-end gap-6 border-b border-slate-100 pb-8">
         <div className="flex items-start gap-4">
            <div className="p-3 bg-orange-100 rounded-xl text-[#FF6B35]">
               <BookOpen className="w-8 h-8" />
            </div>
            <div>
               <h1 className="text-3xl font-black text-slate-900 tracking-tight">
                 {isDemoMode() ? 'Catalogue MBJBS Business Systems' : 'Catalogue GATT Inc'}
               </h1>
               <p className="text-slate-500 text-sm font-medium mt-1">Référentiel technique et financier des prestations.</p>
            </div>
         </div>

         <div className="flex items-center gap-3">
             <div className="flex bg-white rounded-lg p-1 border border-slate-200">
                <button 
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded-md transition-all ${viewMode === 'grid' ? 'bg-[#FF6B35] text-white shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                >
                   <LayoutGrid className="w-5 h-5" />
                </button>
                <button 
                  onClick={() => setViewMode('list')}
                  className={`p-2 rounded-md transition-all ${viewMode === 'list' ? 'bg-[#FF6B35] text-white shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                >
                   <ListIcon className="w-5 h-5" />
                </button>
             </div>
             <Button variant="secondary" onClick={() => setIsManageCategoriesOpen(true)} className="bg-slate-100 border-slate-200 text-slate-600 font-bold text-sm h-[42px] gap-2">
                <Settings className="w-4 h-4" /> Gérer Catégories
             </Button>
         </div>
      </div>
      
      <Card className="p-8 shadow-xl shadow-slate-200/50 border-0 ring-1 ring-slate-100">
        <h3 className="text-xs font-black text-[#FF6B35] uppercase tracking-[0.2em] mb-6 border-l-4 border-[#FF6B35] pl-3">
            Ajouter Nouveau Article
        </h3>
        
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2 block">Désignation (FR)</label>
                    <input 
                      className="w-full px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#FF6B35] text-sm font-medium"
                      value={newTask.title} 
                      onChange={(e) => setNewTask({...newTask, title: e.target.value})} 
                      placeholder="Ex: Pose de céramique"
                    />
                </div>
                <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-2">
                        <Languages className="w-3 h-3" /> Désignation (EN)
                    </label>
                    <input 
                      className="w-full px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#FF6B35] text-sm font-medium"
                      value={newTask.titleEn} 
                      onChange={(e) => setNewTask({...newTask, titleEn: e.target.value})} 
                      placeholder="Ex: Ceramic installation"
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-5">
                     <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2 block">Catégorie (FR)</label>
                     <select 
                        className="w-full px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none" 
                        value={newTask.category} 
                        onChange={(e) => handleCategorySelection(e.target.value)}
                    >
                    <option value="">Sélectionner une catégorie...</option>
                    {categories.map(c => <option key={c.id} value={c.fr}>{c.fr}</option>)}
                    </select>
                </div>
                <div className="md:col-span-5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-2">
                         <Languages className="w-3 h-3" /> Catégorie (EN)
                    </label>
                    <input 
                      className="w-full px-4 py-3 bg-slate-100 border border-slate-200 rounded-lg text-sm font-bold text-slate-500 outline-none cursor-not-allowed"
                      value={newTask.categoryEn} 
                      readOnly
                      placeholder="Traduction automatique..."
                    />
                </div>
                <div className="md:col-span-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2 block">Unité</label>
                    <select 
                        className="w-full px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-lg text-sm outline-none" 
                        value={newTask.unit} 
                        onChange={(e) => setNewTask({...newTask, unit: e.target.value as ConstructionUnit})}
                    >
                        <option value="pc">pc</option>
                        <option value="pl">pl</option>
                        <option value="unité">unité</option>
                        <option value="p3">p3</option>
                    </select>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                 <Input label="Coût Matériaux ($)" type="number" value={newTask.defaultMaterialCost} onChange={(e) => setNewTask({...newTask, defaultMaterialCost: Number(e.target.value)})} />
                 <Input label="Coût Équipement ($)" type="number" value={newTask.defaultEquipmentCost} onChange={(e) => setNewTask({...newTask, defaultEquipmentCost: Number(e.target.value)})} />
                 <Input label="Prix de Vente Conseillé ($)" type="number" value={newTask.defaultSellingPrice} onChange={(e) => setNewTask({...newTask, defaultSellingPrice: Number(e.target.value)})} />
            </div>

             <div className="flex justify-end pt-2">
                <Button onClick={addTask} className="h-12 px-8 uppercase tracking-wider text-white bg-[#FF6B35] hover:bg-[#e65a25] shadow-lg shadow-orange-200">
                    <Plus className="w-5 h-5"/> Ajouter au catalogue
                </Button>
            </div>
        </div>
      </Card>
      
      <div className="space-y-12">
        {categories.map(cat => {
          const tasks = groupedTasks[cat.fr] || [];
          return tasks.length > 0 && (
            <div key={cat.id}>
              <div className="flex items-center gap-3 mb-6">
                  <span className="w-6 h-1 bg-[#FF6B35] rounded-full"></span>
                  <Tag className="w-4 h-4 text-slate-700" />
                  <h3 className="font-black text-sm text-slate-700 uppercase tracking-widest flex items-center gap-2">
                    {cat.fr} <span className="text-slate-300">/</span> <span className="text-slate-400 font-bold">{cat.en}</span>
                  </h3>
              </div>
              
              {viewMode === 'list' ? (
                  <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-slate-100">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        <tr>
                          <th className="px-6 py-4">Article</th>
                          <th className="px-6 py-4 text-center">Unité</th>
                          <th className="px-6 py-4 text-right">Prix Vente</th>
                          <th className="px-6 py-4 text-right">Coûts (Mat/Eq)</th>
                          <th className="px-6 py-4"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {tasks.map(task => (
                          <tr key={task.id} className="hover:bg-slate-50/50 transition-colors cursor-pointer" onClick={() => setEditingTask(task)}>
                            <td className="px-6 py-4">
                                <div className="font-bold text-slate-700">{task.title}</div>
                                {task.titleEn && <div className="text-xs text-slate-400 italic">{task.titleEn}</div>}
                            </td>
                            <td className="px-6 py-4 text-center text-slate-500">{task.unit}</td>
                            <td className="px-6 py-4 text-right font-bold text-[#FF6B35]">{task.defaultSellingPrice} $</td>
                             <td className="px-6 py-4 text-right text-xs text-slate-400">
                                 {task.defaultMaterialCost} / {task.defaultEquipmentCost}
                            </td>
                            <td className="px-6 py-4 text-right">
                               <button className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-[#FF6B35] transition-colors"><Edit3 className="w-4 h-4"/></button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </Card>
              ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                     {tasks.map(task => {
                        const costPrice = (task.defaultMaterialCost || 0) + (task.defaultEquipmentCost || 0);
                        return (
                        <div 
                           key={task.id}
                           onClick={() => setEditingTask(task)}
                           className="bg-white rounded-xl border border-slate-100 shadow-[0_2px_15px_-3px_rgba(0,0,0,0.07)] hover:shadow-lg hover:border-orange-200 transition-all cursor-pointer group flex flex-col justify-between overflow-hidden"
                        >
                           <div className="p-5 pb-0">
                               <div className="flex justify-between items-start mb-3">
                                  <div>
                                    <h4 className="font-black text-slate-800 text-base leading-tight pr-2 group-hover:text-[#FF6B35] transition-colors">
                                        {task.title}
                                    </h4>
                                    {task.titleEn && <p className="text-xs text-slate-400 italic mt-0.5">{task.titleEn}</p>}
                                  </div>
                                  <span className="px-2 py-1 bg-slate-100 text-slate-500 text-[10px] font-bold uppercase rounded-md whitespace-nowrap">
                                      {task.unit}
                                  </span>
                               </div>

                               <div className="flex gap-3 mb-4">
                                   <div className="flex-1 bg-slate-50 rounded-lg p-2 border border-slate-100">
                                      <span className="block text-[9px] font-bold text-slate-400 uppercase">Coût de revient</span>
                                      <span className="block text-lg font-black text-slate-800">{costPrice} $</span>
                                   </div>
                                   <div className="flex-1 bg-orange-50 rounded-lg p-2 border border-orange-100">
                                      <span className="block text-[9px] font-bold text-[#FF6B35] uppercase">Vente</span>
                                      <span className="block text-lg font-black text-[#FF6B35]">{task.defaultSellingPrice} $</span>
                                   </div>
                               </div>
                           </div>

                           <div className="bg-white border-t border-slate-50 px-5 py-3 flex items-center gap-4 text-[10px] text-slate-400 font-bold">
                              <div className="flex items-center gap-1">
                                  <Truck className="w-3 h-3" />
                                  <span>Eq: {task.defaultEquipmentCost}$</span>
                              </div>
                           </div>
                        </div>
                     )})}
                  </div>
              )}
            </div>
          );
        })}
      </div>

      {editingTask && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setEditingTask(null)}></div>
          <Card className="relative w-full max-w-2xl bg-white shadow-2xl p-8 animate-in zoom-in-95 duration-200 overflow-y-auto max-h-[90vh]">
             <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-4">
                <h3 className="text-xl font-black uppercase text-slate-800 flex items-center gap-2">
                    <Edit3 className="w-5 h-5 text-[#FF6B35]" /> Détails de l'article
                </h3>
                <button onClick={() => setEditingTask(null)} className="p-2 hover:bg-slate-100 rounded-full transition-colors"><X className="w-5 h-5 text-slate-400" /></button>
             </div>
             <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Input label="Libellé (FR)" value={editingTask.title} onChange={(e) => setEditingTask({...editingTask, title: e.target.value})} />
                    <Input label="Libellé (EN)" value={editingTask.titleEn || ''} onChange={(e) => setEditingTask({...editingTask, titleEn: e.target.value})} />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                   <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1 mb-2 block">Catégorie (FR)</label>
                        <select className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none" value={editingTask.category} onChange={(e) => {
                            const cat = categories.find(c => c.fr === e.target.value);
                            setEditingTask({...editingTask, category: e.target.value, categoryEn: cat?.en || ''});
                        }}>
                            {categories.map(c => <option key={c.id} value={c.fr}>{c.fr}</option>)}
                        </select>
                   </div>
                   <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1 mb-2 block flex items-center gap-2">
                             <Globe className="w-3 h-3" /> Catégorie (EN)
                        </label>
                        <input 
                            className="w-full px-4 py-3 bg-slate-100 border border-slate-200 rounded-xl text-sm font-bold text-slate-500 outline-none cursor-not-allowed"
                            value={editingTask.categoryEn || ''}
                            readOnly
                        />
                   </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                   <Input label="Unité" value={editingTask.unit} onChange={(e) => setEditingTask({...editingTask, unit: e.target.value as ConstructionUnit})} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                   <Input label="Prix Vente ($)" type="number" value={editingTask.defaultSellingPrice} onChange={(e) => setEditingTask({...editingTask, defaultSellingPrice: Number(e.target.value)})} />
                   <Input label="Coût Matériaux ($)" type="number" value={editingTask.defaultMaterialCost} onChange={(e) => setEditingTask({...editingTask, defaultMaterialCost: Number(e.target.value)})} />
                   <Input label="Coût Équipement ($)" type="number" value={editingTask.defaultEquipmentCost} onChange={(e) => setEditingTask({...editingTask, defaultEquipmentCost: Number(e.target.value)})} />
                </div>
             </div>
             <div className="mt-8 flex justify-end gap-4 border-t border-slate-100 pt-6">
               <Button variant="secondary" onClick={() => setEditingTask(null)}>Annuler</Button>
               <Button onClick={saveEditedTask}>Sauvegarder</Button>
             </div>
          </Card>
        </div>
      )}

      {isManageCategoriesOpen && (
         <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setIsManageCategoriesOpen(false)}></div>
            <Card className="relative w-full max-w-2xl bg-white shadow-2xl p-0 overflow-hidden flex flex-col h-[80vh]">
               <div className="bg-slate-900 p-6 flex justify-between items-center text-white shrink-0">
                  <div className="flex items-center gap-3">
                      <div className="p-2 bg-slate-800 rounded-lg text-[#FF6B35]">
                         <Settings className="w-6 h-6" />
                      </div>
                      <div>
                         <h3 className="text-xl font-black uppercase leading-tight">Gérer les catégories</h3>
                         <p className="text-xs text-slate-400 font-medium">Référentiel des types de travaux</p>
                      </div>
                  </div>
                  <button onClick={() => setIsManageCategoriesOpen(false)} className="p-2 hover:bg-white/10 rounded-full transition-colors"><X className="w-6 h-6 text-white" /></button>
               </div>
               
               <div className="p-6 bg-slate-50 border-b border-slate-200 shrink-0">
                   <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-4">Nouvelle Catégorie</h4>
                   <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                       <div className="md:col-span-5">
                            <input 
                                className="w-full px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none focus:border-[#FF6B35]"
                                placeholder="Libellé FR (ex: Plomberie)"
                                value={newCategory.fr}
                                onChange={(e) => setNewCategory({...newCategory, fr: e.target.value})}
                            />
                       </div>
                       <div className="md:col-span-5">
                            <input 
                                className="w-full px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none focus:border-[#FF6B35]"
                                placeholder="Label EN (ex: Plumbing)"
                                value={newCategory.en}
                                onChange={(e) => setNewCategory({...newCategory, en: e.target.value})}
                            />
                       </div>
                       <div className="md:col-span-2">
                            <Button onClick={addCategory} disabled={!newCategory.fr} className="w-full h-10 px-0 flex items-center justify-center bg-[#FF6B35] hover:bg-[#e65a25]">
                                <Plus className="w-5 h-5"/>
                            </Button>
                       </div>
                   </div>
               </div>

               <div className="flex-1 overflow-y-auto p-0">
                   <div className="divide-y divide-slate-100">
                       {categories.map(cat => (
                           <div key={cat.id} className={`p-4 transition-all ${editingCategoryId === cat.id ? 'bg-orange-50/50' : 'bg-white hover:bg-slate-50'}`}>
                               {editingCategoryId === cat.id ? (
                                   <div className="flex flex-col md:flex-row gap-3 items-center">
                                       <div className="flex-1 flex gap-2 w-full">
                                            <div className="flex-1">
                                                <input 
                                                    className="w-full px-3 py-1.5 bg-white border border-[#FF6B35] rounded-md text-sm font-bold outline-none"
                                                    value={editCategoryData.fr}
                                                    onChange={(e) => setEditCategoryData({...editCategoryData, fr: e.target.value})}
                                                    autoFocus
                                                />
                                                <p className="text-[9px] text-orange-400 mt-1 uppercase font-bold">Français</p>
                                            </div>
                                            <div className="flex-1">
                                                <input 
                                                    className="w-full px-3 py-1.5 bg-white border border-[#FF6B35] rounded-md text-sm font-bold outline-none"
                                                    value={editCategoryData.en}
                                                    onChange={(e) => setEditCategoryData({...editCategoryData, en: e.target.value})}
                                                />
                                                <p className="text-[9px] text-orange-400 mt-1 uppercase font-bold">Anglais</p>
                                            </div>
                                       </div>
                                       <div className="flex gap-2 w-full md:w-auto">
                                            <button 
                                                onClick={() => saveEditedCategory(cat.id)}
                                                className="flex-1 md:flex-none p-2 bg-emerald-500 text-white rounded-md hover:bg-emerald-600 transition-all flex items-center justify-center gap-1 text-xs font-bold px-4"
                                            >
                                                <Save className="w-4 h-4" /> Sauver
                                            </button>
                                            <button 
                                                onClick={() => setEditingCategoryId(null)}
                                                className="flex-1 md:flex-none p-2 bg-slate-200 text-slate-600 rounded-md hover:bg-slate-300 transition-all flex items-center justify-center gap-1 text-xs font-bold px-4"
                                            >
                                                <X className="w-4 h-4" /> Annuler
                                            </button>
                                       </div>
                                   </div>
                               ) : (
                                   <div className="flex justify-between items-center group">
                                       <div className="flex items-start gap-3">
                                           <div className="mt-1 p-2 bg-slate-100 rounded text-slate-400">
                                               <Tag className="w-4 h-4" />
                                           </div>
                                           <div>
                                               <span className="text-sm font-black text-slate-800 block">{cat.fr}</span>
                                               <span className="text-xs font-bold text-slate-400 italic flex items-center gap-1 uppercase tracking-wider">
                                                   <Globe className="w-3 h-3" /> {cat.en}
                                               </span>
                                           </div>
                                       </div>
                                       <div className="flex gap-2 opacity-100 md:opacity-0 group-hover:opacity-100 transition-all">
                                            <button onClick={() => startEditingCategory(cat)} className="p-2 text-slate-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-colors">
                                                <Edit3 className="w-4 h-4" />
                                            </button>
                                            <button onClick={() => deleteCategory(cat)} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                       </div>
                                   </div>
                               )}
                           </div>
                       ))}
                   </div>
                   {categories.length === 0 && (
                        <div className="p-12 text-center text-slate-300 italic">Aucune catégorie configurée.</div>
                   )}
               </div>
               
               <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
                   <Button variant="secondary" onClick={() => setIsManageCategoriesOpen(false)}>Fermer</Button>
               </div>
            </Card>
         </div>
      )}
    </div>
  );
};

export default TaskLibrary;
