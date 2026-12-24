import { formatIstanbulDate } from '../../utils/dateUtils.js';

const formatter = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
export const formatAmount = value => formatter.format(value);
export const formatDate = date => formatIstanbulDate(date) || 'Belirtilmedi';
export const yearRange = year => ({ start_date: `${year}-01-01`, end_date: `${year}-12-31` });

export function dateRange(start, end) {
    return start === end ? formatDate(start) : `${formatDate(start)} – ${formatDate(end)}`;
}

// Yıllık analizde diğer sekmelerin tek aylık detay aralığını kullanmayın.
// Takvim sınırlarını backend her çalışan için ayrı çözer.
export function analysisPeriod({ queryParams, viewMode, selectedYear }, month) {
    const { start_date, end_date, min_normal_completion_pct: _min, ...filters } = queryParams;
    if (viewMode === 'yearly') return { ...filters, fiscal_year: selectedYear };
    if (start_date === month.startDate && end_date === month.endDate) {
        return { ...filters, fiscal_year: month.year, fiscal_month: month.month };
    }
    return { ...filters, start_date, end_date };
}

export function detailParams(params, id, year) {
    const { fiscal_year, fiscal_month, ...filters } = params || {};
    const period = year ? yearRange(year) : { fiscal_year, fiscal_month };
    return { ...filters, ...period, detail_id: id };
}

// Ayrı dağıtılan servislerde eski Django sürümü, kayıtlı olmayan adres için HTML döner.
export function leaveFailure(error, isDetail) {
    const response = error?.response;
    if (!isDetail && response?.status === 404 && response.headers?.['content-type']?.startsWith('text/html')) {
        return { unavailable: true };
    }
    return { error };
}
