import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    User, Clock, AlarmClock, Coffee, TrendingUp, Calendar, Target, BarChart3,
    Users, ChevronLeft, Trophy, AlertTriangle, ArrowUpDown, Search, Building2,
    Activity, Crown, ChevronRight, ChevronDown, Zap, Minus, ExternalLink, Maximize2,
} from 'lucide-react';
import { Segmented, Empty, Tag } from 'antd';
import api from '../../../../services/api';
import { useAnalytics } from '../AnalyticsContext';
import KPICard, { KPIProgressBar } from '../shared/KPICard';
import SectionCard from '../shared/SectionCard';
import { LoadingSkeleton, EmptyState } from '../shared/EmptyState';
import { METRIC_EXPLANATIONS } from '../shared/InfoTooltip';
import ChartTooltip from '../shared/ChartTooltip';
import ScopeBanner from '../shared/ScopeBanner';
import PersonPicker from '../shared/PersonPicker';
import DayDetailDrawer from '../shared/DayDetailDrawer';
import LeaveTimelineModal from '../shared/LeaveTimelineModal';
import AbsenceListModal from '../shared/AbsenceListModal';
import {
    LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, Area, AreaChart, ComposedChart, Legend,
    Cell,
} from 'recharts';

// v3 grafik-odakli redesign komponentleri
import KPIStrip from './performance/KPIStrip';
import SmartFilters from './performance/SmartFilters';
import ScatterMatrix from './performance/ScatterMatrix';
import GroupingPanel from './performance/GroupingPanel';
import HeatmapView from './performance/HeatmapView';
import WeeklyLimitPanel from './performance/WeeklyLimitPanel';
import { applyPresets, TR_NORM as TR_NORM_HELPER } from './performance/helpers';
import { dayCredits, forEmployee, leaveBalance, mealCard, targetRatio } from './performance/personalDetail';
import { fmtSaDk } from '../../../../utils/dateUtils';

// HH:MM formatter — "s:dd"
const hoursFormatter = (value, name) => {
    if (typeof value === 'number') {
        const minutes = Math.round(value * 60);
        const h = String(Math.floor(minutes / 60)).padStart(2, '0');
        const m = String(minutes % 60).padStart(2, '0');
        return [`${h}:${m}`, name];
    }
    return [value, name];
};

// Tooltip satırı (module seviyesinde — render sırasında bileşen oluşturmamak için)
function TipLine({ c, label, val, bold }) {
    return (
        <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600">
                {c && <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: c }} />}
                {label}
            </span>
            <span className={`tabular-nums ${bold ? 'font-black text-slate-800' : 'font-semibold text-slate-700'}`}>
                {fmtSaDk(val)}
            </span>
        </div>
    );
}

// Günlük Çalışma Saatleri grafiği için özel tooltip — normal/FM/eksik + mola kırılımı
function DailyHoursTooltip({ active, payload }) {
    if (!active || !payload?.length) return null;
    const d = payload[0]?.payload || {};
    return (
        <div className="rounded-lg bg-white border border-slate-200 shadow-lg px-3 py-2 text-[11px] space-y-1 min-w-[200px]">
            <div className="font-black text-slate-800 mb-1">{d.dayLabel}</div>
            <TipLine c="#6366f1" label="Normal" val={d.normal} />
            {d.gorev > 0 && <TipLine c="#a5b4fc" label="Dış Görev" val={d.gorev} />}
            {d.izin > 0 && <TipLine c="#06b6d4" label={d.leaveLabel || 'İzin'} val={d.izin} />}
            {d.rapor > 0 && <TipLine c="#fb923c" label="Rapor / Özel izin" val={d.rapor} />}
            {d.visit > 0 && <TipLine c="#a855f7" label="Hastane ziyareti" val={d.visit} />}
            <TipLine c="#f59e0b" label="Fazla Mesai" val={d.ot} />
            <TipLine label="Krediler dahil toplam" val={d.total} bold />
            <TipLine c="#ef4444" label="Eksik" val={d.eksik} />
            {d.hedef != null ? (
                <TipLine label="Hedef" val={d.hedef} />
            ) : (
                <div className="flex items-center justify-between gap-4 text-slate-500">
                    <span>Hedef</span><span>Hedefsiz gün</span>
                </div>
            )}
            <div className="border-t border-slate-100 pt-1 mt-1">
                <TipLine c="#10b981" label="Mola (öğle hariç)" val={d.molaTotal} />
                <div className="flex items-center justify-between gap-4 text-[10px] text-slate-500 pl-3.5">
                    <span>Kullanım: <span className="tabular-nums">{fmtSaDk(d.molaUsage)}</span></span>
                    <span>Aşım: <span className="tabular-nums font-semibold text-rose-500">{fmtSaDk(d.molaOverage)}</span></span>
                </div>
            </div>
        </div>
    );
}

const TR_NORM = (s) => String(s || '').toLocaleLowerCase('tr')
    .replace(/[şçöüğıİ]/g, c => ({ ş: 's', ç: 'c', ö: 'o', ü: 'u', ğ: 'g', ı: 'i', İ: 'i' })[c]);

function initials(name) {
    if (!name) return '?';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const GRADIENTS = [
    'from-indigo-500 to-purple-600',
    'from-emerald-500 to-teal-600',
    'from-amber-500 to-orange-600',
    'from-blue-500 to-cyan-600',
    'from-rose-500 to-pink-600',
    'from-violet-500 to-fuchsia-600',
    'from-sky-500 to-blue-600',
    'from-lime-500 to-emerald-600',
];

function gradientFor(id) {
    const n = typeof id === 'number'
        ? id
        : (String(id || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0));
    return GRADIENTS[Math.abs(n) % GRADIENTS.length];
}

function levelColor(eff) {
    if (eff >= 95) return '#10b981';
    if (eff >= 80) return '#6366f1';
    if (eff >= 60) return '#f59e0b';
    return '#ef4444';
}

// Eksik/OT yoğunluk renk kodu (yüksek = kırmızı/mor, düşük = yeşil)
function intensityColor(pct) {
    if (pct >= 50) return '#ef4444';     // çok yüksek
    if (pct >= 25) return '#f59e0b';     // yüksek
    if (pct >= 10) return '#6366f1';     // orta
    return '#10b981';                     // düşük
}

// Sayı formatı: null→"—", round
const fmtHrs = (v) => `${Math.round(v || 0)}sa`;

// ────────────────────────────────────────────────────────────
// Row Detail Panel — tablo satırı expand'ında açılan detay
// ────────────────────────────────────────────────────────────
function MetricBar({ label, value, max = 100, color, suffix = '%', tip }) {
    const pct = Math.min(100, Math.max(0, (value / max) * 100));
    // Turkce yuzde formati: % onde
    const display = value == null
        ? '—'
        : (suffix === '%' ? `%${value}` : `${value}${suffix}`);
    return (
        <div className="space-y-1" title={tip}>
            <div className="flex items-baseline justify-between text-[10px]">
                <span className="font-bold text-slate-600 uppercase tracking-wider">{label}</span>
                <span className="text-[14px] font-black tabular-nums" style={{ color }}>
                    {display}
                </span>
            </div>
            <div className="h-1.5 bg-slate-200/60 rounded-full overflow-hidden">
                <div
                    className="h-full rounded-full transition-all duration-500 ease-out"
                    style={{ width: `${pct}%`, backgroundColor: color }}
                />
            </div>
        </div>
    );
}

function RowDetailPanel({ employee: e, totalParts, onOpenFullDetail }) {
    const nDol = e.normal_completion_pct ?? e.efficiency_pct ?? 0;
    const tDol = e.total_completion_pct ?? 0;
    const otY = e.ot_to_target_pct ?? 0;
    const eksY = e.missing_to_target_pct ?? 0;
    const otN = e.ot_to_normal_pct;
    const noTarget = !(e.has_target ?? (e.target_hours > 0));

    // Saat dağılımı stacked bar için yüzde
    const normalPct = totalParts > 0 ? ((e.normal_hours || 0) / totalParts) * 100 : 0;
    const dutyPct = totalParts > 0 ? ((e.duty_hours || 0) / totalParts) * 100 : 0;
    const leaveCreditPct = totalParts > 0 ? ((e.leave_credit_hours || 0) / totalParts) * 100 : 0;
    const otPct = totalParts > 0 ? ((e.ot_hours || 0) / totalParts) * 100 : 0;
    const missingPct = totalParts > 0 ? ((e.missing_hours || 0) / totalParts) * 100 : 0;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* SOL: 5 metrik bar */}
            <div className="lg:col-span-5 bg-white/70 backdrop-blur-sm rounded-xl p-4 border border-slate-200/60">
                <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-100">
                    <Activity size={12} className="text-indigo-500" />
                    <h4 className="text-[10px] font-black text-slate-700 uppercase tracking-[0.15em]">Mesai Karnesi</h4>
                </div>
                {noTarget ? (
                    <div className="text-[11px] text-slate-400 text-center py-6">Bu çalışan için bu dönemde ölçülebilir hedef yok.</div>
                ) : (
                    <div className="space-y-3">
                        <MetricBar label="Yapılan Normal Mesai" value={nDol} color={levelColor(nDol)} tip="min(100, (Normal + Dış Görev + İzin/Rapor) / Yükümlülük × 100) — eksik düşülmez" />
                        <MetricBar label="Toplam Yapılan Mesai" value={tDol} max={Math.max(100, tDol)} color={tDol >= 100 ? '#7c3aed' : levelColor(tDol)} tip="(Normal + Dış Görev + İzin/Rapor + Fazla Mesai) / Yükümlülük × 100" />
                        <MetricBar label="Fazla Mesai / Yükümlülük" value={otY} max={Math.max(50, otY)} color={intensityColor(otY)} tip="Fazla Mesai / Y" />
                        <MetricBar label="Eksik / Yükümlülük" value={eksY} color={intensityColor(eksY)} tip="M / Y" />
                        <MetricBar label="Fazla Mesai / Normal" value={otN} max={otN == null ? 100 : Math.max(50, otN)} color="#8b5cf6" tip="Fazla Mesai / (Normal + Dış Görev + İzin/Rapor)" />
                    </div>
                )}
            </div>

            {/* ORTA: Saat dağılımı stacked bar */}
            <div className="lg:col-span-4 bg-white/70 backdrop-blur-sm rounded-xl p-4 border border-slate-200/60">
                <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-100">
                    <BarChart3 size={12} className="text-emerald-500" />
                    <h4 className="text-[10px] font-black text-slate-700 uppercase tracking-[0.15em]">Saat Dağılımı</h4>
                </div>
                {totalParts === 0 ? (
                    <div className="text-[11px] text-slate-400 text-center py-6">Henüz kayıt yok.</div>
                ) : (
                    <>
                        <div className="h-3 rounded-full overflow-hidden flex bg-slate-100 mb-3">
                            <div className="h-full bg-indigo-500" style={{ width: `${normalPct}%` }} title={`Normal: ${fmtHrs(e.normal_hours)}`} />
                            <div className="h-full bg-indigo-300" style={{ width: `${dutyPct}%` }} title={`Dış Görev: ${fmtHrs(e.duty_hours)}`} />
                            <div className="h-full bg-cyan-500" style={{ width: `${leaveCreditPct}%` }} title={`İzin/Rapor: ${fmtHrs(e.leave_credit_hours)}`} />
                            <div className="h-full bg-amber-500" style={{ width: `${otPct}%` }} title={`Fazla Mesai: ${fmtHrs(e.ot_hours)}`} />
                            <div className="h-full bg-red-400" style={{ width: `${missingPct}%` }} title={`Eksik: ${fmtHrs(e.missing_hours)}`} />
                        </div>
                        <div className="space-y-2">
                            <div className="flex items-center justify-between text-[11px]">
                                <div className="flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-indigo-500" />
                                    <span className="text-slate-600 font-medium">Normal</span>
                                </div>
                                <div className="text-right">
                                    <span className="font-black text-slate-800 tabular-nums">{fmtHrs(e.normal_hours)}</span>
                                    <span className="text-slate-400 ml-1.5">%{Math.round(normalPct)}</span>
                                </div>
                            </div>
                            {(e.duty_hours || 0) > 0 && (
                                <div className="flex items-center justify-between text-[11px]">
                                    <div className="flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-full bg-indigo-300" />
                                        <span className="text-slate-600 font-medium">Dış Görev</span>
                                    </div>
                                    <div className="text-right">
                                        <span className="font-black text-indigo-600 tabular-nums">{fmtHrs(e.duty_hours)}</span>
                                        <span className="text-slate-400 ml-1.5">%{Math.round(dutyPct)}</span>
                                    </div>
                                </div>
                            )}
                            {(e.leave_credit_hours || 0) > 0 && (
                                <div className="flex items-center justify-between text-[11px]">
                                    <div className="flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-full bg-cyan-500" />
                                        <span className="text-slate-600 font-medium">İzin/Rapor</span>
                                    </div>
                                    <div className="text-right">
                                        <span className="font-black text-cyan-700 tabular-nums">{fmtHrs(e.leave_credit_hours)}</span>
                                        <span className="text-slate-400 ml-1.5">%{Math.round(leaveCreditPct)}</span>
                                    </div>
                                </div>
                            )}
                            <div className="flex items-center justify-between text-[11px]">
                                <div className="flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                                    <span className="text-slate-600 font-medium">Fazla Mesai</span>
                                </div>
                                <div className="text-right">
                                    <span className="font-black text-amber-700 tabular-nums">{fmtHrs(e.ot_hours)}</span>
                                    <span className="text-slate-400 ml-1.5">%{Math.round(otPct)}</span>
                                </div>
                            </div>
                            <div className="flex items-center justify-between text-[11px]">
                                <div className="flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-red-400" />
                                    <span className="text-slate-600 font-medium">Eksik</span>
                                </div>
                                <div className="text-right">
                                    <span className="font-black text-red-600 tabular-nums">{fmtHrs(e.missing_hours)}</span>
                                    <span className="text-slate-400 ml-1.5">%{Math.round(missingPct)}</span>
                                </div>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* SAĞ: Yükümlülük özet + Tam Detay */}
            <div className="lg:col-span-3 bg-white/70 backdrop-blur-sm rounded-xl p-4 border border-slate-200/60 flex flex-col justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-100">
                        <Target size={12} className="text-violet-500" />
                        <h4 className="text-[10px] font-black text-slate-700 uppercase tracking-[0.15em]">Yükümlülük</h4>
                    </div>
                    <div className="space-y-2 text-[11px]">
                        <div className="flex justify-between">
                            <span className="text-slate-500">Pro-rata (geçen)</span>
                            <span className="font-black tabular-nums text-slate-800">{fmtHrs(e.prorated_target_hours)}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Tam aylık</span>
                            <span className="font-bold tabular-nums text-slate-600">{fmtHrs(e.target_hours)}</span>
                        </div>
                        <div className="flex justify-between pt-1 border-t border-slate-100">
                            <span className="text-slate-500">Toplam çalışma</span>
                            <span className="font-black tabular-nums text-emerald-700">{fmtHrs(e.worked_hours)}</span>
                        </div>
                    </div>
                </div>
                <button
                    onClick={(ev) => { ev.stopPropagation(); onOpenFullDetail?.(); }}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 rounded-lg shadow-sm transition-all"
                >
                    <Maximize2 size={11} /> Tam Kişisel Detay
                    <ExternalLink size={10} className="opacity-70" />
                </button>
            </div>
        </div>
    );
}

// ════════════════════════════════════════════════════════════════════
// EKİP MODE — Tüm ekibe genel bakış
// ════════════════════════════════════════════════════════════════════

function TeamOverviewMode({ onSelectPerson }) {
    const { data, queryParams, minAttendancePct, minAttendanceEnabled } = useAnalytics();
    const [employeeHoursRaw, setEmployeeHoursRaw] = useState([]);
    const [whLoading, setWhLoading] = useState(false);
    // Mola (break) verisi — team_analytics_service (WIP) DEĞİŞTİRİLEMEZ olduğu için
    // ayrı break-meal endpoint'inden aynı scope/tarih query'siyle çekilir (OvertimeMealTab deseni).
    const [breakData, setBreakData] = useState(null);
    const [search, setSearch] = useState('');
    const [selectedDept, setSelectedDept] = useState(null);
    const [activePresets, setActivePresets] = useState([]);
    const [sortBy, setSortBy] = useState('normal_completion_desc');
    const [pageSize, setPageSize] = useState(25);
    const [page, setPage] = useState(1);
    const [expandedRowId, setExpandedRowId] = useState(null);

    // work-hours endpoint'inden detaylı çalışan listesi (bulk'ta da var)
    const workHoursFromBulk = data?.work_hours?.employee_hours;

    const fetchWorkHours = useCallback(async () => {
        // Y9 fix (2026-05-17): Bulk endpoint başarılı ama boş döndüyse fallback'e gitmesin
        // (eskiden length===0 → fallback denerdi). Array varsa direkt kullan.
        if (Array.isArray(workHoursFromBulk)) {
            setEmployeeHoursRaw(workHoursFromBulk);
            return;
        }
        if (!queryParams?.start_date) return;
        setWhLoading(true);
        try {
            const res = await api.get('/attendance-analytics/work-hours/', { params: queryParams, timeout: 30000 });
            setEmployeeHoursRaw(res.data?.employee_hours || []);
        } catch {
            setEmployeeHoursRaw([]);
        } finally {
            setWhLoading(false);
        }
    }, [queryParams, workHoursFromBulk]);

    useEffect(() => { fetchWorkHours(); }, [fetchWorkHours]);

    // Mola verisi — break-meal endpoint'inden ayrıca çekilir (aynı scope/tarih params).
    // Bulk payload'da break_meal varsa onu kullan, yoksa endpoint'e git.
    const breakFromBulk = data?.break_meal;
    const fetchBreakData = useCallback(async () => {
        if (breakFromBulk && Array.isArray(breakFromBulk.break_distribution)) {
            setBreakData(breakFromBulk);
            return;
        }
        if (!queryParams?.start_date) return;
        try {
            const res = await api.get('/attendance-analytics/break-meal/', { params: queryParams, timeout: 30000 });
            setBreakData(res.data || null);
        } catch {
            setBreakData(null);
        }
    }, [queryParams, breakFromBulk]);

    useEffect(() => { fetchBreakData(); }, [fetchBreakData]);

    // employee_id -> break istatistiği map'i (kişi tablosuna merge için)
    const breakMap = useMemo(() => {
        const list = breakData?.break_distribution || [];
        return Object.fromEntries(list.map((b) => [b.employee_id ?? b.id, b]));
    }, [breakData]);

    // Mola trendi (son 6 mali ay) — break_trend[]: gerçek + düşülen mola
    const breakTrend = useMemo(() => {
        if (!breakData?.break_trend) return [];
        return breakData.break_trend.map((m) => ({
            name: (m.label || '').replace(/\d{4}$/, '').trim(),
            gerçek: Math.round(m.avg_break_minutes || 0),
            düşülen: Math.round(m.avg_counted_minutes || 0),
            gün: m.days || 0,
        }));
    }, [breakData]);

    // Frontend filter: Yapilan Normal Mesai/Yukumluluk < threshold ise haric tut.
    // Backend filter eksik kalsa bile UI tutarli olsun.
    const employeeHours = useMemo(() => {
        if (!minAttendanceEnabled || !minAttendancePct || minAttendancePct <= 0) {
            return employeeHoursRaw;
        }
        return employeeHoursRaw.filter((e) => {
            const fullTarget = e.target_hours ?? 0;
            if (fullTarget <= 0) return true; // MWS yok -> goster
            const ndol = e.normal_completion_pct ?? e.efficiency_pct ?? 0;
            return ndol >= minAttendancePct;
        });
    }, [employeeHoursRaw, minAttendancePct, minAttendanceEnabled]);

    // Departman chip listesi
    const deptChips = useMemo(() => {
        const map = new Map();
        employeeHours.forEach((e) => {
            const d = e.department || '—';
            map.set(d, (map.get(d) || 0) + 1);
        });
        return Array.from(map.entries())
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count);
    }, [employeeHours]);

    // Filtre + preset + sirala — yeni v3 mantigi
    const filtered = useMemo(() => {
        let list = [...employeeHours];
        if (selectedDept) {
            list = list.filter((e) => (e.department || '—') === selectedDept);
        }
        if (search) {
            const q = TR_NORM(search);
            list = list.filter((e) => TR_NORM(e.name).includes(q) || TR_NORM(e.department).includes(q));
        }
        list = applyPresets(list, activePresets);
        // Y8 fix (2026-05-17): Tek tutarlı alan adı — backend her zaman normal_completion_pct döner
        const normalPct = (x) => (x.normal_completion_pct ?? x.efficiency_pct ?? 0);
        list.sort((a, b) => {
            switch (sortBy) {
                case 'normal_completion_desc': return normalPct(b) - normalPct(a);
                case 'total_completion_desc': return (b.total_completion_pct || 0) - (a.total_completion_pct || 0);
                case 'normal_hours_desc': return (b.normal_hours || 0) - (a.normal_hours || 0);
                case 'ot_desc': return (b.ot_hours || 0) - (a.ot_hours || 0);
                case 'missing_desc': return (b.missing_hours || 0) - (a.missing_hours || 0);
                case 'ot_ratio_desc': return (b.ot_to_normal_pct || 0) - (a.ot_to_normal_pct || 0);
                case 'name': return String(a.name).localeCompare(String(b.name), 'tr');
                default: return 0;
            }
        });
        return list;
    }, [employeeHours, search, selectedDept, sortBy, activePresets]);

    // Drill-down ve scatter point click icin employee_id -> full row map
    const employeeIndex = useMemo(() => {
        const m = {};
        employeeHours.forEach((e) => { m[e.employee_id] = e; });
        return m;
    }, [employeeHours]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const pageItems = useMemo(() => {
        const start = (page - 1) * pageSize;
        return filtered.slice(start, start + pageSize);
    }, [filtered, page, pageSize]);

    const resetPage = useCallback(() => { setPage(1); }, []);
    useEffect(() => { resetPage(); }, [search, selectedDept, sortBy, pageSize, activePresets, resetPage]);

    const togglePreset = useCallback((k) => {
        setActivePresets((prev) => prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]);
    }, []);

    const resetFilters = useCallback(() => {
        setSearch(''); setSelectedDept(null); setActivePresets([]);
    }, []);

    const downloadDebugTxt = useCallback(async () => {
        try {
            const params = new URLSearchParams(queryParams || {});
            const res = await api.get(
                `/attendance-analytics/debug-calculations/?${params.toString()}`,
                { responseType: 'blob', timeout: 60000 },
            );
            const blob = new Blob([res.data], { type: 'text/plain;charset=utf-8' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
            a.download = `debug-mesai-${ts}.txt`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
        } catch (err) {
            alert('Debug raporu indirilemedi: ' + (err?.message || 'Bilinmeyen hata'));
        }
    }, [queryParams]);

    if (whLoading && employeeHours.length === 0) {
        return <LoadingSkeleton rows={4} />;
    }

    if (employeeHours.length === 0) {
        return <EmptyState icon={Users} message="Bu dönem için ekip verisi bulunamadı" />;
    }

    return (
        <div className="space-y-5">
            {/* AKSIYON BAR — Debug & ihracat (Mesai v3) */}
            <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-300 rounded-xl px-4 py-3 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-amber-500 rounded-lg text-white shadow-sm">
                        <Activity size={16} />
                    </div>
                    <div>
                        <h3 className="text-[12px] font-black text-amber-900 uppercase tracking-wider">Debug & Doğrulama</h3>
                        <p className="text-[11px] text-amber-700 mt-0.5">
                            Hesapların yanlış göründüğünü düşünüyorsanız ham veri + formül adımlarını içeren TXT raporu indirin
                        </p>
                    </div>
                </div>
                <button
                    onClick={downloadDebugTxt}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[12px] font-black shadow-md hover:shadow-lg transition-all flex-shrink-0"
                >
                    <ExternalLink size={14} />
                    Debug TXT İndir
                </button>
            </div>

            {/* v3 grafik-odakli yeni dizilim */}
            <KPIStrip employees={employeeHours} />

            {/* ═══ MOLA (break) — KPI + trend. Mola verisi ayrı break-meal endpoint'inden gelir ═══ */}
            {breakData && (
                <SectionCard
                    title="Mola Analizi"
                    icon={Coffee}
                    iconGradient="from-cyan-500 to-blue-600"
                    subtitle="Öğle hariç gerçek mola + iş süresinden düşülen mola · son 6 ayın trendi"
                    collapsible={true}
                    defaultOpen={true}
                >
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        {/* Mola KPI kartları */}
                        <div className="lg:col-span-1 grid grid-cols-2 gap-3 content-start">
                            <KPICard mini
                                title="Ort. Mola (öğle hariç)"
                                value={Math.round(breakData?.kpi?.avg_break_minutes ?? breakData?.avg_break_minutes ?? 0)}
                                suffix="dk" icon={Coffee} gradient="cyan"
                                subtitle="Gerçek mola"
                            />
                            <KPICard mini
                                title="Ort. Düşülen Mola"
                                value={Math.round(breakData?.kpi?.avg_counted_break_minutes ?? breakData?.avg_counted_break_minutes ?? 0)}
                                suffix="dk" icon={Coffee} gradient="indigo"
                                subtitle="İş süresinden düşülen"
                            />
                            {breakData?.break_ot_normal && (
                                <>
                                    <KPICard mini
                                        title="OT Günü Mola"
                                        value={Math.round(breakData.break_ot_normal.ot_day_avg_break_minutes || 0)}
                                        suffix="dk" icon={AlarmClock} gradient="amber"
                                        subtitle="Fazla mesai gününde"
                                    />
                                    <KPICard mini
                                        title="Normal Gün Mola"
                                        value={Math.round(breakData.break_ot_normal.normal_day_avg_break_minutes || 0)}
                                        suffix="dk" icon={AlarmClock} gradient="blue"
                                        subtitle="Normal mesai gününde"
                                    />
                                </>
                            )}
                        </div>

                        {/* Mola Trendi (Son 6 Ay) */}
                        <div className="lg:col-span-2">
                            <div className="flex items-center gap-2 mb-2">
                                <TrendingUp size={13} className="text-cyan-500" />
                                <h4 className="text-[11px] font-black text-slate-600 uppercase tracking-wider">Mola Trendi (Son 6 Ay)</h4>
                            </div>
                            {breakTrend.length > 0 ? (
                                <div className="h-56">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <ComposedChart data={breakTrend}>
                                            <defs>
                                                <linearGradient id="perfBreakGrad" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.25} />
                                                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                            <XAxis dataKey="name" tick={{ fontSize: 10, fontWeight: 600 }} />
                                            <YAxis tick={{ fontSize: 10 }} unit=" dk" />
                                            <Tooltip content={<ChartTooltip />} />
                                            <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 700 }} />
                                            <Area type="monotone" dataKey="gerçek" name="Gerçek Mola (öğle hariç)" stroke="#06b6d4" fill="url(#perfBreakGrad)" strokeWidth={2.5} dot={{ r: 3 }} />
                                            <Line type="monotone" dataKey="düşülen" name="Düşülen Mola" stroke="#6366f1" strokeWidth={2.5} dot={{ r: 3, fill: '#6366f1' }} />
                                        </ComposedChart>
                                    </ResponsiveContainer>
                                </div>
                            ) : (
                                <div className="h-56 flex items-center justify-center text-[11px] text-slate-400">
                                    Mola trend verisi yok
                                </div>
                            )}
                        </div>
                    </div>
                </SectionCard>
            )}

            <SmartFilters
                activePresets={activePresets}
                onPresetToggle={togglePreset}
                search={search}
                onSearchChange={setSearch}
                departments={deptChips}
                selectedDept={selectedDept}
                onDeptChange={setSelectedDept}
                onReset={resetFilters}
                employeeCount={filtered.length}
                totalCount={employeeHours.length}
            />

            <ScatterMatrix employees={filtered} onSelectPerson={onSelectPerson} />

            <GroupingPanel
                employeeIndex={employeeIndex}
                employees={filtered}
                onSelectPerson={onSelectPerson}
            />

            <HeatmapView employees={filtered} onSelectPerson={onSelectPerson} />

            {/* Haftalık Limit & Yoğunluk — bagimsiz endpoint */}
            <SectionCard
                title="Haftalık Limit & Yoğunluk"
                icon={TrendingUp}
                iconGradient="from-amber-500 to-orange-600"
                subtitle="Kişi/dept limit yakınlığı + dönem normal/OT/eksik dağılımı + karşılaştırma"
                collapsible={true}
                defaultOpen={true}
            >
                <WeeklyLimitPanel />
            </SectionCard>

            {/* Detay Tablosu — default açık */}
            {/* Y10 fix (2026-05-17): duplicate collapsible prop kaldırıldı */}
            <SectionCard
                title="Detay Tablosu"
                icon={Users}
                iconGradient="from-slate-500 to-slate-700"
                subtitle={`${filtered.length} / ${employeeHours.length} çalışan · mola dahil satır-bazlı tablo`}
                collapsible={true}
                defaultOpen={true}
                headerExtra={
                    <button
                        onClick={() => { setSearch(''); setSelectedDept(null); setSortBy('normal_completion_desc'); }}
                        className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 px-2 py-1 rounded-lg hover:bg-indigo-50"
                    >
                        Filtreleri Sıfırla
                    </button>
                }
            >
                {/* Filtreler */}
                <div className="flex items-center gap-2 flex-wrap mb-3">
                    <div className="relative">
                        <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Ad veya departman ara..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="pl-7 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs w-56 focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300"
                        />
                    </div>

                    {deptChips.length > 1 && (
                        <div className="flex items-center gap-1 flex-wrap">
                            <button
                                onClick={() => setSelectedDept(null)}
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition-all ${selectedDept === null
                                    ? 'bg-indigo-600 border-indigo-600 text-white'
                                    : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
                                    }`}
                            >
                                Tümü
                            </button>
                            {deptChips.slice(0, 6).map((d) => (
                                <button
                                    key={d.name}
                                    onClick={() => setSelectedDept(selectedDept === d.name ? null : d.name)}
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition-all ${selectedDept === d.name
                                        ? 'bg-indigo-600 border-indigo-600 text-white'
                                        : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
                                        }`}
                                >
                                    {d.name} <span className="opacity-60">({d.count})</span>
                                </button>
                            ))}
                        </div>
                    )}

                    <div className="ml-auto flex items-center gap-2">
                        <Segmented
                            size="small"
                            value={sortBy}
                            onChange={setSortBy}
                            options={[
                                { value: 'normal_completion_desc', label: <span className="text-[10px]">Yap. Mesai ↓</span> },
                                { value: 'total_completion_desc', label: <span className="text-[10px]">T.Yap. Mesai ↓</span> },
                                { value: 'normal_hours_desc', label: <span className="text-[10px]">Normal ↓</span> },
                                { value: 'ot_desc', label: <span className="text-[10px]">FM ↓</span> },
                                { value: 'missing_desc', label: <span className="text-[10px]">Eksik ↓</span> },
                                { value: 'ot_ratio_desc', label: <span className="text-[10px]">FM/N ↓</span> },
                                { value: 'name', label: <span className="text-[10px]">A-Z</span> },
                            ]}
                        />
                    </div>
                </div>

                {/* Tablo */}
                {filtered.length === 0 ? (
                    <div className="py-10">
                        <Empty description="Eşleşen çalışan yok" />
                    </div>
                ) : (
                    <div className="rounded-xl border border-slate-200 overflow-x-auto">
                        <table className="w-full text-sm min-w-[1500px]">
                            <thead className="bg-slate-50/80">
                                <tr className="border-b border-slate-200">
                                    <th className="py-2.5 px-2 w-8" />
                                    {[
                                        { key: 'name', label: 'Çalışan', align: 'left' },
                                        { key: 'department', label: 'Departman', align: 'left' },
                                        { key: 'normal', label: 'Normal', align: 'right', tip: 'Kartla yapılan normal mesai (dış görev, izin/rapor ve fazla mesai hariç)' },
                                        { key: 'duty', label: 'Dış Görev', align: 'right', tip: 'Dış görev süresi' },
                                        { key: 'leave_credit', label: 'İzin/Rapor', align: 'right', tip: 'İzin, rapor ve özel izin kredisi' },
                                        { key: 'ot', label: 'Fazla Mesai', align: 'right', tip: 'Onaylı fazla mesai' },
                                        { key: 'missing', label: 'Eksik', align: 'right', tip: 'Eksik mesai' },
                                        { key: 'real_break', label: 'Gerçek Mola', align: 'right', tip: 'Günlük ort. gerçek mola (öğle hariç), dakika' },
                                        { key: 'counted_break', label: 'Düşülen Mola', align: 'right', tip: 'Günlük ort. iş süresinden düşülen mola, dakika' },
                                        { key: 'normal_completion', label: 'N. Doluluk', align: 'left', tip: 'min(100, (Normal + Dış Görev + İzin/Rapor) / Yükümlülük × 100) — eksik düşülmez' },
                                        { key: 'total_completion', label: 'T. Doluluk', align: 'left', tip: '(Normal + Dış Görev + İzin/Rapor + Fazla Mesai) / Yükümlülük × 100' },
                                        { key: 'ot_to_target', label: 'FM/Y', align: 'right', tip: 'Fazla Mesai / Yükümlülük' },
                                        { key: 'missing_to_target', label: 'Eksik/Y', align: 'right', tip: 'Eksik / Yükümlülük' },
                                        { key: 'target', label: 'Hedef', align: 'right', tip: 'Aylık tam hedef' },
                                    ].map((col) => (
                                        <th
                                            key={col.key}
                                            title={col.tip}
                                            className={`py-2.5 px-3 text-[9px] text-slate-500 uppercase font-black tracking-wider text-${col.align}`}
                                        >
                                            {col.label}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {pageItems.map((e) => {
                                    const nDol = e.normal_completion_pct ?? e.efficiency_pct ?? 0;
                                    const tDol = e.total_completion_pct ?? 0;
                                    const otY = e.ot_to_target_pct ?? 0;
                                    const eksY = e.missing_to_target_pct ?? 0;
                                    const noTarget = !(e.has_target ?? (e.target_hours > 0));
                                    const isExpanded = expandedRowId === e.employee_id;
                                    const totalParts = (e.normal_hours || 0) + (e.duty_hours || 0) + (e.leave_credit_hours || 0)
                                        + (e.ot_hours || 0) + (e.missing_hours || 0);
                                    // Mola verisi ayrı endpoint'ten employee_id ile merge edilir
                                    const brk = breakMap[e.employee_id];
                                    const realBreak = brk ? Math.round(brk.avg_break_minutes || 0) : null;
                                    const countedBreak = brk ? Math.round(brk.avg_counted_minutes || 0) : null;
                                    return (
                                        <React.Fragment key={e.employee_id}>
                                            <tr
                                                onClick={() => setExpandedRowId(isExpanded ? null : e.employee_id)}
                                                className={`border-b border-slate-100 last:border-b-0 cursor-pointer transition-colors group ${isExpanded ? 'bg-indigo-50/40' : 'hover:bg-indigo-50/30'}`}
                                            >
                                                <td className="py-2.5 px-2 text-center">
                                                    <ChevronDown
                                                        size={14}
                                                        className={`text-slate-400 group-hover:text-indigo-600 transition-transform inline-block ${isExpanded ? 'rotate-180 text-indigo-600' : ''}`}
                                                    />
                                                </td>
                                                <td className="py-2.5 px-3">
                                                    <div className="flex items-center gap-2">
                                                        <div className={`flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br ${gradientFor(e.employee_id)} text-white shadow-sm flex-shrink-0`}>
                                                            <span className="text-[10px] font-black">{initials(e.name)}</span>
                                                        </div>
                                                        <span className="font-bold text-slate-800 text-[12px] group-hover:text-indigo-700">{e.name}</span>
                                                    </div>
                                                </td>
                                                <td className="py-2.5 px-3 text-slate-500 text-[11px]">{e.department || '—'}</td>
                                                <td className="py-2.5 px-3 text-right tabular-nums font-bold text-slate-700 text-[12px]">{fmtHrs(e.normal_hours)}</td>
                                                <td className="py-2.5 px-3 text-right tabular-nums text-indigo-500 font-semibold text-[12px]">{fmtHrs(e.duty_hours)}</td>
                                                <td className="py-2.5 px-3 text-right tabular-nums text-cyan-600 font-semibold text-[12px]">{fmtHrs(e.leave_credit_hours)}</td>
                                                <td className="py-2.5 px-3 text-right tabular-nums text-amber-600 font-bold text-[12px]">{fmtHrs(e.ot_hours)}</td>
                                                <td className="py-2.5 px-3 text-right tabular-nums text-red-500 font-bold text-[12px]">{fmtHrs(e.missing_hours)}</td>
                                                <td className="py-2.5 px-3 text-right tabular-nums font-bold text-[12px]"
                                                    style={{ color: realBreak == null ? '#cbd5e1' : realBreak > 45 ? '#ef4444' : realBreak > 30 ? '#f59e0b' : '#06b6d4' }}>
                                                    {realBreak == null ? '—' : `${realBreak}dk`}
                                                </td>
                                                <td className="py-2.5 px-3 text-right tabular-nums text-indigo-500 font-semibold text-[12px]">
                                                    {countedBreak == null ? '—' : `${countedBreak}dk`}
                                                </td>
                                                <td className="py-2.5 px-3">
                                                    {noTarget ? <span className="text-slate-400 text-[11px]">—</span> : (
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden flex-shrink-0">
                                                                <div
                                                                    className="h-full rounded-full transition-all"
                                                                    style={{ width: `${Math.min(100, nDol)}%`, backgroundColor: levelColor(nDol) }}
                                                                />
                                                            </div>
                                                            <span className="text-[11px] font-black tabular-nums" style={{ color: levelColor(nDol), minWidth: '32px' }}>
                                                                %{nDol}
                                                            </span>
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="py-2.5 px-3">
                                                    {noTarget ? <span className="text-slate-400 text-[11px]">—</span> : (
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden flex-shrink-0">
                                                                <div
                                                                    className="h-full rounded-full transition-all"
                                                                    style={{
                                                                        width: `${Math.min(100, tDol)}%`,
                                                                        backgroundColor: tDol >= 100 ? '#7c3aed' : levelColor(tDol),
                                                                    }}
                                                                />
                                                            </div>
                                                            <span className="text-[11px] font-black tabular-nums" style={{ color: tDol >= 100 ? '#7c3aed' : levelColor(tDol), minWidth: '32px' }}>
                                                                %{tDol}
                                                            </span>
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="py-2.5 px-3 text-right tabular-nums font-bold text-[12px]" style={{ color: intensityColor(otY) }}>
                                                    {noTarget ? '—' : `%${otY}`}
                                                </td>
                                                <td className="py-2.5 px-3 text-right tabular-nums font-bold text-[12px]" style={{ color: intensityColor(eksY) }}>
                                                    {noTarget ? '—' : `%${eksY}`}
                                                </td>
                                                <td className="py-2.5 px-3 text-right tabular-nums text-slate-500 text-[12px]">{fmtHrs(e.target_hours)}</td>
                                            </tr>
                                            {isExpanded && (
                                                <tr className="bg-gradient-to-br from-indigo-50/40 to-slate-50/40 border-b border-indigo-100">
                                                    <td colSpan={15} className="py-4 px-4">
                                                        <RowDetailPanel
                                                            employee={e}
                                                            totalParts={totalParts}
                                                            onOpenFullDetail={() => onSelectPerson?.(e.employee_id)}
                                                        />
                                                    </td>
                                                </tr>
                                            )}
                                        </React.Fragment>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Pagination */}
                {filtered.length > 0 && (
                    <div className="flex items-center justify-between mt-3 px-1">
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] text-slate-500 font-medium">Sayfa boyutu:</span>
                            <Segmented
                                size="small"
                                value={pageSize}
                                onChange={setPageSize}
                                options={[
                                    { value: 25, label: <span className="text-[10px]">25</span> },
                                    { value: 50, label: <span className="text-[10px]">50</span> },
                                    { value: 100, label: <span className="text-[10px]">100</span> },
                                ]}
                            />
                        </div>
                        <div className="flex items-center gap-2 text-[10px]">
                            <button
                                disabled={page <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                className="px-2 py-1 rounded border border-slate-200 disabled:opacity-30 hover:bg-slate-50 font-bold text-slate-600"
                            >
                                ← Önceki
                            </button>
                            <span className="text-slate-500 tabular-nums">
                                Sayfa <strong className="text-slate-700">{page}</strong> / {totalPages}
                            </span>
                            <button
                                disabled={page >= totalPages}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                className="px-2 py-1 rounded border border-slate-200 disabled:opacity-30 hover:bg-slate-50 font-bold text-slate-600"
                            >
                                Sonraki →
                            </button>
                        </div>
                    </div>
                )}
            </SectionCard>
        </div>
    );
}

// ════════════════════════════════════════════════════════════════════
// KİŞİSEL MODE — Bir kişinin detaylı analizi
// ════════════════════════════════════════════════════════════════════

function PersonalDetailMode({ selectedId, setSelectedId, onBack }) {
    const { employees, queryParams, refreshKey } = useAnalytics();
    return (
        <div className="space-y-5">
            <button
                onClick={onBack}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50 text-[12px] font-bold text-slate-600 hover:text-indigo-700 transition-all"
            >
                <ChevronLeft size={14} /> Ekip Listesine Dön
            </button>
            <PersonPicker employees={employees} selectedId={selectedId} onChange={setSelectedId} />
            {/* Kişi, dönem veya filtre değiştiği anda eski rapor ve açık gün detayı kalkar. */}
            {selectedId ? (
                <PersonalReport
                    key={JSON.stringify([selectedId, queryParams, refreshKey])}
                    selectedId={selectedId}
                    queryParams={queryParams}
                    employee={employees.find((e) => e.id === selectedId)}
                />
            ) : <EmptyState message="Kişi seçin" />}
        </div>
    );
}

function PersonalReport({ selectedId, queryParams, employee }) {
    const [personalData, setPersonalData] = useState(null);
    const [error, setError] = useState('');

    // Day detail drawer
    const [dayDrawerOpen, setDayDrawerOpen] = useState(false);
    const [selectedDay, setSelectedDay] = useState(null);

    // Modal'lar
    const [leaveModalOpen, setLeaveModalOpen] = useState(false);
    const [absenceModalOpen, setAbsenceModalOpen] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        api.get('/attendance-analytics/', {
            params: { ...queryParams, employee_id: selectedId },
            signal: controller.signal,
        })
            .then((res) => {
                if (controller.signal.aborted) return;
                const report = forEmployee(res.data, selectedId);
                if (report) setPersonalData(report);
                else setError('Seçilen çalışana ait mesai verisi alınamadı.');
            })
            .catch((err) => {
                if (!controller.signal.aborted) {
                    setError(err.response?.data?.error || 'Mesai verileri yüklenemedi. Yenile ile tekrar deneyin.');
                }
            });
        return () => controller.abort();
    }, [selectedId, queryParams]);

    // Daily hours (Composed chart)
    const dailyHours = useMemo(() => {
        if (!personalData?.daily_hours) return [];
        const dayNames = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
        return personalData.daily_hours.map((d) => {
            const dt = new Date(d.date + 'T00:00:00');
            const dayName = dayNames[dt.getDay()];
            // Backend artık gün-başına TEK toplam + ayrı alanlar gönderiyor
            // (normal/ot/missing/break_total/break_usage/break_overage).
            // İzin (saatlik/tam gün) normal'e dahil DEĞİL; ayrı 'leave' + 'leave_label'.
            // Normal yalnız kart mesaisi; dış görev ve rapor ayrı dilim.
            const { normal, visit, total } = dayCredits(d);
            return {
                date: `${d.date?.slice(8)}/${d.date?.slice(5, 7)}`,
                fullDate: d.date,
                dayLabel: `${dayName} ${d.date?.slice(8)}`,
                normal,
                gorev: d.duty ?? 0,
                izin: d.leave ?? 0,
                rapor: d.report ?? 0,
                visit,
                leaveLabel: d.leave_label,
                ot: d.ot ?? 0,
                eksik: d.missing ?? 0,
                // Takvimden gerçek günlük hedef; tatil (0) → null, hedef çizgisi kırılır.
                hedef: d.target > 0 ? d.target : null,
                molaTotal: d.break_total ?? 0,
                molaUsage: d.break_usage ?? 0,
                molaOverage: d.break_overage ?? 0,
                status: d.status,
                total,
                _raw: d,
            };
        });
    }, [personalData]);

    // Entry/exit chart
    const entryExitData = useMemo(() => {
        if (!personalData?.entry_exit) return [];
        return personalData.entry_exit.map((d) => {
            const parseTime = (t) => { if (!t) return null; const [h, m] = t.split(':').map(Number); return h + m / 60; };
            return {
                date: `${d.date?.slice(8)}/${d.date?.slice(5, 7)}`,
                fullDate: d.date,
                'giriş': parseTime(d.first_check_in),
                'çıkış': parseTime(d.last_check_out),
                first_check_in: d.first_check_in,
                last_check_out: d.last_check_out,
            };
        });
    }, [personalData]);

    // Entry-exit map for day detail drawer lookup
    const entryExitMap = useMemo(() => {
        const m = new Map();
        (personalData?.entry_exit || []).forEach((d) => m.set(d.date, d));
        return m;
    }, [personalData]);

    // Weekly pattern
    const weeklyPattern = useMemo(() => {
        if (!personalData?.weekly_pattern) return [];
        const dayNames = { MON: 'Pazartesi', TUE: 'Salı', WED: 'Çarşamba', THU: 'Perşembe', FRI: 'Cuma', SAT: 'Cumartesi', SUN: 'Pazar' };
        return Object.entries(personalData.weekly_pattern).map(([k, v]) => ({
            day: dayNames[k] || k,
            saat: v,
            fill: v >= 8 ? '#10b981' : v >= 6 ? '#6366f1' : v >= 4 ? '#f59e0b' : '#ef4444',
        }));
    }, [personalData]);

    const calendarData = useMemo(() => personalData?.calendar || [], [personalData]);
    const statusColors = {
        full: 'bg-emerald-400 hover:bg-emerald-500',
        partial: 'bg-amber-400 hover:bg-amber-500',
        absent: 'bg-red-400 hover:bg-red-500',
        unrecorded: 'bg-slate-400 hover:bg-slate-500',
        leave: 'bg-sky-400 hover:bg-sky-500',
        off: 'bg-slate-200 hover:bg-slate-300',
        future: 'bg-slate-100 hover:bg-slate-200',
    };
    const statusLabels = {
        full: 'Tam', partial: 'Kısmi', absent: 'Devamsız', leave: 'İzinli',
        off: 'Tatil', unrecorded: 'Kayıt yok', future: 'Gelecek',
    };

    const kpi = personalData?.kpi;
    const summary = personalData?.summary;
    const selectedEmp = employee || kpi?.employee;
    const selectedEmpName = selectedEmp?.name || selectedEmp?.full_name || '';

    // Daily map for absence modal
    const dailyHoursRaw = personalData?.daily_hours || [];

    // Calendar click → open drawer with day detail
    const handleCalendarClick = (day) => {
        if (!day || day.status === 'future') return;
        const daily = dailyHours.find((d) => d.fullDate === day.date);
        const dayDetail = daily ? daily._raw : { date: day.date, target: null };
        setSelectedDay({ ...dayDetail, calendarStatus: day.status });
        setDayDrawerOpen(true);
    };

    if (error) return <div role="alert" className="p-4 text-sm text-red-700">{error}</div>;
    const ratio = (value) => {
        const display = targetRatio(kpi, value);
        return { value: display, suffix: display === '—' ? '' : '%' };
    };
    const normalRatio = kpi && ratio(kpi.normal_completion_pct ?? kpi.efficiency_pct);

    return (
        <div className="space-y-5">
            {!personalData ? <LoadingSkeleton rows={4} /> : (
                <>
                    {/* Selected emp info banner */}
                    {selectedEmp && (
                        <div className="bg-gradient-to-r from-indigo-50/60 via-white to-blue-50/40 rounded-2xl border border-indigo-200/60 p-4 flex items-center gap-4 shadow-sm">
                            <div className={`flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br ${gradientFor(selectedEmp.id)} text-white shadow-md flex-shrink-0`}>
                                <span className="text-base font-black tracking-tight">{initials(selectedEmpName)}</span>
                            </div>
                            <div className="flex-1 min-w-0">
                                <h3 className="text-base font-black text-slate-800 truncate">{selectedEmpName}</h3>
                                <p className="text-[11px] text-slate-500 truncate font-medium">
                                    {selectedEmp.department_name || selectedEmp.department || '—'}
                                    {selectedEmp.title && <span className="ml-2 text-slate-400">· {selectedEmp.title}</span>}
                                </p>
                            </div>
                            {personalData.period && (
                                <div className="text-right flex-shrink-0">
                                    <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Dönem</div>
                                    <div className="text-[11px] font-bold text-slate-700 tabular-nums">
                                        {personalData.period.start_date?.split('-').reverse().join('.')} – {personalData.period.end_date?.split('-').reverse().join('.')}
                                    </div>
                                    <div className="text-[11px] text-slate-600">
                                        Yükümlülük {kpi.has_target === false ? '—' : fmtSaDk(kpi.prorated_target_hours)}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* 5 KPI cards */}
                    {kpi && (
                        <>
                            {/* 5 missing-aware Doluluk metriği (yüzde) */}
                            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                                <KPICard
                                    title="Yapılan Normal Mesai"
                                    {...normalRatio}
                                    icon={Target}
                                    gradient="indigo" delta={normalRatio.value === '—' ? null : kpi.vs_prev?.efficiency}
                                    subtitle="Hedefe katkı / Yükümlülük (en çok %100)"
                                    info={METRIC_EXPLANATIONS.efficiency}
                                />
                                <KPICard
                                    title="Toplam Yapılan Mesai"
                                    {...ratio(kpi.total_completion_pct)}
                                    icon={TrendingUp}
                                    gradient="emerald"
                                    subtitle="(Hedefe katkı + Fazla Mesai) / Yükümlülük"
                                />
                                <KPICard
                                    title="Fazla Mesai / Yükümlülük"
                                    {...ratio(kpi.ot_to_target_pct)}
                                    icon={Activity}
                                    gradient="amber"
                                    subtitle="Fazla mesai oranı"
                                />
                                <KPICard
                                    title="Eksik / Yükümlülük"
                                    {...ratio(kpi.missing_to_target_pct)}
                                    icon={BarChart3}
                                    gradient="red"
                                    subtitle="Eksik mesai oranı"
                                />
                                <KPICard
                                    title="Fazla Mesai / Normal"
                                    value={kpi.ot_to_normal_pct == null ? '—' : kpi.ot_to_normal_pct}
                                    suffix={kpi.ot_to_normal_pct == null ? '' : '%'}
                                    icon={TrendingUp}
                                    gradient="violet"
                                    subtitle="Onaylı fazla mesai / Hedefe katkı"
                                />
                            </div>

                            {/* 6 saat-bazlı mini KPI */}
                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                                <KPICard mini
                                    title="Normal Mesai" value={kpi.normal_hours ?? '—'}
                                    suffix="sa" icon={Clock} gradient="indigo"
                                    subtitle={`Yükümlülük: ${kpi.prorated_target_hours || 0}sa`}
                                />
                                <KPICard mini
                                    title="Dış Görev" value={kpi.duty_hours ?? 0}
                                    suffix="sa" icon={Clock} gradient="violet"
                                    subtitle="Hedefe katkı sayılır"
                                />
                                <KPICard mini
                                    title="İzin/Rapor" value={kpi.leave_credit_hours ?? 0}
                                    suffix="sa" icon={Clock} gradient="cyan"
                                    subtitle="Hedefe katkı sayılır"
                                />
                                <KPICard mini
                                    title="Toplam Çalışma" value={kpi.total_worked_hours}
                                    suffix="sa" icon={Clock} gradient="blue"
                                    delta={kpi.vs_prev?.worked} info={METRIC_EXPLANATIONS.worked_hours}
                                />
                                <KPICard mini
                                    title="Fazla Mesai" value={kpi.overtime_hours}
                                    suffix="sa" icon={TrendingUp} gradient="amber"
                                    delta={kpi.vs_prev?.ot} info={METRIC_EXPLANATIONS.overtime}
                                />
                                <KPICard mini
                                    title="Eksik Mesai" value={kpi.missing_hours}
                                    suffix="sa" icon={BarChart3} gradient="red"
                                    delta={kpi.vs_prev?.missing} invertColor info={METRIC_EXPLANATIONS.missing_hours}
                                />
                            </div>
                        </>
                    )}

                    {/* 3 mini summary KPI */}
                    {summary && (
                        <div className="grid grid-cols-3 gap-3">
                            {[
                                { label: 'Ort. Giriş', value: summary.avg_check_in || '—', icon: AlarmClock, color: 'emerald' },
                                { label: 'Ort. Çıkış', value: summary.avg_check_out || '—', icon: AlarmClock, color: 'indigo' },
                                { ...mealCard(summary), icon: Coffee, color: 'cyan' },
                            ].map((item, i) => (
                                <KPICard key={i} mini title={item.label} value={item.value} suffix={item.suffix} icon={item.icon} gradient={item.color} />
                            ))}
                        </div>
                    )}

                    {/* Daily hours composed chart */}
                    <SectionCard
                        title="Günlük Çalışma Saatleri" icon={Clock} iconGradient="from-indigo-500 to-indigo-600"
                        subtitle="Günlük toplama normal mesai, dış görev, izin ve rapor süreleri ile onaylı fazla mesai dahildir. Eksik süre ayrı gösterilir."
                    >
                        {dailyHours.length > 0 ? (
                            <div className="h-80">
                                <ResponsiveContainer width="100%" height="100%">
                                    <ComposedChart data={dailyHours} barGap={2} barSize={12}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                        <XAxis dataKey="dayLabel" tick={{ fontSize: 9, fontWeight: 600 }} interval="preserveStartEnd" angle={-30} textAnchor="end" height={50} />
                                        <YAxis tick={{ fontSize: 10 }} domain={[0, 'auto']} unit="sa" />
                                        <Tooltip content={<DailyHoursTooltip />} cursor={{ fill: 'rgba(99, 102, 241, 0.06)' }} />
                                        <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 700 }} />
                                        {/* Normal + Dış Görev + İzin + Rapor + FM üst üste (stackId a); Eksik ayrı çubuk (stackId b) */}
                                        <Bar dataKey="normal" name="Normal" stackId="a" fill="#6366f1" radius={[0, 0, 0, 0]} />
                                        {dailyHours.some((d) => d.gorev > 0) && (
                                            <Bar dataKey="gorev" name="Dış Görev" stackId="a" fill="#a5b4fc" radius={[0, 0, 0, 0]} />
                                        )}
                                        <Bar dataKey="izin" name="İzin" stackId="a" fill="#06b6d4" radius={[0, 0, 0, 0]} />
                                        {dailyHours.some((d) => d.rapor > 0) && (
                                            <Bar dataKey="rapor" name="Rapor / Özel izin" stackId="a" fill="#fb923c" radius={[0, 0, 0, 0]} />
                                        )}
                                        {dailyHours.some((d) => d.visit > 0) && (
                                            <Bar dataKey="visit" name="Hastane ziyareti" stackId="a" fill="#a855f7" />
                                        )}
                                        <Bar dataKey="ot" name="Fazla Mesai" stackId="a" fill="#f59e0b" radius={[3, 3, 0, 0]} />
                                        <Bar dataKey="eksik" name="Eksik" stackId="b" fill="#ef4444" radius={[3, 3, 0, 0]} />
                                        {/* Gün bazlı gerçek hedef (takvimden); hedefsiz gün null → çizgi kırılır */}
                                        <Line type="step" dataKey="hedef" name="Hedef" stroke="#ef4444" strokeWidth={1.5}
                                            strokeDasharray="5 3" dot={false} activeDot={false} connectNulls={false}
                                            isAnimationActive={false} />
                                    </ComposedChart>
                                </ResponsiveContainer>
                            </div>
                        ) : <EmptyState message="Günlük veri yok" />}
                    </SectionCard>

                    {/* Entry-exit area chart */}
                    <SectionCard
                        title="Giriş — Çıkış Saatleri Trendi" icon={AlarmClock} iconGradient="from-cyan-500 to-blue-600"
                        subtitle="Gün bazlı ilk giriş ve son çıkış zaman çizgisi"
                    >
                        {entryExitData.length > 0 ? (
                            <div className="h-72">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={entryExitData}>
                                        <defs>
                                            <linearGradient id="gradEntry" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                                                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                                            </linearGradient>
                                            <linearGradient id="gradExit" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                                                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                        <XAxis dataKey="date" tick={{ fontSize: 9, fontWeight: 600 }} interval="preserveStartEnd" />
                                        <YAxis tick={{ fontSize: 10 }} domain={[6, 22]}
                                            tickFormatter={(v) => `${Math.floor(v)}:${String(Math.round((v % 1) * 60)).padStart(2, '0')}`} />
                                        <Tooltip content={<ChartTooltip formatter={hoursFormatter} />} />
                                        <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 700 }} />
                                        <Area type="monotone" dataKey="giriş" name="Giriş" stroke="#10b981" strokeWidth={2.5}
                                            fill="url(#gradEntry)" dot={{ r: 2.5, fill: '#10b981' }} activeDot={{ r: 5 }} />
                                        <Area type="monotone" dataKey="çıkış" name="Çıkış" stroke="#6366f1" strokeWidth={2.5}
                                            fill="url(#gradExit)" dot={{ r: 2.5, fill: '#6366f1' }} activeDot={{ r: 5 }} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        ) : <EmptyState message="Giriş/çıkış verisi yok" />}
                    </SectionCard>

                    {/* Weekly pattern + Calendar */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                        <SectionCard
                            title="Haftalık Çalışma Örüntüsü" icon={TrendingUp} iconGradient="from-violet-500 to-purple-600"
                            subtitle="Çalışılan günlerde normal mesai, dış görev ve onaylı fazla mesai ortalaması"
                        >
                            {weeklyPattern.length > 0 ? (
                                <div className="h-60">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={weeklyPattern} barSize={32}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                            <XAxis dataKey="day" tick={{ fontSize: 11, fontWeight: 700 }} />
                                            <YAxis tick={{ fontSize: 10 }} domain={[0, 12]} />
                                            <Tooltip content={<ChartTooltip formatter={(value, name) => [fmtSaDk(value), name]} />} />
                                            <Bar dataKey="saat" name="Ort. Saat" radius={[8, 8, 0, 0]}>
                                                {weeklyPattern.map((e, i) => <Cell key={i} fill={e.fill} />)}
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            ) : <EmptyState message="Haftalık veri yok" />}
                        </SectionCard>

                        {/* Calendar heatmap (TIKLANABILIR) */}
                        <SectionCard
                            title="Devam Takvimi" icon={Calendar} iconGradient="from-blue-500 to-blue-600"
                            subtitle="Bir güne tıklayarak detayını görün"
                        >
                            {calendarData.length > 0 ? (
                                <div>
                                    <div className="grid grid-cols-7 gap-1.5 mb-3">
                                        {['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((d) => (
                                            <div key={d} className="text-[9px] font-bold text-slate-400 text-center uppercase">{d}</div>
                                        ))}
                                    </div>
                                    <div className="grid grid-cols-7 gap-1.5">
                                        {(() => {
                                            const firstDate = new Date(calendarData[0]?.date + 'T00:00:00');
                                            const dow = (firstDate.getDay() + 6) % 7;
                                            return Array.from({ length: dow }, (_, i) => <div key={`pad-${i}`} className="w-full aspect-square" />);
                                        })()}
                                        {calendarData.map((d, i) => {
                                            const isClickable = d.status !== 'future';
                                            return (
                                                <button
                                                    key={i}
                                                    onClick={() => isClickable && handleCalendarClick(d)}
                                                    disabled={!isClickable}
                                                    className={`w-full aspect-square rounded-md transition-all relative group ${statusColors[d.status] || 'bg-slate-100'} ${isClickable ? 'cursor-pointer hover:scale-110 hover:ring-2 hover:ring-indigo-300 hover:z-10' : 'cursor-not-allowed opacity-60'}`}
                                                    title={`${d.date} · ${statusLabels[d.status] || 'Bilinmiyor'}`}
                                                >
                                                    <span className="absolute inset-0 flex items-center justify-center text-[8px] font-bold text-white/80 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        {d.date?.slice(8)}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <div className="flex items-center gap-3 mt-3 text-[9px] font-bold text-slate-400 flex-wrap">
                                        {Object.entries(statusLabels).map(([k, v]) => (
                                            <div key={k} className="flex items-center gap-1">
                                                <div className={`w-3 h-3 rounded ${statusColors[k]}`} />
                                                {v}
                                            </div>
                                        ))}
                                    </div>
                                    <p className="text-[9px] text-slate-400 mt-2 text-center italic">
                                        Bir güne tıklayarak çalışma detayını görüntüleyin
                                    </p>
                                </div>
                            ) : <EmptyState message="Takvim verisi yok" />}
                        </SectionCard>
                    </div>

                    {/* İzin / Devamsızlık paneli — TIKLANABILIR kartlar */}
                    {summary && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            {/* İzin Durumu — clickable */}
                            <button
                                onClick={() => setLeaveModalOpen(true)}
                                className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3 hover:border-violet-300 hover:shadow-md hover:-translate-y-0.5 transition-all text-left group"
                            >
                                <div className="flex items-center justify-between">
                                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Yıllık İzin Durumu</h4>
                                    <span className="text-[9px] font-bold text-violet-500 group-hover:text-violet-700 flex items-center gap-0.5">
                                        Detay <ChevronRight size={10} />
                                    </span>
                                </div>
                                <KPIProgressBar
                                    label="Kullanılan İzin"
                                    value={summary.leave_used || 0}
                                    max={summary.leave_total || 0}
                                    suffix={` / ${summary.leave_total || 0} gün`}
                                    color="#8b5cf6"
                                />
                                <p className="text-[10px] text-slate-400">
                                    Güncel bakiye <strong className="text-slate-600">{leaveBalance(summary)} gün</strong>
                                </p>
                            </button>

                            {/* Devamsızlık — clickable */}
                            <button
                                onClick={() => setAbsenceModalOpen(true)}
                                className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3 hover:border-red-300 hover:shadow-md hover:-translate-y-0.5 transition-all text-left group"
                            >
                                <div className="flex items-center justify-between">
                                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Devamsızlık</h4>
                                    <span className="text-[9px] font-bold text-red-500 group-hover:text-red-700 flex items-center gap-0.5">
                                        Liste <ChevronRight size={10} />
                                    </span>
                                </div>
                                <div className="text-3xl font-black text-red-500">
                                    {calendarData.filter((d) => d.status === 'absent').length}<span className="text-sm text-slate-400 ml-1">gün</span>
                                </div>
                                <p className="text-[10px] text-slate-400">Bu dönemdeki tüm devamsız günler</p>
                            </button>

                            {/* En Erken Giriş — sade, tıklanmaz */}
                            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
                                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">En Erken Giriş</h4>
                                <div className="text-2xl font-black text-emerald-600">{summary.earliest_check_in?.time || '—'}</div>
                                <p className="text-[10px] text-slate-400">{summary.earliest_check_in?.date || ''}</p>
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* Day detail drawer */}
            <DayDetailDrawer
                open={dayDrawerOpen}
                onClose={() => setDayDrawerOpen(false)}
                day={selectedDay}
                employeeName={selectedEmpName}
                calendarStatus={selectedDay?.calendarStatus}
                entryExit={selectedDay?.date ? entryExitMap.get(selectedDay.date) : null}
            />

            {/* Leave timeline modal */}
            <LeaveTimelineModal
                open={leaveModalOpen}
                onClose={() => setLeaveModalOpen(false)}
                employeeId={selectedId}
                employeeName={selectedEmpName}
                leaveUsed={summary?.leave_used}
                leaveTotal={summary?.leave_total}
                leaveRemaining={summary && leaveBalance(summary)}
            />

            {/* Absence list modal */}
            <AbsenceListModal
                open={absenceModalOpen}
                onClose={() => setAbsenceModalOpen(false)}
                calendarData={calendarData}
                employeeName={selectedEmpName}
                dailyHours={dailyHoursRaw}
            />
        </div>
    );
}

// ════════════════════════════════════════════════════════════════════
// MAIN — PerformanceTab
// ════════════════════════════════════════════════════════════════════

export default function PerformanceTab() {
    const { employees, startDate, endDate } = useAnalytics();
    const [mode, setMode] = useState('team'); // 'team' | 'personal'
    const [selectedId, setSelectedId] = useState(null);

    const handleSelectPerson = useCallback((id) => {
        setSelectedId(id);
        setMode('personal');
    }, []);

    const handleBack = useCallback(() => {
        setMode('team');
    }, []);

    // Auto-select first employee when entering personal mode without selection
    useEffect(() => {
        if (mode === 'personal' && !selectedId && employees.length > 0) {
            // setState'i microtask'a ertele — react-hooks/set-state-in-effect uyumlu
            Promise.resolve().then(() => setSelectedId(employees[0].id));
        }
    }, [mode, selectedId, employees]);

    return (
        <div className="space-y-5 animate-in fade-in duration-500">
            {/* ═══ Kapsam göstergesi ═══ */}
            <ScopeBanner startDate={startDate} endDate={endDate} />

            {/* Header — Mode toggle */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                    <h2 className="text-base font-black text-slate-800 flex items-center gap-2">
                        <Activity size={16} className="text-indigo-600" />
                        Mesai Analizi
                    </h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                        {mode === 'team'
                            ? 'Normal mesai, fazla mesai ve eksik mesai dağılımı'
                            : 'Seçili çalışanın detaylı mesai verileri'}
                    </p>
                </div>
                <Segmented
                    value={mode}
                    onChange={setMode}
                    size="middle"
                    options={[
                        {
                            value: 'team',
                            label: <span className="flex items-center gap-1.5 px-1 font-bold"><Users size={12} /> Ekip Geneli</span>,
                        },
                        {
                            value: 'personal',
                            label: <span className="flex items-center gap-1.5 px-1 font-bold"><User size={12} /> Kişisel Detay</span>,
                        },
                    ]}
                />
            </div>

            {mode === 'team' ? (
                <TeamOverviewMode onSelectPerson={handleSelectPerson} />
            ) : (
                <PersonalDetailMode
                    selectedId={selectedId}
                    setSelectedId={setSelectedId}
                    onBack={handleBack}
                />
            )}
        </div>
    );
}
