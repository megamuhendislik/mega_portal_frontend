import { useState } from 'react';
import { dateRange, formatAmount, formatDate, hasAmount } from './leaveDisplay';

const states = {
    used: ['Kullanıldı', 'text-teal-700'],
    ongoing: ['Devam ediyor', 'text-indigo-700'],
    planned: ['Planlı', 'text-amber-700'],
};
const selectClass = 'min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700';

function LeaveRecord({ record }) {
    const [label, color] = states[record.state];
    const time = [record.start_time, record.end_time].filter(Boolean).join(' – ');
    return (
        <li className="flex items-start justify-between gap-2 py-3 text-xs">
            <div className="min-w-0">
                <p className="font-semibold text-slate-800">{record.type_name}</p>
                <p className="my-1 tabular-nums text-slate-700">
                    {dateRange(record.start_date, record.end_date)}
                    {time && <span className="ml-1 inline-block">{time}</span>}
                </p>
                <p className="text-[11px] text-slate-500">
                    {record.source === 'special' ? 'Özel izin' : 'Talep'} #{record.id}
                    {record.approved_on && ` · ${formatDate(record.approved_on)} tarihinde onaylandı`}
                </p>
            </div>
            <div className="shrink-0 text-right font-semibold tabular-nums">
                {hasAmount(record.days) && <p>{formatAmount(record.days)} gün</p>}
                {hasAmount(record.hours) && <p>{formatAmount(record.hours)} saat</p>}
                <p className={`mt-1 ${color}`}>{label}</p>
            </div>
        </li>
    );
}

export default function ApprovedLeaveHistory({ records, start, end }) {
    const [period, setPeriod] = useState('');
    const [type, setType] = useState('');
    const [status, setStatus] = useState('');
    const years = new Set();
    const types = new Map();
    for (const record of records) {
        types.set(record.type, record.type_name);
        for (let year = Number(record.start_date.slice(0, 4)); year <= Number(record.end_date.slice(0, 4)); year++) {
            years.add(year);
        }
    }
    const from = period === 'selected' ? start : `${period}-01-01`;
    const to = period === 'selected' ? end : `${period}-12-31`;
    const visible = records.filter(record =>
        (!period || (record.start_date <= to && record.end_date >= from)) &&
        (!type || record.type === type) && (!status || record.state === status));
    return (
        <section className="mt-5" aria-label="Onaylı izin geçmişi">
            <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="font-bold text-slate-800">Onaylı izin geçmişi</h3>
                <span className="text-xs text-slate-600" aria-live="polite">{visible.length} kayıt</span>
            </div>
            {records.length > 0 && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <select aria-label="Geçmiş dönemi" className={selectClass} value={period} onChange={e => setPeriod(e.target.value)}>
                        <option value="">Tüm yıllar</option>
                        {start && end && <option value="selected">Seçili dönem</option>}
                        {[...years].sort((a, b) => b - a).map(year => <option key={year}>{year}</option>)}
                    </select>
                    <select aria-label="Geçmiş izin türü" className={selectClass} value={type} onChange={e => setType(e.target.value)}>
                        <option value="">Tüm izin türleri</option>
                        {[...types].map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                    </select>
                    <select aria-label="Kullanım durumu" className={selectClass} value={status} onChange={e => setStatus(e.target.value)}>
                        <option value="">Tüm durumlar</option>
                        {Object.entries(states).map(([code, [label]]) => <option key={code} value={code}>{label}</option>)}
                    </select>
                </div>
            )}
            {visible.length ? (
                <ul key={JSON.stringify([period, type, status])} className="mt-2 max-h-64 divide-y divide-slate-100 overflow-y-auto pr-1" tabIndex={0}>
                    {visible.map(record => <LeaveRecord key={`${record.source}-${record.id}`} record={record} />)}
                </ul>
            ) : (
                <p className="mt-2 rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">Bu seçimde onaylı izin kaydı yok.</p>
            )}
        </section>
    );
}
