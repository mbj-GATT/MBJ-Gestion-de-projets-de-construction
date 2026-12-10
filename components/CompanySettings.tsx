
import React, { useState } from 'react';
import { CompanyInfo } from '../types';
import { Card, Button, Input } from './UI';
import { isDemoMode } from '../services/demoMode';
import { Building2, Save, MapPin, Phone, Mail, Globe, Hash, FileText, CheckCircle2, User } from 'lucide-react';

interface CompanySettingsProps {
  companyInfo: CompanyInfo;
  onSave: (info: CompanyInfo) => void;
}

const CompanySettings: React.FC<CompanySettingsProps> = ({ companyInfo, onSave }) => {
  const [formData, setFormData] = useState<CompanyInfo>(companyInfo);
  const [isSaved, setIsSaved] = useState(false);

  const handleChange = (key: keyof CompanyInfo, value: string) => {
    setFormData(prev => ({ ...prev, [key]: value }));
    setIsSaved(false);
  };

  const handleSave = () => {
    onSave(formData);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  return (
    <div className="space-y-8 animate-in fade-in">
       {/* Header */}
       <div className="flex flex-col md:flex-row justify-between items-end gap-6 border-b border-slate-100 pb-8">
         <div className="flex items-start gap-4">
            <div className="p-3 bg-slate-900 rounded-xl text-white">
               <Building2 className="w-8 h-8" />
            </div>
            <div>
               <h1 className="text-3xl font-black text-slate-900 tracking-tight">Paramètres Entreprise</h1>
               <p className="text-slate-500 text-sm font-medium mt-1">Ces informations apparaîtront sur tous les documents officiels (Soumissions, Contrats, Factures).</p>
            </div>
         </div>
         
         <Button onClick={handleSave} className="h-12 px-6 text-base" disabled={isSaved}>
            {isSaved ? <CheckCircle2 className="w-5 h-5" /> : <Save className="w-5 h-5" />}
            {isSaved ? 'Enregistré !' : 'Enregistrer'}
         </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* IDENTITÉ & CONTACT */}
          <Card className="p-6 md:p-8">
              <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-6 flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#FF6B35]" /> Identité & Coordonnées
              </h3>
              
              <div className="space-y-6">
                  <Input 
                    label="Raison Sociale (Nom affiché)" 
                    value={formData.name} 
                    onChange={(e) => handleChange('name', e.target.value)} 
                    placeholder={isDemoMode() ? 'Ex: MBJBS Business Systems' : 'Ex: GATT Inc.'}
                  />

                  <div className="relative">
                      <Input 
                        label="Responsable Juridique (Signataire Officiel)" 
                        value={formData.legalRepresentative || ''} 
                        onChange={(e) => handleChange('legalRepresentative', e.target.value)} 
                        placeholder={isDemoMode() ? 'Ex: Marc-Antoine Gagnon' : 'Ex: Jean GATT'}
                        className="pl-14"
                      />
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-[34px]" />
                  </div>
                  
                  <div className="space-y-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
                      <Input 
                        label="Adresse (Numéro et Rue)" 
                        value={formData.address} 
                        onChange={(e) => handleChange('address', e.target.value)} 
                        placeholder="Ex: 868 Samuel"
                      />
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                          <div className="md:col-span-2">
                            <Input 
                                label="Ville" 
                                value={formData.city} 
                                onChange={(e) => handleChange('city', e.target.value)} 
                                placeholder="Laval"
                            />
                          </div>
                          <Input 
                            label="Prov." 
                            value={formData.province} 
                            onChange={(e) => handleChange('province', e.target.value)} 
                            placeholder="QC"
                          />
                      </div>
                      <Input 
                        label="Code Postal" 
                        value={formData.postalCode} 
                        onChange={(e) => handleChange('postalCode', e.target.value)} 
                        placeholder="H7R 5V7"
                      />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="relative">
                          <Input 
                            label="Téléphone" 
                            value={formData.phone} 
                            onChange={(e) => handleChange('phone', e.target.value)} 
                            placeholder="(514) 555-0123"
                            className="pl-14"
                          />
                          <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-[34px]" />
                      </div>
                      <div className="relative">
                          <Input 
                            label="Courriel" 
                            value={formData.email} 
                            onChange={(e) => handleChange('email', e.target.value)} 
                            placeholder="contact@entreprise.com"
                            className="pl-14"
                          />
                          <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-[34px]" />
                      </div>
                  </div>
                  
                  <div className="relative">
                      <Input 
                        label="Site Web" 
                        value={formData.website} 
                        onChange={(e) => handleChange('website', e.target.value)} 
                        placeholder={isDemoMode() ? 'www.mbjbs.example' : 'www.gattinc.ca'}
                        className="pl-14"
                      />
                      <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-[34px]" />
                  </div>
              </div>
          </Card>

          {/* LÉGAL & FISCAL */}
          <Card className="p-6 md:p-8 h-fit">
              <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-6 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#FF6B35]" /> Informations Légales
              </h3>
              
              <div className="space-y-6">
                  <div className="bg-orange-50 p-4 rounded-xl border border-orange-100">
                      <label className="text-[10px] font-bold text-orange-400 uppercase tracking-wider pl-1 mb-2 block flex items-center gap-1">
                          <Hash className="w-3 h-3" /> Licence RBQ
                      </label>
                      <input 
                        className="w-full px-4 py-3 bg-white border border-orange-200 rounded-xl text-lg font-black text-slate-800 outline-none focus:border-[#FF6B35] tracking-widest placeholder:text-slate-300"
                        value={formData.rbq} 
                        onChange={(e) => handleChange('rbq', e.target.value)} 
                        placeholder="0000-0000-00"
                      />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                          <Input 
                            label="Numéro TPS (GST)" 
                            value={formData.tps} 
                            onChange={(e) => handleChange('tps', e.target.value)} 
                            placeholder="12345 6789 RT0001"
                          />
                      </div>
                      <div>
                          <Input 
                            label="Numéro TVQ (QST)" 
                            value={formData.tvq} 
                            onChange={(e) => handleChange('tvq', e.target.value)} 
                            placeholder="1234567890 TQ0001"
                          />
                      </div>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-500 italic">
                      <p>Note : Assurez-vous que ces numéros sont exacts. Ils sont légalement requis sur toutes vos factures de vente.</p>
                  </div>
              </div>
          </Card>
      </div>
    </div>
  );
};

export default CompanySettings;
