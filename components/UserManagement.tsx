import React, { useState, useMemo } from 'react';
import { AppUser, UserRole, Address } from '../types';
import { Card, Button, Input, AddressInputForm, formatAddress } from './UI';
import { Users, Shield, UserCheck, Plus, Trash2, Edit3, Phone, MapPin, Mail, X, DollarSign, HardHat, Info, BadgePercent, UserPlus, Filter, ChevronRight, ChevronUp } from 'lucide-react';

interface UserManagementProps {
  users: AppUser[];
  onUsersChange: (users: AppUser[]) => void;
  currentUserEmail: string | null;
}

const UserManagement: React.FC<UserManagementProps> = ({ users, onUsersChange, currentUserEmail }) => {
  // État pour la visibilité du formulaire d'ajout
  const [isAddFormVisible, setIsAddFormVisible] = useState(false);
  
  // État pour le formulaire d'ajout
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserAddress, setNewUserAddress] = useState<Address>({ streetNumber: '', streetName: '', unit: '', city: '', province: 'QC', postalCode: '' });
  const [newUserDailyRate, setNewUserDailyRate] = useState<number>(0);
  const [newUserRole, setNewUserRole] = useState<UserRole>('team_leader');

  // État pour l'édition et le filtrage
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [filterRole, setFilterRole] = useState<'all' | UserRole>('all');

  // Helper pour formater le téléphone Canadien (XXX) XXX-XXXX
  const formatPhone = (value: string) => {
    const cleaned = ('' + value).replace(/\D/g, '');
    const match = cleaned.match(/^(\d{3})(\d{3})(\d{4})$/);
    if (match) {
      return '(' + match[1] + ') ' + match[2] + '-' + match[3];
    }
    return value;
  };

  const addUser = () => {
    if (!newUserEmail || users.some(u => u.email === newUserEmail)) {
        if (users.some(u => u.email === newUserEmail)) alert("Cet email est déjà utilisé.");
        return;
    }
    
    const newUser: AppUser = {
      email: newUserEmail,
      name: newUserName,
      phone: formatPhone(newUserPhone),
      address: newUserAddress,
      dailyRate: newUserDailyRate,
      role: newUserRole,
      addedAt: new Date().toISOString()
    };
    onUsersChange([...users, newUser]);
    
    // Reset form
    setNewUserEmail('');
    setNewUserName('');
    setNewUserPhone('');
    setNewUserAddress({ streetNumber: '', streetName: '', unit: '', city: '', province: 'QC', postalCode: '' });
    setNewUserDailyRate(0);
    setNewUserRole('team_leader');
    setIsAddFormVisible(false); // Optionnel: masquer après ajout
  };

  const removeUser = (email: string) => {
    if (email === currentUserEmail) {
      alert("Vous ne pouvez pas supprimer votre propre compte.");
      return;
    }
    if (confirm("Êtes-vous sûr de vouloir supprimer ce membre du personnel ?")) {
        onUsersChange(users.filter(u => u.email !== email));
    }
  };

  const saveEditedUser = () => {
      if (!editingUser) return;
      onUsersChange(users.map(u => u.email === editingUser.email ? editingUser : u));
      setEditingUser(null);
  };

  const setEditingUserWrapper = (user: AppUser) => {
      let safeAddr: Address;
      if (typeof user.address === 'string') {
          safeAddr = { streetName: user.address, streetNumber: '', city: '', province: 'QC', postalCode: '' };
      } else {
          safeAddr = user.address || { streetNumber: '', streetName: '', unit: '', city: '', province: 'QC', postalCode: '' };
      }
      setEditingUser({ ...user, address: safeAddr });
  };

  // Logique de groupage et filtrage
  const groupedUsers = useMemo(() => {
    const roles: UserRole[] = ['admin', 'vendeur', 'team_leader', 'worker'];
    const groups: Record<UserRole, AppUser[]> = {
        admin: [],
        vendeur: [],
        team_leader: [],
        worker: []
    };

    users.forEach(u => groups[u.role].push(u));
    
    if (filterRole !== 'all') {
        return { [filterRole]: groups[filterRole] } as Partial<Record<UserRole, AppUser[]>>;
    }
    return groups;
  }, [users, filterRole]);

  const getRoleLabel = (role: UserRole) => {
      switch(role) {
          case 'admin': return 'Administrateurs';
          case 'vendeur': return 'Vendeurs';
          case 'team_leader': return 'Chefs d\'équipe';
          case 'worker': return 'Ouvriers / Opérateurs';
          default: return role;
      }
  };

  const getRoleIcon = (role: UserRole) => {
      switch(role) {
          case 'admin': return <Shield className="w-4 h-4" />;
          case 'vendeur': return <BadgePercent className="w-4 h-4" />;
          case 'team_leader': return <UserCheck className="w-4 h-4" />;
          case 'worker': return <HardHat className="w-4 h-4" />;
      }
  };

  return (
    <div className="space-y-8 animate-in fade-in">
       <div className="flex flex-col md:flex-row justify-between items-end gap-6 border-b border-slate-100 pb-8">
         <div className="flex items-start gap-4">
            <div className="p-3 bg-slate-900 rounded-xl text-white">
               <Users className="w-8 h-8" />
            </div>
            <div>
               <h1 className="text-3xl font-black text-slate-900 tracking-tight">Gestion du personnel</h1>
               <p className="text-slate-500 text-sm font-medium mt-1">Gérez votre équipe, leurs rôles et leurs affectations sur les chantiers.</p>
            </div>
         </div>

         {/* Bouton pour afficher/cacher le formulaire */}
         <Button 
            onClick={() => setIsAddFormVisible(!isAddFormVisible)} 
            variant={isAddFormVisible ? 'secondary' : 'primary'}
            className="h-12 px-6 shadow-lg whitespace-nowrap"
         >
            {isAddFormVisible ? (
                <>
                    <ChevronUp className="w-5 h-5" />
                    <span>Masquer le formulaire</span>
                </>
            ) : (
                <>
                    <UserPlus className="w-5 h-5" />
                    <span>Nouveau Membre</span>
                </>
            )}
         </Button>
      </div>

      <div className="flex flex-col gap-8">
          {/* Bloc Nouveau Membre - Affichage conditionnel avec animation */}
          {isAddFormVisible && (
              <div className="w-full animate-in slide-in-from-top-4 duration-300">
                  <Card className="p-6 md:p-8 border-orange-100 ring-4 ring-orange-50/50">
                      <div className="flex justify-between items-center mb-6">
                          <h3 className="text-sm font-black text-slate-800 uppercase flex items-center gap-2">
                              <Plus className="w-4 h-4 text-[#FF6B35]" /> Nouveau Membre
                          </h3>
                          <button onClick={() => setIsAddFormVisible(false)} className="p-1.5 hover:bg-slate-100 rounded-full text-slate-400"><X className="w-4 h-4" /></button>
                      </div>
                      
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                          {/* Colonne de Gauche : Infos et Rôle */}
                          <div className="space-y-5">
                              <Input 
                                label="Courriel Google (Identifiant)" 
                                placeholder="utilisateur@gmail.com" 
                                value={newUserEmail} 
                                onChange={(e) => setNewUserEmail(e.target.value)} 
                              />
                              <Input 
                                label="Nom & Prénom" 
                                placeholder="Jean Tremblay" 
                                value={newUserName} 
                                onChange={(e) => setNewUserName(e.target.value)} 
                              />
                              <div className="grid grid-cols-2 gap-4">
                                  <Input 
                                    label="Téléphone" 
                                    placeholder="(514) ..." 
                                    value={newUserPhone} 
                                    onChange={(e) => setNewUserPhone(e.target.value)}
                                    onBlur={(e) => setNewUserPhone(formatPhone(e.target.value))} 
                                  />
                                  <Input 
                                    label="Taux Journalier ($)" 
                                    type="number"
                                    placeholder="0" 
                                    value={newUserDailyRate || ''} 
                                    onChange={(e) => setNewUserDailyRate(Number(e.target.value))} 
                                  />
                              </div>

                              <div className="space-y-3 pt-2">
                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1 block">Rôle au sein de l'entreprise</label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <button 
                                            onClick={() => setNewUserRole('admin')}
                                            className={`py-2.5 px-4 text-xs font-bold rounded-xl transition-all border flex items-center justify-between ${newUserRole === 'admin' ? 'bg-slate-900 text-white border-slate-900 shadow-sm' : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'}`}
                                        >
                                            <span>ADMINISTRATEUR</span>
                                            {getRoleIcon('admin')}
                                        </button>
                                        <button 
                                            onClick={() => setNewUserRole('vendeur')}
                                            className={`py-2.5 px-4 text-xs font-bold rounded-xl transition-all border flex items-center justify-between ${newUserRole === 'vendeur' ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'}`}
                                        >
                                            <span>VENDEUR</span>
                                            {getRoleIcon('vendeur')}
                                        </button>
                                        <button 
                                            onClick={() => setNewUserRole('team_leader')}
                                            className={`py-2.5 px-4 text-xs font-bold rounded-xl transition-all border flex items-center justify-between ${newUserRole === 'team_leader' ? 'bg-[#FF6B35] text-white border-[#FF6B35] shadow-sm' : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'}`}
                                        >
                                            <span>CHEF D'ÉQUIPE</span>
                                            {getRoleIcon('team_leader')}
                                        </button>
                                        <button 
                                            onClick={() => setNewUserRole('worker')}
                                            className={`py-2.5 px-4 text-xs font-bold rounded-xl transition-all border flex items-center justify-between ${newUserRole === 'worker' ? 'bg-blue-600 text-white border-blue-600 shadow-sm' : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'}`}
                                        >
                                            <span>OUVRIER / OPÉRATEUR</span>
                                            {getRoleIcon('worker')}
                                        </button>
                                </div>
                              </div>
                          </div>

                          {/* Colonne de Droite : Adresse et Actions */}
                          <div className="space-y-5">
                              <AddressInputForm label="Adresse Personnelle" value={newUserAddress} onChange={setNewUserAddress} vertical />
                              
                              <div className="p-4 bg-blue-50 rounded-xl border border-blue-100 flex gap-2">
                                 <Info className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
                                 <p className="text-xs text-blue-700 leading-tight">
                                    {newUserRole === 'admin' ? "Accès complet : Gestion financière, Personnel, Catalogue." : 
                                     newUserRole === 'vendeur' ? "Accès commercial : Prospection, Soumissions, Documents techniques." :
                                     newUserRole === 'team_leader' ? "Accès opérationnel : Gestion des tâches, Photos, Planning." : 
                                     "Aucun accès à l'application. Ce rôle permet uniquement l'affectation et le calcul des coûts de main-d'œuvre sur les chantiers."}
                                 </p>
                              </div>
                              
                              <div className="pt-4">
                                <Button onClick={addUser} className="w-full h-14 text-base shadow-orange-500/20 uppercase tracking-widest font-black" disabled={!newUserEmail}>
                                    <UserPlus className="w-5 h-5" /> Créer la fiche
                                </Button>
                              </div>
                          </div>
                      </div>
                  </Card>
              </div>
          )}

          {/* Bloc Effectif Actuel - Pleine largeur, avec groupage et filtrage */}
          <div className="w-full">
              <Card className="p-0 overflow-hidden border-slate-200 shadow-sm">
                  <div className="p-6 bg-white border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                          <span className="text-sm font-black text-slate-800 uppercase tracking-wider">Effectif actuel ({users.length})</span>
                      </div>
                      
                      {/* Sélecteur de rôle (Filtre) */}
                      <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 overflow-x-auto no-scrollbar">
                          <button 
                            onClick={() => setFilterRole('all')}
                            className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all whitespace-nowrap ${filterRole === 'all' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-500 hover:text-slate-800'}`}
                          >
                            Tous
                          </button>
                          <button 
                            onClick={() => setFilterRole('admin')}
                            className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all whitespace-nowrap flex items-center gap-1.5 ${filterRole === 'admin' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-500 hover:text-slate-800'}`}
                          >
                            <Shield className="w-3 h-3" /> Admins
                          </button>
                          <button 
                            onClick={() => setFilterRole('vendeur')}
                            className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all whitespace-nowrap flex items-center gap-1.5 ${filterRole === 'vendeur' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-800'}`}
                          >
                            <BadgePercent className="w-3 h-3" /> Vendeurs
                          </button>
                          <button 
                            onClick={() => setFilterRole('team_leader')}
                            className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all whitespace-nowrap flex items-center gap-1.5 ${filterRole === 'team_leader' ? 'bg-[#FF6B35] text-white shadow-md' : 'text-slate-500 hover:text-slate-800'}`}
                          >
                            <UserCheck className="w-3 h-3" /> Chefs
                          </button>
                          <button 
                            onClick={() => setFilterRole('worker')}
                            className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all whitespace-nowrap flex items-center gap-1.5 ${filterRole === 'worker' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-800'}`}
                          >
                            <HardHat className="w-3 h-3" /> Ouvriers
                          </button>
                      </div>
                  </div>

                  <div className="bg-slate-50/30">
                      {Object.entries(groupedUsers).map(([role, members]) => (
                          members && members.length > 0 && (
                            <div key={role} className="animate-in fade-in slide-in-from-top-1 duration-300">
                                {/* Header du groupe */}
                                <div className="px-8 py-3 bg-slate-100/50 border-y border-slate-100 flex items-center gap-3">
                                    <div className={`p-1.5 rounded-lg ${role === 'admin' ? 'bg-slate-900 text-white' : role === 'vendeur' ? 'bg-indigo-100 text-indigo-600' : role === 'team_leader' ? 'bg-orange-100 text-[#FF6B35]' : 'bg-blue-100 text-blue-600'}`}>
                                        {getRoleIcon(role as UserRole)}
                                    </div>
                                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">{getRoleLabel(role as UserRole)} ({members.length})</span>
                                </div>
                                
                                <div className="divide-y divide-slate-100 bg-white">
                                    {members.map(user => (
                                        <div key={user.email} className="p-6 md:px-8 flex flex-col md:flex-row md:items-center justify-between group hover:bg-slate-50 transition-colors gap-4">
                                            <div className="flex items-start gap-4 flex-1">
                                                <div className={`mt-1 p-3 rounded-full shrink-0 flex items-center justify-center font-black text-white ${user.role === 'admin' ? 'bg-slate-900' : user.role === 'vendeur' ? 'bg-indigo-600' : user.role === 'team_leader' ? 'bg-orange-500' : 'bg-blue-600'}`}>
                                                    {user.name ? user.name.charAt(0).toUpperCase() : <Users className="w-5 h-5" />}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <h4 className="font-bold text-slate-800 text-base truncate max-w-md">{user.name || 'Sans Nom'}</h4>
                                                        {user.email === currentUserEmail && (
                                                            <span className="bg-emerald-100 text-emerald-700 text-[9px] font-bold px-2 py-0.5 rounded-full uppercase">C'est vous</span>
                                                        )}
                                                    </div>
                                                    
                                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-1 text-xs text-slate-500">
                                                        <div className="flex items-center gap-2">
                                                            <Mail className="w-3 h-3 shrink-0 text-slate-400" /> <span className="truncate">{user.email}</span>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <Phone className="w-3 h-3 shrink-0 text-slate-400" /> {user.phone || 'N/A'}
                                                        </div>
                                                        {user.dailyRate ? (
                                                            <div className="flex items-center gap-2 text-emerald-600 font-bold">
                                                                <DollarSign className="w-3 h-3 shrink-0" /> {user.dailyRate.toLocaleString()} $/jour
                                                            </div>
                                                        ) : (
                                                            <div className="flex items-center gap-2 text-slate-300 italic">
                                                                <DollarSign className="w-3 h-3 shrink-0" /> Taux non défini
                                                            </div>
                                                        )}
                                                        <div className="flex items-center gap-2 md:col-span-3">
                                                            <MapPin className="w-3 h-3 shrink-0 text-slate-400" /> 
                                                            <span className="truncate">{formatAddress(user.address) || 'Aucune adresse enregistrée'}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            
                                            <div className="flex items-center gap-2 md:opacity-0 group-hover:opacity-100 transition-opacity self-end md:self-center">
                                                <button 
                                                    onClick={() => setEditingUserWrapper(user)}
                                                    className="p-2.5 bg-white border border-slate-200 rounded-xl text-slate-400 hover:text-blue-600 hover:border-blue-200 transition-all shadow-sm hover:shadow-md"
                                                    title="Modifier"
                                                >
                                                    <Edit3 className="w-4 h-4" />
                                                </button>
                                                {user.email !== currentUserEmail && (
                                                    <button 
                                                        onClick={() => removeUser(user.email)}
                                                        className="p-2.5 bg-white border border-slate-200 rounded-xl text-slate-400 hover:text-red-600 hover:border-red-200 transition-all shadow-sm hover:shadow-md"
                                                        title="Supprimer"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                          )
                      ))}
                      {users.length === 0 && (
                          <div className="p-20 text-center flex flex-col items-center gap-4">
                              <div className="p-4 bg-slate-50 rounded-full">
                                  <Users className="w-12 h-12 text-slate-200" />
                              </div>
                              <p className="text-slate-400 italic font-medium">Aucun membre enregistré dans le personnel.</p>
                          </div>
                      )}
                      {filterRole !== 'all' && users.length > 0 && (!groupedUsers[filterRole] || groupedUsers[filterRole]?.length === 0) && (
                          <div className="p-20 text-center flex flex-col items-center gap-4 bg-white">
                              <div className="p-4 bg-slate-50 rounded-full">
                                  <Filter className="w-12 h-12 text-slate-200" />
                              </div>
                              <p className="text-slate-400 font-medium">Aucun membre ne possède le rôle "{getRoleLabel(filterRole)}".</p>
                              <Button variant="secondary" onClick={() => setFilterRole('all')} className="text-xs">Voir tous les membres</Button>
                          </div>
                      )}
                  </div>
              </Card>
          </div>
      </div>

      {/* Modal Edition */}
      {editingUser && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
           <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setEditingUser(null)}></div>
           <Card className="relative w-full max-w-lg bg-white shadow-2xl p-0 overflow-hidden animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
                <div className="bg-slate-900 p-6 flex justify-between items-center text-white">
                    <div className="flex items-center gap-3">
                        <Edit3 className="w-6 h-6 text-[#FF6B35]" />
                        <h3 className="text-lg font-black uppercase tracking-tight font-logo">Modifier la fiche</h3>
                    </div>
                    <button onClick={() => setEditingUser(null)} className="p-2 hover:bg-white/10 rounded-full transition-colors"><X className="w-5 h-5" /></button>
                </div>
                
                <div className="p-8 space-y-5 overflow-y-auto">
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Identifiant Unique</label>
                        <div className="font-bold text-slate-700 flex items-center gap-2 text-sm">
                            <Mail className="w-4 h-4 text-slate-400" />
                            {editingUser.email}
                        </div>
                    </div>

                    <Input 
                        label="Nom & Prénom" 
                        value={editingUser.name || ''} 
                        onChange={(e) => setEditingUser({...editingUser, name: e.target.value})} 
                    />
                    <div className="grid grid-cols-2 gap-4">
                        <Input 
                            label="Téléphone" 
                            value={editingUser.phone || ''} 
                            onChange={(e) => setEditingUser({...editingUser, phone: e.target.value})}
                            onBlur={(e) => setEditingUser({...editingUser, phone: formatPhone(e.target.value)})} 
                        />
                        <Input 
                            label="Taux Journalier ($)" 
                            type="number"
                            value={editingUser.dailyRate || ''} 
                            onChange={(e) => setEditingUser({...editingUser, dailyRate: Number(e.target.value)})} 
                        />
                    </div>
                    
                    <AddressInputForm label="Adresse" value={editingUser.address as Address} onChange={(val) => setEditingUser({...editingUser, address: val})} vertical />

                    <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1 mb-2 block">Modifier le Rôle</label>
                        <div className="grid grid-cols-1 gap-2">
                            {(['admin', 'vendeur', 'team_leader', 'worker'] as UserRole[]).map(role => (
                                <button
                                    key={role}
                                    disabled={editingUser.email === currentUserEmail && editingUser.role === 'admin' && role !== 'admin'}
                                    onClick={() => setEditingUser({...editingUser, role})}
                                    className={`px-4 py-3 rounded-xl border text-sm font-bold flex items-center justify-between transition-all ${
                                        editingUser.role === role 
                                            ? (role === 'admin' ? 'bg-slate-900 border-slate-900 text-white shadow-lg' : 
                                               role === 'vendeur' ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg' :
                                               role === 'team_leader' ? 'bg-[#FF6B35] border-[#FF6B35] text-white shadow-lg' :
                                               'bg-blue-600 border-blue-600 text-white shadow-lg')
                                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                    } ${(editingUser.email === currentUserEmail && editingUser.role === 'admin' && role !== 'admin') ? 'opacity-50 cursor-not-allowed' : ''}`}
                                >
                                    <div className="flex items-center gap-3">
                                        {getRoleIcon(role)}
                                        <span>{getRoleLabel(role).replace('s', '').replace('x', '')}</span>
                                    </div>
                                    {editingUser.role === role && <ChevronRight className="w-4 h-4" />}
                                </button>
                            ))}
                        </div>
                        {editingUser.email === currentUserEmail && editingUser.role === 'admin' && (
                             <p className="text-[9px] text-slate-400 mt-2 italic px-1 text-center">Auto-rétrogradation impossible pour l'administrateur principal.</p>
                        )}
                    </div>
                </div>

                <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
                    <Button variant="secondary" onClick={() => setEditingUser(null)} className="font-bold">Annuler</Button>
                    <Button onClick={saveEditedUser} className="font-black uppercase tracking-widest px-8 shadow-orange-500/20">Enregistrer</Button>
                </div>
           </Card>
        </div>
      )}
    </div>
  );
};

export default UserManagement;