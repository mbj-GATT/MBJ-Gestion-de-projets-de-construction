import React, { useState, useMemo } from 'react';
import { AppUser, Project, UserRole, TeamAssignment } from '../types';
import { Card, Button } from './UI';
import { Users, Plus, Trash2, Shield, UserCheck, UserPlus, HardHat, Calculator, RefreshCw, Banknote, BadgePercent, Calendar } from 'lucide-react';

interface TeamModuleProps {
  project: Project;
  allUsers: AppUser[];
  onTeamUpdate: (teamMembers: TeamAssignment[]) => void;
  role: UserRole;
}

const TeamModule: React.FC<TeamModuleProps> = ({ project, allUsers, onTeamUpdate, role }) => {
  const [selectedUserEmail, setSelectedUserEmail] = useState<string>('');
  const [assignedDays, setAssignedDays] = useState<string>('');
  const [isRecalculating, setIsRecalculating] = useState(false);
  
  const currentTeam = useMemo(() => {
    const assignments = project.teamMembers || [];
    return assignments.map(assignment => {
        // Handle legacy string array if it exists (though types were updated)
        const email = typeof assignment === 'string' ? assignment : assignment.userEmail;
        const days = typeof assignment === 'string' ? undefined : assignment.assignedDays;
        
        const user = allUsers.find(u => u.email === email);
        return {
            ...(user || { email, role: 'worker', addedAt: new Date().toISOString() } as AppUser),
            assignedDays: days
        };
    });
  }, [project.teamMembers, allUsers]);

  const availableUsers = useMemo(() => {
    const currentEmails = (project.teamMembers || []).map(a => typeof a === 'string' ? a : a.userEmail);
    return allUsers.filter(u => !currentEmails.includes(u.email));
  }, [allUsers, project.teamMembers]);

  // Calculs financiers de l'équipe
  const teamFinances = useMemo(() => {
      const totalEstimated = currentTeam.reduce((sum, user) => {
          const days = user.assignedDays ?? (project.duration || 0);
          return sum + ((user.dailyRate || 0) * days);
      }, 0);
      
      const dailyRate = currentTeam.reduce((sum, user) => sum + (user.dailyRate || 0), 0);
      
      return { dailyRate, totalEstimated };
  }, [currentTeam, project.duration]);

  const handleAddMember = () => {
    if (!selectedUserEmail) return;
    const currentAssignments = project.teamMembers || [];
    
    const newAssignment: TeamAssignment = {
        userEmail: selectedUserEmail,
        assignedDays: assignedDays ? Number(assignedDays) : undefined
    };

    onTeamUpdate([...currentAssignments, newAssignment]);
    setSelectedUserEmail('');
    setAssignedDays('');
  };

  const handleRemoveMember = (email: string) => {
    const currentAssignments = project.teamMembers || [];
    onTeamUpdate(currentAssignments.filter(a => (typeof a === 'string' ? a : a.userEmail) !== email));
  };

  const handleUpdateMemberDays = (email: string, days: number | undefined) => {
    const currentAssignments = project.teamMembers || [];
    onTeamUpdate(currentAssignments.map(a => {
        const aEmail = typeof a === 'string' ? a : a.userEmail;
        if (aEmail === email) {
            return { userEmail: email, assignedDays: days };
        }
        return a;
    }));
  };

  const handleRecalculate = () => {
      setIsRecalculating(true);
      // On simule un court délai pour confirmer l'action à l'utilisateur
      setTimeout(() => {
          setIsRecalculating(false);
      }, 600);
  };

  return (
    <Card className="p-4 lg:p-8">
      <div className="flex justify-between items-start mb-6">
        <h3 className="text-xl font-black text-slate-800 flex items-center gap-2">
            <HardHat className="w-6 h-6 text-[#FF6B35]" />
            Équipe Affectée
        </h3>
        <span className="bg-slate-100 text-slate-500 px-3 py-1 rounded-full text-xs font-bold">
            {currentTeam.length} membre{currentTeam.length > 1 ? 's' : ''}
        </span>
      </div>

      {/* Liste des membres */}
      <div className="space-y-3 mb-6">
        {currentTeam.map((user) => (
            <div key={user.email} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100 group">
                <div className="flex items-center gap-3 flex-1">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white shadow-sm shrink-0 ${user.role === 'admin' ? 'bg-slate-800' : user.role === 'vendeur' ? 'bg-indigo-600' : user.role === 'team_leader' ? 'bg-[#FF6B35]' : 'bg-blue-600'}`}>
                        {user.email.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-slate-800 truncate">{user.name || user.email}</p>
                        <div className="flex items-center gap-3">
                            <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                 {user.role === 'admin' ? <Shield className="w-3 h-3" /> : user.role === 'vendeur' ? <BadgePercent className="w-3 h-3" /> : user.role === 'team_leader' ? <UserCheck className="w-3 h-3" /> : <HardHat className="w-3 h-3" />}
                                 {user.role === 'admin' ? 'Admin' : user.role === 'vendeur' ? 'Vendeur' : user.role === 'team_leader' ? 'Chef d\'équipe' : 'Ouvrier'}
                            </div>
                            {role === 'admin' && user.dailyRate ? (
                                <div className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">
                                    {user.dailyRate} $/j
                                </div>
                            ) : null}
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-4">
                    <div className="flex flex-col items-end">
                        <div className="flex items-center gap-2">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            {role === 'admin' ? (
                                <input 
                                    type="number"
                                    value={user.assignedDays ?? ''}
                                    placeholder={project.duration?.toString() || '0'}
                                    onChange={(e) => handleUpdateMemberDays(user.email, e.target.value ? Number(e.target.value) : undefined)}
                                    className="w-12 bg-white border border-slate-200 rounded px-1 text-[10px] font-bold text-slate-700 outline-none focus:border-[#FF6B35]"
                                />
                            ) : (
                                <span className="text-[10px] font-bold text-slate-700">
                                    {user.assignedDays ?? project.duration ?? 0} j
                                </span>
                            )}
                        </div>
                        <p className="text-[9px] font-bold text-slate-400 uppercase">Affectation</p>
                    </div>

                    {role === 'admin' && (
                        <button 
                            onClick={() => handleRemoveMember(user.email)}
                            className="p-2 text-slate-300 hover:text-red-500 hover:bg-white rounded-lg transition-all opacity-0 group-hover:opacity-100"
                            title="Retirer du projet"
                        >
                            <Trash2 className="w-4 h-4" />
                        </button>
                    )}
                </div>
            </div>
        ))}
        {currentTeam.length === 0 && (
            <div className="text-center py-6 border-2 border-dashed border-slate-100 rounded-xl">
                <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-400 italic">Aucune équipe affectée.</p>
            </div>
        )}
      </div>

      {/* SYNTHÈSE FINANCIÈRE MO (Admin Only) */}
      {role === 'admin' && currentTeam.length > 0 && (
          <div className="mb-8 p-4 bg-orange-50/50 border border-orange-100 rounded-2xl">
              <div className="flex justify-between items-center mb-3">
                  <div className="flex items-center gap-2">
                      <Calculator className="w-4 h-4 text-[#FF6B35]" />
                      <span className="text-[10px] font-black text-orange-600 uppercase tracking-widest">Coût Estimé MO</span>
                  </div>
                  <button 
                    onClick={handleRecalculate}
                    className="flex items-center gap-1.5 text-[10px] font-bold text-orange-500 hover:text-[#FF6B35] transition-colors"
                  >
                      <RefreshCw className={`w-3 h-3 ${isRecalculating ? 'animate-spin' : ''}`} />
                      Recalculer
                  </button>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                  <div>
                      <p className="text-[9px] font-bold text-slate-400 uppercase mb-0.5">Taux équipe / jour</p>
                      <p className="text-lg font-black text-slate-800">{teamFinances.dailyRate.toLocaleString()} $</p>
                  </div>
                  <div className="text-right">
                      <p className="text-[9px] font-bold text-slate-400 uppercase mb-0.5">Total MO Projet</p>
                      <p className="text-xl font-black text-[#FF6B35]">{teamFinances.totalEstimated.toLocaleString()} $</p>
                  </div>
              </div>
              
              <div className="mt-3 pt-3 border-t border-orange-100 flex items-center gap-2 text-[9px] text-orange-400 italic">
                  <Banknote className="w-3 h-3" />
                  Calculé selon les jours d'affectation individuels
              </div>
          </div>
      )}

      {/* Ajout Membre (Admin Only) */}
      {role === 'admin' && (
        <div className="pt-6 border-t border-slate-100">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pl-1 mb-2 block flex items-center gap-2">
                        <UserPlus className="w-3 h-3" /> Membre à ajouter
                    </label>
                    <div className="relative">
                        <select 
                            value={selectedUserEmail}
                            onChange={(e) => setSelectedUserEmail(e.target.value)}
                            className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:border-[#FF6B35] appearance-none"
                        >
                            <option value="">Sélectionner une personne...</option>
                            {availableUsers.map(u => (
                                <option key={u.email} value={u.email}>{u.name ? `${u.name} (${u.email})` : u.email} - {u.role === 'admin' ? 'Admin' : u.role === 'vendeur' ? 'Vendeur' : u.role === 'team_leader' ? 'Chef' : 'Ouvrier'}</option>
                            ))}
                        </select>
                        <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                            <Plus className="w-4 h-4 rotate-45" />
                        </div>
                    </div>
                </div>
                <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pl-1 mb-2 block flex items-center gap-2">
                        <Calendar className="w-3 h-3" /> Durée d'affectation (jours)
                    </label>
                    <input 
                        type="number"
                        value={assignedDays}
                        onChange={(e) => setAssignedDays(e.target.value)}
                        placeholder={project.duration?.toString() || "Par défaut"}
                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:border-[#FF6B35]"
                    />
                </div>
            </div>
            <Button onClick={handleAddMember} disabled={!selectedUserEmail} className="w-full py-3 flex items-center justify-center gap-2">
                <UserPlus className="w-5 h-5" />
                Affecter au projet
            </Button>
            {availableUsers.length === 0 && currentTeam.length > 0 && (
                <p className="text-[10px] text-slate-400 mt-2 italic px-1">Toutes les personnes disponibles sont déjà affectées.</p>
            )}
        </div>
      )}
    </Card>
  );
};

export default TeamModule;