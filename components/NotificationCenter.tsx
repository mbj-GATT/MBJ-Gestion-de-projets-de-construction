import React, { useEffect, useRef, useState } from 'react';
import { Bell, BellRing, Check, CheckCheck, Flame, Snowflake, UserCheck, X, ArrowRight } from 'lucide-react';
import { CrmContact } from '../types';

export interface AssignmentNotification {
  key: string;
  contact: CrmContact;
  category: 'clients' | 'warm' | 'cold';
  assignedAt: string;
  assignedByLabel: string;
  isRead: boolean;
}

interface NotificationCenterProps {
  notifications: AssignmentNotification[];
  unreadCount: number;
  activeToastNotifications: AssignmentNotification[];
  onDismissToast: () => void;
  onOpenNotification: (notif: AssignmentNotification) => void;
  onMarkAsRead: (key: string) => void;
  onMarkAllAsRead: () => void;
  browserNotifPermission: 'default' | 'granted' | 'denied' | 'unsupported';
  onRequestBrowserNotif: () => void;
}

const CATEGORY_INFO: Record<
  AssignmentNotification['category'],
  { label: string; colorClass: string; Icon: React.FC<{ className?: string }> }
> = {
  clients: { label: 'Client', colorClass: 'text-emerald-700 bg-emerald-50', Icon: UserCheck },
  warm: { label: 'Prospect Chaud', colorClass: 'text-[#FF6B35] bg-orange-50', Icon: Flame },
  cold: { label: 'Prospect Froid', colorClass: 'text-sky-700 bg-sky-50', Icon: Snowflake }
};

const formatRelativeOrDate = (iso: string): string => {
  const ts = new Date(iso).getTime();
  if (isNaN(ts)) return '';
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return "À l'instant";
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `Il y a ${diffH} h`;
  return new Date(ts).toLocaleDateString('fr-CA', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

export const NotificationBell: React.FC<{
  notifications: AssignmentNotification[];
  unreadCount: number;
  onOpenNotification: (notif: AssignmentNotification) => void;
  onMarkAsRead: (key: string) => void;
  onMarkAllAsRead: () => void;
  browserNotifPermission: 'default' | 'granted' | 'denied' | 'unsupported';
  onRequestBrowserNotif: () => void;
  compact?: boolean;
}> = ({
  notifications,
  unreadCount,
  onOpenNotification,
  onMarkAsRead,
  onMarkAllAsRead,
  browserNotifPermission,
  onRequestBrowserNotif,
  compact = false
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className={`relative flex items-center justify-center rounded-lg border transition-all ${
          compact
            ? 'p-2 border-transparent text-slate-500 hover:text-[#FF6B35] hover:bg-orange-50'
            : `px-3 py-2 bg-white shadow-sm ${
                unreadCount > 0
                  ? 'border-orange-200 text-[#FF6B35] hover:bg-orange-50'
                  : 'border-slate-200 text-slate-500 hover:text-[#FF6B35]'
              }`
        }`}
        title="Notifications d'affectation"
        aria-label={`Notifications (${unreadCount} non lues)`}
      >
        <Bell className={compact ? 'w-5 h-5' : 'w-4 h-4'} />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF6B35] text-white text-[10px] font-black flex items-center justify-center shadow-sm font-mono tabular-nums">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed sm:absolute right-3 sm:right-0 top-16 sm:top-full sm:mt-2 w-[calc(100vw-24px)] sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-2xl z-[120] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#FF6B35]" />
              <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                Affectations CRM
              </span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-orange-100 text-[#FF6B35] text-[10px] font-black font-mono tabular-nums">
                  {unreadCount} nouv.
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllAsRead}
                  className="text-[11px] font-bold text-slate-500 hover:text-[#FF6B35] flex items-center gap-1"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Tout lire
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {browserNotifPermission === 'default' && (
            <div className="px-4 py-2.5 bg-orange-50/70 border-b border-orange-100 flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-700">
                Recevoir aussi les alertes navigateur ?
              </span>
              <button
                type="button"
                onClick={onRequestBrowserNotif}
                className="px-2.5 py-1 rounded-lg bg-[#FF6B35] text-white text-[10px] font-black uppercase tracking-wider hover:bg-[#e65a25] shrink-0 flex items-center gap-1"
              >
                <BellRing className="w-3 h-3" /> Activer
              </button>
            </div>
          )}

          <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
            {notifications.length === 0 ? (
              <div className="py-10 px-6 text-center">
                <Bell className="w-8 h-8 text-slate-200 mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-600">Aucune notification d’affectation</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Vous serez averti ici lorsqu’un client ou prospect vous sera affecté.
                </p>
              </div>
            ) : (
              notifications.map(notif => {
                const cat = CATEGORY_INFO[notif.category];
                const CatIcon = cat.Icon;
                return (
                  <div
                    key={notif.key}
                    className={`px-4 py-3.5 transition-colors flex items-start justify-between gap-3 ${
                      notif.isRead ? 'bg-white hover:bg-slate-50' : 'bg-orange-50/40 hover:bg-orange-50/70'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onOpenNotification(notif);
                        setIsOpen(false);
                      }}
                      className="flex-1 text-left min-w-0"
                    >
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        {!notif.isRead && (
                          <span className="w-2 h-2 rounded-full bg-[#FF6B35] shrink-0" aria-hidden="true" />
                        )}
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${cat.colorClass}`}>
                          <CatIcon className="w-3 h-3" />
                          {cat.label}
                        </span>
                        <span className="text-[10px] font-medium text-slate-400">
                          {formatRelativeOrDate(notif.assignedAt)}
                        </span>
                      </div>
                      <p className="text-sm font-black text-slate-900 truncate">{notif.contact.name}</p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        Affecté par <span className="font-semibold text-slate-700">{notif.assignedByLabel}</span>
                      </p>
                      {(notif.contact.phone || notif.contact.email) && (
                        <p className="text-[11px] text-slate-400 font-mono tabular-nums mt-1 truncate">
                          {[notif.contact.phone, notif.contact.email].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </button>

                    <div className="flex flex-col items-end gap-1 shrink-0 pt-0.5">
                      {!notif.isRead && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMarkAsRead(notif.key);
                          }}
                          title="Marquer comme lu"
                          aria-label="Marquer comme lu"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onOpenNotification(notif);
                          setIsOpen(false);
                        }}
                        title="Ouvrir la fiche"
                        aria-label="Ouvrir la fiche"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#FF6B35] hover:bg-orange-50 transition-colors"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const AssignmentToastBanner: React.FC<{
  notifications: AssignmentNotification[];
  onOpenNotification: (notif: AssignmentNotification) => void;
  onDismiss: () => void;
}> = ({ notifications, onOpenNotification, onDismiss }) => {
  if (notifications.length === 0) return null;

  const latest = notifications[0];
  const count = notifications.length;

  return (
    <div className="fixed bottom-5 right-5 z-[115] w-[calc(100vw-40px)] max-w-sm bg-white border border-orange-200 rounded-2xl shadow-2xl p-4 animate-in slide-in-from-bottom-4 duration-200">
      <div className="flex items-start gap-3">
        <div className="p-2.5 rounded-xl bg-orange-100 text-[#FF6B35] shrink-0">
          <BellRing className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-black uppercase tracking-wider text-[#FF6B35]">
            {count === 1 ? 'Nouvelle affectation CRM' : `${count} nouvelles affectations CRM`}
          </p>
          <p className="text-sm font-black text-slate-900 truncate mt-0.5">
            {latest.contact.name}
            {count > 1 ? ` (+${count - 1} autre${count > 2 ? 's' : ''})` : ''}
          </p>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            Affecté par {latest.assignedByLabel}
          </p>
          <div className="flex items-center gap-2 mt-3">
            <button
              type="button"
              onClick={() => {
                onOpenNotification(latest);
                onDismiss();
              }}
              className="px-3 py-1.5 rounded-lg bg-[#FF6B35] text-white text-xs font-bold hover:bg-[#e65a25] transition-colors flex items-center gap-1.5"
            >
              Voir la fiche <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-500 hover:bg-slate-100 transition-colors"
            >
              Plus tard
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="p-1 text-slate-400 hover:text-slate-600 rounded shrink-0"
          aria-label="Fermer l'alerte"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
