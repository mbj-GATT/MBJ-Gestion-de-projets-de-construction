
import React, { useState, useRef } from 'react';
import { Project, ProjectDocument, UserRole } from '../types';
import { Card, Button } from './UI';
import { FolderOpen, Upload, Plus, Loader2, FileText, File, Eye, Trash2, Paperclip } from 'lucide-react';
import { dbService } from '../services/dbService';

interface SignedDocumentsModuleProps {
  project: Project;
  onDocumentsChange: (documents: ProjectDocument[]) => void;
  role?: UserRole;
}

const SignedDocumentsModule: React.FC<SignedDocumentsModuleProps> = ({ project, onDocumentsChange, role = 'worker' }) => {
  const canEditDocs = role === 'admin' || role === 'vendeur';
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [docCategory, setDocCategory] = useState<'Contrat Signé' | 'Facture Interne' | 'Facture Externe' | 'Plan d\'exécution' | 'Autre'>('Contrat Signé');
  const docInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = event.target.files;
      if (!files || !files.length) return;
      setIsUploadingDoc(true);

      const newDocs: ProjectDocument[] = [];
      for (const file of Array.from(files) as File[]) {
          // Lecture en DataURL pour stockage
          const dataUrl = await new Promise<string>(res => {
              const reader = new FileReader();
              reader.onload = () => res(reader.result as string);
              reader.readAsDataURL(file);
          });

          // Création ID unique
          const id = `doc-${Date.now()}-${file.name}`;
          
          // Stockage dans IndexedDB (comme les médias)
          try {
              await dbService.saveMedia(id, dataUrl); // On réutilise le store media pour simplifier
              
              newDocs.push({
                  id: id,
                  name: file.name,
                  category: docCategory,
                  url: `indexeddb:${id}`,
                  uploadDate: new Date().toISOString(),
                  fileType: file.type
              });
          } catch (e) {
              console.error("Erreur sauvegarde document", e);
              alert("Erreur lors de la sauvegarde du document.");
          }
      }

      onDocumentsChange([...(project.documents || []), ...newDocs]);
      setIsUploadingDoc(false);
      if (docInputRef.current) docInputRef.current.value = '';
  };

  const deleteDocument = async (id: string) => {
      if (confirm('Supprimer ce document ?')) {
          const docId = id.replace('indexeddb:', ''); // Au cas où
          await dbService.deleteMedia(docId); // Nettoyage IDB
          onDocumentsChange((project.documents || []).filter(d => d.id !== id));
      }
  };

  const viewDocument = async (doc: ProjectDocument) => {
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
            win.location.href = blobUrl;
          } catch (error) {
            console.error("Erreur d'affichage document", error);
            win.close();
          }
      } else {
          win.close();
      }
  };

  return (
    <Card className="p-4 lg:p-8">
        <h3 className="text-xl font-black text-slate-800 mb-6 flex items-center gap-2">
            <FolderOpen className="w-6 h-6 text-[#FF6B35]" />
            Documents Complémentaires
        </h3>

        <div className={`grid grid-cols-1 ${canEditDocs ? 'lg:grid-cols-3' : ''} gap-8`}>
            {/* Upload Zone - Admin & Vendeur uniquement */}
            {canEditDocs && (
            <div className="lg:col-span-1">
                <div className="bg-slate-50 rounded-[20px] border-2 border-dashed border-slate-200 p-6 flex flex-col items-center justify-center text-center h-full min-h-[250px]">
                    <input 
                        type="file" 
                        ref={docInputRef}
                        className="hidden" 
                        onChange={handleFileChange}
                        accept=".pdf,image/*"
                        multiple
                    />
                    <div className="p-3 bg-blue-50 rounded-full text-blue-500 mb-3">
                        <Upload className="w-6 h-6" />
                    </div>
                    <h4 className="text-sm font-black text-slate-800 mb-1">Ajouter un Document</h4>
                    <p className="text-[10px] text-slate-400 mb-4">PDF, Images (JPG, PNG)</p>
                    
                    <div className="w-full mb-3 text-left">
                        <select 
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 outline-none cursor-pointer"
                            value={docCategory}
                            onChange={(e) => setDocCategory(e.target.value as any)}
                        >
                            <option value="Contrat Signé">Contrat Signé</option>
                            <option value="Facture Interne">Facture Interne</option>
                            <option value="Facture Externe">Facture Externe</option>
                            <option value="Plan d'exécution">Plan d'exécution</option>
                            <option value="Autre">Autre</option>
                        </select>
                    </div>

                    <Button 
                        onClick={() => docInputRef.current?.click()} 
                        disabled={isUploadingDoc}
                        className="w-full h-10 text-xs"
                    >
                        {isUploadingDoc ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                        Sélectionner Fichier
                    </Button>
                </div>
            </div>
            )}

            {/* List */}
            <div className={canEditDocs ? 'lg:col-span-2' : ''}>
                <div className="space-y-3 overflow-y-auto max-h-[400px] pr-2">
                    {(project.documents || []).map((doc) => (
                        <div key={doc.id} className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-xl hover:border-orange-200 hover:shadow-sm transition-all group">
                            <div className="flex items-center gap-3 overflow-hidden">
                                <div className={`p-2.5 rounded-lg shrink-0 ${doc.fileType.includes('pdf') ? 'bg-red-50 text-red-500' : 'bg-blue-50 text-blue-500'}`}>
                                    {doc.fileType.includes('pdf') ? <FileText className="w-5 h-5" /> : <File className="w-5 h-5" />}
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 mb-0.5">
                                        <span className="text-[9px] font-black uppercase tracking-wider bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded whitespace-nowrap">
                                            {doc.category}
                                        </span>
                                        <span className="text-[9px] text-slate-300 whitespace-nowrap">
                                            {new Date(doc.uploadDate).toLocaleDateString()}
                                        </span>
                                    </div>
                                    <p className="font-bold text-slate-800 text-xs truncate" title={doc.name}>
                                        {doc.name}
                                    </p>
                                </div>
                            </div>
                            <div className="flex gap-1 shrink-0">
                                <button 
                                    onClick={() => viewDocument(doc)}
                                    className="p-2 text-slate-400 hover:text-[#FF6B35] hover:bg-orange-50 rounded-lg transition-colors"
                                    title="Voir"
                                >
                                    <Eye className="w-4 h-4" />
                                </button>
                                {canEditDocs && (
                                  <button 
                                      onClick={() => deleteDocument(doc.id)}
                                      className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                      title="Supprimer"
                                  >
                                      <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                            </div>
                        </div>
                    ))}
                    {(!project.documents || project.documents.length === 0) && (
                        <div className="flex flex-col items-center justify-center h-40 text-slate-300 gap-2 border border-dashed border-slate-100 rounded-xl bg-slate-50/50">
                            <Paperclip className="w-6 h-6 opacity-50" />
                            <p className="text-xs font-bold italic">Aucun document archivé</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    </Card>
  );
};

export default SignedDocumentsModule;
