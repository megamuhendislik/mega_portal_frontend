import { eachDayOfInterval, format, parseISO } from 'date-fns';
import { getWeekMondayISO, formatIstanbulDate } from '../../../../utils/dateUtils.js';

const month = new Intl.DateTimeFormat('tr-TR', { month: 'short', year: 'numeric', timeZone: 'Europe/Istanbul' });
const dayLabel = iso => formatIstanbulDate(iso).slice(0, 5);

// Dönemin boş günleri ve kesik ilk/son haftası da grafikte yer alır.
function distribution(start, end, daily) {
    const days = eachDayOfInterval({ start: parseISO(start), end: parseISO(end) });
    const unit = days.length <= 14 ? 'Günlük' : days.length <= 70 ? 'Haftalık' : 'Aylık';
    const groups = new Map();
    for (const day of days) {
        const iso = format(day, 'yyyy-MM-dd');
        const key = unit === 'Günlük' ? iso : unit === 'Haftalık' ? getWeekMondayISO(iso) : iso.slice(0, 7);
        if (!groups.has(key)) groups.set(key, { key, start: iso, count: 0 });
        const group = groups.get(key);
        group.end = iso;
        group.count += daily.get(iso) || 0;
    }
    const periods = Array.from(groups.values(), ({ key, start, end, count }) => ({
        key, count,
        label: unit === 'Aylık' ? month.format(Date.parse(start))
            : start === end ? dayLabel(start) : `${dayLabel(start)} – ${dayLabel(end)}`,
    }));
    return { unit, periods };
}

export function summarizeFrequency(frequency, employees, selectedIds, selectedType) {
    const selected = new Set(selectedIds);
    const people = new Map();
    for (const { employee_id: id, name, department } of employees) {
        if (!selected.size || selected.has(id)) {
            people.set(id, { key: id, label: name || 'İsimsiz çalışan', department, count: 0, previous: 0 });
        }
    }
    let count = 0;
    let previous = 0;
    const daily = new Map();
    const types = new Map();
    for (const item of frequency.counts) {
        const person = people.get(item.employee_id);
        if (!person || (selectedType && item.type !== selectedType)) continue;
        if (!types.has(item.type)) types.set(item.type, {
            key: item.type, label: item.type_name, count: 0, previous: 0,
        });
        const field = item.previous ? 'previous' : 'count';
        person[field] += item.count;
        types.get(item.type)[field] += item.count;
        if (item.previous) previous += item.count;
        else {
            count += item.count;
            daily.set(item.date, (daily.get(item.date) || 0) + item.count);
        }
    }
    const ranked = map => [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'tr'));
    return {
        count, previous, people: ranked(people), types: ranked(types),
        ...distribution(frequency.start_date, frequency.end_date, daily),
    };
}
