import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { message } from 'antd';
import api from '../../../services/api';

const AnalyticsContext = createContext(null);
export const useAnalytics = () => useContext(AnalyticsContext);

// ─── Fiscal month utilities ───
const TR_MONTHS = ['', 'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

export function getFiscalMonth(offset = 0) {
    // Türkiye payroll: mali ay = ödeme yapılacak ay (dönemin BİTİŞ ayı).
    // 26 Nisan-25 Mayıs aralığı = Mayıs mali ayı (Mayıs maaşına ait).
    //
    // Bugün < 26 ise: mevcut takvim ayı = mali ay (örn 2 Mayıs → Mayıs mali ayı)
    // Bugün >= 26 ise: bir sonraki takvim ayı = mali ay (örn 28 Mayıs → Haziran mali ayı)
    const now = new Date();
    const d = now.getDate(), m = now.getMonth() + 1, y = now.getFullYear();
    let baseMonth, baseYear;
    if (d >= 26) {
        baseMonth = m === 12 ? 1 : m + 1;
        baseYear = m === 12 ? y + 1 : y;
    } else {
        baseMonth = m;
        baseYear = y;
    }

    // Apply offset (mali ay bazında ileri/geri)
    let targetMonth = baseMonth + offset;
    let targetYear = baseYear;
    while (targetMonth <= 0) { targetMonth += 12; targetYear--; }
    while (targetMonth > 12) { targetMonth -= 12; targetYear++; }

    // Mali ay X için periyot: 26 of (X-1) → 25 of X
    const periodStartMonth = targetMonth === 1 ? 12 : targetMonth - 1;
    const periodStartYear = targetMonth === 1 ? targetYear - 1 : targetYear;

    const fmt = (yr, mo, dy) => `${yr}-${String(mo).padStart(2, '0')}-${String(dy).padStart(2, '0')}`;

    return {
        startDate: fmt(periodStartYear, periodStartMonth, 26),
        endDate: fmt(targetYear, targetMonth, 25),
        month: targetMonth,
        year: targetYear,
        label: `${TR_MONTHS[targetMonth]} ${targetYear}`,
    };
}

export function getFiscalRange(startOffset, endOffset) {
    const start = getFiscalMonth(startOffset);
    const end = getFiscalMonth(endOffset);
    return { startDate: start.startDate, endDate: end.endDate };
}

/**
 * Mali yıl Y için aralık: 26 Ara (Y-1) → 25 Ara Y
 * Mali ay 1 of year Y = "26 Ara (Y-1) → 25 Oca Y" (Ocak Y maaşı)
 * Mali ay 12 of year Y = "26 Kas Y → 25 Ara Y" (Aralık Y maaşı)
 */
export function getFiscalYearRange(year) {
    const fmt = (yr, mo, dy) => `${yr}-${String(mo).padStart(2, '0')}-${String(dy).padStart(2, '0')}`;
    return {
        startDate: fmt(year - 1, 12, 26),
        endDate: fmt(year, 12, 25),
        year,
        label: `${year} Mali Yılı`,
    };
}

/** Compare mode options */
export const COMPARE_MODES = [
    { key: 'none', label: 'Karşılaştırma Kapalı' },
    { key: 'prev_month', label: 'Önceki Ay' },
    { key: 'prev_quarter', label: 'Önceki Çeyrek (3 Ay Ort.)' },
    { key: 'same_last_year', label: 'Geçen Yıl Aynı Ay' },
    { key: 'custom', label: 'Özel Dönem' },
];

const MAX_RANGE_DAYS = 366;

/**
 * Validate a date range — returns error message string or null.
 * - start <= end
 * - max 1 year (366 gün, artık yıl dahil)
 * - ISO format kontrolü
 */
export function validateDateRange(start, end) {
    if (!start || !end) return null;
    const s = new Date(start);
    const e = new Date(end);
    if (isNaN(s.getTime()) || isNaN(e.getTime())) {
        return 'Geçersiz tarih formatı';
    }
    if (s > e) {
        return 'Başlangıç tarihi bitiş tarihinden sonra olamaz';
    }
    const days = (e - s) / (1000 * 60 * 60 * 24);
    if (days > MAX_RANGE_DAYS) {
        return 'Tarih aralığı 1 yılı geçemez';
    }
    return null;
}

// Local parser helpers for URL params
const parseIntList = (raw) =>
    (raw || '')
        .split(',')
        .map((x) => parseInt(x, 10))
        .filter((x) => !isNaN(x));

const parseIntOrNull = (raw) => {
    if (raw == null) return null;
    const n = parseInt(raw, 10);
    return isNaN(n) ? null : n;
};

/**
 * AnalyticsProvider — Provides global analytics state with period comparison support.
 *
 * Yeni Faz 1 özellikleri:
 *  - URL state sync: filtreler ?period=N&dept=1,2&position=3&compare=prev_month&... ile URL'de
 *  - Tarih validasyonu (custom compare range için)
 *  - Section-bazlı error state (bir bölüm fail = tüm tab düşmez)
 *  - Per-section cache tazeliği (lastFetchedAt single + per-section)
 */
export function AnalyticsProvider({ children }) {
    const [searchParams, setSearchParams] = useSearchParams();
    const hydratedRef = useRef(false);

    // ─── Primary period ───
    const current = getFiscalMonth(0);
    const [monthOffset, setMonthOffset] = useState(() => parseIntOrNull(searchParams.get('period')) ?? 0);
    const [startDate, setStartDate] = useState(current.startDate);
    const [endDate, setEndDate] = useState(current.endDate);
    const [periodLabel, setPeriodLabel] = useState(current.label);
    const [isMultiMonth, setIsMultiMonth] = useState(false);

    // ─── View mode — Aylık kaldırıldı, her zaman yearly ───
    const [viewMode, setViewMode] = useState('yearly');
    const [selectedYear, setSelectedYear] = useState(() => {
        const raw = parseIntOrNull(searchParams.get('year'));
        return raw && raw >= 2020 && raw <= 2100 ? raw : current.year;
    });
    const [availableYears, setAvailableYears] = useState([current.year]);
    const [yearsMeta, setYearsMeta] = useState({
        min_year: current.year, max_year: current.year, recommended_year: current.year,
    });
    const [yearsLoading, setYearsLoading] = useState(true);

    // ─── Comparison period ───
    const [compareMode, setCompareMode] = useState(() => {
        const raw = searchParams.get('compare');
        return COMPARE_MODES.some((m) => m.key === raw) ? raw : 'none';
    });
    const [compareStartDate, setCompareStartDate] = useState(() => searchParams.get('cmp_start') || '');
    const [compareEndDate, setCompareEndDate] = useState(() => searchParams.get('cmp_end') || '');
    const [compareLabel, setCompareLabel] = useState('');

    // ─── Filters ───
    const [departmentIds, setDepartmentIds] = useState(() => parseIntList(searchParams.get('dept')));
    const [positionIds, setPositionIds] = useState(() => parseIntList(searchParams.get('position')));
    const [minAttendancePct, setMinAttendancePct] = useState(() => {
        const n = parseIntOrNull(searchParams.get('min_att'));
        return n != null && n >= 0 && n <= 100 ? n : 35;
    });
    const [minAttendanceEnabled, setMinAttendanceEnabled] = useState(() => {
        const raw = searchParams.get('min_att_on');
        // Kullanıcı kararı (2026-07-04): VARSAYILAN AÇIK, %35 — devam/doluluk <%35
        // olanlar (muaf/BOARD dahil) ortalamayı bozmasın diye elenir. Kullanıcı
        // kapatabilir (min_att_on=0) veya eşiği değiştirebilir (min_att).
        return raw === null ? true : raw === '1';
    });
    // Exclude (Hariç Tut): nav-bar'dan multi-select departman/calisan
    const [excludeDepartmentIds, setExcludeDepartmentIds] = useState(() => parseIntList(searchParams.get('ex_dept')));
    const [excludeEmployeeIds, setExcludeEmployeeIds] = useState(() => parseIntList(searchParams.get('ex_emp')));

    // ─── Lookups ───
    const [departments, setDepartments] = useState([]);
    const [positions, setPositions] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [employeesLoading, setEmployeesLoading] = useState(true);

    // ─── Data ───
    const [data, setData] = useState(null);
    const [compareData, setCompareData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [compareLoading, setCompareLoading] = useState(false);
    const [lastFetchedAt, setLastFetchedAt] = useState(null);
    const [refreshKey, setRefreshKey] = useState(0);
    const [sectionLastFetchedAt, setSectionLastFetchedAt] = useState({});
    const [error, setError] = useState(null);
    const [sectionErrors, setSectionErrors] = useState({});

    // Navigate to a fiscal month by offset from current
    const navigateMonth = useCallback((offset) => {
        const fm = getFiscalMonth(offset);
        setMonthOffset(offset);
        setStartDate(fm.startDate);
        setEndDate(fm.endDate);
        setPeriodLabel(fm.label);
        setIsMultiMonth(false);
    }, []);

    // Yıllık görünüme geç —
    //   YearlyTrendStrip 12-ay yıllık trendi gösterir (kendi endpoint'i).
    //   Bulk endpoint'i (tab detayları) hala TEK MALİ AY çalışır — performans için.
    //   Past yıl seçilirse o yılın son mali ayını (Aralık) tab detayı olarak verir.
    const switchToYearly = useCallback((year) => {
        const todayCurrent = getFiscalMonth(0);
        let detailMonth;
        if (year >= todayCurrent.year) {
            detailMonth = todayCurrent; // current mali ay
        } else {
            // past year — Aralık mali ayı (year, ay=12)
            const fmt = (yr, mo, dy) => `${yr}-${String(mo).padStart(2, '0')}-${String(dy).padStart(2, '0')}`;
            detailMonth = {
                startDate: fmt(year, 11, 26),
                endDate: fmt(year, 12, 25),
                year,
                label: `Aralık ${year}`,
            };
        }
        setViewMode('yearly');
        setSelectedYear(year);
        setStartDate(detailMonth.startDate);
        setEndDate(detailMonth.endDate);
        setPeriodLabel(`Mali Yıl ${year}`);
        setIsMultiMonth(false);
    }, []);

    // Aylık görünüme geri dön
    const switchToMonthly = useCallback(() => {
        const fm = getFiscalMonth(monthOffset);
        setViewMode('monthly');
        setStartDate(fm.startDate);
        setEndDate(fm.endDate);
        setPeriodLabel(fm.label);
        setIsMultiMonth(false);
    }, [monthOffset]);

    // Navigate to a multi-month range
    const navigateRange = useCallback((startOff, endOff, label) => {
        const start = getFiscalMonth(startOff);
        const end = getFiscalMonth(endOff);
        setMonthOffset(endOff);
        setStartDate(start.startDate);
        setEndDate(end.endDate);
        setPeriodLabel(label || `${start.label} — ${end.label}`);
        setIsMultiMonth(true);
    }, []);

    // On mount: if URL had period offset, sync dates
    useEffect(() => {
        if (!hydratedRef.current && monthOffset !== 0) {
            navigateMonth(monthOffset);
        }
        hydratedRef.current = true;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Update comparison dates when mode changes
    useEffect(() => {
        if (compareMode === 'none') {
            setCompareStartDate('');
            setCompareEndDate('');
            setCompareLabel('');
            setCompareData(null);
            return;
        }
        if (compareMode === 'prev_month') {
            const prev = getFiscalMonth(monthOffset - 1);
            setCompareStartDate(prev.startDate);
            setCompareEndDate(prev.endDate);
            setCompareLabel(prev.label);
        } else if (compareMode === 'prev_quarter') {
            const s = getFiscalMonth(monthOffset - 3);
            const e = getFiscalMonth(monthOffset - 1);
            setCompareStartDate(s.startDate);
            setCompareEndDate(e.endDate);
            setCompareLabel(`${s.label} — ${e.label} (Ort.)`);
        } else if (compareMode === 'same_last_year') {
            const prev = getFiscalMonth(monthOffset - 12);
            setCompareStartDate(prev.startDate);
            setCompareEndDate(prev.endDate);
            setCompareLabel(prev.label);
        }
        // 'custom' is set manually by user via setCompareCustomRange
    }, [compareMode, monthOffset]);

    // Custom compare range setter with validation
    const setCompareCustomRange = useCallback((start, end) => {
        const err = validateDateRange(start, end);
        if (err) {
            message.error(err);
            return false;
        }
        setCompareStartDate(start || '');
        setCompareEndDate(end || '');
        if (start && end) {
            setCompareLabel(`${start} — ${end}`);
        } else {
            setCompareLabel('');
        }
        return true;
    }, []);

    // Section error management
    const setSectionError = useCallback((section, err) => {
        setSectionErrors((prev) => {
            if (err == null) {
                const next = { ...prev };
                delete next[section];
                return next;
            }
            return { ...prev, [section]: err };
        });
    }, []);

    const clearSectionError = useCallback((section) => {
        setSectionErrors((prev) => {
            if (!(section in prev)) return prev;
            const next = { ...prev };
            delete next[section];
            return next;
        });
    }, []);

    // URL state sync (after hydration)
    useEffect(() => {
        if (!hydratedRef.current) return;
        const params = new URLSearchParams();
        if (viewMode === 'yearly') {
            params.set('view', 'yearly');
            if (selectedYear !== current.year) params.set('year', String(selectedYear));
        } else if (monthOffset !== 0) {
            params.set('period', String(monthOffset));
        }
        if (departmentIds.length) params.set('dept', departmentIds.join(','));
        if (positionIds.length) params.set('position', positionIds.join(','));
        if (compareMode !== 'none') params.set('compare', compareMode);
        if (compareMode === 'custom' && compareStartDate && compareEndDate) {
            params.set('cmp_start', compareStartDate);
            params.set('cmp_end', compareEndDate);
        }
        if (!minAttendanceEnabled) params.set('min_att_on', '0');
        if (minAttendancePct !== 35) params.set('min_att', String(minAttendancePct));
        setSearchParams(params, { replace: true });
    }, [
        viewMode,
        selectedYear,
        monthOffset,
        departmentIds,
        positionIds,
        compareMode,
        compareStartDate,
        compareEndDate,
        minAttendanceEnabled,
        minAttendancePct,
        setSearchParams,
        current.year,
    ]);

    // Yıllık modu hidrate et: default Yıllık → tab detay = current mali ay
    useEffect(() => {
        if (viewMode === 'yearly') {
            const todayCurrent = getFiscalMonth(0);
            let detailMonth;
            if (selectedYear >= todayCurrent.year) {
                detailMonth = todayCurrent;
            } else {
                const fmt = (yr, mo, dy) => `${yr}-${String(mo).padStart(2, '0')}-${String(dy).padStart(2, '0')}`;
                detailMonth = {
                    startDate: fmt(selectedYear, 11, 26),
                    endDate: fmt(selectedYear, 12, 25),
                };
            }
            setStartDate(detailMonth.startDate);
            setEndDate(detailMonth.endDate);
            setPeriodLabel(`Mali Yıl ${selectedYear}`);
            setIsMultiMonth(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Available years fetch — sistem başlangıcına göre dropdown opsiyonları
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await api.get('/attendance-analytics/available-years/');
                if (cancelled) return;
                const yrs = Array.isArray(res.data?.years) && res.data.years.length > 0
                    ? res.data.years : [current.year];
                setAvailableYears(yrs);
                setYearsMeta({
                    min_year: res.data?.min_year ?? yrs[0],
                    max_year: res.data?.max_year ?? yrs[yrs.length - 1],
                    recommended_year: res.data?.recommended_year ?? yrs[yrs.length - 1],
                });
                // Eğer mevcut seçili yıl available değilse recommended'a switch
                if (!yrs.includes(selectedYear)) {
                    const fallback = res.data?.recommended_year ?? yrs[yrs.length - 1];
                    setSelectedYear(fallback);
                    if (viewMode === 'yearly') {
                        const todayCurrent = getFiscalMonth(0);
                        let detailMonth;
                        if (fallback >= todayCurrent.year) {
                            detailMonth = todayCurrent;
                        } else {
                            const fmt = (yr, mo, dy) => `${yr}-${String(mo).padStart(2, '0')}-${String(dy).padStart(2, '0')}`;
                            detailMonth = {
                                startDate: fmt(fallback, 11, 26),
                                endDate: fmt(fallback, 12, 25),
                            };
                        }
                        setStartDate(detailMonth.startDate);
                        setEndDate(detailMonth.endDate);
                        setPeriodLabel(`Mali Yıl ${fallback}`);
                    }
                }
            } catch {
                /* sessiz — fallback default tek yıl */
            } finally {
                if (!cancelled) setYearsLoading(false);
            }
        })();
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Query params
    const queryParams = useMemo(() => {
        const p = { start_date: startDate, end_date: endDate };
        if (departmentIds.length) p.department_ids = departmentIds.join(',');
        if (positionIds.length) p.position_ids = positionIds.join(',');
        if (minAttendanceEnabled && minAttendancePct > 0) p.min_normal_completion_pct = minAttendancePct;
        if (excludeDepartmentIds.length) p.exclude_department_ids = excludeDepartmentIds.join(',');
        if (excludeEmployeeIds.length) p.exclude_employee_ids = excludeEmployeeIds.join(',');
        return p;
    }, [startDate, endDate, departmentIds, positionIds, minAttendancePct, minAttendanceEnabled, excludeDepartmentIds, excludeEmployeeIds]);

    const compareQueryParams = useMemo(() => {
        if (!compareStartDate || !compareEndDate) return null;
        const p = { start_date: compareStartDate, end_date: compareEndDate };
        if (departmentIds.length) p.department_ids = departmentIds.join(',');
        if (positionIds.length) p.position_ids = positionIds.join(',');
        if (minAttendanceEnabled && minAttendancePct > 0) p.min_normal_completion_pct = minAttendancePct;
        if (excludeDepartmentIds.length) p.exclude_department_ids = excludeDepartmentIds.join(',');
        if (excludeEmployeeIds.length) p.exclude_employee_ids = excludeEmployeeIds.join(',');
        return p;
    }, [compareStartDate, compareEndDate, departmentIds, positionIds, minAttendancePct, minAttendanceEnabled, excludeDepartmentIds, excludeEmployeeIds]);

    // Fetch lookups once
    useEffect(() => {
        (async () => {
            try {
                const [deptRes, posRes] = await Promise.allSettled([api.get('/departments/'), api.get('/job-positions/')]);
                if (deptRes.status === 'fulfilled') { const d = deptRes.value.data; setDepartments(Array.isArray(d) ? d : d.results || []); }
                if (posRes.status === 'fulfilled') { const d = posRes.value.data; setPositions(Array.isArray(d) ? d : d.results || []); }
            } catch { /* silent */ }
        })();
    }, []);

    useEffect(() => {
        (async () => {
            setEmployeesLoading(true);
            try {
                const params = { relationship_type: 'PRIMARY', include_indirect: true };
                if (startDate) params.include_left_since = startDate; // ayrılanlar: aralıkla kesişenler
                const res = await api.get('/employees/subordinates/', { params });
                const d = res.data;
                setEmployees(Array.isArray(d) ? d : d.results || []);
            } catch { setEmployees([]); }
            setEmployeesLoading(false);
        })();
    }, [startDate]);

    // Fetch primary data
    const fetchData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const sections = 'team_overview,entry_exit,work_hours,overtime,break_meal,absence_leave';
            const res = await api.get('/attendance-analytics/bulk/', { params: { ...queryParams, sections }, timeout: 60000 });
            setData(res.data);
            const now = new Date();
            setLastFetchedAt(now);
            // Per-section freshness tracking
            const perSection = {};
            sections.split(',').forEach((s) => { perSection[s] = now; });
            setSectionLastFetchedAt((prev) => ({ ...prev, ...perSection }));
            // Clear any previous section errors on successful fetch
            setSectionErrors({});
        } catch (err) {
            console.error('Bulk analytics error:', err);
            setError(err?.response?.data?.detail || err?.message || 'Analiz verileri yüklenemedi');
        } finally {
            setLoading(false);
        }
    }, [queryParams]);

    // Fetch comparison data
    const fetchCompareData = useCallback(async () => {
        if (!compareQueryParams) { setCompareData(null); return; }
        setCompareLoading(true);
        try {
            const sections = 'team_overview,entry_exit,work_hours,overtime,break_meal';
            const res = await api.get('/attendance-analytics/bulk/', { params: { ...compareQueryParams, sections }, timeout: 60000 });
            setCompareData(res.data);
        } catch (err) {
            console.error('Compare analytics error:', err);
            setCompareData(null);
        } finally {
            setCompareLoading(false);
        }
    }, [compareQueryParams]);

    useEffect(() => { fetchData(); }, [fetchData]);
    useEffect(() => { fetchCompareData(); }, [fetchCompareData]);

    // Compute deltas between primary and compare data
    // K4 fix (2026-05-17): prev=0 ise pct null döner (eskiden +100 yapay zirve)
    // D4 fix (2026-05-30): YÜZDE-tabanlı metrikler (efficiency, attendance) için
    //   goreli-% YANLIŞTIR — bunlar zaten yüzde. Aralarındaki fark percentage-point (pp).
    //   Örn %50→%60: goreli-% +20 (yanlış), pp +10 (doğru); %5→%10: goreli-% +100 (yanlış), pp +5.
    //   Bu yüzden efficiencyPp/attendancePp ayrı üretilir; mini KPI'lar bunları deltaSuffix='pp'
    //   ile gösterir. Saat metrikleri (worked/ot/missing) GÖRELİ-% kalır (doğru semantik).
    //   `efficiency`/`attendance` (goreli-%) alanları backward-compat için korunur — silinmedi.
    const deltas = useMemo(() => {
        if (!data?.team_overview?.kpi || !compareData?.team_overview?.kpi) return null;
        const primary = data.team_overview.kpi;
        const compare = compareData.team_overview.kpi;
        const delta = (a, b) => (b !== 0 && b != null) ? Math.round((a - b) / Math.abs(b) * 100) : null;
        // pp delta: yüzde metriklerin doğrudan farkı (zaten % oldukları için)
        const pp = (a, b) => Math.round((a || 0) - (b || 0));
        // "Önceki Çeyrek (3 Ay Ort.)": karşılaştırma penceresi 3 ay → backend SAAT
        // toplamlarını 3-ay toplamı döner. Cari (1 ay) ile adil kıyas için saat
        // metriklerini ay sayısına böl (AYLIK ORTALAMA). Yüzde metrikler (efficiency/
        // attendance) zaten oran → bölünmez. (P2-5 FE: eskiden 1-ay vs 3-ay-toplam.)
        const spanM = compareMode === 'prev_quarter' ? 3 : 1;
        const cAvg = (v) => (v || 0) / spanM;
        return {
            // Goreli-% (saat metrikleri için doğru; yüzde metrikler için BACKWARD-COMPAT — kullanma)
            efficiency: delta(primary.avg_efficiency_pct || 0, compare.avg_efficiency_pct || 0),
            worked: delta(primary.total_worked_hours || 0, cAvg(compare.total_worked_hours)),
            overtime: delta(primary.total_overtime_hours || 0, cAvg(compare.total_overtime_hours)),
            missing: delta(primary.total_missing_hours || 0, cAvg(compare.total_missing_hours)),
            attendance: delta(primary.attendance_rate_pct || 0, compare.attendance_rate_pct || 0),
            // pp delta: yüzde-tabanlı metrikler için DOĞRU gösterim (mini KPI bunları kullanır)
            efficiencyPp: pp(primary.avg_efficiency_pct || 0, compare.avg_efficiency_pct || 0),
            attendancePp: pp(primary.attendance_rate_pct || 0, compare.attendance_rate_pct || 0),
            health: (primary.health_score || 0) - (compare.health_score || 0),
            raw: { primary, compare },
        };
    }, [data, compareData, compareMode]);

    const value = useMemo(() => ({
        // Period
        startDate, endDate, periodLabel, isMultiMonth, monthOffset,
        setStartDate, setEndDate,
        navigateMonth, navigateRange,
        // View mode (Aylık | Yıllık)
        viewMode, selectedYear,
        switchToYearly, switchToMonthly, setSelectedYear,
        availableYears, yearsMeta, yearsLoading,
        // Compare
        compareMode, setCompareMode,
        compareStartDate, setCompareStartDate,
        compareEndDate, setCompareEndDate,
        setCompareCustomRange,
        compareLabel,
        compareData, compareLoading,
        deltas,
        // "Önceki Çeyrek" 3 ay → tüketiciler saat metriklerini bu sayıya bölüp
        // aylık ortalama gösterir (banner/delta 1-ay cariyle adil kıyas için).
        compareSpanMonths: compareMode === 'prev_quarter' ? 3 : 1,
        isComparing: compareMode !== 'none' && !!compareData,
        // Filters
        departmentIds, setDepartmentIds,
        positionIds, setPositionIds,
        minAttendancePct, setMinAttendancePct,
        minAttendanceEnabled, setMinAttendanceEnabled,
        excludeDepartmentIds, setExcludeDepartmentIds,
        excludeEmployeeIds, setExcludeEmployeeIds,
        // Lookups
        departments, positions, employees, employeesLoading,
        // Data
        data, loading, lastFetchedAt, sectionLastFetchedAt, queryParams, compareQueryParams,
        error, sectionErrors, setSectionError, clearSectionError,
        refreshKey,
        refetch: () => { setRefreshKey((key) => key + 1); fetchData(); fetchCompareData(); },
    }), [startDate, endDate, periodLabel, isMultiMonth, monthOffset,
        navigateMonth, navigateRange,
        viewMode, selectedYear, switchToYearly, switchToMonthly,
        availableYears, yearsMeta, yearsLoading,
        compareMode, compareStartDate, compareEndDate, setCompareCustomRange, compareLabel,
        compareData, compareLoading, deltas,
        departmentIds, positionIds, minAttendancePct, minAttendanceEnabled,
        excludeDepartmentIds, excludeEmployeeIds,
        departments, positions, employees, employeesLoading,
        data, loading, lastFetchedAt, sectionLastFetchedAt, queryParams, compareQueryParams,
        error, sectionErrors, setSectionError, clearSectionError,
        fetchData, fetchCompareData, refreshKey]);

    return <AnalyticsContext.Provider value={value}>{children}</AnalyticsContext.Provider>;
}
