
import React, { useState, useRef, useMemo } from 'react';
import { TechnicalDocument, TechnicalDocCategory } from '../types';
import { Card, Button, Input } from './UI';
import { 
  Book, 
  FolderPlus, 
  FilePlus, 
  Trash2, 
  Eye, 
  Search, 
  X, 
  Plus, 
  Folder, 
  FileText, 
  Loader2, 
  Settings, 
  Download,
  Filter,
  Layers,
  FileType
} from 'lucide-react';
import { dbService } from '../services/dbService';

interface TechnicalDocsModuleProps {
  documents: TechnicalDocument[];
  categories: TechnicalDocCategory[];
  onDocumentsChange: (docs: TechnicalDocument[]) => void;
  onCategoriesChange: (cats: TechnicalDocCategory[]) => void;
  role: string;
}

const TechnicalDocsModule: React.FC<TechnicalDocsModuleProps> = ({ 
  documents, 
  categories, 
  onDocumentsChange, 
  onCategoriesChange,
  role
}) => {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isManageCategoriesOpen, setIsManageCategoriesOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadCategoryId, setUploadCategoryId] = useState<string>('');

  const filteredDocs = useMemo(() => {
    return documents.filter(doc => {
      const matchesCategory = selectedCategoryId === 'all' || doc.categoryId === selectedCategoryId;
      const matchesSearch = doc.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [documents, selectedCategoryId, searchQuery]);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || !files.length || !uploadCategoryId) return;
    
    setIsUploading(true);
    const newDocs: TechnicalDocument[] = [];

    for (const file of Array.from(files)) {
      const dataUrl = await new Promise<string>(res => {
        const reader = new FileReader();
        reader.onload = () => res(reader.result as string);
        reader.readAsDataURL(file);
      });

      const id = `techdoc-${Date.now()}-${file.name}`;
      try {
        await dbService.saveMedia(id, dataUrl);
        newDocs.push({
          id,
          name: file.name,
          categoryId: uploadCategoryId,
          url: `indexeddb:${id}`,
          uploadDate: new Date().toISOString(),
          fileType: file.type
        });
      } catch (e) {
        console.error("Erreur sauvegarde document technique", e);
      }
    }

    onDocumentsChange([...documents, ...newDocs]);
    setIsUploading(false);
    setUploadCategoryId('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const deleteDocument = async (id: string) => {
    if (confirm('Supprimer ce document technique ?')) {
      const docId = id.replace('indexeddb:', '');
      await dbService.deleteMedia(docId);
      onDocumentsChange(documents.filter(d => d.id !== id));
    }
  };

  const viewDocument = async (doc: TechnicalDocument) => {
    // Ouvrir la fenêtre immédiatement pour éviter le blocage des popups
    const win = window.open('', '_blank');
    if (!win) return;

    let url = doc.url;
    if (url.startsWith('indexeddb:')) {
      const id = url.split(':')[1];
      const data = await dbService.getMedia(id);
      if (data) url = data;
    }
    
    if (url) {
      try {
        // Conversion DataURL (base64) en Blob pour une compatibilité maximale
        const parts = url.split(',');
        const header = parts[0];
        const base64Data = parts[1];
        const mimeType = header.split(':')[1].split(';')[0];
        
        const binary = atob(base64Data);
        const array = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          array[i] = binary.charCodeAt(i);
        }
        
        const blob = new Blob([array], { type: mimeType });
        const blobUrl = URL.createObjectURL(blob);
        
        // Rediriger la fenêtre déjà ouverte vers l'URL du Blob
        win.location.href = blobUrl;
      } catch (error) {
        console.error("Erreur lors de la préparation du document", error);
        win.close();
      }
    } else {
      win.close();
    }
  };

  const addCategory = () => {
    if (!newCategoryName.trim()) return;
    const newCat: TechnicalDocCategory = {
      id: `cat-${Date.now()}`,
      name: newCategoryName.trim()
    };
    onCategoriesChange([...categories, newCat]);
    setNewCategoryName('');
  };

  const removeCategory = (id: string) => {
    if (documents.some(d => d.categoryId === id)) {
      alert("Cette catégorie contient des documents. Supprimez les documents d'abord.");
      return;
    }
    if (confirm("Supprimer cette catégorie ?")) {
      onCategoriesChange(categories.filter(c => c.id !== id));
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row justify-between items-end gap-6 border-b border-slate-100 pb-8">
        <div className="flex items-start gap-5">
          <div className="p-4 bg-slate-900 rounded-[20px] text-[#FF6B35] shadow-lg shadow-orange-500/10">
            <Book className="w-10 h-10" />
          </div>
          <div>
            <h1 className="text-4xl font-black text-slate-900 tracking-tight font-logo uppercase">Documentation Technique</h1>
            <p className="text-slate-500 text-sm font-medium mt-1 flex items-center gap-2">
                <FileType className="w-4 h-4 text-[#FF6B35]" />
                Accédez aux fiches techniques, guides et normes RBQ en vigueur.
            </p>
          </div>
        </div>
        
        {role === 'admin' && (
          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <Button variant="secondary" onClick={() => setIsManageCategoriesOpen(true)} className="h-12 border-slate-200 px-5 font-black text-xs uppercase tracking-widest bg-white">
              <Settings className="w-4 h-4 text-slate-400" /> Gérer les catégories
            </Button>
            
            <div className="relative group flex-1 md:flex-none">
              <div className="flex gap-2">
                 <select 
                   className="h-12 px-4 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#FF6B35]/20 focus:border-[#FF6B35] transition-all min-w-[160px]" 
                   value={uploadCategoryId} 
                   onChange={(e) => setUploadCategoryId(e.target.value)}
                 >
                   <option value="">Choisir catégorie...</option>
                   {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                 </select>
                 
                 <Button 
                    onClick={() => fileInputRef.current?.click()} 
                    className="h-12 bg-[#FF6B35] text-white hover:bg-[#e65a25] shadow-lg shadow-orange-500/20 px-6 font-black text-xs uppercase tracking-widest whitespace-nowrap" 
                    disabled={!uploadCategoryId || isUploading}
                 >
                    {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} 
                    Ajouter Document
                 </Button>
              </div>
              <input type="file" ref={fileInputRef} className="hidden" multiple onChange={handleFileUpload} accept=".pdf,image/*" />
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* SIDEBAR CATEGORIES */}
        <div className="lg:w-72 shrink-0 space-y-2">
          <div className="flex items-center gap-2 mb-4 px-2">
              <Filter className="w-4 h-4 text-[#FF6B35]" />
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Filtrer par type</span>
          </div>
          
          <button 
            onClick={() => setSelectedCategoryId('all')}
            className={`w-full flex items-center justify-between gap-3 px-5 py-4 rounded-2xl text-sm font-black transition-all group ${selectedCategoryId === 'all' ? 'bg-slate-900 text-white shadow-xl shadow-slate-200' : 'text-slate-500 hover:bg-white hover:shadow-md hover:text-slate-800'}`}
          >
            <div className="flex items-center gap-3">
                <Layers className={`w-4 h-4 ${selectedCategoryId === 'all' ? 'text-[#FF6B35]' : 'text-slate-400 group-hover:text-[#FF6B35]'}`} /> 
                <span>Tous les documents</span>
            </div>
            <span className={`text-[10px] px-2 py-0.5 rounded-full ${selectedCategoryId === 'all' ? 'bg-white/10 text-white' : 'bg-slate-100 text-slate-400'}`}>
                {documents.length}
            </span>
          </button>
          
          <div className="h-px bg-slate-200/60 mx-4 my-4"></div>
          
          <div className="space-y-1">
              {categories.map(cat => {
                const count = documents.filter(d => d.categoryId === cat.id).length;
                return (
                    <button 
                      key={cat.id}
                      onClick={() => setSelectedCategoryId(cat.id)}
                      className={`w-full flex items-center justify-between gap-3 px-5 py-4 rounded-2xl text-sm font-black transition-all group ${selectedCategoryId === cat.id ? 'bg-[#FF6B35] text-white shadow-xl shadow-orange-200' : 'text-slate-500 hover:bg-white hover:shadow-md hover:text-slate-800'}`}
                    >
                      <div className="flex items-center gap-3">
                          <Folder className={`w-4 h-4 ${selectedCategoryId === cat.id ? 'text-white' : 'text-slate-400 group-hover:text-[#FF6B35]'}`} /> 
                          <span>{cat.name}</span>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full ${selectedCategoryId === cat.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-400'}`}>
                        {count}
                      </span>
                    </button>
                );
              })}
          </div>
          
          {categories.length === 0 && (
             <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                <p className="text-xs text-slate-400 font-bold uppercase tracking-wider italic">Aucune catégorie</p>
             </div>
          )}
        </div>

        {/* CONTENT AREA */}
        <div className="flex-1 space-y-6">
          {/* SEARCH BAR */}
          <div className="relative group">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300 group-focus-within:text-[#FF6B35] transition-colors" />
            <input 
              type="text" 
              placeholder="Rechercher un document par mot-clé..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-14 pr-6 py-4 bg-white border-2 border-slate-100 rounded-2xl focus:outline-none focus:border-[#FF6B35] focus:shadow-lg focus:shadow-orange-500/5 transition-all text-sm font-medium shadow-sm"
            />
          </div>

          {/* GRID OF DOCUMENTS */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredDocs.map(doc => (
              <Card key={doc.id} className="group hover:border-[#FF6B35]/30 transition-all flex flex-col hover:shadow-2xl hover:shadow-slate-200 overflow-hidden border-slate-100">
                <div className="p-6 flex-1">
                  <div className="flex items-start gap-4 mb-4">
                    <div className={`p-3.5 rounded-2xl transition-colors ${doc.fileType.includes('pdf') ? 'bg-red-50 text-red-500' : 'bg-orange-50 text-[#FF6B35]'}`}>
                      <FileText className="w-7 h-7" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1.5">
                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-[0.15em] bg-slate-50 px-2 py-0.5 rounded border border-slate-100">
                            {categories.find(c => c.id === doc.categoryId)?.name || 'Sans catégorie'}
                          </span>
                      </div>
                      <h4 className="font-black text-slate-800 text-sm leading-snug break-words group-hover:text-[#FF6B35] transition-colors" title={doc.name}>{doc.name}</h4>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-50">
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                        Ajouté le {new Date(doc.uploadDate).toLocaleDateString()}
                      </p>
                      <span className="text-[10px] font-black text-slate-300 uppercase italic">
                        {doc.fileType.split('/')[1]?.toUpperCase() || 'FILE'}
                      </span>
                  </div>
                </div>
                <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-100 flex justify-between items-center group-hover:bg-white transition-colors">
                  <div className="flex gap-2">
                    <button 
                        onClick={() => viewDocument(doc)} 
                        className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-[10px] font-black uppercase text-slate-600 hover:text-white hover:bg-slate-900 hover:border-slate-900 transition-all shadow-sm"
                    >
                      <Eye className="w-3.5 h-3.5" /> Consulter
                    </button>
                  </div>
                  {role === 'admin' && (
                    <button 
                        onClick={() => deleteDocument(doc.id)} 
                        className="p-2.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                        title="Supprimer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </Card>
            ))}
            
            {filteredDocs.length === 0 && (
              <div className="col-span-full py-24 flex flex-col items-center justify-center bg-white rounded-[32px] border-2 border-dashed border-slate-100 text-slate-300">
                <div className="p-6 bg-slate-50 rounded-full mb-4">
                    <Search className="w-12 h-12 opacity-20" />
                </div>
                <p className="text-sm font-black uppercase tracking-widest mb-1">Aucun document trouvé</p>
                <p className="text-xs font-medium text-slate-400">Essayez une autre recherche ou catégorie.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODAL CATEGORIES */}
      {isManageCategoriesOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-md" onClick={() => setIsManageCategoriesOpen(false)}></div>
          <Card className="relative w-full max-w-xl bg-white shadow-2xl p-0 overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="bg-slate-900 p-7 flex justify-between items-center text-white">
              <div className="flex items-center gap-4">
                  <div className="p-2 bg-slate-800 rounded-lg text-[#FF6B35]">
                      <Settings className="w-6 h-6" />
                  </div>
                  <div>
                      <h3 className="text-xl font-black uppercase tracking-tight font-logo">Gérer les catégories</h3>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Organisation documentaire</p>
                  </div>
              </div>
              <button onClick={() => setIsManageCategoriesOpen(false)} className="p-2 hover:bg-white/10 rounded-full transition-colors"><X className="w-6 h-6" /></button>
            </div>
            
            <div className="p-8 space-y-8">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Nom de la nouvelle catégorie</label>
                <div className="flex gap-3">
                    <input 
                    className="flex-1 px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold outline-none focus:border-[#FF6B35] focus:bg-white transition-all"
                    placeholder="Ex: Guides de pose, Fiches produit..."
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addCategory()}
                    />
                    <Button onClick={addCategory} disabled={!newCategoryName.trim()} className="px-6 h-auto bg-[#FF6B35] hover:bg-[#e65a25]">
                        <Plus className="w-5 h-5" />
                    </Button>
                </div>
              </div>
              
              <div className="space-y-3">
                <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Catégories actives</span>
                    <div className="h-px flex-1 bg-slate-100"></div>
                </div>
                <div className="space-y-2 max-h-[350px] overflow-y-auto pr-3 custom-scrollbar">
                    {categories.map(cat => (
                    <div key={cat.id} className="flex justify-between items-center p-4 bg-white border border-slate-100 rounded-2xl shadow-sm hover:border-orange-100 transition-all group">
                        <div className="flex items-center gap-3">
                            <Folder className="w-4 h-4 text-slate-400 group-hover:text-[#FF6B35] transition-colors" />
                            <span className="text-sm font-bold text-slate-700">{cat.name}</span>
                        </div>
                        <button 
                            onClick={() => removeCategory(cat.id)} 
                            className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                            title="Supprimer la catégorie"
                        >
                            <Trash2 className="w-4 h-4" />
                        </button>
                    </div>
                    ))}
                    {categories.length === 0 && (
                        <p className="text-center py-8 text-slate-300 italic text-sm">Aucune catégorie pour le moment.</p>
                    )}
                </div>
              </div>
            </div>
            
            <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-end">
              <Button variant="secondary" onClick={() => setIsManageCategoriesOpen(false)} className="px-8 font-black text-xs uppercase tracking-widest">Terminer</Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

export default TechnicalDocsModule;
