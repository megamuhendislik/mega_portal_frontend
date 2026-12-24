import { createContext, useContext } from 'react';
import { getIstanbulFiscalMonth } from '../../../utils/dateUtils.js';

export const AnalyticsContext = createContext(null);
export const useAnalytics = () => useContext(AnalyticsContext);

// ─── Fiscal month utilities ───
const TR_MONTHS = ['', 'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

export function getFiscalMonth(offset = 0, current = getIstanbulFiscalMonth(), periods = []) {
    const index = current.year * 12 + current.month - 1 + offset;
    const targetYear = Math.floor(index / 12);
    const targetMonth = index - targetYear * 12 + 1;
    const period = periods.find(p => p.year === targetYear && p.month === targetMonth);

    // API yalnızca son 24 ayı döndürür. Liste dışındaki aylar için standart
    // mali ay etiketini koru, izin servisinin kişi bazlı takvimi çözmesini sağla.
    // Mali ay X için periyot: 26 of (X-1) → 25 of X
    const periodStartMonth = targetMonth === 1 ? 12 : targetMonth - 1;
    const periodStartYear = targetMonth === 1 ? targetYear - 1 : targetYear;

    const fmt = (yr, mo, dy) => `${yr}-${String(mo).padStart(2, '0')}-${String(dy).padStart(2, '0')}`;

    return {
        startDate: period?.start_date ?? fmt(periodStartYear, periodStartMonth, 26),
        endDate: period?.end_date ?? fmt(targetYear, targetMonth, 25),
        month: targetMonth,
        year: targetYear,
        label: `${TR_MONTHS[targetMonth]} ${targetYear}`,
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
