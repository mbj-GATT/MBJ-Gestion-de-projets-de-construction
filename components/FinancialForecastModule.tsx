
import React, { useMemo } from 'react';
import { Project, Task, AppUser } from '../types';
import { Card, Button } from './UI';
import { TrendingUp, Wallet, HardHat, Package, Truck, ArrowLeft, BarChart3, PieChart, Info, DollarSign } from 'lucide-react';

interface FinancialForecastModuleProps {
  project: Project;
  onClose: () => void;
  users?: AppUser[];
}

const FinancialForecastModule: React.FC<FinancialForecastModuleProps> = ({ project, onClose, users = [] }) => {
  const stats = useMemo(() => {
    const subTotal = project.tasks.reduce((acc, t) => acc + (t.sellingPrice * t.quantity), 0);
    const discountAmount = subTotal * ((project.discountPercentage || 0) / 100);
    const revenue = subTotal - discountAmount;

    const costs = project.tasks.reduce((acc, t) => {
      const qty = t.quantity || 1;
      acc.material += (t.materialCost || 0) * qty;
      acc.equipment += (t.equipmentCost || 0) * qty;
      acc.labor += (t.laborDuration || 0) * (t.hourlyRate || 0) * qty;
      return acc;
    }, { material: 0, equipment: 0, labor: 0 });

    const totalCost = costs.material + costs.equipment + costs.labor;
    const grossMargin = revenue - totalCost;
    const marginPercentage = revenue > 0 ? (grossMargin / revenue) * 100 : 0;

    return {
      revenue,
      costs,
      totalCost,
      grossMargin,
      marginPercentage
    };
  }, [project]);

  return (
    <div className="fixed inset-0 z-[100] bg-slate-900/95 backdrop-blur-sm overflow-y-auto p-4 lg:p-12 animate-in fade-in duration-300">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <button 
              onClick={onClose}
              className="p-3 bg-white/10 text-white rounded-2xl hover:bg-white/20 transition-all"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            <div>
              <h2 className="text-3xl font-black text-white uppercase tracking-tight font-logo">Prévisions Financières</h2>
              <p className="text-slate-400 text-sm font-medium">Analyse de rentabilité prévisionnelle pour : {project.name}</p>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-3">
            <div className="px-4 py-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
              <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest block">Marge Estimée</span>
              <span className="text-xl font-black text-emerald-400">{stats.marginPercentage.toFixed(1)}%</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="p-8 bg-white border-none shadow-2xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-110 transition-transform">
              <DollarSign className="w-16 h-16 text-slate-900" />
            </div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Revenus Prévus (Net)</p>
            <h3 className="text-4xl font-black text-slate-900">{stats.revenue.toLocaleString()} $</h3>
            <p className="text-xs text-slate-400 mt-4 font-medium italic">Après remise de {project.discountPercentage || 0}%</p>
          </Card>

          <Card className="p-8 bg-white border-none shadow-2xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-110 transition-transform">
              <TrendingUp className="w-16 h-16 text-red-500" />
            </div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Coûts Totaux Estimés</p>
            <h3 className="text-4xl font-black text-red-600">{stats.totalCost.toLocaleString()} $</h3>
            <div className="mt-4 flex gap-2">
              <span className="px-2 py-1 bg-slate-100 rounded text-[9px] font-bold text-slate-500 uppercase">MAT: {stats.costs.material.toLocaleString()}$</span>
              <span className="px-2 py-1 bg-slate-100 rounded text-[9px] font-bold text-slate-500 uppercase">MO: {stats.costs.labor.toLocaleString()}$</span>
            </div>
          </Card>

          <Card className="p-8 bg-emerald-500 border-none shadow-2xl relative overflow-hidden group text-white">
            <div className="absolute top-0 right-0 p-4 opacity-20 group-hover:scale-110 transition-transform">
              <BarChart3 className="w-16 h-16 text-white" />
            </div>
            <p className="text-[10px] font-black text-emerald-100 uppercase tracking-widest mb-2">Profit Brut Potentiel</p>
            <h3 className="text-4xl font-black">{stats.grossMargin.toLocaleString()} $</h3>
            <p className="text-xs text-emerald-100 mt-4 font-medium italic">Marge de sécurité recommandée: 20%</p>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Card className="p-8 bg-white border-none shadow-xl">
            <h4 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-6 flex items-center gap-3">
              <PieChart className="w-5 h-5 text-[#FF6B35]" />
              Répartition des Coûts
            </h4>
            <div className="space-y-6">
              {[
                { label: 'Matériaux', value: stats.costs.material, color: 'bg-blue-500', icon: Package },
                { label: 'Main d\'œuvre', value: stats.costs.labor, color: 'bg-orange-500', icon: HardHat },
                { label: 'Équipement', value: stats.costs.equipment, color: 'bg-purple-500', icon: Truck },
              ].map((item, i) => {
                const percentage = stats.totalCost > 0 ? (item.value / stats.totalCost) * 100 : 0;
                return (
                  <div key={i} className="space-y-2">
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <item.icon className="w-4 h-4 text-slate-400" />
                        <span className="text-sm font-bold text-slate-700">{item.label}</span>
                      </div>
                      <span className="text-sm font-black text-slate-900">{item.value.toLocaleString()} $ ({percentage.toFixed(0)}%)</span>
                    </div>
                    <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                      <div className={`h-full ${item.color} rounded-full transition-all duration-1000`} style={{ width: `${percentage}%` }}></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="p-8 bg-white border-none shadow-xl">
            <h4 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-6 flex items-center gap-3">
              <TrendingUp className="w-5 h-5 text-emerald-500" />
              Analyse par Tâche
            </h4>
            <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2">
              {project.tasks.map((task, i) => {
                const taskRevenue = task.sellingPrice * task.quantity;
                const taskCost = ((task.materialCost || 0) + (task.equipmentCost || 0) + ((task.laborDuration || 0) * (task.hourlyRate || 0))) * task.quantity;
                const taskMargin = taskRevenue - taskCost;
                const taskMarginPct = taskRevenue > 0 ? (taskMargin / taskRevenue) * 100 : 0;

                return (
                  <div key={i} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 group hover:border-[#FF6B35]/30 transition-all">
                    <div className="flex justify-between items-start mb-2">
                      <h5 className="text-xs font-black text-slate-800 uppercase truncate max-w-[200px]">{task.title}</h5>
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${taskMarginPct > 20 ? 'bg-emerald-100 text-emerald-600' : 'bg-orange-100 text-orange-600'}`}>
                        {taskMarginPct.toFixed(0)}%
                      </span>
                    </div>
                    <div className="flex justify-between items-end">
                      <div className="space-y-0.5">
                        <p className="text-[9px] font-bold text-slate-400 uppercase">Coût: {taskCost.toLocaleString()} $</p>
                        <p className="text-[9px] font-bold text-slate-400 uppercase">Prix: {taskRevenue.toLocaleString()} $</p>
                      </div>
                      <p className="text-sm font-black text-slate-900">Marge: {taskMargin.toLocaleString()} $</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="mt-8 p-6 bg-blue-50 rounded-[32px] border border-blue-100 flex items-start gap-4">
          <Info className="w-6 h-6 text-blue-500 shrink-0 mt-1" />
          <div>
            <h5 className="text-sm font-black text-blue-900 uppercase tracking-tight">Note sur les prévisions</h5>
            <p className="text-xs text-blue-700 leading-relaxed mt-1">
              Ces chiffres sont basés sur les estimations saisies dans le devis. Ils ne tiennent pas compte des imprévus de chantier, des taxes de vente, ni des frais fixes de l'entreprise. Une marge brute supérieure à 30% est recommandée pour assurer la viabilité du projet.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FinancialForecastModule;
