import React, { useState } from 'react';
import { Download, MonitorSmartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'compact';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'sidebar' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (variant === 'compact' && !isInstallable && !isIOS) {
    return null;
  }

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      {variant === 'compact' ? (
        <button
          onClick={handleClick}
          className="px-2.5 py-1.5 rounded-lg bg-[#FF6B35] text-white text-xs font-bold flex items-center gap-1.5 hover:bg-[#e85a20] transition-colors shrink-0"
          title="Installer l'application en local"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Installer</span>
        </button>
      ) : (
        <button
          onClick={handleClick}
          className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
        >
          <Download className="w-3.5 h-3.5 text-[#FF6B35]" />
          <span>Installer l’application</span>
        </button>
      )}

      {showGuideModal && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setShowGuideModal(false)}
          />
          <div className="relative w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-orange-50 text-[#FF6B35]">
                  <MonitorSmartphone className="w-5 h-5" />
                </div>
                <h3 className="text-base font-black text-slate-900">
                  {isIOS ? 'Installer sur iPhone / iPad' : 'Installer l’application en local'}
                </h3>
              </div>
              <button
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-sm text-slate-600 space-y-2 list-decimal pl-5">
                <li>
                  Touchez le bouton <strong className="text-slate-900">Partager</strong> dans la barre de Safari.
                </li>
                <li>
                  Faites défiler vers le bas et sélectionnez{' '}
                  <strong className="text-slate-900">Sur l’écran d’accueil</strong>.
                </li>
                <li>
                  Touchez <strong className="text-slate-900">Ajouter</strong> pour lancer GATT Inc comme une application locale.
                </li>
              </ol>
            ) : isInIframe ? (
              <div className="text-sm text-slate-600 space-y-2">
                <p>
                  L’aperçu intégré bloque la boîte d’installation automatique du navigateur.
                </p>
                <p>
                  Ouvrez l’application dans un onglet dédié de Chrome ou Edge, puis cliquez sur{' '}
                  <strong className="text-slate-900">Installer l’application</strong> (ou sur l’icône d’installation dans la barre d’adresse).
                </p>
              </div>
            ) : (
              <div className="text-sm text-slate-600 space-y-2">
                <p>
                  Dans votre navigateur (Chrome ou Edge), cliquez sur l’icône d’installation dans la barre d’adresse ou ouvrez le menu du navigateur et choisissez{' '}
                  <strong className="text-slate-900">Installer GATT Inc</strong>.
                </p>
              </div>
            )}

            <button
              onClick={() => setShowGuideModal(false)}
              className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 transition-colors"
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-[110] flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Mode hors ligne — Données locales en cache actives</span>
    </div>
  );
};
