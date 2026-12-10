
import React, { useState } from 'react';
import { ProjectCondition } from '../types';
import { Card, Button, Input } from './UI';
import { FileCheck, Plus, Trash2, Edit3, X, Save, Languages, Globe } from 'lucide-react';

interface ConditionsSettingsProps {
  conditions: ProjectCondition[];
  onConditionsChange: (conditions: ProjectCondition[]) => void;
}

const ConditionsSettings: React.FC<ConditionsSettingsProps> = ({ conditions, onConditionsChange }) => {
  const [newCondition, setNewCondition] = useState({ fr: '', en: '' });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState({ fr: '', en: '' });

  const addCondition = () => {
    if (!newCondition.fr) return;
    const item: ProjectCondition = {
      id: Date.now().toString(),
      fr: newCondition.fr,
      en: newCondition.en || newCondition.fr
    };
    onConditionsChange([...conditions, item]);
    setNewCondition({ fr: '', en: '' });
  };

  const deleteCondition = (id: string) => {
    if (confirm("Supprimer cette condition de la bibliothèque ?")) {
      onConditionsChange(conditions.filter(c => c.id !== id));
    }
  };

  const startEdit = (c: ProjectCondition) => {
    setEditingId(c.id);
    setEditData({ fr: c.fr, en: c.en });
  };

  const saveEdit = () => {
    if (!editingId) return;
    onConditionsChange(conditions.map(c => c.id === editingId ? { ...c, ...editData } : c));
    setEditingId(null);
  };

  return (
    <div className="space-y-8 animate-in fade-in">
      <div className="flex flex-col md:flex-row justify-between items-end gap-6 border-b border-slate-100 pb-8">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-slate-900 rounded-xl text-white">
            <FileCheck className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Conditions d'exécution</h1>
            <p className="text-slate-500 text-sm font-medium mt-1">Gérez la bibliothèque des clauses et conditions à inclure dans vos soumissions.</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Formulaire Ajout */}
        <div className="lg:col-span-4">
          <Card className="p-6 sticky top-6">
            <h3 className="text-sm font-black text-slate-800 uppercase mb-6 flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#FF6B35]" /> Nouvelle Condition
            </h3>
            <div className="space-y-4">
              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">Libellé (FR)</label>
                <textarea 
                  className="px-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF6B35]/10 focus:border-[#FF6B35] transition-all text-sm min-h-[100px]"
                  value={newCondition.fr}
                  onChange={(e) => setNewCondition({ ...newCondition, fr: e.target.value })}
                  placeholder="Le client convient que..."
                />
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1 flex items-center gap-2">
                  <Languages className="w-3 h-3" /> Libellé (EN)
                </label>
                <textarea 
                  className="px-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF6B35]/10 focus:border-[#FF6B35] transition-all text-sm min-h-[100px]"
                  value={newCondition.en}
                  onChange={(e) => setNewCondition({ ...newCondition, en: e.target.value })}
                  placeholder="The client agrees that..."
                />
              </div>
              <Button onClick={addCondition} className="w-full mt-4" disabled={!newCondition.fr}>
                Ajouter à la bibliothèque
              </Button>
            </div>
          </Card>
        </div>

        {/* Liste des conditions */}
        <div className="lg:col-span-8">
          <Card className="p-0 overflow-hidden min-h-[400px]">
            <div className="p-4 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
              <span className="text-xs font-black text-slate-400 uppercase tracking-wider">Bibliothèque globale ({conditions.length})</span>
            </div>
            <div className="divide-y divide-slate-100">
              {conditions.map(c => (
                <div key={c.id} className={`p-6 transition-all ${editingId === c.id ? 'bg-orange-50/30' : 'hover:bg-slate-50'}`}>
                  {editingId === c.id ? (
                    <div className="space-y-4">
                      <textarea 
                        className="w-full px-4 py-3 bg-white border border-[#FF6B35] rounded-xl text-sm font-medium outline-none min-h-[80px]"
                        value={editData.fr}
                        onChange={(e) => setEditData({ ...editData, fr: e.target.value })}
                        autoFocus
                      />
                      <textarea 
                        className="w-full px-4 py-3 bg-white border border-[#FF6B35] rounded-xl text-sm font-medium outline-none min-h-[80px]"
                        value={editData.en}
                        onChange={(e) => setEditData({ ...editData, en: e.target.value })}
                      />
                      <div className="flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setEditingId(null)} className="h-9 text-xs">Annuler</Button>
                        <Button onClick={saveEdit} className="h-9 text-xs bg-emerald-600 hover:bg-emerald-700">Enregistrer</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-between items-start gap-4 group">
                      <div className="flex-1 space-y-2">
                        <p className="text-sm font-bold text-slate-800 leading-relaxed">{c.fr}</p>
                        <p className="text-xs text-slate-400 italic flex items-center gap-2">
                          <Globe className="w-3 h-3" /> {c.en}
                        </p>
                      </div>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-all">
                        <button onClick={() => startEdit(c)} className="p-2 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-blue-50">
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button onClick={() => deleteCondition(c.id)} className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
              {conditions.length === 0 && (
                <div className="p-12 text-center text-slate-400 italic">Aucune condition enregistrée.</div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default ConditionsSettings;
