
import React, { useState, useMemo } from 'react';
import { Project, ProjectCondition, UserRole } from '../types';
import { Card, Button } from './UI';
import { FileCheck, Plus, Trash2, Library, PenTool, Check, X } from 'lucide-react';

interface ProjectConditionsModuleProps {
  project: Project;
  globalConditions: ProjectCondition[];
  onConditionsUpdate: (conditions: string[]) => void;
  role: UserRole;
}

const ProjectConditionsModule: React.FC<ProjectConditionsModuleProps> = ({ 
  project, 
  globalConditions, 
  onConditionsUpdate, 
  role 
}) => {
  const [customCondition, setCustomCondition] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [addMode, setAddMode] = useState<'library' | 'custom'>('library');

  const projectConditions = project.conditions || [];
  const lang = project.clientLanguage || 'fr';

  // Filtrer les conditions globales pour ne proposer que celles qui ne sont pas déjà dans le projet
  const availableGlobalConditions = useMemo(() => {
    return globalConditions.filter(gc => {
      const text = lang === 'en' ? gc.en : gc.fr;
      return !projectConditions.includes(text);
    });
  }, [globalConditions, projectConditions, lang]);

  const handleAddFromLibrary = (text: string) => {
    if (!text) return;
    onConditionsUpdate([...projectConditions, text]);
    setIsAdding(false);
  };

  const handleAddCustom = () => {
    if (!customCondition.trim()) return;
    onConditionsUpdate([...projectConditions, customCondition.trim()]);
    setCustomCondition('');
    setIsAdding(false);
  };

  const removeCondition = (text: string) => {
    onConditionsUpdate(projectConditions.filter(c => c !== text));
  };

  return (
    <Card className="p-4 lg:p-8">
      <div className="flex justify-between items-start mb-6">
        <h3 className="text-xl font-black text-slate-800 flex items-center gap-2">
            <FileCheck className="w-6 h-6 text-[#FF6B35]" />
            Conditions d'Exécution (Annexe)
        </h3>
        <span className="bg-slate-100 text-slate-500 px-3 py-1 rounded-full text-xs font-bold">
            {projectConditions.length} clause{projectConditions.length > 1 ? 's' : ''}
        </span>
      </div>

      <div className="space-y-3 mb-8">
        {projectConditions.map((condition, index) => (
          <div key={index} className="flex items-start justify-between p-4 bg-slate-50 rounded-xl border border-slate-100 group hover:border-orange-100 transition-all">
            <div className="flex gap-3">
              <div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#FF6B35] shrink-0"></div>
              <p className="text-sm font-medium text-slate-700 leading-relaxed">{condition}</p>
            </div>
            {role === 'admin' && (
              <button 
                onClick={() => removeCondition(condition)}
                className="p-2 text-slate-300 hover:text-red-500 hover:bg-white rounded-lg transition-all opacity-0 group-hover:opacity-100 shrink-0 ml-4"
                title="Supprimer la clause"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
        {projectConditions.length === 0 && (
          <div className="text-center py-10 border-2 border-dashed border-slate-100 rounded-2xl bg-slate-50/30">
            <FileCheck className="w-10 h-10 text-slate-200 mx-auto mb-3" />
            <p className="text-sm font-bold text-slate-400 italic">Aucune condition spécifique ajoutée pour ce projet.</p>
            <p className="text-[10px] text-slate-300 mt-1 uppercase tracking-widest">Les conditions standards s'appliqueront par défaut</p>
          </div>
        )}
      </div>

      {role === 'admin' && !isAdding && (
        <Button 
          variant="secondary" 
          onClick={() => setIsAdding(true)}
          className="w-full border-dashed border-2 py-4 hover:border-[#FF6B35] hover:text-[#FF6B35] transition-all group"
        >
          <Plus className="w-5 h-5 group-hover:scale-110 transition-transform" />
          Ajouter une clause ou une note
        </Button>
      )}

      {isAdding && (
        <div className="p-6 bg-slate-50 rounded-2xl border border-orange-100 animate-in slide-in-from-top-2 duration-200">
          <div className="flex justify-between items-center mb-4">
            <div className="flex gap-2 bg-white p-1 rounded-xl border border-slate-200 shadow-sm">
                <button 
                  onClick={() => setAddMode('library')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${addMode === 'library' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                >
                    <Library className="w-3.5 h-3.5" /> Bibliothèque
                </button>
                <button 
                  onClick={() => setAddMode('custom')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${addMode === 'custom' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                >
                    <PenTool className="w-3.5 h-3.5" /> Note Spécifique
                </button>
            </div>
            <button onClick={() => setIsAdding(false)} className="p-2 text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
          </div>

          {addMode === 'library' ? (
            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
              {availableGlobalConditions.map((gc) => {
                const text = lang === 'en' ? gc.en : gc.fr;
                return (
                  <button
                    key={gc.id}
                    onClick={() => handleAddFromLibrary(text)}
                    className="w-full text-left p-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-600 hover:border-[#FF6B35] hover:text-slate-900 transition-all flex items-start gap-3 group"
                  >
                    <div className="mt-1 p-1 bg-slate-50 rounded group-hover:bg-orange-50 group-hover:text-[#FF6B35]">
                      <Plus className="w-3 h-3" />
                    </div>
                    {text}
                  </button>
                );
              })}
              {availableGlobalConditions.length === 0 && (
                <p className="text-center py-4 text-xs text-slate-400 italic">Toutes les clauses de la bibliothèque sont déjà utilisées.</p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <textarea
                className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF6B35]/10 focus:border-[#FF6B35] transition-all text-sm min-h-[100px] font-medium"
                placeholder="Rédiger une condition particulière pour ce chantier..."
                value={customCondition}
                onChange={(e) => setCustomCondition(e.target.value)}
                autoFocus
              />
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setIsAdding(false)}>Annuler</Button>
                <Button onClick={handleAddCustom} disabled={!customCondition.trim()} className="bg-slate-900 text-white">
                  <Check className="w-4 h-4" /> Valider la note
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
};

export default ProjectConditionsModule;
