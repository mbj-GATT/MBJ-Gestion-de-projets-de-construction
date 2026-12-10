import React, { useState, useRef, useEffect } from 'react';
import { ProjectMedia, MediaStage, UserRole } from '../../types';
import { dbService } from '../../services/dbService';
import {
  Camera,
  Film,
  ImagePlus,
  Loader2,
  FileImage,
  X,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Play,
  Check,
} from 'lucide-react';

interface MobileMediaTileProps {
  media: ProjectMedia;
  onOpen: (media: ProjectMedia, resolvedUrl: string) => void;
}

const STAGE_STYLES: Record<MediaStage, { text: string; dotBg: string; ring: string }> = {
  [MediaStage.BEFORE]: {
    text: 'text-amber-300',
    dotBg: 'bg-amber-500',
    ring: 'border-amber-500 bg-amber-50 text-amber-900',
  },
  [MediaStage.DURING]: {
    text: 'text-blue-300',
    dotBg: 'bg-blue-500',
    ring: 'border-blue-500 bg-blue-50 text-blue-900',
  },
  [MediaStage.AFTER]: {
    text: 'text-emerald-300',
    dotBg: 'bg-emerald-500',
    ring: 'border-emerald-500 bg-emerald-50 text-emerald-900',
  },
};

const STAGE_UPLOAD_LABELS: Record<MediaStage, { title: string; hint: string }> = {
  [MediaStage.BEFORE]: {
    title: 'Avant travaux',
    hint: 'État initial du chantier',
  },
  [MediaStage.DURING]: {
    title: 'En cours de travaux',
    hint: 'Avancement et étapes clés',
  },
  [MediaStage.AFTER]: {
    title: 'Après (Fin des travaux)',
    hint: 'Résultat final livré',
  },
};

const MobileMediaTile: React.FC<MobileMediaTileProps> = ({ media, onOpen }) => {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setIsLoading(true);
      if (media.url.startsWith('indexeddb:')) {
        const mediaId = media.url.split(':')[1];
        try {
          const data = await dbService.getMedia(mediaId);
          if (mounted) setResolvedUrl(data);
        } catch (err) {
          console.error('Erreur IndexedDB:', err);
        }
      } else {
        setResolvedUrl(media.url);
      }
      if (mounted) setIsLoading(false);
    };
    load();
    return () => {
      mounted = false;
    };
  }, [media.url]);

  return (
    <button
      type="button"
      onClick={() => resolvedUrl && onOpen(media, resolvedUrl)}
      className="relative aspect-square w-full rounded-2xl overflow-hidden bg-slate-100 border border-slate-200/80 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B35] active:scale-[0.98] transition-transform"
    >
      {isLoading ? (
        <div className="w-full h-full flex items-center justify-center">
          <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
        </div>
      ) : resolvedUrl ? (
        media.type === 'image' ? (
          <img
            src={resolvedUrl}
            alt={media.description || media.stage}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="relative w-full h-full">
            <video src={resolvedUrl} className="w-full h-full object-cover" muted playsInline />
            <div className="absolute inset-0 flex items-center justify-center bg-black/25">
              <div className="w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center">
                <Play className="w-5 h-5 fill-white ml-0.5" />
              </div>
            </div>
          </div>
        )
      ) : (
        <div className="w-full h-full flex items-center justify-center text-slate-400">
          <FileImage className="w-8 h-8" />
        </div>
      )}

      {/* Measured Scrim for daylight legibility */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent pt-8 pb-2.5 px-3">
        <p className={`text-xs font-bold leading-tight ${STAGE_STYLES[media.stage].text}`}>
          {media.stage}
        </p>
        <p className="text-[11px] text-white/85 truncate mt-0.5 tabular-nums">
          {media.timestamp}
        </p>
      </div>
    </button>
  );
};

interface MobileMediaModuleProps {
  media: ProjectMedia[];
  onMediaChange: (media: ProjectMedia[]) => void;
  role: UserRole;
  openCaptureTrigger?: number;
}

const MobileMediaModule: React.FC<MobileMediaModuleProps> = ({
  media,
  onMediaChange,
  role,
  openCaptureTrigger = 0,
}) => {
  const [filter, setFilter] = useState<'ALL' | MediaStage>('ALL');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCaptureSheetOpen, setIsCaptureSheetOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [lightboxState, setLightboxState] = useState<{
    index: number;
    url: string;
  } | null>(null);

  const canUploadBefore = role === 'admin' || role === 'vendeur';
  const canUploadDuringAndAfter = role === 'admin' || role === 'vendeur' || role === 'team_leader';
  const canUploadMedia = canUploadBefore || canUploadDuringAndAfter;

  const allowedStages: MediaStage[] = [
    ...(canUploadBefore ? [MediaStage.BEFORE] : []),
    ...(canUploadDuringAndAfter ? [MediaStage.DURING, MediaStage.AFTER] : []),
  ];

  const [selectedStage, setSelectedStage] = useState<MediaStage>(
    canUploadBefore ? MediaStage.BEFORE : MediaStage.DURING
  );

  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraPhotoInputRef = useRef<HTMLInputElement>(null);
  const cameraVideoInputRef = useRef<HTMLInputElement>(null);
  const uploadStageRef = useRef<MediaStage>(selectedStage);

  useEffect(() => {
    if (!allowedStages.includes(selectedStage) && allowedStages.length > 0) {
      setSelectedStage(allowedStages[0]);
      uploadStageRef.current = allowedStages[0];
    }
  }, [role]);

  useEffect(() => {
    if (openCaptureTrigger > 0 && canUploadMedia) {
      setIsCaptureSheetOpen(true);
    }
  }, [openCaptureTrigger, canUploadMedia]);

  const isStageAllowedForUpload = (stage: MediaStage) => {
    if (stage === MediaStage.BEFORE) return canUploadBefore;
    return canUploadDuringAndAfter;
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || !files.length) return;

    const stage = uploadStageRef.current;
    if (!isStageAllowedForUpload(stage)) return;

    setIsCaptureSheetOpen(false);
    setIsProcessing(true);

    const newMediaItems: ProjectMedia[] = [];
    for (const file of Array.from(files)) {
      const dataUrl = await new Promise<string>((res) => {
        const reader = new FileReader();
        reader.onload = () => res(reader.result as string);
        reader.readAsDataURL(file as Blob);
      });
      const id = `${Date.now()}-${(file as File).name}`;
      await dbService.saveMedia(id, dataUrl);
      newMediaItems.push({
        id,
        url: `indexeddb:${id}`,
        type: (file as File).type.startsWith('video') ? 'video' : 'image',
        stage,
        timestamp: new Date().toLocaleString(),
        description: `${stage} prise le ${new Date().toLocaleDateString()}`,
      });
    }

    onMediaChange([...media, ...newMediaItems]);
    setIsProcessing(false);

    if (galleryInputRef.current) galleryInputRef.current.value = '';
    if (cameraPhotoInputRef.current) cameraPhotoInputRef.current.value = '';
    if (cameraVideoInputRef.current) cameraVideoInputRef.current.value = '';
  };

  const triggerCapture = (mode: 'photo' | 'video' | 'gallery') => {
    if (!isStageAllowedForUpload(selectedStage)) return;
    uploadStageRef.current = selectedStage;
    if (mode === 'photo') cameraPhotoInputRef.current?.click();
    else if (mode === 'video') cameraVideoInputRef.current?.click();
    else galleryInputRef.current?.click();
  };

  const handleDeleteMedia = async (id: string) => {
    if (role !== 'admin') return;
    await dbService.deleteMedia(id.replace('indexeddb:', ''));
    onMediaChange(media.filter((item) => item.id !== id));
    setConfirmDeleteId(null);
    setLightboxState(null);
  };

  const filteredMedia = media.filter((m) => filter === 'ALL' || m.stage === filter);

  const counts = {
    ALL: media.length,
    [MediaStage.BEFORE]: media.filter((m) => m.stage === MediaStage.BEFORE).length,
    [MediaStage.DURING]: media.filter((m) => m.stage === MediaStage.DURING).length,
    [MediaStage.AFTER]: media.filter((m) => m.stage === MediaStage.AFTER).length,
  };

  const openLightboxAt = async (index: number) => {
    const item = filteredMedia[index];
    if (!item) return;
    let url = item.url;
    if (item.url.startsWith('indexeddb:')) {
      const data = await dbService.getMedia(item.url.split(':')[1]);
      if (!data) return;
      url = data;
    }
    setConfirmDeleteId(null);
    setLightboxState({ index, url });
  };

  const activeLightboxMedia = lightboxState ? filteredMedia[lightboxState.index] : null;

  return (
    <div className="space-y-4">
      {canUploadMedia && (
        <>
          <input
            type="file"
            ref={galleryInputRef}
            style={{ opacity: 0, width: 0, height: 0, position: 'absolute' }}
            accept="image/*,video/*"
            multiple
            onChange={handleFileChange}
          />
          <input
            type="file"
            ref={cameraPhotoInputRef}
            style={{ opacity: 0, width: 0, height: 0, position: 'absolute' }}
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
          />
          <input
            type="file"
            ref={cameraVideoInputRef}
            style={{ opacity: 0, width: 0, height: 0, position: 'absolute' }}
            accept="video/*"
            capture="environment"
            onChange={handleFileChange}
          />
        </>
      )}

      {/* Primary Mobile Capture CTA */}
      {canUploadMedia && (
        <button
          type="button"
          onClick={() => setIsCaptureSheetOpen(true)}
          className="w-full min-h-[48px] px-4 rounded-2xl bg-[#FF6B35] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-transform"
        >
          <Plus className="w-5 h-5" />
          Ajouter photo ou vidéo
        </button>
      )}

      {/* Segmented Stage Filter Bar */}
      <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-xl">
        {(
          [
            { key: 'ALL', label: 'Tous' },
            { key: MediaStage.BEFORE, label: 'Avant' },
            { key: MediaStage.DURING, label: 'En cours' },
            { key: MediaStage.AFTER, label: 'Après' },
          ] as const
        ).map((tab) => {
          const active = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`min-h-[40px] px-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap flex items-center justify-center gap-1 ${
                active
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 active:text-slate-900'
              }`}
            >
              <span>{tab.label}</span>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {counts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {isProcessing && (
        <div className="py-3 px-4 rounded-xl bg-orange-50 text-[#FF6B35] text-sm font-semibold flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          Enregistrement du média en cours…
        </div>
      )}

      {/* 2-Column Mobile Media Grid */}
      {filteredMedia.length > 0 ? (
        <div className="grid grid-cols-2 gap-3">
          {filteredMedia.map((item, idx) => (
            <MobileMediaTile
              key={item.id}
              media={item}
              onOpen={(_, url) => {
                setConfirmDeleteId(null);
                setLightboxState({ index: idx, url });
              }}
            />
          ))}
        </div>
      ) : (
        !isProcessing && (
          <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-slate-200 bg-white">
            <ImagePlus className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-500">
              {filter === 'ALL'
                ? 'Aucun média enregistré sur ce chantier.'
                : `Aucun média pour l'étape « ${filter} ».`}
            </p>
          </div>
        )
      )}

      {/* Capture Bottom Sheet */}
      {isCaptureSheetOpen && canUploadMedia && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setIsCaptureSheetOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Ajouter un média"
            className="relative bg-white rounded-t-3xl shadow-2xl px-5 pt-3 pb-7 space-y-5 animate-in slide-in-from-bottom duration-200"
          >
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" />

            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Ajouter un média</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Choisissez l'étape puis la source de capture
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCaptureSheetOpen(false)}
                aria-label="Fermer"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 active:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Step 1: Select Stage */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500">1. Étape du chantier</p>
              <div className="space-y-2">
                {allowedStages.map((stage) => {
                  const active = selectedStage === stage;
                  const meta = STAGE_UPLOAD_LABELS[stage];
                  return (
                    <button
                      key={stage}
                      type="button"
                      onClick={() => {
                        setSelectedStage(stage);
                        uploadStageRef.current = stage;
                      }}
                      className={`w-full min-h-[52px] px-4 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-colors ${
                        active
                          ? STAGE_STYLES[stage].ring
                          : 'border-slate-200 bg-white text-slate-700 active:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold">{meta.title}</div>
                        <div className="text-xs opacity-75">{meta.hint}</div>
                      </div>
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                          active ? STAGE_STYLES[stage].dotBg + ' text-white' : 'border border-slate-300'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Capture Action */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500">2. Source</p>
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => triggerCapture('photo')}
                  className="min-h-[68px] p-3 rounded-2xl bg-slate-900 text-white flex flex-col items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                >
                  <Camera className="w-5 h-5" />
                  <span className="text-xs font-semibold whitespace-nowrap">Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerCapture('video')}
                  className="min-h-[68px] p-3 rounded-2xl bg-slate-900 text-white flex flex-col items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                >
                  <Film className="w-5 h-5" />
                  <span className="text-xs font-semibold whitespace-nowrap">Vidéo</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerCapture('gallery')}
                  className="min-h-[68px] p-3 rounded-2xl border border-slate-200 bg-slate-50 text-slate-800 flex flex-col items-center justify-center gap-1.5 active:bg-slate-100 transition-colors"
                >
                  <ImagePlus className="w-5 h-5 text-[#FF6B35]" />
                  <span className="text-xs font-semibold whitespace-nowrap">Galerie</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Lightbox Modal */}
      {lightboxState && activeLightboxMedia && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu du média"
          className="fixed inset-0 z-[100] bg-slate-950 flex flex-col"
        >
          {/* Top Bar */}
          <div className="h-14 px-3 flex items-center justify-between text-white shrink-0">
            <div className="min-w-0 pl-1">
              <p className={`text-xs font-bold ${STAGE_STYLES[activeLightboxMedia.stage].text}`}>
                {activeLightboxMedia.stage}
              </p>
              <p className="text-xs text-slate-300 truncate tabular-nums">
                {lightboxState.index + 1} / {filteredMedia.length} · {activeLightboxMedia.timestamp}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {role === 'admin' && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(activeLightboxMedia.id)}
                  aria-label="Supprimer ce média"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-red-400 active:bg-white/10"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setLightboxState(null);
                  setConfirmDeleteId(null);
                }}
                aria-label="Fermer l'aperçu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-white active:bg-white/10"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          {/* Media Viewport */}
          <div className="flex-1 flex items-center justify-center p-3 overflow-hidden relative">
            {activeLightboxMedia.type === 'image' ? (
              <img
                src={lightboxState.url}
                alt={activeLightboxMedia.description || activeLightboxMedia.stage}
                className="max-w-full max-h-full object-contain rounded-lg"
              />
            ) : (
              <video
                src={lightboxState.url}
                controls
                autoPlay
                playsInline
                className="max-w-full max-h-full rounded-lg"
              />
            )}
          </div>

          {/* Delete Confirmation Bar (Admin Only) */}
          {role === 'admin' && confirmDeleteId === activeLightboxMedia.id && (
            <div className="mx-4 mb-3 p-3 rounded-2xl bg-red-950/90 border border-red-800 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-red-100">
                Supprimer ce média définitivement ?
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="min-h-[40px] px-3 rounded-xl bg-white/10 text-white text-xs font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteMedia(activeLightboxMedia.id)}
                  className="min-h-[40px] px-3 rounded-xl bg-red-600 text-white text-xs font-bold"
                >
                  Supprimer
                </button>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="px-4 py-3 border-t border-white/10 flex items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              disabled={lightboxState.index <= 0}
              onClick={() => openLightboxAt(lightboxState.index - 1)}
              className="min-h-[44px] px-4 rounded-xl bg-white/10 text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-30"
            >
              <ChevronLeft className="w-4 h-4" />
              Précédent
            </button>
            <p className="text-xs text-slate-300 truncate text-center flex-1">
              {activeLightboxMedia.description}
            </p>
            <button
              type="button"
              disabled={lightboxState.index >= filteredMedia.length - 1}
              onClick={() => openLightboxAt(lightboxState.index + 1)}
              className="min-h-[44px] px-4 rounded-xl bg-white/10 text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-30"
            >
              Suivant
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MobileMediaModule;
