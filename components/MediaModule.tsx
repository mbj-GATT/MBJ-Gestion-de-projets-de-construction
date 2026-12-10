
import React, { useState, useRef, useEffect } from 'react';
import { ProjectMedia, MediaStage, UserRole } from '../types';
import { Card, Button } from './UI';
import { Camera, Trash2, Share2, Loader2, ImagePlus, FolderSearch, FileImage, Video, Plus, UploadCloud, X, Maximize2, Aperture, Film } from 'lucide-react';
import { dbService } from '../services/dbService';

const MediaItem: React.FC<{ media: ProjectMedia, onDelete: (id: string) => void, onPreview: (url: string) => void, role: UserRole }> = ({ media, onDelete, onPreview, role }) => {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const fetchMedia = async () => {
      setIsLoading(true);
      if (media.url.startsWith('indexeddb:')) {
        const mediaId = media.url.split(':')[1];
        try {
          const data = await dbService.getMedia(mediaId);
          if (isMounted) setResolvedUrl(data);
        } catch (error) {
          console.error("Erreur IndexedDB:", error);
        }
      } else {
        setResolvedUrl(media.url);
      }
      if(isMounted) setIsLoading(false);
    };
    fetchMedia();
    return () => { isMounted = false; };
  }, [media.url]);

  return (
    <div 
      onClick={() => resolvedUrl && onPreview(resolvedUrl)}
      className="relative group overflow-hidden border border-slate-100 rounded-[20px] bg-white shadow-sm hover:shadow-md transition-shadow cursor-pointer"
    >
      <div className="absolute top-3 left-3 z-10 pointer-events-none">
          <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider text-white ${
            media.stage === MediaStage.BEFORE
              ? 'bg-amber-500'
              : media.stage === MediaStage.DURING
                ? 'bg-blue-500'
                : 'bg-emerald-500'
          }`}>
              {media.stage}
          </span>
      </div>
      
      {/* Overlay au survol avec icône d'agrandissement */}
      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors z-[5] flex items-center justify-center">
         <Maximize2 className="text-white opacity-0 group-hover:opacity-100 transition-opacity w-8 h-8 drop-shadow-md" />
      </div>

      <div className="w-full h-40 bg-slate-50 flex items-center justify-center overflow-hidden">
        {isLoading ? <Loader2 className="w-6 h-6 text-slate-300 animate-spin" />
         : resolvedUrl ? (
          media.type === 'image' ? <img src={resolvedUrl} alt={media.description} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                                : <video src={resolvedUrl} className="w-full h-full object-cover" />
        ) : <FileImage className="w-8 h-8 text-slate-300" />}
      </div>
      
      <div className="p-4 bg-white relative z-10" onClick={(e) => e.stopPropagation()}>
         <div className="flex justify-between items-start">
             <div>
                <p className="text-[10px] font-bold text-slate-300 uppercase tracking-wider mb-1">{media.timestamp}</p>
                <p className="text-xs font-bold text-slate-700 truncate w-32">{media.description}</p>
             </div>
             {role === 'admin' && (
                <div className="flex gap-2">
                     <button onClick={() => onDelete(media.id)} className="text-slate-300 hover:text-red-500 transition-colors"><Trash2 className="w-4 h-4" /></button>
                     <button className="text-slate-300 hover:text-blue-500 transition-colors"><Share2 className="w-4 h-4" /></button>
                </div>
             )}
         </div>
      </div>
    </div>
  );
};

interface MediaModuleProps {
  media: ProjectMedia[];
  onMediaChange: (media: ProjectMedia[]) => void;
  role: UserRole;
  singleStageMode?: MediaStage;
}

const MediaModule: React.FC<MediaModuleProps> = ({ media, onMediaChange, role, singleStageMode }) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [filter, setFilter] = useState<'ALL' | MediaStage>(singleStageMode || 'ALL');
  const [previewMedia, setPreviewMedia] = useState<{ url: string, type: 'image' | 'video' } | null>(null);
  
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraPhotoInputRef = useRef<HTMLInputElement>(null);
  const cameraVideoInputRef = useRef<HTMLInputElement>(null);
  const uploadStageRef = useRef<MediaStage>(singleStageMode || MediaStage.BEFORE);

  const canUploadBefore = role === 'admin' || role === 'vendeur';
  const canUploadDuringAndAfter = role === 'admin' || role === 'vendeur' || role === 'team_leader';

  const isStageAllowedForUpload = (stage: MediaStage) => {
    if (singleStageMode && stage !== singleStageMode) return false;
    if (stage === MediaStage.BEFORE) return canUploadBefore;
    return canUploadDuringAndAfter;
  };

  const canUploadMedia = singleStageMode
    ? isStageAllowedForUpload(singleStageMode)
    : (canUploadBefore || canUploadDuringAndAfter);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || !files.length) return;

    // Use the ref to get the stage, which is more reliable than dataset in some React contexts
    const stage = uploadStageRef.current;
    if (!isStageAllowedForUpload(stage)) return;

    setIsProcessing(true);
    
    const newMediaItems: ProjectMedia[] = [];
    for (const file of Array.from(files)) {
      const dataUrl = await new Promise<string>(res => {
        const reader = new FileReader();
        reader.onload = () => res(reader.result as string);
        reader.readAsDataURL(file as Blob);
      });
      const id = `${Date.now()}-${(file as File).name}`;
      await dbService.saveMedia(id, dataUrl);
      newMediaItems.push({
        id, url: `indexeddb:${id}`, type: (file as File).type.startsWith('video') ? 'video' : 'image',
        stage, timestamp: new Date().toLocaleString(), description: `${stage} prise le ${new Date().toLocaleDateString()}`
      });
    }
    
    onMediaChange([...media, ...newMediaItems]);
    setIsProcessing(false);
    
    // Reset values to allow re-selection of same file if needed
    if (galleryInputRef.current) galleryInputRef.current.value = '';
    if (cameraPhotoInputRef.current) cameraPhotoInputRef.current.value = '';
    if (cameraVideoInputRef.current) cameraVideoInputRef.current.value = '';
  };

  const handleDeleteMedia = async (id: string) => {
    if (role !== 'admin') return;
    await dbService.deleteMedia(id.replace('indexeddb:', ''));
    onMediaChange(media.filter(item => item.id !== id));
  };

  const triggerGallery = (stage: MediaStage) => {
    if (!isStageAllowedForUpload(stage)) return;
    uploadStageRef.current = stage;
    galleryInputRef.current?.click();
  };

  const triggerCameraPhoto = (stage: MediaStage) => {
    if (!isStageAllowedForUpload(stage)) return;
    uploadStageRef.current = stage;
    cameraPhotoInputRef.current?.click();
  };

  const triggerCameraVideo = (stage: MediaStage) => {
    if (!isStageAllowedForUpload(stage)) return;
    uploadStageRef.current = stage;
    cameraVideoInputRef.current?.click();
  };

  const filteredMedia = media.filter(m => (singleStageMode ? m.stage === singleStageMode : (filter === 'ALL' || m.stage === filter)));

  return (
    <Card className="p-4 lg:p-8 pb-12">
      {/* Inputs cachés mais accessibles (width/height 0 au lieu de display:none pour compatibilité iOS) */}
      {canUploadMedia && (
        <>
          <input type="file" ref={galleryInputRef} style={{opacity: 0, width: 0, height: 0, position: 'absolute'}} accept="image/*,video/*" multiple onChange={handleFileChange} />
          <input type="file" ref={cameraPhotoInputRef} style={{opacity: 0, width: 0, height: 0, position: 'absolute'}} accept="image/*" capture="environment" onChange={handleFileChange} />
          <input type="file" ref={cameraVideoInputRef} style={{opacity: 0, width: 0, height: 0, position: 'absolute'}} accept="video/*" capture="environment" onChange={handleFileChange} />
        </>
      )}
       
       <h3 className="text-xl font-black text-slate-800 mb-6 flex items-center gap-2">
        <Camera className="w-6 h-6 text-[#FF6B35]" />
        Documentation Photo & Vidéo {singleStageMode ? `(${singleStageMode})` : ''}
      </h3>

      {!singleStageMode && (
        <div className="flex flex-col md:flex-row items-center justify-between bg-white border-b border-slate-100 pb-1 mb-8 gap-4 md:gap-0">
             <div className="flex gap-2 md:gap-4 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
                 <button 
                  onClick={() => setFilter('ALL')}
                  className={`px-4 md:px-6 py-2 text-xs font-black uppercase rounded-lg tracking-wider transition-all whitespace-nowrap ${filter === 'ALL' ? 'bg-slate-900 text-white' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
                 >
                  Tous
                 </button>
                 <button 
                  onClick={() => setFilter(MediaStage.BEFORE)}
                  className={`px-4 md:px-6 py-2 text-xs font-black uppercase rounded-lg tracking-wider transition-all whitespace-nowrap ${filter === MediaStage.BEFORE ? 'bg-amber-500 text-white shadow-md shadow-amber-200' : 'text-slate-400 hover:text-amber-500 hover:bg-amber-50'}`}
                 >
                  Avant
                 </button>
                 <button 
                  onClick={() => setFilter(MediaStage.DURING)}
                  className={`px-4 md:px-6 py-2 text-xs font-black uppercase rounded-lg tracking-wider transition-all whitespace-nowrap ${filter === MediaStage.DURING ? 'bg-blue-500 text-white shadow-md shadow-blue-200' : 'text-slate-400 hover:text-blue-500 hover:bg-blue-50'}`}
                 >
                  En cours
                 </button>
                 <button 
                  onClick={() => setFilter(MediaStage.AFTER)}
                  className={`px-4 md:px-6 py-2 text-xs font-black uppercase rounded-lg tracking-wider transition-all whitespace-nowrap ${filter === MediaStage.AFTER ? 'bg-emerald-500 text-white shadow-md shadow-emerald-200' : 'text-slate-400 hover:text-emerald-500 hover:bg-emerald-50'}`}
                 >
                  Après
                 </button>
             </div>
        </div>
      )}
      
      <div className={`grid grid-cols-1 ${canUploadMedia ? 'lg:grid-cols-3' : ''} gap-8`}>
        
        {/* Upload Zone (Left Panel) - Admin, Vendeur (Avant/En cours/Après) et Chef de chantier (En cours/Après) */}
        {canUploadMedia && (
        <div className="lg:col-span-1">
             <div className="border-2 border-dashed border-slate-200 rounded-[30px] p-6 lg:p-8 flex flex-col items-center justify-center text-center bg-slate-50/30">
                 <FolderSearch className="w-12 h-12 text-slate-300 mb-4" />
                 <p className="text-sm font-black text-slate-400 uppercase tracking-widest mb-8">Sélectionner ou Capturer</p>
                 
                 <div className="w-full space-y-5">
                     {/* SECTION AVANT */}
                     {isStageAllowedForUpload(MediaStage.BEFORE) && (
                         <div className="bg-amber-50/50 rounded-2xl border border-amber-100 p-3">
                            <div className="text-[10px] font-black text-amber-500 uppercase tracking-wider mb-2 text-center">Avant</div>
                            <div className="grid grid-cols-3 gap-2">
                                 <button onClick={() => triggerCameraPhoto(MediaStage.BEFORE)} className="bg-white p-2 rounded-xl shadow-sm border border-amber-100 hover:bg-amber-500 hover:text-white hover:border-amber-500 transition-all flex flex-col items-center justify-center gap-1 text-amber-600 h-16">
                                     <Aperture className="w-4 h-4" />
                                     <span className="text-[8px] font-bold uppercase">Photo</span>
                                 </button>
                                 <button onClick={() => triggerCameraVideo(MediaStage.BEFORE)} className="bg-white p-2 rounded-xl shadow-sm border border-amber-100 hover:bg-amber-500 hover:text-white hover:border-amber-500 transition-all flex flex-col items-center justify-center gap-1 text-amber-600 h-16">
                                     <Film className="w-4 h-4" />
                                     <span className="text-[8px] font-bold uppercase">Vidéo</span>
                                 </button>
                                 <button onClick={() => triggerGallery(MediaStage.BEFORE)} className="bg-white p-2 rounded-xl shadow-sm border border-amber-100 hover:bg-amber-500 hover:text-white hover:border-amber-500 transition-all flex flex-col items-center justify-center gap-1 text-amber-600 h-16">
                                     <ImagePlus className="w-4 h-4" />
                                     <span className="text-[8px] font-bold uppercase">Galerie</span>
                                 </button>
                            </div>
                         </div>
                     )}

                     {/* SECTION EN COURS DE TRAVAUX */}
                     {isStageAllowedForUpload(MediaStage.DURING) && (
                         <div className="bg-blue-50/50 rounded-2xl border border-blue-100 p-3">
                            <div className="text-[10px] font-black text-blue-600 uppercase tracking-wider mb-2 text-center">En cours de travaux</div>
                            <div className="grid grid-cols-3 gap-2">
                                 <button onClick={() => triggerCameraPhoto(MediaStage.DURING)} className="bg-white p-2 rounded-xl shadow-sm border border-blue-100 hover:bg-blue-500 hover:text-white hover:border-blue-500 transition-all flex flex-col items-center justify-center gap-1 text-blue-600 h-16">
                                     <Aperture className="w-4 h-4" />
                                     <span className="text-[8px] font-bold uppercase">Photo</span>
                                 </button>
                                 <button onClick={() => triggerCameraVideo(MediaStage.DURING)} className="bg-white p-2 rounded-xl shadow-sm border border-blue-100 hover:bg-blue-500 hover:text-white hover:border-blue-500 transition-all flex flex-col items-center justify-center gap-1 text-blue-600 h-16">
                                     <Film className="w-4 h-4" />
                                     <span className="text-[8px] font-bold uppercase">Vidéo</span>
                                 </button>
                                 <button onClick={() => triggerGallery(MediaStage.DURING)} className="bg-white p-2 rounded-xl shadow-sm border border-blue-100 hover:bg-blue-500 hover:text-white hover:border-blue-500 transition-all flex flex-col items-center justify-center gap-1 text-blue-600 h-16">
                                     <ImagePlus className="w-4 h-4" />
                                     <span className="text-[8px] font-bold uppercase">Galerie</span>
                                 </button>
                            </div>
                         </div>
                     )}

                     {/* SECTION APRÈS / FIN DES TRAVAUX */}
                     {isStageAllowedForUpload(MediaStage.AFTER) && (
                         <div className="bg-emerald-50/50 rounded-2xl border border-emerald-100 p-3">
                            <div className="text-[10px] font-black text-emerald-600 uppercase tracking-wider mb-2 text-center">Après (Fin des travaux)</div>
                            <div className="grid grid-cols-3 gap-2">
                                 <button onClick={() => triggerCameraPhoto(MediaStage.AFTER)} className="bg-white p-2 rounded-xl shadow-sm border border-emerald-100 hover:bg-emerald-500 hover:text-white hover:border-emerald-500 transition-all flex flex-col items-center justify-center gap-1 text-emerald-600 h-16">
                                     <Aperture className="w-4 h-4" />
                                     <span className="text-[8px] font-bold uppercase">Photo</span>
                                 </button>
                                 <button onClick={() => triggerCameraVideo(MediaStage.AFTER)} className="bg-white p-2 rounded-xl shadow-sm border border-emerald-100 hover:bg-emerald-500 hover:text-white hover:border-emerald-500 transition-all flex flex-col items-center justify-center gap-1 text-emerald-600 h-16">
                                     <Film className="w-4 h-4" />
                                     <span className="text-[8px] font-bold uppercase">Vidéo</span>
                                 </button>
                                 <button onClick={() => triggerGallery(MediaStage.AFTER)} className="bg-white p-2 rounded-xl shadow-sm border border-emerald-100 hover:bg-emerald-500 hover:text-white hover:border-emerald-500 transition-all flex flex-col items-center justify-center gap-1 text-emerald-600 h-16">
                                     <ImagePlus className="w-4 h-4" />
                                     <span className="text-[8px] font-bold uppercase">Galerie</span>
                                 </button>
                            </div>
                         </div>
                     )}
                 </div>
             </div>
        </div>
        )}

        {/* Gallery Grid (Right Panel) */}
        <div className={canUploadMedia ? 'lg:col-span-2' : ''}>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[600px] overflow-y-auto pr-2 pb-4">
               {filteredMedia.map(m => (
                  <MediaItem 
                    key={m.id} 
                    media={m} 
                    onDelete={() => handleDeleteMedia(m.id)} 
                    onPreview={(url) => setPreviewMedia({ url, type: m.type })}
                    role={role}
                  />
               ))}
               {filteredMedia.length === 0 && !isProcessing && (
                   <div className="col-span-full h-40 flex flex-col items-center justify-center text-slate-300 gap-2">
                       <ImagePlus className="w-8 h-8 opacity-20" />
                       <span className="text-sm font-bold italic">
                         {filter === 'ALL' && !singleStageMode ? 'Aucun média pour le moment.' : `Aucun média "${singleStageMode || filter}"`}
                       </span>
                   </div>
               )}
           </div>
        </div>

      </div>
      
      {isProcessing && <div className="mt-4 text-center text-sm font-bold text-[#FF6B35] animate-pulse">Importation et compression en cours...</div>}

      {/* Lightbox / Preview Modal */}
      {previewMedia && (
        <div 
          className="fixed inset-0 z-[100] bg-slate-900/90 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setPreviewMedia(null)}
        >
          <button 
            className="absolute top-6 right-6 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors z-50"
            onClick={() => setPreviewMedia(null)}
          >
            <X className="w-8 h-8" />
          </button>
          
          <div className="relative max-w-[95vw] max-h-[90vh] rounded-lg overflow-hidden shadow-2xl" onClick={e => e.stopPropagation()}>
             {previewMedia.type === 'image' ? (
                <img src={previewMedia.url} className="max-w-full max-h-[85vh] object-contain rounded-lg" alt="Aperçu" />
             ) : (
                <video src={previewMedia.url} className="max-w-full max-h-[85vh] rounded-lg" controls autoPlay />
             )}
          </div>
        </div>
      )}
    </Card>
  );
};

export default MediaModule;
