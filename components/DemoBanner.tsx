import React, { useState } from 'react';
import { UserRole } from '../types';
import { DEMO_USERS_BY_ROLE, getDemoUrl, getProductionUrl } from '../services/demoMode';
import { Sparkles, RotateCcw, Copy, Check, ExternalLink, Shield } from 'lucide-react';

interface DemoBannerProps {
  currentRole: UserRole;
  onRoleChange: (role: UserRole) => void;
  onResetDemo: () => void;
  isResetting?: boolean;
  isMobile?: boolean;
}

const ROLE_ORDER: UserRole[] = ['admin', 'vendeur', 'team_leader', 'worker'];

const DemoBanner: React.FC<DemoBannerProps> = ({
  currentRole,
  onRoleChange,
  onResetDemo,
  isResetting = false,
  isMobile = false,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopyUrl = async () => {
    const url = getDemoUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleExitDemo = () => {
    window.location.href = getProductionUrl();
  };

  if (isMobile) {
    return (
      <div className="bg-[#00274D] text-white px-3 py-2 border-b-2 border-[#05B6D7] shrink-0 z-40 print:hidden">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <img src="/demo-icon.png" alt="MBJBS" className="w-6 h-6 rounded-md object-contain shrink-0" />
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0066B3] text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
              Démo
            </span>
            <select
              aria-label="Profil de démonstration"
              value={currentRole}
              onChange={(e) => onRoleChange(e.target.value as UserRole)}
              className="bg-[#01386B] border border-[#05B6D7]/40 text-white text-[11px] font-semibold rounded-md px-2 py-1 outline-none focus:border-[#05B6D7]"
            >
              {ROLE_ORDER.map((r) => (
                <option key={r} value={r}>
                  {DEMO_USERS_BY_ROLE[r].shortLabel}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="px-2 py-1 rounded-md bg-[#01386B] hover:bg-[#0066B3] text-sky-100 text-[11px] font-semibold flex items-center gap-1 transition-colors"
              title="Copier le lien de démonstration"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#05B6D7]" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onResetDemo}
              disabled={isResetting}
              className="px-2 py-1 rounded-md bg-[#01386B] hover:bg-[#0066B3] text-sky-100 text-[11px] font-semibold flex items-center gap-1 transition-colors disabled:opacity-50"
              title="Réinitialiser les données fictives"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleExitDemo}
              className="px-2 py-1 rounded-md bg-[#01386B] hover:bg-red-600/80 text-sky-100 text-[11px] font-semibold flex items-center gap-1 transition-colors"
              title="Quitter le mode démo"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#00274D] text-white px-4 lg:px-6 py-2 border-b-2 border-[#05B6D7] flex flex-wrap items-center justify-between gap-3 shrink-0 z-50 print:hidden">
      <div className="flex items-center gap-3 min-w-0">
        <img src="/demo-icon.png" alt="MBJBS" className="w-6 h-6 rounded-md object-contain shrink-0" />
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#0066B3] border border-[#05B6D7]/40 text-white text-[10px] font-bold uppercase tracking-widest shrink-0 whitespace-nowrap">
          <Sparkles className="w-3 h-3 text-[#05B6D7]" />
          Mode Démo · MBJBS
        </span>
        <span className="text-xs text-sky-100/85 font-medium truncate">
          Environnement indépendant avec données fictives (aucune synchronisation Google Drive)
        </span>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 bg-[#01386B] border border-[#05B6D7]/30 rounded-lg px-2 py-1">
          <Shield className="w-3.5 h-3.5 text-[#05B6D7] shrink-0" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-sky-200/80 whitespace-nowrap">Rôle :</span>
          <div className="flex items-center gap-1">
            {ROLE_ORDER.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onRoleChange(r)}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  currentRole === r
                    ? 'bg-[#0066B3] text-white ring-1 ring-[#05B6D7]/60'
                    : 'text-sky-100/80 hover:text-white hover:bg-[#00274D]/60'
                }`}
              >
                {DEMO_USERS_BY_ROLE[r].shortLabel}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyUrl}
          className="px-2.5 py-1.5 rounded-lg bg-[#01386B] hover:bg-[#0066B3] border border-[#05B6D7]/30 text-sky-50 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
          title={`Copier l'URL dédiée (${getDemoUrl()})`}
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#05B6D7]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Lien copié' : 'Copier lien démo'}</span>
        </button>

        <button
          type="button"
          onClick={onResetDemo}
          disabled={isResetting}
          className="px-2.5 py-1.5 rounded-lg bg-[#01386B] hover:bg-[#0066B3] border border-[#05B6D7]/30 text-sky-50 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
          title="Réinitialiser toutes les données fictives"
        >
          <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? 'animate-spin' : ''}`} />
          <span>Réinitialiser</span>
        </button>

        <button
          type="button"
          onClick={handleExitDemo}
          className="px-2.5 py-1.5 rounded-lg bg-[#01386B] hover:bg-[#0066B3] border border-[#05B6D7]/30 text-sky-100 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Quitter</span>
        </button>
      </div>
    </div>
  );
};

export default DemoBanner;
