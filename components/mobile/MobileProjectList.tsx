import React, { useState } from 'react';
import { Project, ProjectStatus, UserRole, Address } from '../../types';
import { formatAddress } from '../UI';
import { QUOTE_STATUSES } from '../../services/statusUtils';
import {
  Search,
  SlidersHorizontal,
  X,
  Plus,
  Navigation,
  Phone,
  Camera,
  ChevronRight,
  CheckCircle,
  DownloadCloud,
  RefreshCw,
  Briefcase,
  FileText,
} from 'lucide-react';

interface MobileProjectListProps {
  role: UserRole;
  canManageProjectsAndQuotes: boolean;
  isInitialState: boolean;
  isSyncing: boolean;
  onLoadFromCloud: () => void;
  effectiveDashboardContentType: 'projects' | 'quotes';
  onContentTypeChange: (type: 'projects' | 'quotes') => void;
  activeProjectsCount: number;
  pendingQuotesCount: number;
  groupedProjects: Array<[string, Project[]]>;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  yearFilter: string;
  onYearFilterChange: (y: string) => void;
  availableYears: string[];
  creatorFilter: string;
  onCreatorFilterChange: (c: string) => void;
  availableCreators: Array<{ key: string; label: string }>;
  getProjectCreatorLabel: (p: Project) => string;
  getDaysSinceCreation: (createdAt?: string) => number;
  onOpenProject: (p: Project, initialTab?: 'overview' | 'media') => void;
  onOpenMap: (address: Address | string) => void;
  onValidateQuote: (id: string) => void;
  onNewProjectClick: () => void;
  onNewQuoteClick: () => void;
}

const getStatusTextColor = (status: ProjectStatus): string => {
  switch (status) {
    case ProjectStatus.WORKS_STARTED:
      return 'text-blue-700';
    case ProjectStatus.WORKS_FINISHED:
    case ProjectStatus.CONTRACT_SIGNED:
    case ProjectStatus.SUBMISSION_ACCEPTED:
      return 'text-emerald-700';
    case ProjectStatus.WORKS_PAUSED:
    case ProjectStatus.SUBMISSION_SENT:
    case ProjectStatus.CONTRACT_SENT:
      return 'text-amber-700';
    case ProjectStatus.CANCELLED:
      return 'text-red-600';
    default:
      return 'text-slate-600';
  }
};

const MobileProjectList: React.FC<MobileProjectListProps> = ({
  canManageProjectsAndQuotes,
  isInitialState,
  isSyncing,
  onLoadFromCloud,
  effectiveDashboardContentType,
  onContentTypeChange,
  activeProjectsCount,
  pendingQuotesCount,
  groupedProjects,
  searchQuery,
  onSearchChange,
  yearFilter,
  onYearFilterChange,
  availableYears,
  creatorFilter,
  onCreatorFilterChange,
  availableCreators,
  getProjectCreatorLabel,
  getDaysSinceCreation,
  onOpenProject,
  onOpenMap,
  onValidateQuote,
  onNewProjectClick,
  onNewQuoteClick,
}) => {
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const [isCreateSheetOpen, setIsCreateSheetOpen] = useState(false);

  const activeFiltersCount =
    (yearFilter !== 'all' ? 1 : 0) + (creatorFilter !== 'all' ? 1 : 0);

  const totalDisplayed = groupedProjects.reduce((sum, [, items]) => sum + items.length, 0);

  return (
    <div className="px-4 pt-4 pb-6 space-y-4">
      {/* Initial Cloud Restore Banner */}
      {isInitialState && (
        <div className="bg-slate-900 text-white rounded-2xl p-5 space-y-3">
          <h2 className="text-lg font-bold">Initialisation de l'appareil</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Aucune donnée locale détectée. Récupérez vos chantiers depuis Google Drive pour démarrer.
          </p>
          <button
            type="button"
            onClick={onLoadFromCloud}
            disabled={isSyncing}
            className="w-full min-h-[48px] rounded-xl bg-[#FF6B35] text-white text-sm font-bold flex items-center justify-center gap-2"
          >
            {isSyncing ? (
              <RefreshCw className="w-5 h-5 animate-spin" />
            ) : (
              <DownloadCloud className="w-5 h-5" />
            )}
            Récupérer les données
          </button>
        </div>
      )}

      {/* Search + Filter Trigger */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Rechercher chantier, client, adresse…"
            aria-label="Rechercher un chantier"
            className="w-full h-11 pl-10 pr-9 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#FF6B35]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Effacer la recherche"
              className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIsFilterSheetOpen(true)}
          aria-label="Filtrer les chantiers"
          className={`min-h-[44px] min-w-[44px] px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-semibold shrink-0 transition-colors ${
            activeFiltersCount > 0
              ? 'border-[#FF6B35] bg-orange-50 text-[#FF6B35]'
              : 'border-slate-200 bg-white text-slate-600'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          {activeFiltersCount > 0 && <span className="tabular-nums">{activeFiltersCount}</span>}
        </button>

        {canManageProjectsAndQuotes && (
          <button
            type="button"
            onClick={() => setIsCreateSheetOpen(true)}
            aria-label="Créer un projet ou une soumission"
            className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-[#FF6B35] text-white flex items-center justify-center gap-1 text-xs font-bold shrink-0 active:scale-[0.98] transition-transform"
          >
            <Plus className="w-4 h-4" />
            <span className="whitespace-nowrap">Nouveau</span>
          </button>
        )}
      </div>

      {/* Role-Adapted Header / Segmented Switch */}
      {canManageProjectsAndQuotes ? (
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 rounded-xl">
          <button
            type="button"
            onClick={() => onContentTypeChange('projects')}
            className={`min-h-[40px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              effectiveDashboardContentType === 'projects'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Projets</span>
            <span className="text-slate-400 tabular-nums">({activeProjectsCount})</span>
          </button>
          <button
            type="button"
            onClick={() => onContentTypeChange('quotes')}
            className={`min-h-[40px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              effectiveDashboardContentType === 'quotes'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Soumissions</span>
            <span className="text-slate-400 tabular-nums">({pendingQuotesCount})</span>
          </button>
        </div>
      ) : (
        <div className="flex items-baseline justify-between px-0.5">
          <h2 className="text-base font-bold text-slate-900">Mes chantiers affectés</h2>
          <span className="text-xs font-semibold text-slate-500 tabular-nums">
            {totalDisplayed} {totalDisplayed > 1 ? 'chantiers' : 'chantier'}
          </span>
        </div>
      )}

      {/* Active Filters Summary Line */}
      {activeFiltersCount > 0 && (
        <div className="flex items-center justify-between text-xs text-slate-600 px-1">
          <span className="truncate">
            Filtres :{' '}
            {[
              yearFilter !== 'all' ? `Année ${yearFilter}` : null,
              creatorFilter !== 'all'
                ? availableCreators.find((c) => c.key === creatorFilter)?.label
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
          <button
            type="button"
            onClick={() => {
              onYearFilterChange('all');
              onCreatorFilterChange('all');
            }}
            className="text-[#FF6B35] font-semibold whitespace-nowrap ml-2 min-h-[36px] px-1"
          >
            Réinitialiser
          </button>
        </div>
      )}

      {/* Grouped Project Cards */}
      <div className="space-y-6">
        {groupedProjects.map(([status, groupItems]) => (
          <section key={status} className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-1.5 px-0.5">
              <h3 className="text-xs font-bold text-slate-500 tracking-wide">{status}</h3>
              <span className="text-xs font-semibold text-slate-400 tabular-nums">
                {groupItems.length}
              </span>
            </div>

            <div className="space-y-3">
              {groupItems.map((p) => {
                const mediaCount = p.media?.length || 0;
                const isQuote = QUOTE_STATUSES.includes(p.status);
                const daysSince = isQuote ? getDaysSinceCreation(p.createdAt) : null;
                const addressText = formatAddress(p.address);

                return (
                  <article
                    key={p.id}
                    className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs"
                  >
                    {/* Main Card Tap Area */}
                    <button
                      type="button"
                      onClick={() => onOpenProject(p, 'overview')}
                      className="w-full text-left p-4 active:bg-slate-50 transition-colors block"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                        <div className="flex items-center gap-1.5 min-w-0 truncate">
                          <span className={`font-bold ${getStatusTextColor(p.status)}`}>
                            {p.status}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-slate-500 tabular-nums">
                            {p.startDate
                              ? new Date(p.startDate).toLocaleDateString('fr-CA')
                              : p.createdAt
                                ? new Date(p.createdAt).toLocaleDateString('fr-CA')
                                : 'Date à définir'}
                          </span>
                          {daysSince !== null && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span
                                className={`tabular-nums font-medium ${
                                  daysSince >= 30 ? 'text-amber-600' : 'text-slate-500'
                                }`}
                              >
                                {daysSince} j
                              </span>
                            </>
                          )}
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      </div>

                      <h4 className="text-[16px] font-bold text-slate-900 leading-snug truncate">
                        {p.name}
                      </h4>
                      <p className="text-sm text-slate-600 truncate mt-0.5">{p.clientName}</p>

                      {addressText && (
                        <p className="text-xs text-slate-500 truncate mt-2">
                          {addressText}
                        </p>
                      )}

                      <p className="text-xs text-slate-400 mt-1.5 truncate">
                        <span>{getProjectCreatorLabel(p)}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="tabular-nums">
                          {mediaCount} {mediaCount > 1 ? 'médias' : 'média'}
                        </span>
                      </p>
                    </button>

                    {/* Quick One-Tap Field Actions */}
                    <div className="border-t border-slate-100 grid grid-flow-col auto-cols-fr divide-x divide-slate-100 bg-slate-50/50">
                      <button
                        type="button"
                        onClick={() => onOpenMap(p.address)}
                        className="min-h-[44px] px-2 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 active:bg-slate-100 whitespace-nowrap"
                      >
                        <Navigation className="w-3.5 h-3.5 text-blue-600" />
                        GPS
                      </button>

                      {p.clientPhone && (
                        <a
                          href={`tel:${p.clientPhone}`}
                          className="min-h-[44px] px-2 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 active:bg-slate-100 whitespace-nowrap"
                        >
                          <Phone className="w-3.5 h-3.5 text-emerald-600" />
                          Appeler
                        </a>
                      )}

                      {!isQuote && (
                        <button
                          type="button"
                          onClick={() => onOpenProject(p, 'media')}
                          className="min-h-[44px] px-2 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#FF6B35] active:bg-orange-50 whitespace-nowrap"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          Médias
                        </button>
                      )}

                      {canManageProjectsAndQuotes &&
                        effectiveDashboardContentType === 'quotes' &&
                        p.status !== ProjectStatus.CANCELLED && (
                          <button
                            type="button"
                            onClick={() => onValidateQuote(p.id)}
                            className="min-h-[44px] px-2 flex items-center justify-center gap-1.5 text-xs font-semibold text-emerald-700 active:bg-emerald-50 whitespace-nowrap"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            Valider
                          </button>
                        )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}

        {groupedProjects.length === 0 && (
          <div className="py-12 px-5 text-center bg-white rounded-2xl border border-dashed border-slate-200">
            <p className="text-sm font-medium text-slate-500">
              Aucun chantier ou soumission trouvé.
            </p>
          </div>
        )}
      </div>

      {/* Filter Bottom Sheet */}
      {isFilterSheetOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setIsFilterSheetOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filtres"
            className="relative bg-white rounded-t-3xl shadow-2xl px-5 pt-3 pb-7 space-y-5 animate-in slide-in-from-bottom duration-200"
          >
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Filtrer les chantiers</h3>
              <button
                type="button"
                onClick={() => setIsFilterSheetOpen(false)}
                aria-label="Fermer les filtres"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                  Année
                </label>
                <select
                  value={yearFilter}
                  onChange={(e) => onYearFilterChange(e.target.value)}
                  className="w-full h-12 px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-800"
                >
                  <option value="all">Toutes les années</option>
                  {availableYears.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                  Créateur
                </label>
                <select
                  value={creatorFilter}
                  onChange={(e) => onCreatorFilterChange(e.target.value)}
                  className="w-full h-12 px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-800"
                >
                  <option value="all">Tous les créateurs</option>
                  {availableCreators.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  onYearFilterChange('all');
                  onCreatorFilterChange('all');
                }}
                className="min-h-[48px] rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold"
              >
                Réinitialiser
              </button>
              <button
                type="button"
                onClick={() => setIsFilterSheetOpen(false)}
                className="min-h-[48px] rounded-xl bg-slate-900 text-white text-sm font-bold"
              >
                Appliquer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Creation Choice Bottom Sheet (Admin / Vendeur only) */}
      {isCreateSheetOpen && canManageProjectsAndQuotes && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setIsCreateSheetOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Créer"
            className="relative bg-white rounded-t-3xl shadow-2xl px-5 pt-3 pb-7 space-y-4 animate-in slide-in-from-bottom duration-200"
          >
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Créer un dossier</h3>
              <button
                type="button"
                onClick={() => setIsCreateSheetOpen(false)}
                aria-label="Fermer"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setIsCreateSheetOpen(false);
                  onNewQuoteClick();
                }}
                className="w-full min-h-[56px] px-4 py-3 rounded-2xl bg-[#FF6B35] text-white text-left flex items-center justify-between"
              >
                <div>
                  <div className="text-sm font-bold">Nouvelle soumission</div>
                  <div className="text-xs text-white/85">Créer un devis et estimation client</div>
                </div>
                <FileText className="w-5 h-5 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsCreateSheetOpen(false);
                  onNewProjectClick();
                }}
                className="w-full min-h-[56px] px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 text-slate-900 text-left flex items-center justify-between"
              >
                <div>
                  <div className="text-sm font-bold">Nouveau projet</div>
                  <div className="text-xs text-slate-500">Démarrer directement un chantier</div>
                </div>
                <Briefcase className="w-5 h-5 text-slate-500 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MobileProjectList;
