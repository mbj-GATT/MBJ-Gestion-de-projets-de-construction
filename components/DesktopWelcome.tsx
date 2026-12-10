import React, { useState, useMemo, useEffect } from 'react';
import { Project, UserRole, ProjectStatus, Address } from '../types';
import { Card, Button, formatAddress } from './UI';
import { isDemoMode } from '../services/demoMode';
import { Search, Plus, Archive, DollarSign, ListChecks, X, Calendar, Clock, Briefcase, User, MapPin, BarChart3, TrendingUp, TrendingDown, Wallet, PieChart, Download, Monitor, Info, Navigation, FileText, CheckCircle, Trash2, Edit3, ArrowRight, Copy, Layers, BadgePercent, UserCheck, HardHat } from 'lucide-react';

interface DesktopWelcomeProps {
  projects: Project[];
  quotes: Project[]; // Nouvelle prop pour les soumissions
  onNewProjectClick: () => void;
  onNewQuoteClick: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  role: UserRole;
  installPrompt?: any;
  onInstallClick?: () => void;
  onValidateQuote?: (id: string) => void;
  onDeleteProject?: (id: string) => void;
  onEditProject?: (id: string) => void;
  onDuplicateProject?: (id: string) => void; // Nouvelle prop pour dupliquer
  yearFilter?: string;
  onYearFilterChange?: (year: string) => void;
  availableYears?: string[];
}

const StatCard: React.FC<{ 
  icon: React.ReactNode; 
  label: string; 
  value: string | number;
  onClick?: () => void;
  className?: string;
}> = ({ icon, label, value, onClick, className = '' }) => (
  <div 
    onClick={onClick}
    className={`bg-slate-50/80 p-4 rounded-lg flex items-center gap-4 border border-slate-200/80 ${onClick ? 'cursor-pointer hover:bg-white hover:shadow-md hover:border-orange-200 transition-all group' : ''} ${className}`}
  >
    <div className={`text-[#FF6B35] ${onClick ? 'group-hover:scale-110 transition-transform' : ''}`}>{icon}</div>
    <div>
      <p className={`text-2xl font-bold text-slate-800 ${onClick ? 'group-hover:text-[#FF6B35] transition-colors' : ''}`}>{value}</p>
      <p className="text-xs font-semibold text-slate-500">{label}</p>
    </div>
  </div>
);

const DesktopWelcome: React.FC<DesktopWelcomeProps> = ({ 
    projects, quotes, onNewProjectClick, onNewQuoteClick, 
    searchQuery, onSearchChange, role, installPrompt, onInstallClick,
    onValidateQuote, onDeleteProject, onEditProject, onDuplicateProject,
    yearFilter = 'all', onYearFilterChange, availableYears = []
}) => {
  const [showTasksModal, setShowTasksModal] = useState(false);
  const [showValueModal, setShowValueModal] = useState(false);
  const [showProjectsModal, setShowProjectsModal] = useState(false);
  const [showQuotesModal, setShowQuotesModal] = useState(false);
  const [quoteToDuplicate, setQuoteToDuplicate] = useState<Project | null>(null);
  const [quoteToDelete, setQuoteToDelete] = useState<Project | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  
  const totalValue = projects.reduce((acc, p) => acc + (p.tasks?.reduce((tAcc, t) => tAcc + t.sellingPrice * t.quantity, 0) || 0), 0);
  const totalExpenses = projects.reduce((acc, p) => acc + (p.expenses?.reduce((eAcc, e) => eAcc + e.amount, 0) || 0), 0);
  const activeProjects = projects.filter(p => p.status !== 'Travaux finis' && p.status !== 'Annulé').length;
  const totalTasks = projects.reduce((acc, p) => acc + (p.tasks?.length || 0), 0);

  const openMap = (address: string | Address) => {
    const formatted = formatAddress(address);
    if (!formatted) return;
    const encoded = encodeURIComponent(formatted);
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${encoded}`, '_blank');
  };

  const getRoleInfo = (r: UserRole) => {
    switch(r) {
        case 'admin': return { label: 'Administrateur', icon: <Briefcase className="w-8 h-8" />, color: 'text-slate-900', bgColor: 'bg-slate-100' };
        case 'vendeur': return { label: 'Vendeur', icon: <BadgePercent className="w-8 h-8" />, color: 'text-indigo-600', bgColor: 'bg-indigo-50' };
        case 'team_leader': return { label: 'Chef Équipe', icon: <UserCheck className="w-8 h-8" />, color: 'text-orange-600', bgColor: 'bg-orange-50' };
        case 'worker': return { label: 'Ouvrier', icon: <HardHat className="w-8 h-8" />, color: 'text-blue-600', bgColor: 'bg-blue-50' };
        default: return { label: 'Personnel', icon: <User className="w-8 h-8" />, color: 'text-slate-400', bgColor: 'bg-slate-50' };
    }
  };

  const roleInfo = getRoleInfo(role);

  // Group tasks by Project
  const tasksGroupedByProject = useMemo(() => {
    return projects
      .filter(p => p.tasks && p.tasks.length > 0)
      .map(p => {
        const sortedTasks = [...p.tasks].sort((a, b) => {
          if (!a.executionDate) return 1;
          if (!b.executionDate) return -1;
          return new Date(a.executionDate).getTime() - new Date(b.executionDate).getTime();
        });

        return {
          projectId: p.id,
          projectName: p.name,
          clientName: p.clientName,
          address: p.address,
          projectStartDate: p.startDate,
          duration: p.duration,
          tasks: sortedTasks,
          status: p.status
        };
      })
      .filter(group => group.tasks.length > 0)
      .sort((a, b) => {
        if (a.status === ProjectStatus.CANCELLED && b.status !== ProjectStatus.CANCELLED) return 1;
        if (a.status !== ProjectStatus.CANCELLED && b.status === ProjectStatus.CANCELLED) return -1;
        return a.projectName.localeCompare(b.projectName);
      });
  }, [projects]);

  // Group Quotes by Status
  const quotesByStatus = useMemo(() => {
    const groups: Record<string, Project[]> = {};
    quotes.forEach(q => {
        if (!groups[q.status]) groups[q.status] = [];
        groups[q.status].push(q);
    });
    
    // Ordre logique du pipeline de vente (DRAFT à la fin)
    const statusOrder = [
        ProjectStatus.QUOTE,
        ProjectStatus.SUBMISSION_SENT,
        ProjectStatus.SUBMISSION_ACCEPTED,
        ProjectStatus.CONTRACT_SENT,
        ProjectStatus.DRAFT,
        ProjectStatus.CANCELLED
    ];

    return Object.entries(groups).sort(([statusA], [statusB]) => {
        const idxA = statusOrder.indexOf(statusA as ProjectStatus);
        const idxB = statusOrder.indexOf(statusB as ProjectStatus);
        // Si les deux sont dans la liste, on trie par index
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        // Si seulement A est dans la liste, il vient avant
        if (idxA !== -1) return -1;
        // Si seulement B est dans la liste, il vient avant
        if (idxB !== -1) return 1;
        // Sinon alphabétique
        return statusA.localeCompare(statusB);
    });
  }, [quotes]);

  // Group Value AND Expenses by Status for the Bar Chart
  const valueDistribution = useMemo(() => {
    const dist: Record<string, { value: number, expenses: number, count: number }> = {};
    projects.forEach(p => {
      const projectValue = p.tasks?.reduce((acc, t) => acc + (t.sellingPrice * t.quantity), 0) || 0;
      const projectExpenses = p.expenses?.reduce((acc, e) => acc + e.amount, 0) || 0;
      if (!dist[p.status]) {
        dist[p.status] = { value: 0, expenses: 0, count: 0 };
      }
      dist[p.status].value += projectValue;
      dist[p.status].expenses += projectExpenses;
      dist[p.status].count += 1;
    });
    return Object.entries(dist)
      .map(([status, data]) => ({ status, ...data }))
      .sort((a, b) => b.value - a.value);
  }, [projects]);

  // Project Status Distribution for Pie Chart
  const projectsDistribution = useMemo(() => {
    const stats: Record<string, number> = {};
    projects.forEach(p => {
      stats[p.status] = (stats[p.status] || 0) + 1;
    });
    const colors = ['#FF6B35', '#1e293b', '#94a3b8', '#fb923c', '#475569', '#fdba74', '#0f172a', '#cbd5e1'];
    return Object.entries(stats)
      .sort(([, a], [, b]) => b - a)
      .map(([status, count], index) => ({
        status,
        count,
        color: colors[index % colors.length],
        percentage: (count / (projects.length || 1)) * 100
      }));
  }, [projects]);

  const pieChartGradient = useMemo(() => {
    let currentAngle = 0;
    const parts = projectsDistribution.map(item => {
      const start = currentAngle;
      currentAngle += item.percentage;
      return `${item.color} ${start}% ${currentAngle}%`;
    });
    return `conic-gradient(${parts.join(', ')})`;
  }, [projectsDistribution]);

  return (
    <>
      <div className="mb-6 flex flex-col gap-6">
        
        <Card className="p-8">
            <div className="flex flex-col md:flex-row justify-between md:items-center gap-6 md:gap-4 mb-6">
              <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-3">
                      <h1 className="text-3xl font-black text-slate-900">Tableau de Bord</h1>
                      <div className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${roleInfo.bgColor} ${roleInfo.color} border-current/20 flex items-center gap-1.5`}>
                          {/* fix: Added type parameter <any> to ReactElement to allow passing className in cloneElement */}
                          {React.cloneElement(roleInfo.icon as React.ReactElement<any>, { className: "w-3 h-3" })}
                          {roleInfo.label}
                      </div>
                  </div>
                  <p className="text-slate-500">
                    {isDemoMode() ? 'Bienvenue sur votre interface de gestion MBJBS Business Systems.' : 'Bienvenue sur votre interface de gestion GATT Inc.'}
                  </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                  {onYearFilterChange && (
                      <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 h-12 shadow-sm">
                          <Calendar className="w-4 h-4 text-[#FF6B35] shrink-0" />
                          <select
                              value={yearFilter}
                              onChange={(e) => onYearFilterChange(e.target.value)}
                              aria-label="Filtrer par année"
                              className="text-sm font-bold text-slate-700 bg-transparent outline-none cursor-pointer pr-1"
                          >
                              <option value="all">Toutes les années</option>
                              {availableYears.map(year => (
                                  <option key={year} value={year}>{year}</option>
                              ))}
                          </select>
                          {yearFilter !== 'all' && (
                              <button
                                  onClick={() => onYearFilterChange('all')}
                                  className="text-slate-400 hover:text-[#FF6B35] p-0.5"
                                  title="Réinitialiser le filtre année"
                                  aria-label="Réinitialiser le filtre année"
                              >
                                  <X className="w-4 h-4" />
                              </button>
                          )}
                      </div>
                  )}
                  {(role === 'admin' || role === 'vendeur') && (
                      <>
                          <Button onClick={onNewQuoteClick} className="h-12 px-6 text-base bg-[#FF6B35] text-white hover:bg-[#e65a25] shadow-lg shadow-orange-200">
                              <FileText className="w-5 h-5" /> Nouvelle Soumission
                          </Button>
                          <Button onClick={onNewProjectClick} className="h-12 px-6 text-base bg-slate-900 text-white hover:bg-slate-800 shadow-lg shadow-slate-200">
                              <Plus className="w-5 h-5" /> Nouveau Projet
                          </Button>
                      </>
                  )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
                <StatCard 
                    icon={<Archive className="w-8 h-8" />} 
                    label="Projets Actifs" 
                    value={activeProjects} 
                    onClick={() => setShowProjectsModal(true)}
                />
                
                {/* CARTE SOUMISSIONS - Visible pour Admin et Vendeurs */}
                {(role === 'admin' || role === 'vendeur') && (
                    <StatCard 
                        icon={<FileText className="w-8 h-8" />} 
                        label="Soumissions" 
                        value={quotes.length} 
                        onClick={() => setShowQuotesModal(true)}
                        className="bg-blue-50/50 border-blue-100"
                    />
                )}

                {/* Valeur Totale - Visible pour Admin et Vendeurs */}
                {(role === 'admin' || role === 'vendeur') && (
                    <StatCard 
                        icon={<DollarSign className="w-8 h-8" />} 
                        label={role === 'admin' ? "Valeur Totale (HT)" : "Valeur Dossiers"}
                        value={`${totalValue.toLocaleString()} $`} 
                        onClick={() => setShowValueModal(true)}
                    />
                )}

                {/* Carte Rôle - Visible pour tout le monde sauf admin (qui a déjà beaucoup de cartes) */}
                {role !== 'admin' && (
                    <StatCard 
                        icon={roleInfo.icon} 
                        label="Rôle identifié" 
                        value={roleInfo.label} 
                        className={roleInfo.bgColor}
                    />
                )}

                <StatCard 
                    icon={<ListChecks className="w-8 h-8" />} 
                    label="Tâches" 
                    value={totalTasks} 
                    onClick={() => setShowTasksModal(true)}
                />
            </div>

            <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 pointer-events-none" />
            <input
                type="text"
                placeholder="Rechercher un projet par nom ou client..."
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-white border-2 border-slate-200 rounded-lg text-sm focus:border-[#FF6B35] outline-none transition-colors"
            />
            </div>
        </Card>
      </div>

      {/* Modal Liste des Tâches */}
      {showTasksModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowTasksModal(false)}></div>
          <Card className="relative w-full max-w-4xl bg-white shadow-2xl p-0 overflow-hidden animate-in zoom-in-95 duration-200 h-[80vh] flex flex-col">
             <div className="bg-[#FF6B35] p-6 flex justify-between items-center text-white shrink-0">
                 <div className="flex items-center gap-3">
                     <div className="p-2 bg-white/20 rounded-lg">
                        <ListChecks className="w-6 h-6" />
                     </div>
                     <div>
                        <h3 className="text-xl font-black leading-tight uppercase">Toutes les Tâches</h3>
                        <p className="text-xs text-orange-100 font-medium">{totalTasks} tâches réparties sur {tasksGroupedByProject.length} projets</p>
                     </div>
                 </div>
                 <button onClick={() => setShowTasksModal(false)} className="p-2 bg-white/20 hover:bg-white/30 rounded-full transition-colors"><X className="w-5 h-5" /></button>
             </div>
             
             <div className="flex-1 overflow-y-auto p-0 bg-slate-50">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-white sticky top-0 shadow-sm z-10">
                    <tr>
                      <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-100 w-32">Date</th>
                      <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-100">Tâche</th>
                      <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-100 text-right">Qté</th>
                      {(role === 'admin' || role === 'vendeur') && <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-100 text-right">Valeur</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {tasksGroupedByProject.map((group) => (
                      <React.Fragment key={group.projectId}>
                         <tr className="bg-slate-100 border-y border-slate-200">
                           <td colSpan={(role === 'admin' || role === 'vendeur') ? 4 : 3} className="px-4 py-3">
                              <div className="flex items-center justify-between">
                                 <div className="flex items-center gap-3">
                                     <div className="p-1.5 bg-white rounded text-[#FF6B35] border border-orange-100">
                                         <Briefcase className="w-4 h-4" />
                                     </div>
                                     <span className="font-black text-slate-800 text-sm uppercase">{group.projectName}</span>
                                     {group.duration && (
                                        <span className="text-[10px] font-bold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200 flex items-center gap-1 ml-1">
                                           <Clock className="w-3 h-3 text-[#FF6B35]" /> {group.duration} jours
                                        </span>
                                     )}
                                     <span className="text-slate-300 text-xs">•</span>
                                     <div className="flex items-center gap-1 text-xs font-bold text-slate-500">
                                         <User className="w-3 h-3" />
                                         {group.clientName}
                                     </div>
                                 </div>
                                 <div className="flex items-center gap-2">
                                    <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400">
                                        <MapPin className="w-3 h-3" />
                                        {formatAddress(group.address)}
                                    </div>
                                    <button 
                                        onClick={(e) => { e.stopPropagation(); openMap(group.address); }}
                                        className="p-1 bg-white hover:bg-blue-50 text-slate-400 hover:text-blue-600 rounded border border-slate-200 transition-colors"
                                        title="Voir l'itinéraire"
                                    >
                                        <Navigation className="w-3 h-3" />
                                    </button>
                                 </div>
                              </div>
                           </td>
                         </tr>
                         
                         {group.tasks.map((task, idx) => (
                            <tr key={`${task.id}-${idx}`} className="hover:bg-white transition-colors group bg-white">
                              <td className="p-4">
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-600 bg-slate-50 border border-slate-200 py-1 px-2 rounded w-fit whitespace-nowrap">
                                  <Calendar className="w-3 h-3 text-[#FF6B35]" />
                                  {group.projectStartDate || 'N/A'}
                                </div>
                              </td>
                              <td className="p-4">
                                <p className="font-bold text-slate-800 text-sm">{task.title}</p>
                                <p className="text-[10px] text-slate-400 uppercase mt-0.5">{task.unit}</p>
                              </td>
                              <td className="p-4 text-right">
                                <span className="text-xs font-bold text-slate-600">{task.quantity}</span>
                              </td>
                              {(role === 'admin' || role === 'vendeur') && (
                                <td className="p-4 text-right">
                                    <span className="text-xs font-black text-[#FF6B35]">
                                    {(task.sellingPrice * task.quantity).toLocaleString()} $
                                    </span>
                                </td>
                              )}
                            </tr>
                         ))}
                      </React.Fragment>
                    ))}
                    {tasksGroupedByProject.length === 0 && (
                      <tr>
                        <td colSpan={(role === 'admin' || role === 'vendeur') ? 4 : 3} className="p-12 text-center text-slate-400 italic">Aucune tâche trouvée.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
             </div>
             <div className="p-4 bg-white border-t border-slate-200 flex justify-end shrink-0">
                <Button variant="secondary" onClick={() => setShowTasksModal(false)}>Fermer</Button>
             </div>
          </Card>
        </div>
      )}

      {/* Modal Camembert (Répartition Projets) - Accessible à tous */}
      {showProjectsModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowProjectsModal(false)}></div>
          <Card className="relative w-full max-w-lg bg-white shadow-2xl p-0 overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col">
             <div className="bg-slate-900 p-6 flex justify-between items-center text-white shrink-0">
                 <div className="flex items-center gap-3">
                     <div className="p-2 bg-slate-800 rounded-lg text-[#FF6B35]">
                        <PieChart className="w-6 h-6" />
                     </div>
                     <div>
                        <h3 className="text-xl font-black leading-tight uppercase">Statut des Projets</h3>
                        <p className="text-xs text-slate-400 font-medium">Répartition globale du portefeuille</p>
                     </div>
                 </div>
                 <button onClick={() => setShowProjectsModal(false)} className="p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors"><X className="w-5 h-5" /></button>
             </div>
             <div className="p-8 bg-white overflow-y-auto">
                <div className="flex flex-col items-center justify-center mb-8 relative">
                    <div 
                      className="w-48 h-48 rounded-full shadow-lg relative"
                      style={{ background: pieChartGradient }}
                    >
                        <div className="absolute inset-4 bg-white rounded-full flex flex-col items-center justify-center shadow-inner">
                            <span className="text-4xl font-black text-slate-800">{projects.length}</span>
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">PROJETS</span>
                        </div>
                    </div>
                </div>
                <div className="space-y-3">
                    {projectsDistribution.map((item) => (
                        <div key={item.status} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100 hover:border-slate-300 transition-colors">
                            <div className="flex items-center gap-3">
                                <div className="w-3 h-3 rounded-full shadow-sm" style={{ backgroundColor: item.color }}></div>
                                <span className="font-bold text-sm text-slate-700">{item.status}</span>
                            </div>
                            <div className="flex items-center gap-3">
                                <span className="text-sm font-black text-slate-800">{item.count}</span>
                                <span className="text-[10px] font-bold text-slate-400 bg-white px-2 py-1 rounded border border-slate-100 min-w-[45px] text-center">
                                    {item.percentage.toFixed(0)}%
                                </span>
                            </div>
                        </div>
                    ))}
                    {projects.length === 0 && (
                        <p className="text-center text-slate-400 italic">Aucun projet enregistré.</p>
                    )}
                </div>
             </div>
             <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
                <Button variant="secondary" onClick={() => setShowProjectsModal(false)}>Fermer</Button>
             </div>
          </Card>
        </div>
      )}

      {/* Modal SOUMISSIONS */}
      {showQuotesModal && (role === 'admin' || role === 'vendeur') && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowQuotesModal(false)}></div>
          <Card className="relative w-full max-w-4xl bg-white shadow-2xl p-0 overflow-hidden animate-in zoom-in-95 duration-200 h-[80vh] flex flex-col">
             <div className="bg-[#FF6B35] p-6 flex justify-between items-center text-white shrink-0">
                 <div className="flex items-center gap-3">
                     <div className="p-2 bg-white/20 rounded-lg">
                        <FileText className="w-6 h-6" />
                     </div>
                     <div>
                        <h3 className="text-xl font-black leading-tight uppercase">Mes Soumissions</h3>
                        <p className="text-xs text-orange-100 font-medium">Gestion des devis en attente de validation</p>
                     </div>
                 </div>
                 <button onClick={() => setShowQuotesModal(false)} className="p-2 bg-white/20 hover:bg-white/30 rounded-full transition-colors"><X className="w-5 h-5" /></button>
             </div>

             {actionFeedback && (
               <div className="px-6 py-3 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between gap-3 shrink-0">
                 <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                   <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                   <span>{actionFeedback}</span>
                 </div>
                 <button onClick={() => setActionFeedback(null)} className="text-emerald-600 hover:text-emerald-800 p-1">
                   <X className="w-4 h-4" />
                 </button>
               </div>
             )}
             
             <div className="flex-1 overflow-y-auto p-0 bg-slate-50">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-white sticky top-0 shadow-sm z-10">
                    <tr>
                      <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-100">Date</th>
                      <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-100">Client / Projet</th>
                      <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-100 text-right">Montant HT</th>
                      <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-100 text-right w-64">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {quotesByStatus.map(([status, groupQuotes]) => (
                        <React.Fragment key={status}>
                            <tr className="bg-slate-50 border-y border-slate-200">
                                <td colSpan={4} className="px-4 py-2">
                                    <div className="flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-[#FF6B35]"></span>
                                        <span className="text-xs font-black text-slate-600 uppercase tracking-widest">{status}</span>
                                        <span className="text-[10px] font-bold text-slate-400 bg-white px-2 py-0.5 rounded border border-slate-200">{groupQuotes.length}</span>
                                    </div>
                                </td>
                            </tr>
                            {groupQuotes.map((quote) => {
                                // Recalcul du montant
                                const totalHT = quote.tasks.reduce((acc, t) => acc + (t.sellingPrice * t.quantity), 0);
                                const discount = totalHT * ((quote.discountPercentage || 0) / 100);
                                const finalAmount = totalHT - discount;

                                return (
                                    <tr key={quote.id} className="bg-white hover:bg-slate-50 transition-colors group">
                                        <td className="p-4 text-xs font-bold text-slate-500">
                                            {new Date(quote.createdAt).toLocaleDateString()}
                                        </td>
                                        <td className="p-4">
                                            <p className="font-bold text-slate-800 text-sm">{quote.clientName}</p>
                                            <p className="text-xs text-slate-500">{quote.name}</p>
                                            <p className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                                                <MapPin className="w-3 h-3" /> {formatAddress(quote.address)}
                                            </p>
                                        </td>
                                        <td className="p-4 text-right">
                                            <span className="text-sm font-black text-slate-800">
                                                {finalAmount.toLocaleString()} $
                                            </span>
                                        </td>
                                        <td className="p-4 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                {quote.status !== ProjectStatus.CANCELLED && (
                                                  <button 
                                                      onClick={() => onValidateQuote?.(quote.id)}
                                                      className="p-2 bg-emerald-100 text-emerald-700 rounded-lg hover:bg-emerald-200 transition-colors"
                                                      title="Valider et Créer Projet"
                                                  >
                                                      <CheckCircle className="w-4 h-4" />
                                                  </button>
                                                )}
                                                <button 
                                                    onClick={() => { setShowQuotesModal(false); onEditProject?.(quote.id); }}
                                                    className="p-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors"
                                                    title="Modifier"
                                                >
                                                    <Edit3 className="w-4 h-4" />
                                                </button>
                                                <button 
                                                    onClick={() => setQuoteToDuplicate(quote)}
                                                    className="p-2 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 transition-colors"
                                                    title="Dupliquer"
                                                >
                                                    <Copy className="w-4 h-4" />
                                                </button>
                                                <button 
                                                    onClick={() => setQuoteToDelete(quote)}
                                                    className="p-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors"
                                                    title="Supprimer"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </React.Fragment>
                    ))}
                    {quotes.length === 0 && (
                      <tr>
                        <td colSpan={4} className="p-12 text-center text-slate-400 italic">Aucune soumission en attente.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
             </div>
             <div className="p-4 bg-white border-t border-slate-200 flex justify-end shrink-0">
                <Button variant="secondary" onClick={() => setShowQuotesModal(false)}>Fermer</Button>
             </div>
          </Card>

          {quoteToDuplicate && (
            <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={() => setQuoteToDuplicate(null)}></div>
              <Card className="relative w-full max-w-md bg-white shadow-2xl p-6 space-y-5 animate-in zoom-in-95 duration-150">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 bg-orange-50 text-[#FF6B35] rounded-xl shrink-0">
                    <Copy className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-base font-black text-slate-900 uppercase">Dupliquer la soumission</h4>
                    <p className="text-xs text-slate-500 mt-1">
                      Voulez-vous créer une copie de <span className="font-bold text-slate-700">{quoteToDuplicate.name}</span> pour <span className="font-bold text-slate-700">{quoteToDuplicate.clientName}</span> ?
                    </p>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="secondary" onClick={() => setQuoteToDuplicate(null)}>Annuler</Button>
                  <Button
                    onClick={() => {
                      const copiedName = quoteToDuplicate.name;
                      onDuplicateProject?.(quoteToDuplicate.id);
                      setQuoteToDuplicate(null);
                      setActionFeedback(`Soumission dupliquée : « ${copiedName} (Copie) »`);
                    }}
                    className="bg-[#FF6B35] text-white hover:bg-[#e65a25]"
                  >
                    <Copy className="w-4 h-4" /> Dupliquer
                  </Button>
                </div>
              </Card>
            </div>
          )}

          {quoteToDelete && (
            <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={() => setQuoteToDelete(null)}></div>
              <Card className="relative w-full max-w-md bg-white shadow-2xl p-6 space-y-5 animate-in zoom-in-95 duration-150">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 bg-red-50 text-red-600 rounded-xl shrink-0">
                    <Trash2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-base font-black text-slate-900 uppercase">Supprimer la soumission</h4>
                    <p className="text-xs text-slate-500 mt-1">
                      Êtes-vous sûr de vouloir supprimer <span className="font-bold text-slate-700">{quoteToDelete.name}</span> ({quoteToDelete.clientName}) ? Cette action est irréversible.
                    </p>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="secondary" onClick={() => setQuoteToDelete(null)}>Annuler</Button>
                  <Button
                    onClick={() => {
                      const deletedName = quoteToDelete.name;
                      const idToDelete = quoteToDelete.id;
                      setQuoteToDelete(null);
                      onDeleteProject?.(idToDelete);
                      setActionFeedback(`Soumission supprimée : « ${deletedName} »`);
                    }}
                    className="bg-red-600 text-white hover:bg-red-700"
                  >
                    <Trash2 className="w-4 h-4" /> Supprimer
                  </Button>
                </div>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* Modal Graphique Répartition Valeur - ADMIN ET VENDEURS */}
      {showValueModal && (role === 'admin' || role === 'vendeur') && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowValueModal(false)}></div>
          <Card className="relative w-full max-w-lg bg-white shadow-2xl p-0 overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col">
             <div className="bg-slate-900 p-6 flex justify-between items-center text-white shrink-0">
                 <div className="flex items-center gap-3">
                     <div className="p-2 bg-slate-800 rounded-lg text-[#FF6B35]">
                        <BarChart3 className="w-6 h-6" />
                     </div>
                     <div>
                        <h3 className="text-xl font-black leading-tight uppercase">Répartition Valeur</h3>
                        <p className="text-xs text-slate-400 font-medium">Analyse Financière & Coûts</p>
                     </div>
                 </div>
                 <button onClick={() => setShowValueModal(false)} className="p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors"><X className="w-5 h-5" /></button>
             </div>
             <div className="p-8 bg-white overflow-y-auto">
                <div className="grid grid-cols-2 gap-4 mb-8">
                    <div className="p-4 bg-orange-50 rounded-xl border border-orange-100">
                        <div className="flex items-center gap-2 mb-2">
                             <TrendingUp className="w-4 h-4 text-[#FF6B35]" />
                             <span className="text-[10px] font-black text-[#FF6B35] uppercase tracking-wider">Revenus Total</span>
                        </div>
                        <span className="text-2xl font-black text-slate-800">{totalValue.toLocaleString()} $</span>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                         <div className="flex items-center gap-2 mb-2">
                             <TrendingDown className="w-4 h-4 text-slate-500" />
                             <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Dépenses Total</span>
                        </div>
                        <span className="text-2xl font-black text-slate-700">{totalExpenses.toLocaleString()} $</span>
                    </div>
                </div>
                <div className="space-y-8">
                    {valueDistribution.map((item, index) => {
                        const revenuePercentage = totalValue > 0 ? (item.value / totalValue) * 100 : 0;
                        const expensePercentage = totalValue > 0 ? (item.expenses / totalValue) * 100 : 0;
                        return (
                            <div key={item.status} className="group">
                                <div className="flex justify-between items-end mb-3">
                                    <div>
                                        <p className="font-bold text-slate-800 text-sm mb-1">{item.status}</p>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase bg-slate-100 px-2 py-0.5 rounded-full w-fit">{item.count} projet(s)</p>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-[10px] font-bold text-[#FF6B35] mb-0.5">Rev: {item.value.toLocaleString()} $</div>
                                        <div className="text-[10px] font-bold text-slate-500">Exp: {item.expenses.toLocaleString()} $</div>
                                    </div>
                                </div>
                                <div className="flex flex-col gap-1">
                                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden relative">
                                        <div className="h-full bg-[#FF6B35] rounded-full shadow-[0_0_10px_rgba(255,107,53,0.3)]" style={{ width: `${revenuePercentage}%` }}></div>
                                    </div>
                                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden relative">
                                        <div className="h-full bg-slate-500 rounded-full opacity-70" style={{ width: `${expensePercentage}%` }}></div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
             </div>
             <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
                <Button variant="secondary" onClick={() => setShowValueModal(false)}>Fermer</Button>
             </div>
          </Card>
        </div>
      )}
    </>
  );
};

export default DesktopWelcome;