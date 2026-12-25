import { useMemo, useState } from 'react';
import { Select } from 'antd';
import { dateRange, formatAmount } from '../../../../components/leave/leaveDisplay';
import { summarizeFrequency } from './frequencyStats';

function Bars({ title, rows, compare = false }) {
    const max = rows.reduce((n, row) => Math.max(n, row.count, compare ? row.previous : 0), 1);
    return (
        <section className="min-w-0">
            <h4 className="mb-2 font-bold text-slate-700">{title}</h4>
            <ul aria-label={title} tabIndex={0} className="max-h-60 overflow-y-auto divide-y divide-slate-100 pr-2">
                {rows.map(row => (
                    <li key={row.key} className="grid grid-cols-2 items-center gap-2 py-1.5">
                        <div className="break-words font-medium text-slate-700">{row.label}
                            {row.department && <div className="text-[11px] text-slate-500">{row.department}</div>}
                        </div>
                        <div>
                            {(compare ? ['count', 'previous'] : ['count']).map(field => (
                                <div key={field} className="flex items-center gap-2">
                                    <div className="flex-1 rounded-full bg-slate-100">
                                        <div className={`h-1.5 rounded-full ${field === 'count' ? 'bg-indigo-600' : 'bg-slate-400'}`}
                                            style={{ width: `${100 * row[field] / max}%` }} />
                                    </div>
                                    <span className="min-w-5 text-right font-semibold tabular-nums">
                                        <span className="sr-only">{field === 'count' ? 'Seçili dönem' : 'Önceki dönem'}</span>
                                        {formatAmount(row[field])}<span className="sr-only"> talep</span>
                                    </span>
                                </div>
                            ))}
                        </div>
                    </li>
                ))}
            </ul>
        </section>
    );
}

function Period({ start, end, count, people, previous = false }) {
    return (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={`size-2 rounded-full ${previous ? 'bg-slate-400' : 'bg-indigo-600'}`} />
            <span>{previous ? 'Önceki dönem' : 'Seçili dönem'}</span>
            <span>{dateRange(start, end)}</span>
            <b className="text-slate-800">{formatAmount(count)} talep</b>
            <span>kişi başına {formatAmount(count / people)} talep</span>
        </div>
    );
}

function FrequencyComparison({ frequency, employees }) {
    const [ids, setIds] = useState([]);
    const [type, setType] = useState('');
    const [compare, setCompare] = useState(true);
    const options = employees.map(({ employee_id, name, department }) => ({
        value: employee_id, label: [name, department].filter(Boolean).join(' · ') || 'İsimsiz çalışan',
    }));
    const visible = new Set(options.map(option => option.value));
    const types = new Map(frequency.counts.filter(row => visible.has(row.employee_id)).map(row => [row.type, row.type_name]));
    const selectedIds = ids.filter(id => visible.has(id));
    const selectedType = types.has(type) ? type : '';
    const { count, previous, people, types: byType, periods, unit } = summarizeFrequency(frequency, employees, selectedIds, selectedType);
    return (
        <>
            <div className="my-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <Select mode="multiple" aria-label="Karşılaştırılacak çalışanlar" placeholder="Karşılaştırmak için kişi seçin"
                    allowClear maxTagCount={1} className="min-w-0 sm:min-w-56 sm:flex-1"
                    options={options} value={selectedIds} onChange={setIds}
                    showSearch={{ filterOption: (input, option) => option.label.toLocaleLowerCase('tr-TR').includes(input.toLocaleLowerCase('tr-TR')) }} />
                <select aria-label="İzin türü" value={selectedType} onChange={event => setType(event.target.value)}
                    className="h-8 min-w-0 max-w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-700">
                    <option value="">Tüm izin türleri</option>
                    {[...types].map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                </select>
                <label className="flex cursor-pointer items-center gap-2 py-2 sm:ml-2">
                    <input type="checkbox" checked={compare} onChange={event => setCompare(event.target.checked)} className="size-4 accent-indigo-600" />
                    Önceki dönemle karşılaştır
                </label>
            </div>
            <div className="space-y-1.5 rounded-lg bg-slate-50 p-3 tabular-nums" aria-live="polite">
                <p className="font-semibold">{people.length} kişi
                    {compare && (count === previous ? ' · Talep sayısı aynı' :
                        ` · Önceki döneme göre ${formatAmount(Math.abs(count - previous))} talep ${count > previous ? 'fazla' : 'az'}`)}
                </p>
                <Period start={frequency.start_date} end={frequency.end_date} count={count} people={people.length} />
                {compare && <Period start={frequency.previous_start_date} end={frequency.previous_end_date}
                    count={previous} people={people.length} previous />}
                {frequency.mixed_calendars && <p>Her çalışanın kendi mali takvimi kullanıldı. Tarihler en geniş aralığı gösterir.</p>}
            </div>
            {!count && <p role="status" className="mt-3">Seçili dönemde bu filtrelere uygun onaylı izin talebi yok.</p>}
            {(count > 0 || (compare && previous > 0)) && (
                <div className="mt-4 grid gap-5 lg:grid-cols-3">
                    <Bars title="Çalışanlara göre" rows={people} compare={compare} />
                    <Bars title="İzin türlerine göre" rows={byType} compare={compare} />
                    <Bars title={`${unit} dağılım · seçili dönem`} rows={periods} />
                </div>
            )}
        </>
    );
}

export default function LeaveFrequency({ frequency, employees, future }) {
    const eligible = useMemo(() => {
        const ids = new Set(frequency.employee_ids);
        return employees.filter(employee => ids.has(employee.employee_id));
    }, [employees, frequency.employee_ids]);
    return (
        <section className="border-b border-slate-200 p-4 text-xs text-slate-600 sm:p-5">
            <h3 className="text-sm font-bold text-slate-800">İzin kullanım sıklığı</h3>
            <p className="mt-1">Yönettiğiniz çalışanların onaylı izin talepleri, başladıkları gün bir kez sayılır. İleri tarihli izinler hariçtir.</p>
            {future ? (
                <p className="mt-3">Seçili dönem henüz başlamadı.</p>
            ) : !eligible.length || !frequency.start_date || !frequency.end_date ? (
                <p className="mt-3">Bu kapsamda izin sıklığını inceleyebileceğiniz ekip üyesi yok.</p>
            ) : <FrequencyComparison frequency={frequency} employees={eligible} />}
        </section>
    );
}
