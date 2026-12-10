import React, { useEffect } from 'react';
import { ViewType, UserRole, GoogleDriveConfig } from '../../types';
import { NotificationBell, AssignmentNotification } from '../NotificationCenter';
import { PWAInstallButton } from '../PWAControls';
import {
  ArrowLeft,
  LayoutGrid,
  CalendarDays,
  Book,
  Menu,
  X,
  Contact,
  UserCheck,
  Flame,
  Snowflake,
  Clock,
  UserPlus,
  Landmark,
  BarChartBig,
  Users,
  FileCheck,
  Building2,
  History,
  BookOpen,
  DownloadCloud,
  UploadCloud,
  RefreshCw,
  LogIn,
  LogOut,
  ChevronRight,
  Shield,
  Package,
  Activity,
  ArrowLeftRight,
  Truck,
} from 'lucide-react';

interface MobileNavigationProps {
  currentView: ViewType;
  onNavigate: (view: ViewType) => void;
  onBack?: () => void;
  showBackButton: boolean;
  pageTitle: string;
  companyName: string;
  role: UserRole;
  isUserAuthorized: boolean;
  canManageProjectsAndQuotes: boolean;
  driveConfig: GoogleDriveConfig;
  isSyncing: boolean;
  onLoadFromCloud: () => void;
  onSaveToCloud: () => void;
  onLoginGoogle: () => void;
  onLogout: () => void;
  isMenuOpen: boolean;
  onMenuOpenChange: (open: boolean) => void;
  assignmentNotifications: AssignmentNotification[];
  unreadCount: number;
  onOpenNotification: (notif: AssignmentNotification) => void;
  onMarkAsRead: (key: string) => void;
  onMarkAllAsRead: () => void;
  browserNotifPermission: NotificationPermission | 'unsupported';
  onRequestBrowserNotif: () => void;
  isDemo?: boolean;
}

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrateur',
  vendeur: 'Vendeur',
  team_leader: 'Chef de chantier',
  worker: 'Ouvrier',
};

export const MobileTopBar: React.FC<MobileNavigationProps> = ({
  onBack,
  showBackButton,
  pageTitle,
  companyName,
  isUserAuthorized,
  driveConfig,
  isSyncing,
  onSaveToCloud,
  assignmentNotifications,
  unreadCount,
  onOpenNotification,
  onMarkAsRead,
  onMarkAllAsRead,
  browserNotifPermission,
  onRequestBrowserNotif,
  isDemo = false,
}) => {
  return (
    <header className="sticky top-0 z-30 h-[52px] bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-3 flex items-center justify-between gap-2 shrink-0 print:hidden">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {showBackButton && onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Retour"
            className="min-h-[44px] min-w-[44px] -ml-1.5 flex items-center justify-center rounded-xl text-slate-700 active:bg-slate-100 transition-colors shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        ) : isDemo ? (
          <div className="inline-flex items-center gap-1.5 shrink-0 pl-0.5">
            <img src="/demo-icon.png" alt="MBJBS" className="w-6 h-6 rounded-md object-contain shrink-0" />
            <span className="text-sm font-extrabold tracking-tight text-[#00274D] whitespace-nowrap">
              MBJ<span className="text-[#05B6D7]">BS</span>
            </span>
          </div>
        ) : (
          <span className="text-sm font-black tracking-tight text-[#FF6B35] font-logo whitespace-nowrap shrink-0 pl-1">
            {companyName ? companyName.split(' ')[0].toUpperCase() : 'GATT'}
          </span>
        )}
        <h1 className="text-[15px] font-bold text-slate-900 truncate">
          {pageTitle}
        </h1>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {isUserAuthorized && driveConfig.isActive && (
          <NotificationBell
            notifications={assignmentNotifications}
            unreadCount={unreadCount}
            onOpenNotification={onOpenNotification}
            onMarkAsRead={onMarkAsRead}
            onMarkAllAsRead={onMarkAllAsRead}
            browserNotifPermission={browserNotifPermission}
            onRequestBrowserNotif={onRequestBrowserNotif}
            compact
          />
        )}
        {!isDemo && driveConfig.isActive && isUserAuthorized && (
          <button
            type="button"
            onClick={onSaveToCloud}
            disabled={isSyncing}
            aria-label="Sauvegarder vers le Cloud"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 active:bg-slate-100 transition-colors"
          >
            {isSyncing ? (
              <RefreshCw className="w-5 h-5 animate-spin text-[#FF6B35]" />
            ) : (
              <UploadCloud className="w-5 h-5" />
            )}
          </button>
        )}
      </div>
    </header>
  );
};

export const MobileBottomNavAndMenu: React.FC<MobileNavigationProps> = ({
  currentView,
  onNavigate,
  role,
  isUserAuthorized,
  canManageProjectsAndQuotes,
  driveConfig,
  isSyncing,
  onLoadFromCloud,
  onSaveToCloud,
  onLoginGoogle,
  onLogout,
  isMenuOpen,
  onMenuOpenChange,
  isDemo = false,
}) => {
  useEffect(() => {
    if (!isMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onMenuOpenChange(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMenuOpen, onMenuOpenChange]);

  const navigateAndClose = (view: ViewType) => {
    onNavigate(view);
    onMenuOpenChange(false);
  };

  const isChantiersActive =
    currentView === 'dashboard' ||
    currentView === 'project-detail' ||
    currentView === 'new-project' ||
    currentView === 'new-quote' ||
    currentView === 'edit-quote';

  const primaryTabs: Array<{
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    isActive: boolean;
    onClick: () => void;
  }> = canManageProjectsAndQuotes
    ? [
        {
          id: 'chantiers',
          label: 'Chantiers',
          icon: LayoutGrid,
          isActive: isChantiersActive,
          onClick: () => navigateAndClose('dashboard'),
        },
        {
          id: 'planning',
          label: 'Planning',
          icon: CalendarDays,
          isActive: currentView === 'calendar',
          onClick: () => navigateAndClose('calendar'),
        },
        {
          id: 'crm',
          label: 'CRM',
          icon: Contact,
          isActive: currentView.startsWith('crm-'),
          onClick: () => navigateAndClose('crm-clients'),
        },
        {
          id: 'menu',
          label: 'Menu',
          icon: Menu,
          isActive: isMenuOpen,
          onClick: () => onMenuOpenChange(!isMenuOpen),
        },
      ]
    : [
        {
          id: 'chantiers',
          label: 'Chantiers',
          icon: LayoutGrid,
          isActive: isChantiersActive,
          onClick: () => navigateAndClose('dashboard'),
        },
        {
          id: 'planning',
          label: 'Planning',
          icon: CalendarDays,
          isActive: currentView === 'calendar',
          onClick: () => navigateAndClose('calendar'),
        },
        {
          id: 'docs',
          label: 'Docs',
          icon: Book,
          isActive: currentView === 'technical-docs',
          onClick: () => navigateAndClose('technical-docs'),
        },
        {
          id: 'menu',
          label: 'Menu',
          icon: Menu,
          isActive: isMenuOpen,
          onClick: () => onMenuOpenChange(!isMenuOpen),
        },
      ];

  const MenuRow = ({
    icon: Icon,
    label,
    view,
    subtitle,
  }: {
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    view: ViewType;
    subtitle?: string;
  }) => {
    const active = currentView === view;
    return (
      <button
        type="button"
        onClick={() => navigateAndClose(view)}
        className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors ${
          active
            ? 'bg-orange-50 text-[#FF6B35]'
            : 'text-slate-700 active:bg-slate-100'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-[#FF6B35]' : 'text-slate-400'}`} />
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">{label}</div>
            {subtitle && <div className="text-xs text-slate-400 truncate">{subtitle}</div>}
          </div>
        </div>
        <ChevronRight className={`w-4 h-4 shrink-0 ${active ? 'text-[#FF6B35]' : 'text-slate-300'}`} />
      </button>
    );
  };

  return (
    <>
      {/* Fixed Bottom Tab Bar */}
      {isUserAuthorized && (
        <nav
          aria-label="Navigation mobile"
          className="fixed bottom-0 left-0 right-0 z-40 h-[60px] bg-white/95 backdrop-blur-md border-t border-slate-200/80 grid grid-cols-4 items-center px-1 print:hidden"
        >
          {primaryTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={tab.onClick}
                aria-current={tab.isActive ? 'page' : undefined}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                  tab.isActive ? 'text-[#FF6B35]' : 'text-slate-500 active:text-slate-900'
                }`}
              >
                <Icon className="w-[21px] h-[21px]" />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Full Menu Bottom Sheet */}
      {isMenuOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end print:hidden">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => onMenuOpenChange(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu principal"
            className="relative bg-white rounded-t-3xl shadow-2xl max-h-[84vh] flex flex-col animate-in slide-in-from-bottom duration-200"
          >
            {/* Grab Handle */}
            <div className="pt-3 pb-2 flex items-center justify-center shrink-0">
              <div className="w-10 h-1.5 bg-slate-300 rounded-full" />
            </div>

            {/* Header */}
            <div className="px-5 pb-3 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900">Menu</h2>
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  {driveConfig.isActive && driveConfig.userEmail ? (
                    <>
                      <span>{driveConfig.userEmail}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-semibold text-[#FF6B35]">
                        {isUserAuthorized ? ROLE_LABELS[role] : 'Accès refusé'}
                      </span>
                    </>
                  ) : (
                    <span>Mode hors connexion Google</span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onMenuOpenChange(false)}
                aria-label="Fermer le menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 active:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Destinations */}
            <div className="overflow-y-auto px-4 py-3 space-y-5">
              {!isUserAuthorized ? (
                <div className="py-6 text-center space-y-2">
                  <Shield className="w-8 h-8 text-red-500 mx-auto" />
                  <p className="text-sm font-bold text-red-600">Accès révoqué</p>
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <p className="px-3.5 text-xs font-semibold text-slate-400">Navigation</p>
                    <MenuRow icon={LayoutGrid} label="Tableau de bord" view="dashboard" />
                    <MenuRow icon={CalendarDays} label="Planning" view="calendar" />
                  </div>

                  {role === 'admin' && (
                    <div className="space-y-1 pt-2 border-t border-slate-100">
                      <p className="px-3.5 text-xs font-semibold text-slate-400">Gestion de stock</p>
                      <MenuRow icon={Building2} label="Gestion des fournisseurs" view="stock-suppliers" />
                      <MenuRow icon={Package} label="Gestion des articles" view="stock-items" />
                      <MenuRow icon={Activity} label="État de stock" view="stock-status" />
                      <MenuRow icon={ArrowLeftRight} label="Entrées & Sorties" view="stock-movements" />
                      <MenuRow icon={Truck} label="Bons de Commandes" view="stock-orders" />
                    </div>
                  )}

                  <div className="space-y-1 pt-2 border-t border-slate-100">
                    <MenuRow icon={Book} label="Documentation technique" view="technical-docs" />
                  </div>

                  {canManageProjectsAndQuotes && (
                    <div className="space-y-1 pt-2 border-t border-slate-100">
                      <p className="px-3.5 text-xs font-semibold text-slate-400">Commercial & CRM</p>
                      <MenuRow icon={UserCheck} label="CRM — Clients" view="crm-clients" />
                      <MenuRow icon={Flame} label="CRM — Prospects chauds" view="crm-warm" />
                      <MenuRow icon={Snowflake} label="CRM — Prospects froids" view="crm-cold" />
                      <MenuRow icon={Clock} label="CRM — Relances" view="crm-followups" />
                      <MenuRow icon={UserPlus} label="Rendez-vous" view="prospecting" />
                    </div>
                  )}

                  {role === 'admin' && (
                    <div className="space-y-1 pt-2 border-t border-slate-100">
                      <p className="px-3.5 text-xs font-semibold text-slate-400">Administration</p>
                      <MenuRow icon={Landmark} label="Récapitulatif financier" view="financial-recap" />
                      <MenuRow icon={BarChartBig} label="Catalogue de tâches" view="task-library" />
                      <MenuRow icon={Users} label="Personnel & accès" view="users" />
                      <MenuRow icon={FileCheck} label="Conditions de projet" view="conditions" />
                      <MenuRow icon={Building2} label="Identité entreprise" view="settings" />
                      <MenuRow icon={History} label="Sauvegarde & synchronisation" view="backup-restore" />
                    </div>
                  )}

                  <div className="space-y-1 pt-2 border-t border-slate-100">
                    <MenuRow
                      icon={BookOpen}
                      label="Mode d'emploi"
                      subtitle={`Guide profil ${ROLE_LABELS[role]}`}
                      view="user-manual"
                    />
                  </div>
                </>
              )}

              {/* Cloud Sync & Session Controls */}
              <div className="pt-3 border-t border-slate-100 space-y-2.5 pb-4">
                {!isDemo && driveConfig.isActive && isUserAuthorized && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        onLoadFromCloud();
                        onMenuOpenChange(false);
                      }}
                      disabled={isSyncing}
                      className="min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-2 active:bg-slate-100"
                    >
                      <DownloadCloud className="w-4 h-4 text-slate-500" />
                      Charger Cloud
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSaveToCloud();
                        onMenuOpenChange(false);
                      }}
                      disabled={isSyncing}
                      className="min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-2 active:bg-slate-100"
                    >
                      {isSyncing ? (
                        <RefreshCw className="w-4 h-4 animate-spin text-[#FF6B35]" />
                      ) : (
                        <UploadCloud className="w-4 h-4 text-[#FF6B35]" />
                      )}
                      Sauver Cloud
                    </button>
                  </div>
                )}

                {!isDemo && <PWAInstallButton variant="sidebar" />}

                {isDemo ? (
                  <div className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
                    <p className="text-[11px] font-bold text-slate-700">Session Démo Isolée</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Synchronisation Google Drive désactivée</p>
                  </div>
                ) : !driveConfig.isActive ? (
                  <button
                    type="button"
                    onClick={() => {
                      onLoginGoogle();
                      onMenuOpenChange(false);
                    }}
                    className="w-full min-h-[46px] rounded-xl bg-slate-900 text-white text-sm font-semibold flex items-center justify-center gap-2"
                  >
                    <LogIn className="w-4 h-4" />
                    Connexion Google
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onLogout}
                    className="w-full min-h-[44px] rounded-xl border border-red-200 text-red-600 text-sm font-semibold flex items-center justify-center gap-2 active:bg-red-50"
                  >
                    <LogOut className="w-4 h-4" />
                    Déconnexion
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
