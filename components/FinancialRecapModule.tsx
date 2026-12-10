import React, { useMemo, useState } from 'react';
import { AppUser, Project, ProjectStatus } from '../types';
import { Button, getTaxRates } from './UI';
import { isDemoMode } from '../services/demoMode';
import {
  ArrowDownUp,
  BarChart3,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronRight,
  DollarSign,
  Download,
  Landmark,
  Search,
  TrendingUp,
  User,
  Wallet,
  X
} from 'lucide-react';

interface FinancialRecapModuleProps {
  projects: Project[];
  users: AppUser[];
  yearFilter: string;
  onYearFilterChange: (year: string) => void;
  availableYears: string[];
  getProjectYear: (project: Project) => string | null;
  onOpenProject: (project: Project) => void;
}

const ALLOWED_RECAP_STATUSES: ProjectStatus[] = [
  ProjectStatus.CONTRACT_SIGNED,
  ProjectStatus.WORKS_FINISHED
];

interface FinancialRow {
  project: Project;
  year: string;
  dateDisplay: string;
  creatorLabel: string;
  subTotalHT: number;
  netHT: number;
  taxes: number;
  totalTTC: number;
  paid: number;
  balance: number;
  expenses: number;
  margin: number;
  marginPct: number;
}

const formatCurrency = (amount: number): string =>
  new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' }).format(amount);

const normalizeText = (s?: string): string =>
  (s || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const FinancialRecapModule: React.FC<FinancialRecapModuleProps> = ({
  projects,
  users,
  yearFilter,
  onYearFilterChange,
  availableYears,
  getProjectYear,
  onOpenProject
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus.CONTRACT_SIGNED | ProjectStatus.WORKS_FINISHED>('all');
  const [creatorFilter, setCreatorFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'netHT' | 'paid' | 'expenses' | 'margin'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [chartMode, setChartMode] = useState<'monthly' | 'cumulative'>('monthly');
  const [hoveredMonthKey, setHoveredMonthKey] = useState<string | null>(null);

  const getCreatorLabel = (p: Project): string => {
    const email = (p.createdByEmail || '').toLowerCase().trim();
    if (email) {
      const matched = users.find(u => u.email && u.email.toLowerCase().trim() === email);
      return matched?.name || p.createdByName || p.createdByEmail || email;
    }
    return p.createdByName?.trim() || 'Non spécifié';
  };

  const getCreatorKey = (p: Project): string => {
    const email = (p.createdByEmail || '').toLowerCase().trim();
    if (email) return email;
    const name = (p.createdByName || '').trim();
    if (name) return `name:${name.toLowerCase()}`;
    return '__unknown__';
  };

  const yearProjects = useMemo(() => {
    return projects.filter(p => {
      if (!ALLOWED_RECAP_STATUSES.includes(p.status)) return false;
      if (yearFilter !== 'all' && getProjectYear(p) !== yearFilter) return false;
      return true;
    });
  }, [projects, yearFilter, getProjectYear]);

  const rows = useMemo<FinancialRow[]>(() => {
    return yearProjects.map(project => {
      const subTotalHT = (project.tasks || []).reduce(
        (sum, t) => sum + (Number(t.sellingPrice) || 0) * (Number(t.quantity) || 0),
        0
      );
      const discountPct = Number(project.discountPercentage) || 0;
      const netHT = subTotalHT * (1 - discountPct / 100);

      const addressProvince =
        typeof project.address === 'object' && project.address ? project.address.province : undefined;
      const rates = getTaxRates(project.taxProvince || addressProvince || 'QC');
      const taxes = rates.isHST ? netHT * rates.hst : netHT * (rates.gst + rates.pst);
      const totalTTC = netHT + taxes;

      const paid = (project.payments || []).reduce((sum, pay) => sum + (Number(pay.amount) || 0), 0);
      const balance = Math.max(0, totalTTC - paid);
      const expenses = (project.expenses || []).reduce((sum, exp) => sum + (Number(exp.amount) || 0), 0);
      const margin = netHT - expenses;
      const marginPct = netHT > 0 ? (margin / netHT) * 100 : 0;

      const rawDate = project.startDate && project.startDate.trim() ? project.startDate : project.createdAt;
      const dateDisplay = rawDate ? rawDate.split('T')[0] : '—';

      return {
        project,
        year: getProjectYear(project) || '—',
        dateDisplay,
        creatorLabel: getCreatorLabel(project),
        subTotalHT,
        netHT,
        taxes,
        totalTTC,
        paid,
        balance,
        expenses,
        margin,
        marginPct
      };
    });
  }, [yearProjects, users, getProjectYear]);

  const availableCreators = useMemo(() => {
    const map = new Map<string, string>();
    yearProjects.forEach(p => {
      const key = getCreatorKey(p);
      if (!map.has(key)) map.set(key, getCreatorLabel(p));
    });
    return Array.from(map.entries())
      .map(([key, label]) => ({ key, label }))
      .sort((a, b) => a.label.localeCompare(b.label, 'fr'));
  }, [yearProjects, users]);

  const statusCounts = useMemo(
    () => ({
      all: rows.length,
      signed: rows.filter(r => r.project.status === ProjectStatus.CONTRACT_SIGNED).length,
      finished: rows.filter(r => r.project.status === ProjectStatus.WORKS_FINISHED).length
    }),
    [rows]
  );

  const filteredRows = useMemo(() => {
    const q = normalizeText(searchQuery);
    const list = rows.filter(row => {
      if (statusFilter !== 'all' && row.project.status !== statusFilter) return false;
      if (creatorFilter !== 'all' && getCreatorKey(row.project) !== creatorFilter) return false;
      if (q) {
        const hay = [
          row.project.name,
          row.project.clientName,
          row.project.status,
          row.creatorLabel,
          row.project.id
        ];
        if (!hay.some(v => normalizeText(v).includes(q))) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'date') cmp = a.dateDisplay.localeCompare(b.dateDisplay);
      else if (sortBy === 'netHT') cmp = a.netHT - b.netHT;
      else if (sortBy === 'paid') cmp = a.paid - b.paid;
      else if (sortBy === 'expenses') cmp = a.expenses - b.expenses;
      else if (sortBy === 'margin') cmp = a.margin - b.margin;
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [rows, statusFilter, creatorFilter, searchQuery, sortBy, sortDir]);

  const kpiSummary = useMemo(() => {
    const projectsHT = rows.reduce((s, r) => s + r.netHT, 0);
    const projectsTTC = rows.reduce((s, r) => s + r.totalTTC, 0);
    const totalPaid = rows.reduce((s, r) => s + r.paid, 0);
    const totalBalance = rows.reduce((s, r) => s + r.balance, 0);
    const totalExpenses = rows.reduce((s, r) => s + r.expenses, 0);
    const grossMargin = projectsHT - totalExpenses;
    const marginPct = projectsHT > 0 ? (grossMargin / projectsHT) * 100 : 0;
    const paidPct = projectsTTC > 0 ? (totalPaid / projectsTTC) * 100 : 0;

    return {
      projectsCount: rows.length,
      projectsHT,
      projectsTTC,
      totalPaid,
      paidPct,
      totalBalance,
      totalExpenses,
      grossMargin,
      marginPct
    };
  }, [rows]);

  const tableTotals = useMemo(() => {
    const netHT = filteredRows.reduce((s, r) => s + r.netHT, 0);
    const totalTTC = filteredRows.reduce((s, r) => s + r.totalTTC, 0);
    const paid = filteredRows.reduce((s, r) => s + r.paid, 0);
    const balance = filteredRows.reduce((s, r) => s + r.balance, 0);
    const expenses = filteredRows.reduce((s, r) => s + r.expenses, 0);
    const margin = netHT - expenses;
    const marginPct = netHT > 0 ? (margin / netHT) * 100 : 0;
    return { netHT, totalTTC, paid, balance, expenses, margin, marginPct };
  }, [filteredRows]);

  const statusBreakdown = useMemo(() => {
    const map = new Map<string, { count: number; netHT: number; totalTTC: number }>();
    filteredRows.forEach(r => {
      const existing = map.get(r.project.status) || { count: 0, netHT: 0, totalTTC: 0 };
      existing.count += 1;
      existing.netHT += r.netHT;
      existing.totalTTC += r.totalTTC;
      map.set(r.project.status, existing);
    });
    return Array.from(map.entries())
      .map(([status, stats]) => ({ status, ...stats }))
      .sort((a, b) => b.netHT - a.netHT);
  }, [filteredRows]);

  const monthlyEvolution = useMemo(() => {
    const MONTH_SHORT = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
    const MONTH_FULL = [
      'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
      'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
    ];

    const buckets = new Map<
      string,
      { count: number; netHT: number; paid: number; expenses: number; margin: number }
    >();
    const yearsSeen = new Set<string>();

    filteredRows.forEach(r => {
      const raw = r.dateDisplay;
      if (!raw || raw === '—') return;
      const match = /^(\d{4})-(\d{2})/.exec(raw);
      if (!match) return;
      const monthKey = `${match[1]}-${match[2]}`;
      yearsSeen.add(match[1]);
      const cur = buckets.get(monthKey) || { count: 0, netHT: 0, paid: 0, expenses: 0, margin: 0 };
      cur.count += 1;
      cur.netHT += r.netHT;
      cur.paid += r.paid;
      cur.expenses += r.expenses;
      cur.margin += r.margin;
      buckets.set(monthKey, cur);
    });

    let orderedKeys: string[] = [];
    const targetSingleYear =
      yearFilter !== 'all'
        ? yearFilter
        : yearsSeen.size === 1
          ? Array.from(yearsSeen)[0]
          : null;

    if (targetSingleYear) {
      orderedKeys = Array.from({ length: 12 }, (_, idx) => `${targetSingleYear}-${String(idx + 1).padStart(2, '0')}`);
    } else if (buckets.size > 0) {
      const sorted = Array.from(buckets.keys()).sort();
      const first = sorted[0];
      const last = sorted[sorted.length - 1];
      const [sy, sm] = first.split('-').map(Number);
      const [ey, em] = last.split('-').map(Number);
      const spanMonths = (ey - sy) * 12 + (em - sm) + 1;
      if (spanMonths > 0 && spanMonths <= 18) {
        for (let i = 0; i < spanMonths; i++) {
          const d = new Date(sy, sm - 1 + i, 1);
          orderedKeys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
        }
      } else {
        orderedKeys = sorted;
      }
    }

    const showYearSuffix = !targetSingleYear;
    let cumHT = 0;
    let cumPaid = 0;
    let cumExpenses = 0;
    let cumMargin = 0;

    return orderedKeys.map(key => {
      const [yStr, mStr] = key.split('-');
      const mIdx = Math.max(0, Math.min(11, Number(mStr) - 1));
      const vals = buckets.get(key) || { count: 0, netHT: 0, paid: 0, expenses: 0, margin: 0 };
      cumHT += vals.netHT;
      cumPaid += vals.paid;
      cumExpenses += vals.expenses;
      cumMargin += vals.margin;

      return {
        key,
        shortLabel: showYearSuffix ? `${MONTH_SHORT[mIdx]} ${yStr.slice(-2)}` : MONTH_SHORT[mIdx],
        fullLabel: `${MONTH_FULL[mIdx]} ${yStr}`,
        count: vals.count,
        netHT: vals.netHT,
        paid: vals.paid,
        expenses: vals.expenses,
        margin: vals.margin,
        cumHT,
        cumPaid,
        cumExpenses,
        cumMargin
      };
    });
  }, [filteredRows, yearFilter]);

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) {
      setSortDir(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'ID',
      'Projet',
      'Client',
      'Créateur',
      'Statut',
      'Date',
      'Montant HT',
      'Total TTC',
      'Encaissé',
      'Solde',
      'Dépenses',
      'Marge HT',
      'Marge %'
    ];
    const escapeCsv = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const csvRows = filteredRows.map(r => [
      r.project.id,
      r.project.name,
      r.project.clientName,
      r.creatorLabel,
      r.project.status,
      r.dateDisplay,
      r.netHT.toFixed(2),
      r.totalTTC.toFixed(2),
      r.paid.toFixed(2),
      r.balance.toFixed(2),
      r.expenses.toFixed(2),
      r.margin.toFixed(2),
      r.marginPct.toFixed(1)
    ]);
    const csvContent =
      '\uFEFF' + [headers.map(escapeCsv).join(';'), ...csvRows.map(row => row.map(escapeCsv).join(';'))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${isDemoMode() ? 'MBJBS' : 'GATT'}_Recap_Financier_${yearFilter === 'all' ? 'Toutes_Annees' : yearFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Entête */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-xl bg-slate-900 text-white shrink-0">
            <Landmark className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
              <span>Administration</span>
              <span aria-hidden="true">/</span>
              <span className="text-slate-600">Récap Financier</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#FF6B35]">
                {yearFilter === 'all' ? 'Toutes les années' : `Année ${yearFilter}`}
              </span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-black text-slate-900 tracking-tight mt-0.5">
              Récap Financier
            </h1>
            <p className="text-slate-500 text-sm mt-1">
              Synthèse financière des projets ayant le statut Contrat signé ou Travaux finis.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3.5 h-11 shadow-sm">
            <Calendar className="w-4 h-4 text-[#FF6B35] shrink-0" />
            <select
              value={yearFilter}
              onChange={(e) => onYearFilterChange(e.target.value)}
              aria-label="Filtrer par année"
              className="text-sm font-bold text-slate-700 bg-transparent outline-none cursor-pointer pr-1"
            >
              <option value="all">Toutes les années</option>
              {availableYears.map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            {yearFilter !== 'all' && (
              <button
                onClick={() => onYearFilterChange('all')}
                className="text-slate-400 hover:text-[#FF6B35] p-0.5"
                title="Réinitialiser l'année"
                aria-label="Réinitialiser l'année"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <Button
            variant="secondary"
            onClick={handleExportCsv}
            disabled={filteredRows.length === 0}
            className="h-11 px-4 text-xs whitespace-nowrap"
          >
            <Download className="w-4 h-4" /> Exporter CSV
          </Button>
        </div>
      </div>

      {/* Cartes KPI (4 indicateurs synthétiques) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Projets (HT)</span>
            <Briefcase className="w-4 h-4 text-[#FF6B35]" />
          </div>
          <div>
            <p className="text-2xl font-black text-slate-900 font-mono tabular-nums">
              {formatCurrency(kpiSummary.projectsHT)}
            </p>
            <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
              {kpiSummary.projectsCount} projet{kpiSummary.projectsCount > 1 ? 's' : ''} · {formatCurrency(kpiSummary.projectsTTC)} TTC
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Paiements reçus</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <div>
            <p className="text-2xl font-black text-emerald-700 font-mono tabular-nums">
              {formatCurrency(kpiSummary.totalPaid)}
            </p>
            <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
              {kpiSummary.paidPct.toFixed(1)}% encaissé sur TTC
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Solde à recevoir</span>
            <CheckCircle2 className="w-4 h-4 text-slate-400" />
          </div>
          <div>
            <p className="text-2xl font-black text-slate-900 font-mono tabular-nums">
              {formatCurrency(kpiSummary.totalBalance)}
            </p>
            <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
              {statusCounts.signed} signé{statusCounts.signed > 1 ? 's' : ''} · {statusCounts.finished} fini{statusCounts.finished > 1 ? 's' : ''}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Dépenses & Marge Projets</span>
            <TrendingUp className="w-4 h-4 text-slate-400" />
          </div>
          <div>
            <p className={`text-2xl font-black font-mono tabular-nums ${kpiSummary.grossMargin >= 0 ? 'text-slate-900' : 'text-red-600'}`}>
              {formatCurrency(kpiSummary.grossMargin)}
            </p>
            <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
              Dépenses : {formatCurrency(kpiSummary.totalExpenses)} · {kpiSummary.marginPct.toFixed(1)}%
            </p>
          </div>
        </div>
      </div>

      {/* Barre de filtres */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200 overflow-x-auto">
          {[
            { id: 'all' as const, label: 'Tous', count: statusCounts.all },
            { id: ProjectStatus.CONTRACT_SIGNED as const, label: 'Contrats signés', count: statusCounts.signed },
            { id: ProjectStatus.WORKS_FINISHED as const, label: 'Travaux finis', count: statusCounts.finished }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                statusFilter === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span>{tab.label}</span>
              <span className="font-mono tabular-nums text-[11px] text-slate-400">({tab.count})</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher projet, client..."
              className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#FF6B35]"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Effacer la recherche"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 rounded-xl">
            <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <select
              value={creatorFilter}
              onChange={(e) => setCreatorFilter(e.target.value)}
              aria-label="Filtrer par créateur"
              className="text-xs font-bold text-slate-600 bg-transparent outline-none cursor-pointer"
            >
              <option value="all">Tous les créateurs</option>
              {availableCreators.map(c => (
                <option key={c.key} value={c.key}>{c.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Graphique d'évolution mensuelle */}
      {filteredRows.length > 0 && monthlyEvolution.length > 0 && (() => {
        const activePoints = monthlyEvolution.map(pt => ({
          ...pt,
          vHT: chartMode === 'cumulative' ? pt.cumHT : pt.netHT,
          vPaid: chartMode === 'cumulative' ? pt.cumPaid : pt.paid,
          vExpenses: chartMode === 'cumulative' ? pt.cumExpenses : pt.expenses,
          vMargin: chartMode === 'cumulative' ? pt.cumMargin : pt.margin
        }));

        const maxPositive = Math.max(
          1,
          ...activePoints.flatMap(p => [p.vHT, p.vPaid, p.vExpenses, p.vMargin, 0])
        );
        const minNegative = Math.min(0, ...activePoints.map(p => p.vMargin));
        const totalSpan = Math.max(1, maxPositive - minNegative);

        const niceStep = (rawMax: number) => {
          const target = rawMax / 4;
          if (target <= 0) return 1000;
          const pow = Math.pow(10, Math.floor(Math.log10(target)));
          const norm = target / pow;
          const stepFactor = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
          return stepFactor * pow;
        };

        const stepVal = niceStep(maxPositive);
        const yMax = Math.ceil(maxPositive / stepVal) * stepVal;
        const yMin = minNegative < 0 ? -Math.ceil(Math.abs(minNegative) / stepVal) * stepVal : 0;
        const ySpan = Math.max(1, yMax - yMin);

        const svgW = Math.max(760, activePoints.length * 64 + 90);
        const svgH = 260;
        const padLeft = 72;
        const padRight = 24;
        const padTop = 20;
        const padBottom = 34;
        const plotW = svgW - padLeft - padRight;
        const plotH = svgH - padTop - padBottom;
        const yToPx = (val: number) => padTop + ((yMax - val) / ySpan) * plotH;
        const zeroY = yToPx(0);

        const colW = plotW / activePoints.length;
        const hoveredPoint =
          (hoveredMonthKey && activePoints.find(p => p.key === hoveredMonthKey)) ||
          activePoints.filter(p => p.count > 0).slice(-1)[0] ||
          activePoints[0];

        const formatAxisVal = (v: number) => {
          const abs = Math.abs(v);
          if (abs >= 1000000) return `${(v / 1000000).toFixed(1).replace('.0', '')} M$`;
          if (abs >= 1000) return `${Math.round(v / 1000)} k$`;
          return `${Math.round(v)} $`;
        };

        const ticks: number[] = [];
        for (let t = yMin; t <= yMax + stepVal * 0.01; t += stepVal) {
          ticks.push(Math.round(t));
        }

        const buildPolyline = (getter: (p: (typeof activePoints)[number]) => number) =>
          activePoints
            .map((p, idx) => {
              const cx = padLeft + colW * idx + colW / 2;
              const cy = yToPx(getter(p));
              return `${cx.toFixed(1)},${cy.toFixed(1)}`;
            })
            .join(' ');

        const buildAreaPath = (getter: (p: (typeof activePoints)[number]) => number) => {
          if (activePoints.length === 0) return '';
          const pts = activePoints.map((p, idx) => ({
            x: padLeft + colW * idx + colW / 2,
            y: yToPx(getter(p))
          }));
          const start = `M ${pts[0].x.toFixed(1)} ${zeroY.toFixed(1)}`;
          const lines = pts.map(pt => `L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');
          const end = `L ${pts[pts.length - 1].x.toFixed(1)} ${zeroY.toFixed(1)} Z`;
          return `${start} ${lines} ${end}`;
        };

        return (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-orange-50 text-[#FF6B35] shrink-0">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-slate-900">Évolution mensuelle</h2>
                  <p className="text-xs text-slate-500">
                    Comparatif mensuel du montant HT, des paiements encaissés, des dépenses et de la marge.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setChartMode('monthly')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      chartMode === 'monthly'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Par mois
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode('cumulative')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      chartMode === 'cumulative'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Cumulatif
                  </button>
                </div>
              </div>
            </div>

            {/* Légende & résumé du mois survolé */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50 border border-slate-100 rounded-xl px-4 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#FF6B35]" /> Montant HT
                </span>
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Encaissé
                </span>
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-sm bg-slate-400" /> Dépenses
                </span>
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-700">
                  <span className="w-3 h-0.5 bg-slate-900 rounded-full" /> Marge HT
                </span>
              </div>

              {hoveredPoint && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums text-[11px]">
                  <span className="font-sans font-black text-slate-900">
                    {hoveredPoint.fullLabel} ({hoveredPoint.count} projet{hoveredPoint.count > 1 ? 's' : ''}) :
                  </span>
                  <span className="font-bold text-[#FF6B35]">HT {formatCurrency(hoveredPoint.vHT)}</span>
                  <span className="font-bold text-emerald-700">Enc. {formatCurrency(hoveredPoint.vPaid)}</span>
                  <span className="font-bold text-slate-600">Dép. {formatCurrency(hoveredPoint.vExpenses)}</span>
                  <span className={`font-bold ${hoveredPoint.vMargin >= 0 ? 'text-slate-900' : 'text-red-600'}`}>
                    Marge {formatCurrency(hoveredPoint.vMargin)}
                  </span>
                </div>
              )}
            </div>

            <div className="overflow-x-auto pb-1">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full min-w-[680px] h-64 select-none"
                role="img"
                aria-label="Graphique d'évolution financière mensuelle"
                onMouseLeave={() => setHoveredMonthKey(null)}
              >
                {/* Grille horizontale */}
                {ticks.map(t => {
                  const y = yToPx(t);
                  const isZero = t === 0;
                  return (
                    <g key={t}>
                      <line
                        x1={padLeft}
                        x2={svgW - padRight}
                        y1={y}
                        y2={y}
                        stroke={isZero ? '#cbd5e1' : '#f1f5f9'}
                        strokeWidth={isZero ? 1.5 : 1}
                      />
                      <text
                        x={padLeft - 10}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px] font-mono"
                      >
                        {formatAxisVal(t)}
                      </text>
                    </g>
                  );
                })}

                {/* Zones interactives par mois */}
                {activePoints.map((pt, idx) => {
                  const colX = padLeft + colW * idx;
                  const isHovered = hoveredPoint?.key === pt.key && hoveredMonthKey !== null;
                  return (
                    <rect
                      key={`bg-${pt.key}`}
                      x={colX}
                      y={padTop}
                      width={colW}
                      height={plotH}
                      rx={6}
                      fill={isHovered ? '#fff7ed' : 'transparent'}
                      className="cursor-pointer transition-colors"
                      onMouseEnter={() => setHoveredMonthKey(pt.key)}
                    />
                  );
                })}

                {chartMode === 'monthly' ? (
                  <>
                    {/* Barres groupées par mois */}
                    {activePoints.map((pt, idx) => {
                      const cx = padLeft + colW * idx + colW / 2;
                      const barW = Math.min(12, Math.max(6, (colW - 14) / 3));
                      const gap = 2;
                      const totalBarsW = barW * 3 + gap * 2;
                      const startX = cx - totalBarsW / 2;

                      const htH = Math.max(pt.vHT > 0 ? 2 : 0, zeroY - yToPx(pt.vHT));
                      const paidH = Math.max(pt.vPaid > 0 ? 2 : 0, zeroY - yToPx(pt.vPaid));
                      const expH = Math.max(pt.vExpenses > 0 ? 2 : 0, zeroY - yToPx(pt.vExpenses));

                      return (
                        <g key={`bars-${pt.key}`} className="pointer-events-none">
                          <rect
                            x={startX}
                            y={zeroY - htH}
                            width={barW}
                            height={htH}
                            rx={3}
                            fill="#FF6B35"
                            opacity={hoveredMonthKey && hoveredMonthKey !== pt.key ? 0.45 : 0.95}
                          />
                          <rect
                            x={startX + barW + gap}
                            y={zeroY - paidH}
                            width={barW}
                            height={paidH}
                            rx={3}
                            fill="#10b981"
                            opacity={hoveredMonthKey && hoveredMonthKey !== pt.key ? 0.45 : 0.95}
                          />
                          <rect
                            x={startX + (barW + gap) * 2}
                            y={zeroY - expH}
                            width={barW}
                            height={expH}
                            rx={3}
                            fill="#94a3b8"
                            opacity={hoveredMonthKey && hoveredMonthKey !== pt.key ? 0.45 : 0.9}
                          />
                        </g>
                      );
                    })}

                    {/* Ligne de marge HT */}
                    <polyline
                      fill="none"
                      stroke="#0f172a"
                      strokeWidth={2}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={buildPolyline(p => p.vMargin)}
                      className="pointer-events-none"
                    />
                    {activePoints.map((pt, idx) => {
                      const cx = padLeft + colW * idx + colW / 2;
                      const cy = yToPx(pt.vMargin);
                      const isActive = hoveredPoint?.key === pt.key && hoveredMonthKey !== null;
                      return (
                        <circle
                          key={`dot-${pt.key}`}
                          cx={cx}
                          cy={cy}
                          r={isActive ? 4.5 : 3}
                          fill={pt.vMargin < 0 ? '#dc2626' : '#0f172a'}
                          stroke="#ffffff"
                          strokeWidth={1.5}
                          className="pointer-events-none"
                        />
                      );
                    })}
                  </>
                ) : (
                  <>
                    {/* Vue cumulative en courbes + aires */}
                    <path d={buildAreaPath(p => p.vHT)} fill="#FF6B35" opacity={0.1} className="pointer-events-none" />
                    <path d={buildAreaPath(p => p.vPaid)} fill="#10b981" opacity={0.1} className="pointer-events-none" />

                    <polyline
                      fill="none"
                      stroke="#94a3b8"
                      strokeWidth={2}
                      strokeDasharray="4 3"
                      points={buildPolyline(p => p.vExpenses)}
                      className="pointer-events-none"
                    />
                    <polyline
                      fill="none"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={buildPolyline(p => p.vPaid)}
                      className="pointer-events-none"
                    />
                    <polyline
                      fill="none"
                      stroke="#FF6B35"
                      strokeWidth={2.5}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={buildPolyline(p => p.vHT)}
                      className="pointer-events-none"
                    />
                    <polyline
                      fill="none"
                      stroke="#0f172a"
                      strokeWidth={2}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={buildPolyline(p => p.vMargin)}
                      className="pointer-events-none"
                    />

                    {activePoints.map((pt, idx) => {
                      const cx = padLeft + colW * idx + colW / 2;
                      const isActive = hoveredPoint?.key === pt.key && hoveredMonthKey !== null;
                      return (
                        <g key={`cum-dots-${pt.key}`} className="pointer-events-none">
                          <circle cx={cx} cy={yToPx(pt.vHT)} r={isActive ? 4.5 : 3} fill="#FF6B35" stroke="#fff" strokeWidth={1.5} />
                          <circle cx={cx} cy={yToPx(pt.vPaid)} r={isActive ? 4.5 : 3} fill="#10b981" stroke="#fff" strokeWidth={1.5} />
                          <circle cx={cx} cy={yToPx(pt.vMargin)} r={isActive ? 4 : 2.5} fill="#0f172a" stroke="#fff" strokeWidth={1.5} />
                        </g>
                      );
                    })}
                  </>
                )}

                {/* Libellés des mois sur l'axe X */}
                {activePoints.map((pt, idx) => {
                  const cx = padLeft + colW * idx + colW / 2;
                  const isActive = hoveredPoint?.key === pt.key && hoveredMonthKey !== null;
                  return (
                    <text
                      key={`lbl-${pt.key}`}
                      x={cx}
                      y={svgH - 10}
                      textAnchor="middle"
                      className={`text-[11px] font-bold pointer-events-none ${
                        isActive ? 'fill-[#FF6B35]' : pt.count > 0 ? 'fill-slate-700' : 'fill-slate-400'
                      }`}
                    >
                      {pt.shortLabel}
                    </text>
                  );
                })}
              </svg>
            </div>
          </div>
        );
      })()}

      {/* Tableau financier */}
      {filteredRows.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center">
          <DollarSign className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">Aucun projet éligible</h3>
          <p className="text-sm text-slate-500 mt-1">
            Aucun projet avec le statut Contrat signé ou Travaux finis pour{' '}
            {yearFilter === 'all' ? 'toutes les années' : `l'année ${yearFilter}`}.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden overflow-x-auto">
          <table className="w-full text-left min-w-[980px]">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Projet
                </th>
                <th className="px-4 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Statut
                </th>
                <th className="px-4 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <button
                    onClick={() => toggleSort('date')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Date <ArrowDownUp className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-4 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">
                  <button
                    onClick={() => toggleSort('netHT')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 ml-auto"
                  >
                    Montant HT <ArrowDownUp className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-4 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">
                  Total TTC
                </th>
                <th className="px-4 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">
                  <button
                    onClick={() => toggleSort('paid')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 ml-auto"
                  >
                    Encaissé <ArrowDownUp className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-4 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">
                  Solde
                </th>
                <th className="px-4 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">
                  <button
                    onClick={() => toggleSort('expenses')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 ml-auto"
                  >
                    Dépenses <ArrowDownUp className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-4 py-3.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">
                  <button
                    onClick={() => toggleSort('margin')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 ml-auto"
                  >
                    Marge HT <ArrowDownUp className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-3 py-3.5 w-10" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map(row => (
                <tr
                  key={row.project.id}
                  onClick={() => onOpenProject(row.project)}
                  className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                >
                  <td className="px-4 py-3.5 align-middle">
                    <div className="font-bold text-sm text-slate-900 truncate max-w-[240px]">
                      {row.project.name}
                    </div>
                    <div className="text-xs text-slate-500 truncate max-w-[240px]">
                      {row.project.clientName} · {row.creatorLabel}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-middle">
                    <span
                      className={`text-xs font-bold whitespace-nowrap ${
                        row.project.status === ProjectStatus.WORKS_FINISHED
                          ? 'text-emerald-700'
                          : 'text-[#FF6B35]'
                      }`}
                    >
                      {row.project.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 align-middle text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {row.dateDisplay}
                  </td>
                  <td className="px-4 py-3.5 align-middle text-right text-sm font-bold font-mono tabular-nums text-slate-900 whitespace-nowrap">
                    {formatCurrency(row.netHT)}
                  </td>
                  <td className="px-4 py-3.5 align-middle text-right text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {formatCurrency(row.totalTTC)}
                  </td>
                  <td className="px-4 py-3.5 align-middle text-right text-xs font-bold font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                    {formatCurrency(row.paid)}
                  </td>
                  <td className="px-4 py-3.5 align-middle text-right text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {formatCurrency(row.balance)}
                  </td>
                  <td className="px-4 py-3.5 align-middle text-right text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {formatCurrency(row.expenses)}
                  </td>
                  <td className="px-4 py-3.5 align-middle text-right whitespace-nowrap">
                    <div
                      className={`text-xs font-bold font-mono tabular-nums ${
                        row.margin >= 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {formatCurrency(row.margin)}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-400">
                      {row.marginPct.toFixed(1)}%
                    </div>
                  </td>
                  <td className="px-3 py-3.5 align-middle text-right">
                    <ChevronRight className="w-4 h-4 text-slate-300" />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50 border-t-2 border-slate-200">
              <tr>
                <td colSpan={3} className="px-4 py-4 text-xs font-black text-slate-900 uppercase tracking-wider">
                  Total ({filteredRows.length} dossier{filteredRows.length > 1 ? 's' : ''})
                </td>
                <td className="px-4 py-4 text-right text-sm font-black font-mono tabular-nums text-slate-900 whitespace-nowrap">
                  {formatCurrency(tableTotals.netHT)}
                </td>
                <td className="px-4 py-4 text-right text-xs font-bold font-mono tabular-nums text-slate-700 whitespace-nowrap">
                  {formatCurrency(tableTotals.totalTTC)}
                </td>
                <td className="px-4 py-4 text-right text-xs font-black font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                  {formatCurrency(tableTotals.paid)}
                </td>
                <td className="px-4 py-4 text-right text-xs font-bold font-mono tabular-nums text-slate-700 whitespace-nowrap">
                  {formatCurrency(tableTotals.balance)}
                </td>
                <td className="px-4 py-4 text-right text-xs font-bold font-mono tabular-nums text-slate-700 whitespace-nowrap">
                  {formatCurrency(tableTotals.expenses)}
                </td>
                <td className="px-4 py-4 text-right whitespace-nowrap">
                  <div
                    className={`text-xs font-black font-mono tabular-nums ${
                      tableTotals.margin >= 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {formatCurrency(tableTotals.margin)}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500">
                    {tableTotals.marginPct.toFixed(1)}%
                  </div>
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* Répartition par statut */}
      {statusBreakdown.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h3 className="text-sm font-bold text-slate-900 mb-4">Répartition par statut</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {statusBreakdown.map(item => (
              <div
                key={item.status}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex flex-col justify-between gap-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700 truncate">{item.status}</span>
                  <span className="text-xs font-mono tabular-nums text-slate-400">({item.count})</span>
                </div>
                <div className="text-sm font-black font-mono tabular-nums text-slate-900">
                  {formatCurrency(item.netHT)} <span className="text-[11px] font-medium text-slate-400">HT</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default FinancialRecapModule;
