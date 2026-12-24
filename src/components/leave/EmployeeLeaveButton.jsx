import { useState } from 'react';
import { Modal, Skeleton } from 'antd';
import { CalendarDays, ChevronRight, Clock3 } from 'lucide-react';
import { getIstanbulYear } from '../../utils/dateUtils';
import { useTeamLeave } from './useTeamLeave';
import { dateRange, detailParams, formatAmount, formatDate, yearRange } from './leaveDisplay';

function History({ records }) {
    const [filter, setFilter] = useState('all');
    const filtered = records.filter(item => filter === 'all' || item[filter] > 0);
    return (
        <section className="mt-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-slate-800">Onaylı izinler</h3>
                <div className="flex rounded-lg bg-slate-100 p-1">
                    {Object.entries({ all: 'Tümü', used: 'Kullanılan', planned: 'Planlı' }).map(([key, label]) => (
                        <button key={key} type="button" aria-pressed={key === filter} onClick={() => setFilter(key)}
                            className={`rounded-md px-2.5 py-1 text-xs font-semibold ${key === filter ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}`}>
                            {label}
                        </button>
                    ))}
                </div>
            </div>
            {!filtered.length && <p className="rounded-xl bg-slate-50 p-5 text-center text-sm text-slate-500">Bu seçimde izin kaydı yok.</p>}
            <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
                {filtered.map(({ type, start_date, end_date, used, planned }, index) => {
                    const annual = type === 'ANNUAL_LEAVE';
                    const unit = annual ? 'gün' : 'saat';
                    return (
                        <li key={index} className="flex items-center justify-between gap-3 py-3 text-xs">
                            <div>
                                <p className="mb-1 font-semibold text-slate-800">{annual ? 'Yıllık izin' : 'Mazeret izni'}</p>
                                <p className="text-slate-500">{dateRange(start_date, end_date)}</p>
                            </div>
                            <div className="text-right font-semibold tabular-nums">
                                {used > 0 && filter !== 'planned' && <p className="text-indigo-700">{formatAmount(used)} {unit} kullanıldı</p>}
                                {planned > 0 && filter !== 'used' && <p className="text-amber-700">{formatAmount(planned)} {unit} planlı</p>}
                            </div>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

function LeaveDetail({ data }) {
    const { annual, excuse, history } = data.employees[0];
    return (
        <>
            <p className="mb-2 text-xs font-medium text-slate-500">{dateRange(data.start_date, data.end_date)}</p>
            <div className="rounded-2xl bg-slate-50 p-4">
                <div className="grid grid-cols-3 gap-2 tabular-nums">
                    {[
                        ['Kalan yıllık', annual.remaining, annual.remaining < 0 ? 'text-red-700' : 'text-emerald-700'],
                        ['Kullanılan', annual.used, 'text-indigo-700'],
                        ['Planlı', annual.planned, 'text-amber-700'],
                    ].map(([label, value, color]) => (
                        <div key={label}>
                            <p className="text-xs font-medium text-slate-600">{label}</p>
                            <p className={`mt-1 text-xl font-bold ${color}`}>{formatAmount(value)} <span className="text-xs">gün</span></p>
                        </div>
                    ))}
                </div>
                <dl className="mt-4 space-y-1.5 border-t border-slate-200 pt-3 text-xs text-slate-600">
                    {[
                        ['Son hak ediş', formatDate(annual.last_accrual_date)],
                        ['Sonraki hak ediş', formatDate(annual.next_accrual_date)],
                        ['Kullanılan avans', `${formatAmount(annual.advance_used)} gün`],
                    ].map(([label, value]) => (
                        <div key={label} className="flex justify-between gap-2">
                            <dt>{label}</dt><dd className="font-semibold text-slate-800">{value}</dd>
                        </div>
                    ))}
                </dl>
                {annual.overdue_accrual_date && <p className="mt-2 text-xs font-medium text-amber-800">
                    {formatDate(annual.overdue_accrual_date)} tarihli hak ediş henüz kaydedilmemiş.
                </p>}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-slate-200 px-4 py-3 text-xs">
                <span className="mr-auto flex items-center gap-2 font-semibold text-slate-800"><Clock3 size={15} />Mazeret izni</span>
                <span>{formatAmount(excuse.used)} saat kullanıldı</span>
                <strong className="text-emerald-700">{formatAmount(excuse.remaining)} saat kaldı</strong>
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-500">Kalan izinler {formatDate(data.as_of)} tarihindeki net bakiyedir. Kullanım ve planlı izinler seçilen döneme aittir.</p>
            <History records={history} />
        </>
    );
}

function LeaveDialog({ entry, params, onClose }) {
    const [year, setYear] = useState('');
    const currentYear = getIstanbulYear();
    const { data, loading, error, retry } = useTeamLeave(detailParams(params, entry.employee_id, year));
    const selectedPeriod = params?.fiscal_year || (params?.start_date && params?.end_date);
    const initialLabel = params?.fiscal_year
        ? (params.fiscal_month ? `Mali ay · ${params.fiscal_month}/${params.fiscal_year}` : `Mali yıl · ${params.fiscal_year}`)
        : selectedPeriod ? dateRange(params.start_date, params.end_date) : currentYear;
    return (
        <Modal open onCancel={onClose} footer={null} width={540} title={
            <div className="mr-6">
                <p className="text-base font-bold text-slate-900">{entry.name}</p>
                <p className="text-xs font-normal text-slate-500">{entry.department}</p>
            </div>
        }>
            <div className="mb-3 mt-5 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-800">İzin detayları</h2>
                <select aria-label="İzin dönemi" value={year} onChange={e => setYear(e.target.value)}
                    className="max-w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-indigo-700">
                    <option value="">{initialLabel}</option>
                    {Array.from({ length: 7 }, (_, i) => currentYear + 1 - i)
                        .filter(y => selectedPeriod ? params.start_date !== yearRange(y).start_date || params.end_date !== yearRange(y).end_date : y !== currentYear)
                        .map(y => <option key={y} value={y}>{y}</option>)}
                </select>
            </div>
            {loading && <Skeleton active paragraph={{ rows: 6 }} />}
            {error && <div role="alert" className="py-5 text-center text-sm text-slate-600">
                İzin bilgileri alınamadı.
                <button type="button" onClick={retry} className="ml-2 font-semibold text-indigo-700">Tekrar dene</button>
            </div>}
            {data && <LeaveDetail data={data} />}
        </Modal>
    );
}

export default function EmployeeLeaveButton({ entry, params, variant }) {
    const [open, setOpen] = useState(false);
    if (!entry) return null;
    const { annual } = entry;
    const panel = variant === 'panel';
    const link = variant === 'link';
    const remaining = `${formatAmount(annual.remaining)} gün`;
    const renewal = formatDate(annual.next_accrual_date);
    return (
        <span className={panel ? 'block' : 'inline-flex shrink-0'} onClick={e => e.stopPropagation()}>
            <button type="button" onClick={() => setOpen(true)} aria-label={`${entry.name} izin detayları`}
                aria-haspopup="dialog" title={`Kalan yıllık izin ${remaining} · Sonraki hak ediş ${renewal}`}
                className={`inline-flex items-center text-xs font-semibold transition-colors ${panel
                    ? 'w-full flex-wrap gap-x-6 gap-y-2 rounded-2xl border border-teal-100 bg-teal-50/60 px-5 py-4 text-slate-700 hover:bg-teal-50'
                    : link ? 'gap-1 whitespace-nowrap rounded-lg bg-indigo-50 px-3 py-2 text-indigo-700 hover:bg-indigo-100'
                    : 'gap-1 whitespace-nowrap rounded-lg bg-teal-50 px-2 py-1.5 text-teal-800 hover:bg-teal-100'}`}>
                <CalendarDays size={panel ? 20 : 14} />
                {panel ? <>
                    <span className={annual.remaining < 0 ? 'text-red-700' : 'text-teal-800'}>Kalan yıllık izin {remaining}</span>
                    <span>Bu yıl kullanılan {formatAmount(annual.used)} gün</span>
                    <span>Sonraki hak ediş {renewal}</span>
                    <span className="ml-auto flex items-center gap-1 text-teal-800">İzin detayları <ChevronRight size={14} /></span>
                </> : link ? 'İzin detayı' : `${remaining} izin`}
            </button>
            {open && <LeaveDialog key={entry.employee_id} entry={entry} params={params} onClose={() => setOpen(false)} />}
        </span>
    );
}
