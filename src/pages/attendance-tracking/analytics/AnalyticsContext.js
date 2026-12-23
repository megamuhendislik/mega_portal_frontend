import { createContext, useContext } from 'react';

export const AnalyticsContext = createContext(null);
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
