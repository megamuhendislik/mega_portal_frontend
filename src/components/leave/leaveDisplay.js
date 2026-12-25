import { formatIstanbulDate } from '../../utils/dateUtils.js';

const formatter = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
export const hasAmount = value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));
export const formatAmount = value => formatter.format(value);
export const formatDate = date => formatIstanbulDate(date) || 'Belirtilmedi';
export const yearRange = year => ({ start_date: `${year}-01-01`, end_date: `${year}-12-31` });

// Mazeret hakkı mali dönemden bağımsız, İstanbul takvim yılı başında yenilenir.
export function nextExcuseRenewal(asOf) {
    return asOf ? `${Number(asOf.slice(0, 4)) + 1}-01-01` : null;
}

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

// Ayrı dağıtımlarda eski API yalnızca seçilen dönemin kullanımını döndürür.
// Yeni API ile tek istek yeterli. Eski sürümde de aynı filtre ve kişi kapsamını koru.
export async function loadLeaveOverview(params, fetchOverview) {
    const period = await fetchOverview(params);
    if (!period.as_of || !period.employees?.length || period.summary?.annual_used_this_year != null) return period;

    const range = yearRange(period.as_of.slice(0, 4));
    let calendar = period;
    if (period.start_date !== range.start_date || period.end_date !== range.end_date) {
        const { fiscal_year: _year, fiscal_month: _month, ...filters } = params;
        calendar = await fetchOverview({ ...filters, ...range }).catch(() => null);
    }
    if (calendar?.as_of !== period.as_of || calendar.start_date !== range.start_date || calendar.end_date !== range.end_date
        || calendar.employees?.length !== period.employees.length) return period;
    const byId = new Map(calendar.employees.map(row => [row.employee_id, row]));
    if (period.employees.some(row => !byId.has(row.employee_id))) return period;
    return {
        ...period,
        employees: period.employees.map(row => {
            const year = byId.get(row.employee_id);
            return {
                ...row,
                annual: { ...row.annual, used_this_year: year.annual.used },
                excuse: { ...row.excuse, used_this_year: year.excuse.used },
            };
        }),
        summary: {
            ...period.summary,
            annual_used_this_year: calendar.summary.annual_used,
            excuse_used_this_year: calendar.summary.excuse_used,
        },
    };
}
