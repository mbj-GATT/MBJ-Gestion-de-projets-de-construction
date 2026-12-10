import React, { useState, useEffect } from 'react';
import {
  Project,
  ProjectStatus,
  UserRole,
  AppUser,
  GlobalTask,
  Category,
  ProjectCondition,
  CompanyInfo,
  Address,
  ProjectMedia,
} from '../../types';
import { formatAddress } from '../UI';
import ProjectConditionsModule from '../ProjectConditionsModule';
import TeamModule from '../TeamModule';
import TaskModule from '../TaskModule';
import PaymentModule from '../PaymentModule';
import CostModule from '../CostModule';
import SignedDocumentsModule from '../SignedDocumentsModule';
import DocumentModule from '../DocumentModule';
import MobileMediaModule from './MobileMediaModule';
import {
  Navigation,
  Phone,
  Camera,
  Trash2,
  Calendar,
  Clock,
  RefreshCw,
  Mail,
} from 'lucide-react';

export type MobileProjectTab = 'overview' | 'tasks' | 'media' | 'documents' | 'finances';

interface MobileProjectDetailProps {
  project: Project;
  role: UserRole;
  canManageProjectsAndQuotes: boolean;
  initialTab?: MobileProjectTab;
  appUsers: AppUser[];
  globalTasks: GlobalTask[];
  categories: Category[];
  projectConditions: ProjectCondition[];
  companyInfo: CompanyInfo;
  activeDocType: 'quote' | 'contract' | 'invoice' | 'receipt' | 'summary' | null;
  onSetActiveDocType: (docType: 'quote' | 'contract' | 'invoice' | 'receipt' | 'summary' | null) => void;
  onUpdateProject: (id: string, updates: Partial<Project>) => void;
  onUpdateProjectMedia: (id: string, nextMedia: ProjectMedia[]) => void;
  onDeleteProject: (id: string) => void;
  onOpenMap: (address: Address | string) => void;
}

const MobileProjectDetail: React.FC<MobileProjectDetailProps> = ({
  project,
  role,
  canManageProjectsAndQuotes,
  initialTab = 'overview',
  appUsers,
  globalTasks,
  categories,
  projectConditions,
  companyInfo,
  activeDocType,
  onSetActiveDocType,
  onUpdateProject,
  onUpdateProjectMedia,
  onDeleteProject,
  onOpenMap,
}) => {
  const [activeTab, setActiveTab] = useState<MobileProjectTab>(initialTab);
  const [captureTrigger, setCaptureTrigger] = useState(0);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [project.id, initialTab]);

  const canAddMedia = role === 'admin' || role === 'vendeur' || role === 'team_leader';
  const addressText = formatAddress(project.address);

  const tabs: Array<{ key: MobileProjectTab; label: string; count?: number }> = [
    { key: 'overview', label: 'Aperçu' },
    { key: 'tasks', label: 'Tâches', count: project.tasks?.length || 0 },
    { key: 'media', label: 'Médias', count: project.media?.length || 0 },
    { key: 'documents', label: 'Documents', count: project.documents?.length || 0 },
    ...(role === 'admin' ? [{ key: 'finances' as const, label: 'Finances' }] : []),
  ];

  const handleQuickAddMedia = () => {
    setActiveTab('media');
    setCaptureTrigger((prev) => prev + 1);
  };

  return (
    <div className="pb-6">
      {/* Compact Project Summary Header */}
      <div className="bg-white border-b border-slate-200/80 px-4 pt-4 pb-3 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#FF6B35]">
              <span>{project.status}</span>
              {project.startDate && (
                <>
                  <span aria-hidden="true" className="text-slate-300"> · </span>
                  <span className="text-slate-500 tabular-nums">
                    {new Date(project.startDate).toLocaleDateString('fr-CA')}
                  </span>
                </>
              )}
              {project.duration && (
                <>
                  <span aria-hidden="true" className="text-slate-300"> · </span>
                  <span className="text-slate-500 tabular-nums">{project.duration} j</span>
                </>
              )}
            </p>
            <h2 className="text-xl font-bold text-slate-900 leading-tight mt-0.5 break-words">
              {project.name}
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">{project.clientName}</p>
          </div>

          {role === 'admin' && (
            <button
              type="button"
              onClick={() => onDeleteProject(project.id)}
              aria-label="Supprimer le projet"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-red-600 bg-red-50 active:bg-red-100 shrink-0"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Field Quick Actions Bar */}
        <div className="grid grid-flow-col auto-cols-fr gap-2">
          <button
            type="button"
            onClick={() => onOpenMap(project.address)}
            className="min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 active:bg-slate-100 whitespace-nowrap"
          >
            <Navigation className="w-4 h-4 text-blue-600" />
            Itinéraire
          </button>

          {project.clientPhone && (
            <a
              href={`tel:${project.clientPhone}`}
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 active:bg-slate-100 whitespace-nowrap"
            >
              <Phone className="w-4 h-4 text-emerald-600" />
              Appeler
            </a>
          )}

          {canAddMedia && (
            <button
              type="button"
              onClick={handleQuickAddMedia}
              className="min-h-[44px] px-3 rounded-xl bg-[#FF6B35] text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform whitespace-nowrap"
            >
              <Camera className="w-4 h-4" />
              Média
            </button>
          )}
        </div>

        {/* Single-Line Section Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 -mx-1 px-1">
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 active:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className={`text-[11px] tabular-nums ${
                      active ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab Content */}
      <div className="px-4 pt-4 space-y-5">
        {activeTab === 'overview' && (
          <>
            {/* Client, Address, Status & Planning Card */}
            <section className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100">
              <div className="p-4 space-y-1">
                <p className="text-xs font-semibold text-slate-400">Client</p>
                <p className="text-sm font-bold text-slate-900">{project.clientName}</p>
                {project.clientEmail && (
                  <a
                    href={`mailto:${project.clientEmail}`}
                    className="text-xs text-slate-600 flex items-center gap-1.5 pt-0.5"
                  >
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{project.clientEmail}</span>
                  </a>
                )}
                {project.clientPhone && (
                  <a
                    href={`tel:${project.clientPhone}`}
                    className="text-xs text-slate-600 flex items-center gap-1.5 pt-0.5"
                  >
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{project.clientPhone}</span>
                  </a>
                )}
              </div>

              <div className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-400">Adresse du chantier</p>
                  <p className="text-sm font-medium text-slate-800 mt-0.5 leading-snug">
                    {addressText || 'Adresse non renseignée'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenMap(project.address)}
                  aria-label="Ouvrir dans Maps"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0"
                >
                  <Navigation className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-1.5">
                <p className="text-xs font-semibold text-slate-400">Statut</p>
                {canManageProjectsAndQuotes ? (
                  <select
                    value={project.status}
                    onChange={(e) =>
                      onUpdateProject(project.id, { status: e.target.value as ProjectStatus })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-[#FF6B35]"
                  >
                    {Object.values(ProjectStatus).map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-sm font-bold text-slate-900">{project.status}</p>
                )}
              </div>

              <div className="p-4 space-y-2.5">
                <p className="text-xs font-semibold text-slate-400">Planification</p>
                {role === 'admin' ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] text-slate-500 block mb-1">Date début</label>
                      <input
                        type="date"
                        value={project.startDate || ''}
                        onChange={(e) =>
                          onUpdateProject(project.id, { startDate: e.target.value })
                        }
                        className="w-full h-11 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500 block mb-1">Heure</label>
                      <input
                        type="time"
                        value={project.startTime || ''}
                        onChange={(e) =>
                          onUpdateProject(project.id, {
                            startTime: e.target.value || undefined,
                          })
                        }
                        className="w-full h-11 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 tabular-nums"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-[11px] text-slate-500 block mb-1">
                        Durée estimée (jours)
                      </label>
                      <input
                        type="number"
                        value={project.duration || ''}
                        onChange={(e) =>
                          onUpdateProject(project.id, {
                            duration: e.target.value ? Number(e.target.value) : undefined,
                          })
                        }
                        placeholder="0"
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 tabular-nums"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-4 text-sm text-slate-700">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Calendar className="w-4 h-4 text-[#FF6B35]" />
                      {project.startDate
                        ? new Date(project.startDate).toLocaleDateString('fr-CA')
                        : 'Début non défini'}
                      {project.startTime ? ` à ${project.startTime}` : ''}
                    </span>
                    <span className="flex items-center gap-1.5 font-medium tabular-nums">
                      <Clock className="w-4 h-4 text-[#FF6B35]" />
                      {project.duration ? `${project.duration} jours` : 'Durée non définie'}
                    </span>
                  </div>
                )}
              </div>
            </section>

            {/* Objet des travaux */}
            <section className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">Objet des travaux</h3>
                {role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => {
                      const isEn = project.clientLanguage === 'en';
                      const text = project.tasks
                        .map((t) => `- ${isEn && t.titleEn ? t.titleEn : t.title} (${t.quantity} ${t.unit})`)
                        .join('\n');
                      onUpdateProject(project.id, { description: text });
                    }}
                    className="min-h-[36px] px-2.5 rounded-lg bg-orange-50 text-[#FF6B35] text-xs font-semibold flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Régénérer
                  </button>
                )}
              </div>
              {role === 'admin' ? (
                <textarea
                  value={project.description || ''}
                  onChange={(e) =>
                    onUpdateProject(project.id, { description: e.target.value })
                  }
                  placeholder="Décrivez l'objet global des travaux…"
                  className="w-full min-h-[110px] p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-800 focus:outline-none focus:border-[#FF6B35]"
                />
              ) : (
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {project.description || 'Aucune description spécifiée.'}
                </p>
              )}
            </section>

            {/* Conditions & Équipe */}
            <ProjectConditionsModule
              project={project}
              globalConditions={projectConditions}
              onConditionsUpdate={(conditions) => onUpdateProject(project.id, { conditions })}
              role={role}
            />
            <TeamModule
              project={project}
              allUsers={appUsers}
              onTeamUpdate={(team) => onUpdateProject(project.id, { teamMembers: team })}
              role={role}
            />
          </>
        )}

        {activeTab === 'tasks' && (
          <TaskModule
            tasks={project.tasks || []}
            onTasksChange={(tasks) => onUpdateProject(project.id, { tasks })}
            globalTasks={globalTasks}
            categories={categories}
            discount={project.discountPercentage}
            onDiscountChange={(d) => onUpdateProject(project.id, { discountPercentage: d })}
            zone={project.zone || 'Catégorie A'}
            onZoneChange={(z) => onUpdateProject(project.id, { zone: z })}
            role={role}
          />
        )}

        {activeTab === 'media' && (
          <MobileMediaModule
            media={project.media || []}
            onMediaChange={(m) => onUpdateProjectMedia(project.id, m)}
            role={role}
            openCaptureTrigger={captureTrigger}
          />
        )}

        {activeTab === 'documents' && (
          <div className="space-y-5">
            <SignedDocumentsModule
              project={project}
              onDocumentsChange={(docs) => onUpdateProject(project.id, { documents: docs })}
              role={role}
            />
            {role === 'admin' && (
              <div id="documents-section">
                <DocumentModule
                  project={project}
                  companyInfo={companyInfo}
                  initialDocType={activeDocType}
                />
              </div>
            )}
          </div>
        )}

        {activeTab === 'finances' && role === 'admin' && (
          <div className="space-y-5">
            <PaymentModule
              project={project}
              onPaymentsChange={(p) => onUpdateProject(project.id, { payments: p })}
              onGenerateReceipt={() => {
                onSetActiveDocType(null);
                setActiveTab('documents');
                setTimeout(() => onSetActiveDocType('receipt'), 20);
              }}
              role={role}
            />
            <CostModule
              project={project}
              onExpensesChange={(e) => onUpdateProject(project.id, { expenses: e })}
              users={appUsers}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default MobileProjectDetail;
