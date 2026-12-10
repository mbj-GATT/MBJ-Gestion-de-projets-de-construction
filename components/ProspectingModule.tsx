
import React, { useMemo, useState } from 'react';
import { ProspectAppointment, Address, CrmContact, UserRole } from '../types';
import { Card, Button, Input, DatePicker, AddressInputForm, formatAddress } from './UI';
import { UserPlus, Calendar, MapPin, Phone, Mail, FileText, CheckCircle2, XCircle, ArrowRight, Clock, Plus, Search, Edit3, Trash2, Navigation, MessageSquare, User, LayoutGrid, List } from 'lucide-react';

interface ProspectingModuleProps {
  appointments: ProspectAppointment[];
  onAppointmentsChange: (appointments: ProspectAppointment[]) => void;
  onConvertToProject: (appointment: ProspectAppointment) => void;
  crmContacts?: CrmContact[];
  currentUserEmail?: string;
  currentUserName?: string;
  role?: UserRole;
}

const normalizeText = (value?: string): string =>
  (value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const normalizeEmail = (value?: string): string => (value || '').trim().toLowerCase();

const getLocalTodayStr = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const toAddressObject = (addr?: Address | string): Address => {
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

const ProspectingModule: React.FC<ProspectingModuleProps> = ({ appointments, onAppointmentsChange, onConvertToProject, crmContacts = [], currentUserEmail, currentUserName, role = 'worker' }) => {
  const canCreateProjectOrQuote = role === 'admin' || role === 'vendeur';
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [appointmentToDelete, setAppointmentToDelete] = useState<ProspectAppointment | null>(null);
  const [filter, setFilter] = useState<'upcoming' | 'followups' | 'past' | 'all'>('upcoming');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  
  const [formData, setFormData] = useState<Partial<ProspectAppointment>>({
    clientName: '',
    clientPhone: '',
    clientEmail: '',
    address: { streetNumber: '', streetName: '', unit: '', city: '', province: 'QC', postalCode: '' } as Address,
    date: new Date().toISOString().split('T')[0],
    time: '09:00',
    notes: '',
    status: 'planned'
  });

  const handleSubmit = () => {
    if (!formData.clientName || !formData.date) return;

    const existingApt = editingId ? appointments.find(a => a.id === editingId) : undefined;
    const newAppointment: ProspectAppointment = {
      id: editingId || `RDV-${Date.now()}`,
      clientName: formData.clientName!,
      clientPhone: formData.clientPhone,
      clientEmail: formData.clientEmail,
      address: formData.address || '',
      date: formData.date!,
      time: formData.time || '09:00',
      notes: formData.notes,
      status: (formData.status as any) || 'planned',
      createdByEmail: existingApt?.createdByEmail || currentUserEmail || undefined,
      createdByName: existingApt?.createdByName || currentUserName || undefined,
      createdAt: existingApt?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (editingId) {
      onAppointmentsChange(appointments.map(a => a.id === editingId ? newAppointment : a));
    } else {
      onAppointmentsChange([...appointments, newAppointment]);
    }

    resetForm();
  };

  const handleEdit = (apt: ProspectAppointment) => {
    let safeAddress: Address;
    if (typeof apt.address === 'string') {
        safeAddress = { streetName: apt.address, streetNumber: '', city: '', province: 'QC', postalCode: '' };
    } else {
        safeAddress = apt.address || { streetNumber: '', streetName: '', unit: '', city: '', province: 'QC', postalCode: '' };
    }

    setFormData({ ...apt, address: safeAddress });
    setEditingId(apt.id);
    setShowForm(true);
  };

  const handleDelete = (apt: ProspectAppointment) => {
    setAppointmentToDelete(apt);
  };

  const confirmDelete = () => {
    if (!appointmentToDelete) return;
    onAppointmentsChange(appointments.filter(a => a.id !== appointmentToDelete.id));
    if (editingId === appointmentToDelete.id) {
      resetForm();
    }
    setAppointmentToDelete(null);
  };

  const handleStatusChange = (id: string, newStatus: ProspectAppointment['status']) => {
    onAppointmentsChange(appointments.map(a => a.id === id ? { ...a, status: newStatus, updatedAt: new Date().toISOString() } : a));
  };

  const resetForm = () => {
    setFormData({
      clientName: '',
      clientPhone: '',
      clientEmail: '',
      address: { streetNumber: '', streetName: '', unit: '', city: '', province: 'QC', postalCode: '' } as Address,
      date: new Date().toISOString().split('T')[0],
      time: '09:00',
      notes: '',
      status: 'planned'
    });
    setEditingId(null);
    setShowForm(false);
  };

  const openMap = (address: Address | string) => {
    const str = formatAddress(address);
    if (!str) return;
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(str)}`, '_blank');
  };

  const followUpContacts = useMemo(() => {
    return crmContacts
      .filter(c => Boolean(c.nextFollowUpDate && c.nextFollowUpDate.trim() !== ''))
      .sort((a, b) => {
        const keyA = `${a.nextFollowUpDate || ''}T${a.nextFollowUpTime || '00:00'}`;
        const keyB = `${b.nextFollowUpDate || ''}T${b.nextFollowUpTime || '00:00'}`;
        return keyA.localeCompare(keyB);
      });
  }, [crmContacts]);

  const findMatchingContact = (apt: ProspectAppointment): CrmContact | undefined => {
    const aEmail = normalizeEmail(apt.clientEmail);
    const aName = normalizeText(apt.clientName);
    return crmContacts.find(c => {
      const cEmail = normalizeEmail(c.email);
      const cName = normalizeText(c.name);
      const emailMatch = aEmail !== '' && cEmail !== '' && aEmail === cEmail;
      const nameMatch = aName !== '' && cName !== '' && aName === cName;
      return emailMatch || nameMatch;
    });
  };

  const handleScheduleFromFollowUp = (contact: CrmContact) => {
    const latestComm = [...(contact.communications || [])].sort((a, b) => {
      const dateDiff = (b.date || '').localeCompare(a.date || '');
      if (dateDiff !== 0) return dateDiff;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    })[0];
    setEditingId(null);
    setFormData({
      clientName: contact.name,
      clientPhone: contact.phone || '',
      clientEmail: contact.email || '',
      address: toAddressObject(contact.address),
      date: contact.nextFollowUpDate || getLocalTodayStr(),
      time: contact.nextFollowUpTime || '09:00',
      notes: latestComm?.callSummary || contact.notes || '',
      status: 'planned'
    });
    setShowForm(true);
  };

  // Logique de classification robuste basée sur la DATE DU RDV
  const filteredAppointments = appointments
    .filter(a => {
        // Extraction de la date pure (YYYY-MM-DD) pour éviter les décalages horaires ISO
        const datePart = a.date.includes('T') ? a.date.split('T')[0] : a.date;
        const [y, m, d] = datePart.split('-').map(Number);
        
        // Point de comparaison : Aujourd'hui à 00:00:00 (Heure locale)
        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        
        // Date du RDV à 00:00:00 (Heure locale)
        const aptDayStart = new Date(y, m - 1, d).getTime();

        if (filter === 'upcoming') {
            // À Venir : Date >= aujourd'hui ET statut non traité
            return aptDayStart >= todayStart && a.status === 'planned';
        }
        if (filter === 'past') {
            // Passés / Traités : Date passée OU statut déjà traité
            return aptDayStart < todayStart || a.status !== 'planned';
        }
        return true; // Tout l'historique
    })
    .sort((a, b) => {
        // Tri Chronologique : Date puis Heure
        const dateA = (a.date.includes('T') ? a.date.split('T')[0] : a.date) + 'T' + a.time;
        const dateB = (b.date.includes('T') ? b.date.split('T')[0] : b.date) + 'T' + b.time;
        
        if (filter === 'past') {
            // Pour le passé, les plus récents en premier
            return dateB.localeCompare(dateA);
        }
        // Pour le futur ou tout l'historique, ordre chronologique normal
        return dateA.localeCompare(dateB);
    });

  return (
    <div className="space-y-8 animate-in fade-in">
      <div className="flex flex-col md:flex-row justify-between items-end gap-6 border-b border-slate-100 pb-8">
         <div className="flex items-start gap-4">
            <div className="p-3 bg-orange-100 rounded-xl text-[#FF6B35]">
               <UserPlus className="w-8 h-8" />
            </div>
            <div>
               <h1 className="text-3xl font-black text-slate-900 tracking-tight">Rendez-vous</h1>
               <p className="text-slate-500 text-sm font-medium mt-1">Classification basée sur la date du rendez-vous.</p>
            </div>
         </div>
         
         <Button onClick={() => { resetForm(); setShowForm(true); }} className="h-12 px-6 text-base bg-[#FF6B35] hover:bg-[#e65a25] text-white shadow-lg shadow-orange-200">
            <Plus className="w-5 h-5" /> Nouveau RDV
         </Button>
      </div>

      {/* Onglets de filtrage et mode d'affichage */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            <button 
              type="button"
              onClick={() => setFilter('upcoming')}
              className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap border ${filter === 'upcoming' ? 'bg-slate-900 text-white border-slate-900 shadow-lg' : 'bg-white text-slate-400 hover:text-slate-600 border-slate-200'}`}
            >
              À Venir
            </button>
            <button 
              type="button"
              onClick={() => setFilter('followups')}
              className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap border flex items-center gap-2 ${filter === 'followups' ? 'bg-[#FF6B35] text-white border-[#FF6B35] shadow-lg' : 'bg-white text-slate-500 hover:text-slate-700 border-slate-200'}`}
            >
              <Phone className="w-3.5 h-3.5" />
              <span>À contacter ({followUpContacts.length})</span>
            </button>
            <button 
              type="button"
              onClick={() => setFilter('past')}
              className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap border ${filter === 'past' ? 'bg-slate-900 text-white border-slate-900 shadow-lg' : 'bg-white text-slate-400 hover:text-slate-600 border-slate-200'}`}
            >
              Passés / Traités
            </button>
            <button 
              type="button"
              onClick={() => setFilter('all')}
              className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap border ${filter === 'all' ? 'bg-slate-900 text-white border-slate-900 shadow-lg' : 'bg-white text-slate-400 hover:text-slate-600 border-slate-200'}`}
            >
              Tout l'historique
            </button>
        </div>

        <div className="flex bg-white rounded-xl p-1 border border-slate-200 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`p-2 rounded-lg transition-colors ${viewMode === 'list' ? 'bg-[#FF6B35] text-white' : 'text-slate-400 hover:text-slate-600'}`}
            title="Vue liste"
            aria-label="Vue liste"
          >
            <List className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`p-2 rounded-lg transition-colors ${viewMode === 'grid' ? 'bg-[#FF6B35] text-white' : 'text-slate-400 hover:text-slate-600'}`}
            title="Vue cartes"
            aria-label="Vue cartes"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
        </div>
      </div>

      {filter !== 'followups' && (
        filteredAppointments.length === 0 ? (
          (filter !== 'upcoming' || followUpContacts.length === 0) ? (
            <div className="py-20 flex flex-col items-center justify-center bg-white rounded-[32px] border-2 border-dashed border-slate-100 text-slate-300">
                <Calendar className="w-12 h-12 mb-4 opacity-10" />
                <p className="text-sm font-black uppercase tracking-widest mb-1">Aucun rendez-vous trouvé</p>
                <p className="text-xs font-medium text-slate-400">Pour cette catégorie basée sur la date prévue.</p>
            </div>
          ) : null
        ) : viewMode === 'list' ? (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden overflow-x-auto">
            <table className="w-full text-left min-w-[820px]">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Statut</th>
                  <th className="px-5 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Prospect / Client</th>
                  <th className="px-5 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Date & Heure</th>
                  <th className="px-5 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Coordonnées</th>
                  <th className="px-5 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Adresse</th>
                  <th className="px-5 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAppointments.map(apt => {
                  const matchedContact = findMatchingContact(apt);
                  const followUpDate = matchedContact?.nextFollowUpDate;
                  const followUpTime = matchedContact?.nextFollowUpTime;
                  const formattedAddr = formatAddress(apt.address);

                  return (
                    <tr key={apt.id} className={`hover:bg-slate-50/80 transition-colors ${apt.status === 'cancelled' ? 'opacity-60' : ''}`}>
                      <td className="px-5 py-3.5 align-middle whitespace-nowrap">
                        <span className={`px-2.5 py-1 rounded text-[10px] font-black uppercase tracking-wider ${
                          apt.status === 'planned' ? 'bg-blue-50 text-blue-600' :
                          apt.status === 'completed' ? 'bg-emerald-100 text-emerald-700' :
                          apt.status === 'converted' ? 'bg-orange-100 text-orange-700' :
                          'bg-slate-100 text-slate-500'
                        }`}>
                          {apt.status === 'planned' ? 'Planifié' :
                           apt.status === 'completed' ? 'Terminé' :
                           apt.status === 'converted' ? 'Converti en Projet' : 'Annulé'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 align-middle">
                        <div className="font-bold text-sm text-slate-900">{apt.clientName}</div>
                        {followUpDate && (
                          <div className="flex items-center gap-1 text-[11px] font-mono tabular-nums font-bold text-[#FF6B35] mt-0.5">
                            <Phone className="w-3 h-3 shrink-0" />
                            <span>
                              À contacter le : {followUpDate}
                              {followUpTime ? ` à ${followUpTime}` : ''}
                            </span>
                          </div>
                        )}
                        {apt.notes && (
                          <p className="text-xs text-slate-500 italic line-clamp-1 mt-0.5 max-w-[260px]">
                            "{apt.notes}"
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 align-middle whitespace-nowrap">
                        <div className="inline-flex items-center gap-2 text-xs font-mono tabular-nums font-bold text-slate-700 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100">
                          <Calendar className="w-3.5 h-3.5 text-[#FF6B35]" />
                          <span>{apt.date}</span>
                          {apt.time && (
                            <>
                              <span className="text-slate-300">|</span>
                              <Clock className="w-3.5 h-3.5 text-[#FF6B35]" />
                              <span>{apt.time}</span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 align-middle text-xs text-slate-600 space-y-1">
                        {apt.clientPhone ? (
                          <a href={`tel:${apt.clientPhone}`} className="font-mono tabular-nums font-bold hover:text-[#FF6B35] flex items-center gap-1.5">
                            <Phone className="w-3 h-3 text-[#FF6B35] shrink-0" /> {apt.clientPhone}
                          </a>
                        ) : (
                          <span className="text-slate-300 block">Sans téléphone</span>
                        )}
                        {apt.clientEmail && (
                          <a href={`mailto:${apt.clientEmail}`} className="font-medium hover:text-[#FF6B35] flex items-center gap-1.5 truncate max-w-[200px]">
                            <Mail className="w-3 h-3 text-slate-400 shrink-0" /> {apt.clientEmail}
                          </a>
                        )}
                      </td>
                      <td className="px-5 py-3.5 align-middle text-xs text-slate-500 max-w-[240px]">
                        {formattedAddr ? (
                          <div className="flex items-center gap-1.5">
                            <span className="line-clamp-2">{formattedAddr}</span>
                            <button type="button" onClick={() => openMap(apt.address)} className="text-[#FF6B35] hover:underline shrink-0" title="Ouvrir l'itinéraire">
                              <Navigation className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-300">Aucune adresse</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 align-middle text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {apt.status === 'planned' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleStatusChange(apt.id, 'completed')}
                                title="Marquer comme terminé"
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[11px] font-black uppercase transition-colors flex items-center gap-1"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Terminé
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStatusChange(apt.id, 'cancelled')}
                                title="Annuler le rendez-vous"
                                className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-500 hover:bg-red-50 hover:text-red-600 text-[11px] font-black uppercase transition-colors flex items-center gap-1"
                              >
                                <XCircle className="w-3.5 h-3.5" /> Annuler
                              </button>
                            </>
                          )}
                          {apt.status === 'completed' && (
                            <button
                              type="button"
                              onClick={() => onConvertToProject(apt)}
                              className="px-3 py-1.5 rounded-lg bg-[#FF6B35] text-white hover:bg-[#e65a25] text-[11px] font-black uppercase transition-colors flex items-center gap-1"
                            >
                              Créer Projet <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button type="button" onClick={() => handleEdit(apt)} title="Modifier le rendez-vous" className="p-1.5 text-slate-400 hover:text-[#FF6B35] rounded-lg hover:bg-orange-50 transition-colors">
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => handleDelete(apt)} title="Supprimer le rendez-vous" aria-label="Supprimer le rendez-vous" className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredAppointments.map(apt => {
                const matchedContact = findMatchingContact(apt);
                const followUpDate = matchedContact?.nextFollowUpDate;
                const followUpTime = matchedContact?.nextFollowUpTime;
                return (
                <Card key={apt.id} className={`p-0 overflow-hidden border transition-all hover:shadow-lg ${apt.status === 'completed' ? 'border-emerald-200 bg-emerald-50/30' : apt.status === 'cancelled' ? 'border-slate-200 opacity-60 grayscale' : 'border-slate-200 bg-white'}`}>
                    <div className="p-6">
                        <div className="flex justify-between items-start mb-4">
                            <div className="flex items-center gap-2">
                                <span className={`px-2 py-1 rounded text-[10px] font-black uppercase tracking-wider ${
                                    apt.status === 'planned' ? 'bg-blue-50 text-blue-600' :
                                    apt.status === 'completed' ? 'bg-emerald-100 text-emerald-700' :
                                    apt.status === 'converted' ? 'bg-orange-100 text-orange-700' :
                                    'bg-slate-100 text-slate-500'
                                }`}>
                                    {apt.status === 'planned' ? 'Planifié' : 
                                     apt.status === 'completed' ? 'Terminé' :
                                     apt.status === 'converted' ? 'Converti en Projet' : 'Annulé'}
                                </span>
                            </div>
                            <div className="flex gap-1">
                                <button type="button" onClick={() => handleEdit(apt)} title="Modifier le rendez-vous" className="p-1.5 text-slate-400 hover:text-[#FF6B35] rounded-lg hover:bg-orange-50 transition-colors">
                                    <Edit3 className="w-4 h-4" />
                                </button>
                                <button type="button" onClick={() => handleDelete(apt)} title="Supprimer le rendez-vous" aria-label="Supprimer le rendez-vous" className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors">
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        <h3 className="text-xl font-black text-slate-800 mb-1">{apt.clientName}</h3>
                        
                        <div className="flex items-center gap-2 text-sm text-slate-600 mb-3 bg-slate-50 p-2 rounded-lg border border-slate-100 w-fit">
                            <Calendar className="w-4 h-4 text-[#FF6B35]" />
                            <span className="font-black text-slate-700">{apt.date}</span>
                            <span className="text-slate-300">|</span>
                            <Clock className="w-4 h-4 text-[#FF6B35]" />
                            <span className="font-black text-slate-700">{apt.time}</span>
                        </div>

                        {followUpDate && (
                          <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums font-bold text-[#FF6B35] mb-3">
                            <Phone className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              À contacter le : {followUpDate}
                              {followUpTime ? ` à ${followUpTime}` : ''}
                            </span>
                          </div>
                        )}

                        <div className="space-y-2 mb-6">
                            <div className="flex items-start gap-2 text-xs text-slate-600">
                                <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                                <span className="truncate font-medium">{formatAddress(apt.address) || 'Aucune adresse'}</span>
                                {apt.address && (
                                    <button onClick={() => openMap(apt.address)} className="text-[#FF6B35] hover:underline ml-1">
                                        <Navigation className="w-3 h-3" />
                                    </button>
                                )}
                            </div>
                            {(apt.clientPhone || apt.clientEmail) && (
                                <div className="flex flex-col gap-1 pl-5">
                                    {apt.clientPhone && <a href={`tel:${apt.clientPhone}`} className="text-xs text-slate-500 font-bold hover:text-[#FF6B35] flex items-center gap-2"><Phone className="w-3 h-3" /> {apt.clientPhone}</a>}
                                    {apt.clientEmail && <a href={`mailto:${apt.clientEmail}`} className="text-xs text-slate-500 font-bold hover:text-[#FF6B35] flex items-center gap-2"><Mail className="w-3 h-3" /> {apt.clientEmail}</a>}
                                </div>
                            )}
                        </div>

                        {apt.notes && (
                            <div className="bg-slate-50 p-3 rounded-lg text-xs text-slate-500 italic mb-4 border border-slate-100 leading-relaxed">
                                "{apt.notes}"
                            </div>
                        )}
                    </div>

                    <div className="bg-slate-50/80 border-t border-slate-100 p-3 flex justify-between items-center">
                        {apt.status === 'planned' ? (
                            <div className="flex gap-2 w-full">
                                <button 
                                  onClick={() => handleStatusChange(apt.id, 'completed')}
                                  className="flex-1 py-2 rounded-lg bg-white border border-slate-200 text-xs font-black uppercase text-emerald-600 hover:bg-emerald-50 hover:border-emerald-200 transition-all flex items-center justify-center gap-1 shadow-sm"
                                >
                                    <CheckCircle2 className="w-3.5 h-3.5" /> Terminé
                                </button>
                                <button 
                                  onClick={() => handleStatusChange(apt.id, 'cancelled')}
                                  className="flex-1 py-2 rounded-lg bg-white border border-slate-200 text-xs font-black uppercase text-slate-400 hover:bg-red-50 hover:text-red-500 hover:border-red-200 transition-all flex items-center justify-center gap-1 shadow-sm"
                                >
                                    <XCircle className="w-3.5 h-3.5" /> Annuler
                                </button>
                            </div>
                        ) : apt.status === 'completed' && canCreateProjectOrQuote ? (
                            <button 
                              onClick={() => onConvertToProject(apt)}
                              className="w-full py-2.5 rounded-lg bg-[#FF6B35] text-white text-xs font-black uppercase tracking-wider hover:bg-[#e65a25] transition-all flex items-center justify-center gap-2 shadow-md shadow-orange-200"
                            >
                                Créer Projet / Soumission <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                        ) : (
                            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest text-center w-full block py-2 italic opacity-60">Historique - Aucune action</span>
                        )}
                    </div>
                </Card>
                );
            })}
        </div>
        )
      )}

      {/* Section Dates à contacter (CRM) - visible dans l'onglet À contacter ET dans À Venir */}
      {(filter === 'followups' || (filter === 'upcoming' && followUpContacts.length > 0)) && (() => {
        const todayStr = getLocalTodayStr();
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Phone className="w-5 h-5 text-[#FF6B35]" />
                <h2 className="text-lg font-black text-slate-900">
                  Contacts à contacter ({followUpContacts.length})
                </h2>
              </div>
              <span className="text-xs text-slate-500 font-medium">
                Issus des fiches CRM (À contacter le)
              </span>
            </div>

            {followUpContacts.length === 0 ? (
              <div className="py-16 flex flex-col items-center justify-center bg-white rounded-[32px] border-2 border-dashed border-slate-100 text-slate-400">
                <Phone className="w-10 h-10 mb-3 text-slate-300" />
                <p className="text-sm font-bold text-slate-700">Aucune date « À contacter le » planifiée</p>
                <p className="text-xs text-slate-400 mt-1">
                  Définissez une date de relance dans l’onglet Communication / prospection d’une fiche client.
                </p>
              </div>
            ) : viewMode === 'list' ? (
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden overflow-x-auto">
                <table className="w-full text-left min-w-[820px]">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Priorité</th>
                      <th className="px-5 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Contact</th>
                      <th className="px-5 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">À contacter le</th>
                      <th className="px-5 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Coordonnées</th>
                      <th className="px-5 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Dernier échange</th>
                      <th className="px-5 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {followUpContacts.map(contact => {
                      const nextDate = contact.nextFollowUpDate!.trim();
                      const nextTime = contact.nextFollowUpTime?.trim() || '';
                      const isOverdue = nextDate < todayStr;
                      const isToday = nextDate === todayStr;
                      const latestComm = [...(contact.communications || [])].sort((a, b) => {
                        const dateDiff = (b.date || '').localeCompare(a.date || '');
                        if (dateDiff !== 0) return dateDiff;
                        return (b.createdAt || '').localeCompare(a.createdAt || '');
                      })[0];

                      return (
                        <tr key={`followup-row-${contact.id}`} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-5 py-3.5 align-middle whitespace-nowrap">
                            <span
                              className={`text-[11px] font-bold uppercase tracking-wider ${
                                isOverdue
                                  ? 'text-red-600'
                                  : isToday
                                    ? 'text-[#FF6B35]'
                                    : 'text-amber-700'
                              }`}
                            >
                              {isOverdue
                                ? 'Relance en retard'
                                : isToday
                                  ? 'À contacter aujourd’hui'
                                  : 'Relance planifiée'}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 align-middle">
                            <div className="font-bold text-sm text-slate-900">{contact.name}</div>
                            {contact.company && <div className="text-xs text-slate-500">{contact.company}</div>}
                            {(contact.assignedToName || contact.createdByName) && (
                              <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                                <User className="w-3 h-3 shrink-0" />
                                <span>Affecté à : {contact.assignedToName || contact.createdByName}</span>
                              </div>
                            )}
                          </td>
                          <td className="px-5 py-3.5 align-middle whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5 font-mono tabular-nums text-xs font-black text-slate-800 bg-slate-100 px-2.5 py-1.5 rounded-lg">
                              <Calendar className="w-3.5 h-3.5 text-[#FF6B35]" />
                              <span>{nextDate}</span>
                              {nextTime && (
                                <>
                                  <span className="text-slate-300">|</span>
                                  <Clock className="w-3.5 h-3.5 text-[#FF6B35]" />
                                  <span>{nextTime}</span>
                                </>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-3.5 align-middle text-xs text-slate-600 space-y-1">
                            {contact.phone && (
                              <a href={`tel:${contact.phone}`} className="font-mono tabular-nums font-bold hover:text-[#FF6B35] flex items-center gap-1.5">
                                <Phone className="w-3 h-3 text-[#FF6B35] shrink-0" /> {contact.phone}
                              </a>
                            )}
                            {contact.email && (
                              <a href={`mailto:${contact.email}`} className="font-medium hover:text-[#FF6B35] flex items-center gap-1.5 truncate max-w-[200px]">
                                <Mail className="w-3 h-3 text-slate-400 shrink-0" /> {contact.email}
                              </a>
                            )}
                          </td>
                          <td className="px-5 py-3.5 align-middle text-xs text-slate-600 max-w-[260px]">
                            {latestComm?.callSummary ? (
                              <p className="line-clamp-2">{latestComm.callSummary}</p>
                            ) : contact.notes ? (
                              <p className="italic text-slate-400 line-clamp-2">"{contact.notes}"</p>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 align-middle text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleScheduleFromFollowUp(contact)}
                              className="px-3 py-1.5 rounded-lg bg-orange-50 text-[#FF6B35] hover:bg-orange-100 text-xs font-bold transition-colors inline-flex items-center gap-1.5"
                            >
                              <Calendar className="w-3.5 h-3.5" /> Planifier un RDV
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {followUpContacts.map(contact => {
                  const nextDate = contact.nextFollowUpDate!.trim();
                  const nextTime = contact.nextFollowUpTime?.trim() || '';
                  const isOverdue = nextDate < todayStr;
                  const isToday = nextDate === todayStr;
                  const latestComm = [...(contact.communications || [])].sort((a, b) => {
                    const dateDiff = (b.date || '').localeCompare(a.date || '');
                    if (dateDiff !== 0) return dateDiff;
                    return (b.createdAt || '').localeCompare(a.createdAt || '');
                  })[0];

                  return (
                    <Card
                      key={`followup-${contact.id}`}
                      className={`p-0 overflow-hidden border transition-all hover:shadow-lg flex flex-col justify-between ${
                        isOverdue
                          ? 'border-red-200 bg-white'
                          : isToday
                            ? 'border-orange-300 bg-white'
                            : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="p-6 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-[11px] font-bold uppercase tracking-wider ${
                              isOverdue
                                ? 'text-red-600'
                                : isToday
                                  ? 'text-[#FF6B35]'
                                  : 'text-amber-700'
                            }`}
                          >
                            {isOverdue
                              ? 'Relance en retard'
                              : isToday
                                ? 'À contacter aujourd’hui'
                                : 'Relance planifiée'}
                          </span>
                          <div className="flex items-center gap-1.5 font-mono tabular-nums text-xs font-black text-slate-800 bg-slate-100 px-2.5 py-1 rounded-lg shrink-0">
                            <Calendar className="w-3.5 h-3.5 text-[#FF6B35]" />
                            <span>{nextDate}</span>
                            {nextTime && (
                              <>
                                <span className="text-slate-300">|</span>
                                <Clock className="w-3.5 h-3.5 text-[#FF6B35]" />
                                <span>{nextTime}</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div>
                          <h3 className="text-xl font-black text-slate-800">{contact.name}</h3>
                          {contact.company && (
                            <p className="text-xs text-slate-500 font-medium">{contact.company}</p>
                          )}
                        </div>

                        {(contact.assignedToName || contact.createdByName) && (
                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>Affecté à : {contact.assignedToName || contact.createdByName}</span>
                          </div>
                        )}

                        <div className="space-y-1.5 text-xs text-slate-600">
                          {contact.phone && (
                            <a
                              href={`tel:${contact.phone}`}
                              className="font-bold hover:text-[#FF6B35] flex items-center gap-2 font-mono tabular-nums"
                            >
                              <Phone className="w-3.5 h-3.5 text-[#FF6B35] shrink-0" /> {contact.phone}
                            </a>
                          )}
                          {contact.email && (
                            <a
                              href={`mailto:${contact.email}`}
                              className="font-bold hover:text-[#FF6B35] flex items-center gap-2 truncate"
                            >
                              <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" /> {contact.email}
                            </a>
                          )}
                          {formatAddress(contact.address) && (
                            <div className="flex items-start gap-2">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                              <span className="truncate font-medium">{formatAddress(contact.address)}</span>
                              <button
                                onClick={() => openMap(contact.address!)}
                                className="text-[#FF6B35] hover:underline ml-1 shrink-0"
                                title="Ouvrir l'itinéraire"
                              >
                                <Navigation className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>

                        {latestComm && (latestComm.callSummary || latestComm.specificPoints) ? (
                          <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-1">
                            <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                              <MessageSquare className="w-3 h-3 text-[#FF6B35]" />
                              <span>Dernier échange ({latestComm.date})</span>
                            </div>
                            {latestComm.callSummary && (
                              <p className="text-xs text-slate-700 line-clamp-3 whitespace-pre-line">
                                {latestComm.callSummary}
                              </p>
                            )}
                            {latestComm.specificPoints && (
                              <p className="text-[11px] text-slate-500 line-clamp-2 whitespace-pre-line">
                                <span className="font-bold">Points :</span> {latestComm.specificPoints}
                              </p>
                            )}
                          </div>
                        ) : contact.notes ? (
                          <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs text-slate-500 italic line-clamp-2">
                            "{contact.notes}"
                          </div>
                        ) : null}
                      </div>

                      <div className="bg-slate-50/80 border-t border-slate-100 p-3">
                        <button
                          onClick={() => handleScheduleFromFollowUp(contact)}
                          className="w-full py-2 rounded-lg bg-orange-50 text-[#FF6B35] hover:bg-orange-100 text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                        >
                          <Calendar className="w-3.5 h-3.5" /> Planifier un RDV
                        </button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {showForm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
           <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-md" onClick={resetForm}></div>
           <Card className="relative w-full max-w-lg bg-white shadow-2xl p-6 animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
                <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-4">
                    <h3 className="text-xl font-black text-slate-800 flex items-center gap-2">
                        {editingId ? <Edit3 className="w-5 h-5 text-[#FF6B35]" /> : <Plus className="w-5 h-5 text-[#FF6B35]" />}
                        {editingId ? 'Modifier le RDV' : 'Nouveau RDV Prospection'}
                    </h3>
                    <button onClick={resetForm} className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400"><XCircle className="w-5 h-5" /></button>
                </div>
                
                <div className="space-y-5">
                    <Input label="Nom du Prospect / Client" value={formData.clientName} onChange={(e) => setFormData({...formData, clientName: e.target.value})} placeholder="ex: Mme. Dubois" />
                    
                    <div className="grid grid-cols-2 gap-4">
                        <DatePicker label="Date prévue du RDV" value={formData.date} onChange={(e) => setFormData({...formData, date: e.target.value})} />
                        <Input label="Heure" type="time" className="min-h-[46px] font-bold text-slate-700" value={formData.time} onChange={(e) => setFormData({...formData, time: e.target.value})} />
                    </div>

                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest pl-1">Adresse du RDV</label>
                        <AddressInputForm 
                            value={formData.address as Address} 
                            onChange={(val) => setFormData({...formData, address: val})}
                            vertical 
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Input label="Téléphone" value={formData.clientPhone} onChange={(e) => setFormData({...formData, clientPhone: e.target.value})} placeholder="(514) ..." />
                        <Input label="Courriel" value={formData.clientEmail} onChange={(e) => setFormData({...formData, clientEmail: e.target.value})} placeholder="email@client.com" />
                    </div>

                    <div className="flex flex-col gap-2">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest pl-1">Notes / Description du projet</label>
                        <textarea 
                            className="px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#FF6B35]/10 focus:border-[#FF6B35] transition-all text-sm min-h-[100px] font-medium"
                            value={formData.notes}
                            onChange={(e) => setFormData({...formData, notes: e.target.value})}
                            placeholder="Détails sur les besoins, type de chantier..."
                        />
                    </div>
                </div>

                <div className="flex justify-end gap-3 mt-8 pt-4 border-t border-slate-100">
                    <Button variant="secondary" onClick={resetForm} className="font-bold text-slate-500 px-6">Annuler</Button>
                    <Button onClick={handleSubmit} className="bg-[#FF6B35] hover:bg-[#e65a25] text-white font-black uppercase tracking-wider px-8 shadow-lg shadow-orange-500/20">Enregistrer</Button>
                </div>
           </Card>
        </div>
      )}

      {appointmentToDelete && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setAppointmentToDelete(null)}></div>
          <Card className="relative w-full max-w-md bg-white shadow-2xl p-6 animate-in zoom-in-95 duration-150">
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-2xl bg-red-50 text-red-600 shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-black text-slate-900">Supprimer ce rendez-vous ?</h3>
                <p className="text-sm text-slate-600">
                  Voulez-vous vraiment supprimer le rendez-vous avec <span className="font-bold text-slate-800">{appointmentToDelete.clientName}</span>
                  {appointmentToDelete.date ? ` (${appointmentToDelete.date}${appointmentToDelete.time ? ` à ${appointmentToDelete.time}` : ''})` : ''} ?
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
              <Button type="button" variant="secondary" onClick={() => setAppointmentToDelete(null)} className="px-5">
                Annuler
              </Button>
              <Button type="button" onClick={confirmDelete} className="bg-red-600 hover:bg-red-700 text-white px-5 shadow-md shadow-red-500/20">
                Supprimer
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

export default ProspectingModule;
