
import React, { useState, useMemo } from 'react';
import { Project, ProjectStatus, ProspectAppointment, Address, CrmContact, UserRole } from '../types';
import { Card, Button, formatAddress } from './UI';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, MapPin, User, X, Briefcase, FileText, UserPlus, Phone, Mail, ArrowRight, Navigation, MessageSquare } from 'lucide-react';

interface CalendarModuleProps {
  projects: Project[];
  quotes: Project[];
  appointments: ProspectAppointment[];
  crmContacts?: CrmContact[];
  onConvertAppointment?: (appointment: ProspectAppointment) => void;
  role?: UserRole;
}

type CalendarEventType = 'project' | 'quote' | 'appointment' | 'followup';

interface CalendarEvent {
  id: string;
  title: string;
  subtitle: string;
  start: Date;
  end: Date;
  time?: string;
  durationDays: number;
  status: string;
  type: CalendarEventType;
  originalData: any;
  colorClass: string;
}

const HOURS_SLOTS = Array.from({ length: 14 }, (_, idx) => idx + 7); // 07:00 to 20:00

const formatHourLabel = (hour: number): string => `${String(hour).padStart(2, '0')}:00`;

const toLocalDateStr = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getLocalTodayStr = (): string => toLocalDateStr(new Date());

const normalizeTimeStr = (timeStr?: string): string | undefined => {
  if (!timeStr) return undefined;
  const trimmed = timeStr.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return undefined;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (isNaN(h) || isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return undefined;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const getEventHour = (timeStr?: string): number | null => {
  const normalized = normalizeTimeStr(timeStr);
  if (!normalized) return null;
  return Number(normalized.split(':')[0]);
};

const compareEventsByTime = (a: CalendarEvent, b: CalendarEvent): number => {
  if (!a.time && !b.time) return a.title.localeCompare(b.title, 'fr');
  if (!a.time) return -1;
  if (!b.time) return 1;
  const diff = a.time.localeCompare(b.time);
  return diff !== 0 ? diff : a.title.localeCompare(b.title, 'fr');
};

const CalendarModule: React.FC<CalendarModuleProps> = ({ projects, quotes, appointments, crmContacts = [], onConvertAppointment, role = 'worker' }) => {
  const canManageCommercial = role === 'admin' || role === 'vendeur';
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<'month' | 'week' | 'day'>('month');
  const [displayType, setDisplayType] = useState<CalendarEventType>('project');
  const effectiveDisplayType: CalendarEventType = canManageCommercial ? displayType : 'project';
  
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);

  // --- Logic Navigation ---
  const navigate = (direction: 'prev' | 'next') => {
    const val = direction === 'next' ? 1 : -1;
    const newDate = new Date(currentDate);
    
    if (view === 'month') {
      newDate.setMonth(newDate.getMonth() + val);
    } else if (view === 'week') {
      newDate.setDate(newDate.getDate() + (val * 7));
    } else {
      newDate.setDate(newDate.getDate() + val);
    }
    setCurrentDate(newDate);
  };

  const goToToday = () => setCurrentDate(new Date());

  const openMap = (address: Address | string) => {
    const str = formatAddress(address);
    if (!str) return;
    const encoded = encodeURIComponent(str);
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${encoded}`, '_blank');
  };

  // --- Helper: Parse Local Date (with optional HH:MM) ---
  const parseLocalDate = (dateStr: string, timeStr?: string) => {
    if (!dateStr) return new Date();
    const normalizedTime = normalizeTimeStr(timeStr);
    if (dateStr.includes('T')) {
      const parsed = new Date(dateStr);
      if (normalizedTime) {
        const [hh, mm] = normalizedTime.split(':').map(Number);
        parsed.setHours(hh, mm, 0, 0);
      }
      return parsed;
    }
    
    const [year, month, day] = dateStr.split('-').map(Number);
    if (isNaN(year) || isNaN(month) || isNaN(day)) return new Date(dateStr);
    if (normalizedTime) {
      const [hh, mm] = normalizedTime.split(':').map(Number);
      return new Date(year, month - 1, day, hh, mm, 0, 0);
    }
    return new Date(year, month - 1, day);
  };

  // --- Helper: Add Business Days ---
  const addBusinessDays = (startDate: Date, daysToAdd: number) => {
      const result = new Date(startDate);
      let daysAdded = 0;
      if (daysToAdd <= 1) return result;

      while (daysAdded < Math.ceil(daysToAdd) - 1) {
          result.setDate(result.getDate() + 1);
          const dayOfWeek = result.getDay();
          if (dayOfWeek !== 0 && dayOfWeek !== 6) { 
              daysAdded++;
          }
      }
      return result;
  };

  const getStatusColor = (status: string, type: CalendarEventType) => {
     if (type === 'followup') {
         if (status === 'Relance en retard') return 'bg-red-100 text-red-800 border-red-300';
         if (status === 'À contacter aujourd’hui') return 'bg-orange-100 text-[#FF6B35] border-[#FF6B35]';
         return 'bg-amber-100 text-amber-800 border-amber-300';
     }
     if (type === 'appointment') {
         if (status === 'completed') return 'bg-emerald-100 text-emerald-800 border-emerald-300';
         if (status === 'cancelled') return 'bg-red-100 text-red-800 border-red-300';
         if (status === 'converted') return 'bg-orange-100 text-orange-800 border-orange-300';
         return 'bg-indigo-100 text-indigo-800 border-indigo-300';
     }
     if (type === 'quote') {
         if (status === ProjectStatus.CANCELLED) return 'bg-red-100 text-red-800 border-red-300';
         return 'bg-blue-100 text-blue-800 border-blue-300';
     }
     // Projects
     switch(status) {
         case ProjectStatus.DRAFT: return 'bg-slate-200 text-slate-600 border-slate-300';
         case ProjectStatus.WORKS_STARTED: return 'bg-emerald-100 text-emerald-800 border-emerald-300';
         case ProjectStatus.WORKS_FINISHED: return 'bg-blue-100 text-blue-800 border-blue-300';
         case ProjectStatus.CANCELLED: return 'bg-red-100 text-red-800 border-red-300';
         default: return 'bg-orange-100 text-orange-800 border-orange-300';
     }
  };

  const followUpContacts = useMemo(
    () => crmContacts.filter(c => Boolean(c.nextFollowUpDate && c.nextFollowUpDate.trim() !== '')),
    [crmContacts]
  );

  // --- Data Transformation Logic ---
  const events = useMemo<CalendarEvent[]>(() => {
    if (effectiveDisplayType === 'project') {
        return projects.map(p => {
            let startDateStr = p.startDate || '';
            if (!startDateStr && p.status !== ProjectStatus.DRAFT) startDateStr = p.createdAt.split('T')[0];
            if (!startDateStr) return null;
            
            const normalizedTime = normalizeTimeStr(p.startTime);
            const startDate = parseLocalDate(startDateStr, normalizedTime);
            let durationDays = p.duration ? Number(p.duration) : 1;
            if (!durationDays || durationDays <= 0) durationDays = 1;
            const endDate = addBusinessDays(startDate, durationDays);

            return {
                id: p.id,
                title: p.name,
                subtitle: p.clientName,
                start: startDate,
                end: endDate,
                time: normalizedTime,
                durationDays,
                status: p.status,
                type: 'project',
                originalData: p,
                colorClass: getStatusColor(p.status, 'project')
            };
        }).filter(Boolean) as CalendarEvent[];
    } 
    else if (effectiveDisplayType === 'quote') {
        return quotes.map(q => {
            const startDate = parseLocalDate(q.createdAt);
            const hh = String(startDate.getHours()).padStart(2, '0');
            const mm = String(startDate.getMinutes()).padStart(2, '0');
            const extractedTime = q.createdAt.includes('T') ? `${hh}:${mm}` : undefined;
            return {
                id: q.id,
                title: q.name,
                subtitle: q.clientName,
                start: startDate,
                end: startDate,
                time: extractedTime,
                durationDays: 1,
                status: q.status,
                type: 'quote',
                originalData: q,
                colorClass: getStatusColor(q.status, 'quote')
            };
        });
    }
    else if (effectiveDisplayType === 'appointment') {
        return appointments.map(a => {
            const normalizedTime = normalizeTimeStr(a.time);
            const startDate = parseLocalDate(a.date, normalizedTime);
            return {
                id: a.id,
                title: a.clientName,
                subtitle: `${normalizedTime ? `${normalizedTime} - ` : ''}${formatAddress(a.address)}`,
                start: startDate,
                end: startDate,
                time: normalizedTime,
                durationDays: 1,
                status: a.status,
                type: 'appointment',
                originalData: a,
                colorClass: getStatusColor(a.status, 'appointment')
            };
        });
    }
    else if (effectiveDisplayType === 'followup') {
        const todayStr = getLocalTodayStr();
        return followUpContacts.map(c => {
            const followUpDateStr = c.nextFollowUpDate!.trim();
            const normalizedTime = normalizeTimeStr(c.nextFollowUpTime);
            const startDate = parseLocalDate(followUpDateStr, normalizedTime);
            const status =
              followUpDateStr < todayStr
                ? 'Relance en retard'
                : followUpDateStr === todayStr
                  ? 'À contacter aujourd’hui'
                  : 'Relance planifiée';
            return {
                id: `followup-${c.id}`,
                title: c.name,
                subtitle: c.company || c.phone || c.email || 'Contact CRM',
                start: startDate,
                end: startDate,
                time: normalizedTime,
                durationDays: 1,
                status,
                type: 'followup',
                originalData: c,
                colorClass: getStatusColor(status, 'followup')
            };
        });
    }
    return [];
  }, [projects, quotes, appointments, followUpContacts, effectiveDisplayType]);

  // --- Helpers to query events on a specific day ---
  const getEventsForDate = (date: Date): CalendarEvent[] => {
    const dTime = new Date(date).setHours(0, 0, 0, 0);
    return events
      .filter(evt => {
        const sTime = new Date(evt.start).setHours(0, 0, 0, 0);
        const eTime = new Date(evt.end).setHours(0, 0, 0, 0);
        return dTime >= sTime && dTime <= eTime;
      })
      .sort(compareEventsByTime);
  };

  // --- Renders Helpers ---
  const getHeaderTitle = () => {
    const options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'long' };
    if (view === 'day') {
      options.weekday = 'long';
      options.day = 'numeric';
    }
    return currentDate.toLocaleDateString('fr-FR', options).replace(/^\w/, c => c.toUpperCase());
  };

  const renderEventLabelPrefix = (evt: CalendarEvent) => {
    if (evt.type === 'appointment') {
      return `${evt.time ? `${evt.time} ` : ''}${evt.title}`;
    }
    if (evt.type === 'followup') {
      return `${evt.time ? `${evt.time} ` : ''}À contacter · ${evt.title}`;
    }
    return `${evt.time ? `${evt.time} ` : ''}${evt.title}`;
  };

  // --- View Implementations ---
  const renderMonthView = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startDay = new Date(year, month, 1).getDay(); 
    const days = [];
    const todayStr = getLocalTodayStr();

    for (let i = 0; i < startDay; i++) {
      days.push(<div key={`empty-${i}`} className="h-[100px] md:h-[140px] border-slate-100 border-r border-b bg-slate-50/30"></div>);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const currentDayDate = new Date(year, month, d);
      const activeEvents = getEventsForDate(currentDayDate);

      const cellContent = activeEvents.map((evt, idx) => {
          const dTime = new Date(currentDayDate).setHours(0,0,0,0);
          const sTime = new Date(evt.start).setHours(0,0,0,0);
          const eTime = new Date(evt.end).setHours(0,0,0,0);
          
          const isStart = dTime === sTime;
          const isEnd = dTime === eTime;

          return (
              <div 
                key={`${evt.id}-${idx}`}
                onClick={(e) => { e.stopPropagation(); setSelectedEvent(evt); }}
                className={`text-[10px] h-6 mb-1 flex items-center px-2 cursor-pointer hover:opacity-80 transition-opacity truncate
                    ${evt.colorClass}
                    ${isStart ? 'rounded-l-md ml-1 border-l-4' : ''}
                    ${isEnd ? 'rounded-r-md mr-1' : ''}
                    ${!isStart && !isEnd ? 'mx-0' : ''}
                `}
              >
                  {(isStart || currentDayDate.getDay() === 0 || dTime === new Date(year, month, 1).setHours(0,0,0,0)) && (
                      <span className="font-bold truncate">
                          {renderEventLabelPrefix(evt)}
                      </span>
                  )}
              </div>
          );
      });

      const dateStr = toLocalDateStr(currentDayDate);
      const isToday = todayStr === dateStr;

      days.push(
        <div key={d} className={`h-[100px] md:h-[140px] border-slate-100 border-r border-b p-1 transition-colors hover:bg-slate-50 flex flex-col ${isToday ? 'bg-blue-50/50' : ''}`}>
          <div className={`text-xs font-bold mb-1 flex justify-between items-center px-1 shrink-0 ${isToday ? 'text-blue-600' : 'text-slate-600'}`}>
            <span className={isToday ? 'bg-blue-600 text-white w-6 h-6 flex items-center justify-center rounded-full' : ''}>{d}</span>
          </div>
          <div className="flex-1 flex flex-col gap-0.5 overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-thumb]:rounded-full">
             {cellContent}
          </div>
        </div>
      );
    }
    return <div className="grid grid-cols-7 border-t border-l border-slate-100 rounded-lg overflow-hidden min-w-[700px]">{days}</div>;
  };

  const renderWeekView = () => {
    const startOfWeek = new Date(currentDate);
    const day = startOfWeek.getDay();
    startOfWeek.setDate(startOfWeek.getDate() - day);
    const todayStr = getLocalTodayStr();
    const nowHour = new Date().getHours();

    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const tempDate = new Date(startOfWeek);
      tempDate.setDate(startOfWeek.getDate() + i);
      const dateStr = toLocalDateStr(tempDate);
      return {
        date: tempDate,
        dateStr,
        isToday: todayStr === dateStr,
        dayEvents: getEventsForDate(tempDate)
      };
    });

    const hasAllDayEvents = weekDays.some(wd =>
      wd.dayEvents.some(evt => getEventHour(evt.time) === null)
    );
    const hasOutOfRangeTimedEvents = weekDays.some(wd =>
      wd.dayEvents.some(evt => {
        const h = getEventHour(evt.time);
        return h !== null && (h < HOURS_SLOTS[0] || h > HOURS_SLOTS[HOURS_SLOTS.length - 1]);
      })
    );

    return (
      <div className="border border-slate-200 rounded-xl bg-white overflow-x-auto">
        <div className="min-w-[820px]">
          {/* En-tête des 7 jours */}
          <div className="grid grid-cols-[68px_repeat(7,minmax(0,1fr))] border-b border-slate-200 bg-slate-50">
            <div className="p-2 text-[10px] font-black uppercase text-slate-400 flex items-center justify-center border-r border-slate-200">
              Heure
            </div>
            {weekDays.map((wd, idx) => (
              <div
                key={idx}
                className={`p-2 text-center border-r border-slate-200 last:border-r-0 ${wd.isToday ? 'bg-blue-50/60 text-blue-600' : 'text-slate-600'}`}
              >
                <p className="text-[10px] uppercase font-bold">
                  {wd.date.toLocaleDateString('fr-FR', { weekday: 'short' })}
                </p>
                <p
                  className={`text-base font-black mt-0.5 ${
                    wd.isToday
                      ? 'bg-blue-600 text-white w-7 h-7 rounded-full flex items-center justify-center mx-auto'
                      : ''
                  }`}
                >
                  {wd.date.getDate()}
                </p>
              </div>
            ))}
          </div>

          {/* Ligne Journée / Sans heure précise */}
          {hasAllDayEvents && (
            <div className="grid grid-cols-[68px_repeat(7,minmax(0,1fr))] border-b border-slate-200 bg-slate-50/40">
              <div className="p-2 text-[10px] font-bold text-slate-400 text-center border-r border-slate-200 flex items-center justify-center">
                Journée
              </div>
              {weekDays.map((wd, idx) => {
                const untimed = wd.dayEvents.filter(evt => getEventHour(evt.time) === null);
                return (
                  <div
                    key={idx}
                    className={`p-1.5 border-r border-slate-200 last:border-r-0 space-y-1 min-h-[44px] ${wd.isToday ? 'bg-blue-50/20' : ''}`}
                  >
                    {untimed.map((evt, eIdx) => (
                      <div
                        key={`${evt.id}-${eIdx}`}
                        onClick={() => setSelectedEvent(evt)}
                        className={`text-[10px] px-2 py-1 rounded border-l-4 cursor-pointer hover:opacity-85 truncate ${evt.colorClass}`}
                      >
                        <span className="font-bold block truncate">{evt.title}</span>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}

          {/* Grille horaire 07:00 - 20:00 */}
          {HOURS_SLOTS.map(hour => {
            const isCurrentHourRow = weekDays.some(wd => wd.isToday) && nowHour === hour;
            return (
              <div
                key={hour}
                className={`grid grid-cols-[68px_repeat(7,minmax(0,1fr))] border-b border-slate-100 last:border-b-0 ${
                  isCurrentHourRow ? 'bg-orange-50/20' : ''
                }`}
              >
                <div className="px-2 py-2.5 text-[11px] font-mono tabular-nums font-bold text-slate-400 border-r border-slate-200 text-right bg-slate-50/40 shrink-0">
                  {formatHourLabel(hour)}
                </div>
                {weekDays.map((wd, idx) => {
                  const slotEvents = wd.dayEvents.filter(evt => getEventHour(evt.time) === hour);
                  return (
                    <div
                      key={idx}
                      className={`p-1 border-r border-slate-100 last:border-r-0 min-h-[52px] space-y-1 ${
                        wd.isToday ? 'bg-blue-50/15' : ''
                      }`}
                    >
                      {slotEvents.map((evt, eIdx) => (
                        <div
                          key={`${evt.id}-${eIdx}`}
                          onClick={() => setSelectedEvent(evt)}
                          className={`text-[10px] p-1.5 rounded border-l-4 cursor-pointer hover:opacity-85 shadow-sm ${evt.colorClass}`}
                        >
                          <div className="font-bold flex items-center gap-1 truncate">
                            <span className="font-mono tabular-nums shrink-0">{evt.time}</span>
                            <span className="truncate">{evt.title}</span>
                          </div>
                          <span className="opacity-75 text-[9px] block truncate">{evt.subtitle}</span>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            );
          })}

          {/* Ligne Autres heures (< 07h ou >= 21h) */}
          {hasOutOfRangeTimedEvents && (
            <div className="grid grid-cols-[68px_repeat(7,minmax(0,1fr))] border-t border-slate-200 bg-slate-50/40">
              <div className="p-2 text-[10px] font-bold text-slate-400 text-center border-r border-slate-200 flex items-center justify-center">
                Hors plage
              </div>
              {weekDays.map((wd, idx) => {
                const otherEvents = wd.dayEvents.filter(evt => {
                  const h = getEventHour(evt.time);
                  return h !== null && (h < HOURS_SLOTS[0] || h > HOURS_SLOTS[HOURS_SLOTS.length - 1]);
                });
                return (
                  <div key={idx} className="p-1.5 border-r border-slate-200 last:border-r-0 space-y-1 min-h-[44px]">
                    {otherEvents.map((evt, eIdx) => (
                      <div
                        key={`${evt.id}-${eIdx}`}
                        onClick={() => setSelectedEvent(evt)}
                        className={`text-[10px] p-1.5 rounded border-l-4 cursor-pointer hover:opacity-85 ${evt.colorClass}`}
                      >
                        <div className="font-bold flex items-center gap-1 truncate">
                          <span className="font-mono tabular-nums shrink-0">{evt.time}</span>
                          <span className="truncate">{evt.title}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderDayView = () => {
    const activeEventsToday = getEventsForDate(currentDate);
    const currentDayStr = toLocalDateStr(currentDate);
    const isViewingToday = currentDayStr === getLocalTodayStr();
    const nowHour = new Date().getHours();

    const untimedEvents = activeEventsToday.filter(evt => getEventHour(evt.time) === null);
    const outOfRangeEvents = activeEventsToday.filter(evt => {
      const h = getEventHour(evt.time);
      return h !== null && (h < HOURS_SLOTS[0] || h > HOURS_SLOTS[HOURS_SLOTS.length - 1]);
    });

    const renderDayEventCard = (evt: CalendarEvent) => (
      <div
        key={evt.id}
        onClick={() => setSelectedEvent(evt)}
        className={`p-3 rounded-xl border flex items-center justify-between gap-3 cursor-pointer hover:shadow-md transition-all ${evt.colorClass}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 bg-white/60 rounded-lg shrink-0">
            {evt.type === 'project' ? <Briefcase className="w-4 h-4" /> : 
             evt.type === 'quote' ? <FileText className="w-4 h-4" /> : 
             evt.type === 'followup' ? <Phone className="w-4 h-4" /> :
             <UserPlus className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <h4 className="font-black uppercase text-xs sm:text-sm truncate">{evt.title}</h4>
            <div className="flex items-center gap-2 text-[11px] font-bold opacity-80 truncate">
              {evt.time && (
                <span className="inline-flex items-center gap-1 font-mono tabular-nums shrink-0">
                  <Clock className="w-3 h-3" /> {evt.time}
                </span>
              )}
              <span className="inline-flex items-center gap-1 truncate">
                <User className="w-3 h-3 shrink-0" /> {evt.subtitle}
              </span>
            </div>
          </div>
        </div>
        <span className="px-2 py-1 rounded bg-white/60 text-[10px] font-bold uppercase border border-black/5 shrink-0">
          {evt.status}
        </span>
      </div>
    );

    return (
      <div className="border border-slate-200 rounded-xl bg-white min-h-[400px] p-4 md:p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="bg-[#FF6B35] text-white p-2.5 rounded-xl">
              <CalendarIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-black text-slate-800 capitalize">
                  {currentDate.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
                </h3>
                {isViewingToday && (
                  <span className="px-2 py-0.5 rounded-md bg-orange-50 text-[#FF6B35] text-[10px] font-bold uppercase">
                    Aujourd'hui
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 font-bold">
                {activeEventsToday.length} élément(s) planifié(s)
              </p>
            </div>
          </div>
        </div>

        {/* Éléments sans heure précise (Journée) */}
        {untimedEvents.length > 0 && (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
              Toute la journée / Sans heure définie
            </p>
            <div className="space-y-2">
              {untimedEvents.map(renderDayEventCard)}
            </div>
          </div>
        )}

        {/* Tranches horaires 07:00 - 20:00 */}
        <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
          {HOURS_SLOTS.map(hour => {
            const slotEvents = activeEventsToday.filter(evt => getEventHour(evt.time) === hour);
            const isCurrentHour = isViewingToday && nowHour === hour;
            return (
              <div
                key={hour}
                className={`flex items-stretch min-h-[56px] ${isCurrentHour ? 'bg-orange-50/30' : 'bg-white'}`}
              >
                <div
                  className={`w-20 shrink-0 px-3 py-3 text-xs font-mono tabular-nums font-bold border-r border-slate-200 flex items-start justify-end ${
                    isCurrentHour ? 'text-[#FF6B35] bg-orange-50/60' : 'text-slate-400 bg-slate-50/60'
                  }`}
                >
                  {formatHourLabel(hour)}
                </div>
                <div className="flex-1 p-2 space-y-2">
                  {slotEvents.map(renderDayEventCard)}
                </div>
              </div>
            );
          })}
        </div>

        {/* Éléments hors plage 07:00-20:00 */}
        {outOfRangeEvents.length > 0 && (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
              Autres heures (avant 07:00 ou après 20:00)
            </p>
            <div className="space-y-2">
              {outOfRangeEvents.map(renderDayEventCard)}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
     <div className="space-y-6 h-full flex flex-col animate-in fade-in">
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
          <h1 className="text-3xl font-black text-slate-900">Planning Global</h1>
          
          <div className="flex flex-col md:flex-row gap-4 w-full xl:w-auto">
              
              {/* Type Selector */}
              {canManageCommercial && (
              <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 shadow-sm w-full md:w-auto overflow-x-auto">
                  <button 
                    onClick={() => setDisplayType('project')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${effectiveDisplayType === 'project' ? 'bg-[#FF6B35] text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                      <Briefcase className="w-3.5 h-3.5" /> Chantiers
                  </button>
                  <button 
                    onClick={() => setDisplayType('quote')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${effectiveDisplayType === 'quote' ? 'bg-[#FF6B35] text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                      <FileText className="w-3.5 h-3.5" /> Soumissions
                  </button>
                  <button 
                    onClick={() => setDisplayType('appointment')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${effectiveDisplayType === 'appointment' ? 'bg-[#FF6B35] text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                      <UserPlus className="w-3.5 h-3.5" /> Prospection
                  </button>
                  <button 
                    onClick={() => setDisplayType('followup')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${effectiveDisplayType === 'followup' ? 'bg-[#FF6B35] text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                      <Phone className="w-3.5 h-3.5" /> À contacter ({followUpContacts.length})
                  </button>
              </div>
              )}

              {/* View Selector */}
              <div className="flex items-center bg-white p-1 rounded-xl border border-slate-200 shadow-sm w-full md:w-auto overflow-x-auto">
                <button onClick={() => setView('month')} className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${view === 'month' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-800'}`}>Mois</button>
                <button onClick={() => setView('week')} className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${view === 'week' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-800'}`}>Semaine</button>
                <button onClick={() => setView('day')} className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${view === 'day' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-800'}`}>Jour</button>
              </div>
          </div>
      </div>

      <Card className="flex-1 flex flex-col p-0 overflow-hidden">
        <div className="p-4 flex flex-col md:flex-row justify-between items-center border-b border-slate-200 bg-white gap-4 md:gap-0">
          <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-start">
              <h2 className="font-black text-xl text-slate-800 capitalize min-w-[190px]">{getHeaderTitle()}</h2>
              <div className="flex gap-1">
                <Button variant="secondary" onClick={() => navigate('prev')} className="!h-8 !w-8 !p-0 flex items-center justify-center rounded-lg border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100"><ChevronLeft className="w-4 h-4"/></Button>
                <Button variant="secondary" onClick={() => navigate('next')} className="!h-8 !w-8 !p-0 flex items-center justify-center rounded-lg border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100"><ChevronRight className="w-4 h-4"/></Button>
              </div>
          </div>
          <Button variant="ghost" onClick={goToToday} className="text-xs font-bold bg-slate-100 text-[#FF6B35] w-full md:w-auto">Aujourd'hui</Button>
        </div>
        
        {view === 'month' && (
          <div className="grid grid-cols-7 bg-slate-50 border-b border-slate-200 min-w-[700px]">
            {['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'].map(day => (
              <div key={day} className="py-2 text-center text-[10px] uppercase font-black text-slate-400">{day}</div>
            ))}
          </div>
        )}

        <div className="flex-1 bg-white p-4 overflow-y-auto overflow-x-auto">
           {view === 'month' && renderMonthView()}
           {view === 'week' && renderWeekView()}
           {view === 'day' && renderDayView()}
        </div>
      </Card>

      {/* Modal Détails Événement */}
      {selectedEvent && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
           <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setSelectedEvent(null)}></div>
           <Card className="relative w-full max-w-lg bg-white shadow-2xl p-0 overflow-hidden animate-in zoom-in-95 duration-200 h-auto flex flex-col">
               <div className="bg-slate-900 p-6 flex justify-between items-start text-white">
                   <div>
                       <div className="flex items-center gap-2 opacity-80 mb-2">
                           {selectedEvent.type === 'project' ? <Briefcase className="w-4 h-4" /> : 
                            selectedEvent.type === 'quote' ? <FileText className="w-4 h-4" /> : 
                            selectedEvent.type === 'followup' ? <Phone className="w-4 h-4" /> :
                            <UserPlus className="w-4 h-4" />}
                           <span className="text-xs font-bold uppercase tracking-widest">{selectedEvent.subtitle}</span>
                       </div>
                       <h3 className="text-2xl font-black leading-tight">{selectedEvent.title}</h3>
                   </div>
                   <button onClick={() => setSelectedEvent(null)} className="p-2 bg-white/20 hover:bg-white/30 rounded-full transition-colors"><X className="w-5 h-5" /></button>
               </div>
               
               <div className="p-6 space-y-6">
                   <div className="grid grid-cols-2 gap-4">
                       <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Date</p>
                            <p className="text-sm font-black text-slate-800">{selectedEvent.start.toLocaleDateString('fr-CA')}</p>
                       </div>
                       <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Heure</p>
                            <p className="text-sm font-mono tabular-nums font-black text-slate-800">
                              {selectedEvent.time || 'Toute la journée'}
                            </p>
                       </div>
                       {selectedEvent.type === 'project' && (
                           <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 col-span-2">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Fin Estimée</p>
                                <p className="text-sm font-black text-slate-800">{selectedEvent.end.toLocaleDateString('fr-CA')}</p>
                           </div>
                       )}
                   </div>

                   {/* Détails spécifiques RDV */}
                   {selectedEvent.type === 'appointment' && (
                       <div className="space-y-4">
                           <div className="flex items-center justify-between gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
                               <div className="flex items-center gap-3 min-w-0">
                                   <MapPin className="w-5 h-5 text-[#FF6B35] shrink-0" />
                                   <span className="text-sm font-medium truncate">{formatAddress(selectedEvent.originalData.address) || 'Aucune adresse'}</span>
                               </div>
                               <button 
                                   onClick={() => openMap(selectedEvent.originalData.address)}
                                   className="p-2 bg-white border border-slate-200 text-slate-400 hover:text-[#FF6B35] rounded-lg transition-colors shadow-sm shrink-0"
                                   title="Voir l'itinéraire"
                               >
                                   <Navigation className="w-4 h-4" />
                               </button>
                           </div>
                           {(selectedEvent.originalData.clientPhone || selectedEvent.originalData.clientEmail) && (
                               <div className="grid grid-cols-2 gap-4">
                                   {selectedEvent.originalData.clientPhone && (
                                       <a href={`tel:${selectedEvent.originalData.clientPhone}`} className="flex items-center gap-2 text-sm font-bold text-slate-700 hover:text-[#FF6B35]">
                                           <Phone className="w-4 h-4" /> {selectedEvent.originalData.clientPhone}
                                       </a>
                                   )}
                                   {selectedEvent.originalData.clientEmail && (
                                       <a href={`mailto:${selectedEvent.originalData.clientEmail}`} className="flex items-center gap-2 text-sm font-bold text-slate-700 hover:text-[#FF6B35]">
                                           <Mail className="w-4 h-4" /> Email
                                       </a>
                                   )}
                               </div>
                           )}
                           {selectedEvent.originalData.notes && (
                               <div className="p-4 bg-orange-50 rounded-xl border border-orange-100 text-xs italic text-slate-600">
                                   "{selectedEvent.originalData.notes}"
                               </div>
                           )}
                           
                           {/* Bouton de conversion pour RDV */}
                           {canManageCommercial && onConvertAppointment && (
                               <div className="pt-4 border-t border-slate-100">
                                   <Button 
                                     onClick={() => onConvertAppointment(selectedEvent.originalData)}
                                     className="w-full bg-[#FF6B35] text-white hover:bg-[#e65a25] shadow-lg shadow-orange-200 flex items-center justify-center gap-2"
                                   >
                                       Créer Soumission <ArrowRight className="w-4 h-4" />
                                   </Button>
                               </div>
                           )}
                       </div>
                   )}

                    {/* Détails spécifiques Relance CRM (À contacter) */}
                    {selectedEvent.type === 'followup' && (() => {
                        const contact = selectedEvent.originalData as CrmContact;
                        const latestComm = [...(contact.communications || [])].sort((a, b) => {
                          const dateDiff = (b.date || '').localeCompare(a.date || '');
                          if (dateDiff !== 0) return dateDiff;
                          return (b.createdAt || '').localeCompare(a.createdAt || '');
                        })[0];
                        return (
                          <div className="space-y-4">
                              {(contact.assignedToName || contact.createdByName) && (
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                                  <User className="w-4 h-4 text-[#FF6B35]" />
                                  <span>Affecté à : {contact.assignedToName || contact.createdByName}</span>
                                </div>
                              )}
                              {formatAddress(contact.address) && (
                                <div className="flex items-center justify-between gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <MapPin className="w-5 h-5 text-[#FF6B35] shrink-0" />
                                        <span className="text-sm font-medium truncate">{formatAddress(contact.address)}</span>
                                    </div>
                                    <button 
                                        onClick={() => openMap(contact.address!)}
                                        className="p-2 bg-white border border-slate-200 text-slate-400 hover:text-[#FF6B35] rounded-lg transition-colors shadow-sm shrink-0"
                                        title="Voir l'itinéraire"
                                    >
                                        <Navigation className="w-4 h-4" />
                                    </button>
                                </div>
                              )}
                              {(contact.phone || contact.email) && (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                      {contact.phone && (
                                          <a href={`tel:${contact.phone}`} className="flex items-center gap-2 text-sm font-bold text-slate-700 hover:text-[#FF6B35] font-mono tabular-nums">
                                              <Phone className="w-4 h-4 text-[#FF6B35]" /> {contact.phone}
                                          </a>
                                      )}
                                      {contact.email && (
                                          <a href={`mailto:${contact.email}`} className="flex items-center gap-2 text-sm font-bold text-slate-700 hover:text-[#FF6B35] truncate">
                                              <Mail className="w-4 h-4 text-[#FF6B35] shrink-0" /> {contact.email}
                                          </a>
                                      )}
                                  </div>
                              )}
                              {latestComm ? (
                                  <div className="p-4 bg-orange-50 rounded-xl border border-orange-100 space-y-2">
                                      <div className="flex items-center gap-2 text-[10px] font-bold text-[#FF6B35] uppercase tracking-wider">
                                          <MessageSquare className="w-3.5 h-3.5" />
                                          <span>Dernier échange ({latestComm.date})</span>
                                      </div>
                                      {latestComm.callSummary && (
                                          <p className="text-xs text-slate-700 whitespace-pre-line">{latestComm.callSummary}</p>
                                      )}
                                      {latestComm.specificPoints && (
                                          <p className="text-xs text-slate-600 border-t border-orange-200/60 pt-2 whitespace-pre-line">
                                              <span className="font-bold">Points spécifiques :</span> {latestComm.specificPoints}
                                          </p>
                                      )}
                                  </div>
                              ) : contact.notes ? (
                                  <div className="p-4 bg-orange-50 rounded-xl border border-orange-100 text-xs italic text-slate-600">
                                      "{contact.notes}"
                                  </div>
                              ) : null}
                          </div>
                        );
                    })()}

                    {/* Détails Projet/Quote */}
                   {(selectedEvent.type === 'project' || selectedEvent.type === 'quote') && (
                       <div className="flex items-center gap-4 p-4 bg-orange-50 rounded-xl border border-orange-100">
                           <Clock className="w-8 h-8 text-[#FF6B35]" />
                           <div>
                               <p className="text-[10px] font-bold text-orange-400 uppercase tracking-wider">
                                   {selectedEvent.type === 'project' ? 'Durée Planifiée' : 'Date de création'}
                               </p>
                               <p className="text-lg font-black text-[#FF6B35]">
                                   {selectedEvent.type === 'project' ? `${selectedEvent.durationDays.toFixed(1)} jours ouvrables` : selectedEvent.start.toLocaleDateString('fr-CA')}
                               </p>
                           </div>
                       </div>
                   )}

                   <div className="space-y-2">
                       <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Statut</p>
                       <div className={`px-3 py-2 rounded-lg border text-xs font-bold uppercase w-fit ${selectedEvent.colorClass}`}>
                           {selectedEvent.status}
                       </div>
                   </div>
               </div>
               <div className="bg-slate-50 p-4 border-t border-slate-200 flex justify-end shrink-0">
                   <Button onClick={() => setSelectedEvent(null)}>Fermer</Button>
               </div>
           </Card>
        </div>
      )}
    </div>
  );
};

export default CalendarModule;
