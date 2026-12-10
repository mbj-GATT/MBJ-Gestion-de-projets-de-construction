
import React, { useState, useMemo } from 'react';
import { Project, Expense, ExpenseCategory, AppUser } from '../types';
import { Card, Button, Input, DatePicker } from './UI';
import { Landmark, Wallet, HardHat, Truck, Package, TrendingUp, Plus, Trash2 } from 'lucide-react';

const StatCard: React.FC<{ icon: React.ReactNode; title: string; budget?: number; actual?: number; isTotal?: boolean }> = ({ icon, title, budget, actual, isTotal }) => (
  <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between h-[120px]">
    <div className="flex items-start justify-between">
       <div className="flex items-center gap-3">
           <div className={`p-2 rounded-lg ${isTotal ? 'bg-blue-50 text-blue-600' : 'bg-orange-50 text-[#FF6B35]'}`}>{icon}</div>
           <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{title}</span>
       </div>
    </div>
    
    {isTotal ? (
       <div className="mt-auto">
          <p className="text-3xl font-black text-slate-800">{(budget || 0).toLocaleString()} $</p>
       </div>
    ) : (
      <div className="mt-auto space-y-1">
        <p className="text-[10px] font-bold text-slate-500">Budget: <span className="text-slate-700">{(budget || 0).toLocaleString()} $</span></p>
        <p className="text-lg font-black text-slate-800">Réel: {(actual || 0).toLocaleString()} $</p>
      </div>
    )}
  </div>
);

const CostModule: React.FC<{ project: Project; onExpensesChange: (expenses: Expense[]) => void; users?: AppUser[] }> = ({ project, onExpensesChange, users = [] }) => {
  const [newExpense, setNewExpense] = useState<Partial<Expense>>({
    taskId: project.tasks[0]?.id || '', amount: 0, category: 'Matériaux', description: '', date: new Date().toISOString().split('T')[0]
  });
  
  const [selectedMemberEmail, setSelectedMemberEmail] = useState('');
  const [daysWorked, setDaysWorked] = useState<number>(0);

  // Filtrer les membres de l'équipe du projet
  const projectTeam = useMemo(() => {
      return (project.teamMembers || []).map(assignment => {
          const email = typeof assignment === 'string' ? assignment : assignment.userEmail;
          const user = users.find(u => u.email === email);
          return user ? { ...user, assignedDays: typeof assignment === 'string' ? undefined : assignment.assignedDays } : null;
      }).filter(Boolean) as (AppUser & { assignedDays?: number })[];
  }, [project.teamMembers, users]);

  const handleMemberChange = (email: string) => {
      setSelectedMemberEmail(email);
      calculateLaborCost(email, daysWorked);
  };

  const handleDaysChange = (days: number) => {
      setDaysWorked(days);
      calculateLaborCost(selectedMemberEmail, days);
  };

  const calculateLaborCost = (email: string, days: number) => {
      if (!email || !days) return;
      const user = users.find(u => u.email === email);
      if (user && user.dailyRate) {
          const calculatedAmount = days * user.dailyRate;
          setNewExpense(prev => ({ ...prev, amount: calculatedAmount, description: `${days} jours de ${user.name || user.email}` }));
      }
  };

  // Reset des champs spécifiques MO quand on change de catégorie
  const handleCategoryChange = (cat: ExpenseCategory) => {
      setNewExpense(prev => ({ ...prev, category: cat }));
      if (cat !== 'Main d\'oeuvre') {
          setSelectedMemberEmail('');
          setDaysWorked(0);
      }
  };

  const addExpense = () => {
    if (!newExpense.amount || !newExpense.taskId) return;
    const expense: Expense = {
      id: Date.now().toString(),
      taskId: newExpense.taskId!,
      amount: Number(newExpense.amount),
      category: newExpense.category as ExpenseCategory,
      date: newExpense.date || new Date().toISOString().split('T')[0],
      description: newExpense.description || 'Dépense enregistrée'
    };
    onExpensesChange([...project.expenses, expense]);
    setNewExpense({ ...newExpense, amount: 0, description: '', date: new Date().toISOString().split('T')[0] });
    setSelectedMemberEmail('');
    setDaysWorked(0);
  };

  const removeExpense = (id: string) => {
    onExpensesChange(project.expenses.filter(e => e.id !== id));
  };

  const budgetBreakdown = useMemo(() => {
    // 1. Calcul du budget Matériaux et Équipement basé sur les tâches
    const taskCosts = project.tasks.reduce((acc, task) => {
      const qty = task.quantity || 1;
      acc.material += (task.materialCost || 0) * qty;
      acc.equipment += (task.equipmentCost || 0) * qty;
      return acc;
    }, { material: 0, equipment: 0 });

    // 2. Calcul du budget Main d'œuvre (MO) basé sur l'équipe et les jours d'affectation
    const laborBudget = (project.teamMembers || []).reduce((sum, assignment) => {
       const email = typeof assignment === 'string' ? assignment : assignment.userEmail;
       const assignedDays = typeof assignment === 'string' ? undefined : assignment.assignedDays;
       const user = users.find(u => u.email === email);
       const days = assignedDays ?? (project.duration || 0);
       return sum + ((user?.dailyRate || 0) * days);
    }, 0);

    return { 
        material: taskCosts.material, 
        equipment: taskCosts.equipment, 
        labor: laborBudget 
    };
  }, [project.tasks, project.teamMembers, project.duration, users]);

  const totalBudgeted = budgetBreakdown.material + budgetBreakdown.equipment + budgetBreakdown.labor;

  const actualBreakdown = useMemo(() => {
    return project.expenses.reduce((acc: { material: number; equipment: number; labor: number; other: number; }, exp) => {
      if (exp.category === 'Matériaux') acc.material += exp.amount;
      else if (exp.category === 'Équipement') acc.equipment += exp.amount;
      else if (exp.category === 'Main d\'oeuvre') acc.labor += exp.amount;
      else acc.other += exp.amount;
      return acc;
    }, { material: 0, equipment: 0, labor: 0, other: 0 });
  }, [project.expenses]);

  const totalActual = actualBreakdown.material + actualBreakdown.equipment + actualBreakdown.labor + actualBreakdown.other;
  const totalVariance = totalBudgeted - totalActual;

  // Analyse Écart par Tâche
  const taskVariances = useMemo(() => {
      // On combine les tâches réelles et l'entrée spéciale MO si elle existe dans les dépenses
      const tasksWithExpenses = project.tasks.map(task => {
          const taskBudget = ((task.materialCost || 0) + (task.equipmentCost || 0)) * (task.quantity || 1);
          const taskActual = project.expenses.filter(e => e.taskId === task.id).reduce((sum: number, e) => sum + Number(e.amount), 0);
          return {
              title: task.title,
              budget: taskBudget,
              actual: taskActual,
              variance: taskBudget - taskActual
          };
      });

      // Ajouter une ligne pour la Main d'œuvre Générale si des dépenses existent
      const laborExpenses = project.expenses.filter(e => e.taskId === 'labor-task').reduce((sum, e) => sum + e.amount, 0);
      if (laborExpenses > 0 || budgetBreakdown.labor > 0) {
          tasksWithExpenses.unshift({
              title: "Main d'œuvre (Générale)",
              budget: budgetBreakdown.labor,
              actual: laborExpenses,
              variance: budgetBreakdown.labor - laborExpenses
          });
      }

      return tasksWithExpenses;
  }, [project.tasks, project.expenses, budgetBreakdown.labor]);

  // Totaux pour l'analyse des écarts
  const totalsAnalysis = useMemo(() => {
      const totalBudget = taskVariances.reduce((acc, curr) => acc + curr.budget, 0);
      const totalActualSum = taskVariances.reduce((acc, curr) => acc + curr.actual, 0);
      
      return { 
          budget: totalBudget, 
          actual: totalActualSum, 
          variance: totalBudget - totalActualSum 
      };
  }, [taskVariances]);

  // Totaux pour le journal
  const totalJournal = useMemo(() => {
      return project.expenses.reduce((sum, exp) => sum + exp.amount, 0);
  }, [project.expenses]);

  return (
    <Card className="p-4 lg:p-8">
       <h3 className="text-xl font-black text-slate-800 mb-6 flex items-center gap-3">
        <Landmark className="w-6 h-6 text-blue-600" />
        Suivi des Coûts (Budget vs Réel)
      </h3>

      <div className="space-y-6">
        {/* Row 1: Stat Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <StatCard icon={<Wallet className="w-5 h-5" />} title="Budget Global" budget={totalBudgeted} isTotal />
            <StatCard icon={<Package className="w-5 h-5" />} title="Matériaux" budget={budgetBreakdown.material} actual={actualBreakdown.material} />
            <StatCard icon={<HardHat className="w-5 h-5" />} title="Main d'œuvre" budget={budgetBreakdown.labor} actual={actualBreakdown.labor} />
            <StatCard icon={<Truck className="w-5 h-5" />} title="Équipement" budget={budgetBreakdown.equipment} actual={actualBreakdown.equipment} />
        </div>

        {/* Row 2: Marge & Formulaire */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Carte Marge (Verte) */}
          <div className="lg:col-span-1 p-8 rounded-[20px] bg-emerald-50/50 border border-emerald-100 flex flex-col justify-center relative overflow-hidden min-h-[200px]">
              <div className="flex justify-between items-start mb-6 relative z-10">
                 <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest">Marge sur Budget de Coûts</p>
                 <TrendingUp className={`w-6 h-6 ${totalVariance >= 0 ? 'text-emerald-500' : 'text-red-500'}`} />
              </div>
              <h4 className={`text-4xl lg:text-5xl font-black mb-4 relative z-10 ${totalVariance >= 0 ? 'text-emerald-900' : 'text-red-900'}`}>
                {totalVariance.toLocaleString()} $
              </h4>
              <div className="relative z-10">
                  <div className="w-full h-2 bg-emerald-100 rounded-full overflow-hidden mb-2">
                       <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.min((Number(totalActual) / (Number(totalBudgeted) || 1)) * 100, 100)}%` }}></div>
                  </div>
                  <p className="text-xs font-bold text-slate-400 flex justify-between">
                      <span>Dépenses Totales:</span>
                      <span>{totalActual.toLocaleString()} $</span>
                  </p>
              </div>
          </div>
          
          {/* Formulaire Ajout Dépense (Blanc) */}
          <div className="lg:col-span-2 p-4 lg:p-8 rounded-[20px] border border-slate-100 bg-white shadow-sm ring-4 ring-slate-50">
            <p className="text-[11px] font-black text-blue-600 uppercase tracking-widest mb-6">Enregistrer une dépense réelle</p>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-4">
                <label className="text-[10px] font-bold text-slate-400 uppercase pl-1 mb-1 block">Tâche Associée</label>
                <select 
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm font-bold text-slate-700 outline-none" 
                    value={newExpense.taskId} 
                    onChange={(e) => {
                        const val = e.target.value;
                        setNewExpense(prev => ({
                            ...prev, 
                            taskId: val,
                            // Auto-sélection de la catégorie si Main d'œuvre est choisie
                            category: val === 'labor-task' ? 'Main d\'oeuvre' : prev.category
                        }));
                    }}
                >
                   <option value="">Sélectionner</option>
                   <option value="labor-task" className="font-bold text-blue-600">Main d'œuvre (Générale)</option>
                   <optgroup label="Tâches du devis">
                      {project.tasks.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
                   </optgroup>
                </select>
              </div>
               <div className="md:col-span-3">
                <label className="text-[10px] font-bold text-slate-400 uppercase pl-1 mb-1 block">Catégorie</label>
                <select 
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm font-bold text-slate-700 outline-none" 
                    value={newExpense.category} 
                    onChange={(e) => handleCategoryChange(e.target.value as ExpenseCategory)}
                >
                  <option>Matériaux</option><option>Main d'oeuvre</option><option>Équipement</option><option>Autre</option>
                </select>
              </div>
              <div className="md:col-span-2">
                  <DatePicker label="Date" value={newExpense.date} onChange={(e) => setNewExpense({...newExpense, date: e.target.value})} />
              </div>
              <div className="md:col-span-3">
                  <label className="text-[10px] font-bold text-slate-400 uppercase pl-1 mb-1 block">Montant ($)</label>
                  <input type="number" className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm outline-none focus:border-[#FF6B35]" value={newExpense.amount} onChange={(e) => setNewExpense({...newExpense, amount: Number(e.target.value)})} />
              </div>

              {/* SECTION CALCULATEUR MO */}
              {newExpense.category === 'Main d\'oeuvre' && (
                  <div className="md:col-span-12 grid grid-cols-12 gap-4 bg-orange-50 p-3 rounded-xl border border-orange-100 items-end">
                      <div className="col-span-6 md:col-span-5">
                          <label className="text-[9px] font-bold text-orange-400 uppercase pl-1 mb-1 block">Membre de l'équipe (Optionnel)</label>
                          <select 
                            className="w-full px-3 py-2 bg-white border border-orange-200 rounded-lg text-xs font-bold text-slate-700 outline-none"
                            value={selectedMemberEmail}
                            onChange={(e) => handleMemberChange(e.target.value)}
                          >
                              <option value="">Sélectionner pour calcul auto...</option>
                              {projectTeam.map(u => (
                                  <option key={u.email} value={u.email}>{u.name || u.email} ({u.dailyRate ? `${u.dailyRate}$/j` : 'Taux N/A'})</option>
                              ))}
                          </select>
                      </div>
                      <div className="col-span-6 md:col-span-2">
                          <label className="text-[9px] font-bold text-orange-400 uppercase pl-1 mb-1 block">Jours Travaillés</label>
                          <input 
                            type="number" 
                            className="w-full px-3 py-2 bg-white border border-orange-200 rounded-lg text-xs font-bold outline-none" 
                            value={daysWorked || ''}
                            onChange={(e) => handleDaysChange(Number(e.target.value))}
                            disabled={!selectedMemberEmail}
                            placeholder="0"
                          />
                      </div>
                      <div className="col-span-12 md:col-span-5 text-[10px] text-orange-400 italic leading-tight flex items-center">
                          Sélectionnez un membre et entrez le nombre de jours pour calculer automatiquement le coût basé sur son taux journalier.
                      </div>
                  </div>
              )}

              <div className="md:col-span-9 mt-2">
                 <label className="text-[10px] font-bold text-slate-400 uppercase pl-1 mb-1 block">Détail</label>
                 <input className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm outline-none text-slate-600" placeholder="Facture #..." value={newExpense.description} onChange={(e) => setNewExpense({...newExpense, description: e.target.value})} />
              </div>
              <div className="md:col-span-3 mt-2">
                 <button onClick={addExpense} className="w-full h-[46px] bg-[#FF6B35] hover:bg-[#e65a25] text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-orange-200">
                    <Plus className="w-4 h-4" /> Enregistrer
                 </button>
              </div>
            </div>
          </div>
        </div>

        {/* Row 3: Journal & Analyse */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Journal des sorties */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col h-[400px]">
                <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-6 border-b border-slate-100 pb-4">Journal des sorties de fonds</h4>
                <div className="flex-1 overflow-y-auto pr-2 space-y-4">
                    <div className="hidden md:grid grid-cols-12 text-[9px] font-bold text-slate-300 uppercase tracking-wider mb-2 sticky top-0 bg-white z-10">
                        <div className="col-span-3">Date</div>
                        <div className="col-span-6">Détail</div>
                        <div className="col-span-3 text-right">Montant</div>
                    </div>
                    {project.expenses.map(exp => {
                        let taskName = 'Tâche inconnue';
                        if (exp.taskId === 'labor-task') {
                            taskName = "Main d'œuvre (Générale)";
                        } else {
                            const associatedTask = project.tasks.find(t => t.id === exp.taskId);
                            if (associatedTask) taskName = associatedTask.title;
                        }
                        
                        return (
                          <div key={exp.id} className="flex flex-col md:grid md:grid-cols-12 items-start md:items-center py-3 border-b border-slate-50 last:border-0 group gap-1 md:gap-0">
                              <div className="md:col-span-3 text-xs font-bold text-slate-400 flex justify-between w-full md:w-auto">
                                  <span>{exp.date}</span>
                                  <span className="md:hidden text-slate-800 font-black">{exp.amount.toLocaleString()} $</span>
                              </div>
                              <div className="md:col-span-6 w-full">
                                  <p className="text-xs font-bold text-slate-700">{exp.description}</p>
                                  <p className="text-[9px] font-bold text-blue-500 uppercase flex items-center gap-1">
                                      <span className="truncate max-w-[120px]">{taskName}</span>
                                      <span>•</span>
                                      <span>{exp.category}</span>
                                  </p>
                              </div>
                              <div className="md:col-span-3 text-right flex items-center justify-end gap-3 w-full md:w-auto mt-2 md:mt-0">
                                  <span className="text-sm font-black text-slate-800 hidden md:inline">{exp.amount.toLocaleString()} $</span>
                                  <button onClick={() => removeExpense(exp.id)} className="opacity-100 md:opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-500 transition-all ml-auto md:ml-0"><Trash2 className="w-3 h-3" /></button>
                              </div>
                          </div>
                        );
                    })}
                    {project.expenses.length === 0 && <p className="text-center text-slate-300 text-xs py-4">Aucune dépense.</p>}
                </div>
                {/* Total Journal */}
                <div className="mt-auto pt-4 border-t-2 border-slate-100 bg-slate-50/50 rounded-b-xl -mx-6 -mb-6 px-6 py-4">
                     <div className="grid grid-cols-12 items-center">
                        <div className="col-span-6 md:col-span-9 text-left md:text-right pr-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">TOTAL SORTIES</div>
                        <div className="col-span-6 md:col-span-3 text-right text-base font-black text-slate-800">{totalJournal.toLocaleString()} $</div>
                     </div>
                </div>
            </div>

            {/* Analyse Écart */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col h-[400px]">
                <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-6 border-b border-slate-100 pb-4">Analyse Écart Budget/Réel par Tâche</h4>
                <div className="flex-1 overflow-y-auto pr-2 space-y-4">
                     <div className="hidden md:grid grid-cols-12 text-[9px] font-bold text-slate-300 uppercase tracking-wider mb-2 sticky top-0 bg-white z-10">
                        <div className="col-span-6">Tâche</div>
                        <div className="col-span-2 text-right">Budget ($)</div>
                        <div className="col-span-2 text-right">Réel ($)</div>
                        <div className="col-span-2 text-right">Écart</div>
                    </div>
                    {taskVariances.map((tv, i) => (
                        <div key={i} className="flex flex-col md:grid md:grid-cols-12 items-start md:items-center py-3 border-b border-slate-50 last:border-0 gap-1 md:gap-0">
                            <div className="md:col-span-6 text-xs font-bold text-slate-700 pr-2 truncate w-full" title={tv.title}>{tv.title}</div>
                            <div className="flex justify-between w-full md:contents">
                                <span className="md:hidden text-[10px] text-slate-400">Budget:</span>
                                <div className="md:col-span-2 text-right text-xs text-slate-500">{tv.budget.toLocaleString()}</div>
                            </div>
                            <div className="flex justify-between w-full md:contents">
                                <span className="md:hidden text-[10px] text-slate-400">Réel:</span>
                                <div className="md:col-span-2 text-right text-xs font-bold text-slate-800">{tv.actual.toLocaleString()}</div>
                            </div>
                             <div className="flex justify-between w-full md:contents">
                                <span className="md:hidden text-[10px] text-slate-400">Écart:</span>
                                <div className={`md:col-span-2 text-right text-xs font-black ${tv.variance >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                                    {tv.variance.toLocaleString()} $
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
                {/* Total Analyse */}
                <div className="mt-auto pt-4 border-t-2 border-slate-100 bg-slate-50/50 rounded-b-xl -mx-6 -mb-6 px-6 py-4">
                     <div className="grid grid-cols-2 md:grid-cols-12 items-center gap-y-2 md:gap-y-0">
                        <div className="col-span-2 md:col-span-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">TOTAUX</div>
                        <div className="text-right md:text-right text-xs font-bold text-slate-600 md:col-span-2">{totalsAnalysis.budget.toLocaleString()} $</div>
                        <div className="text-right md:text-right text-xs font-bold text-slate-800 md:col-span-2">{totalsAnalysis.actual.toLocaleString()} $</div>
                        <div className={`col-span-2 md:col-span-2 text-right text-xs font-black border-t border-slate-200 md:border-0 pt-2 md:pt-0 ${totalsAnalysis.variance >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                            {totalsAnalysis.variance.toLocaleString()} $
                        </div>
                     </div>
                </div>
            </div>
        </div>
      </div>
    </Card>
  );
};

export default CostModule;
