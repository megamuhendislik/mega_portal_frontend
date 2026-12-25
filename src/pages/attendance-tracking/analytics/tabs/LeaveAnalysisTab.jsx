import { useMemo, useState } from 'react';
import { Input, Table } from 'antd';
import { CalendarClock, CalendarDays, Clock3, Search, Users, RefreshCw } from 'lucide-react';
import { formatDate, formatAmount, dateRange, analysisPeriod } from '../../../../components/leave/leaveDisplay';
import { useAnalytics } from '../AnalyticsContext';
import { useTeamLeave } from '../../../../components/leave/useTeamLeave';
import EmployeeLeaveButton from '../../../../components/leave/EmployeeLeaveButton';
import LeaveFrequency from './LeaveFrequency';
import { EmptyState, LoadingSkeleton } from '../shared/EmptyState';

const number = (value) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
};

function SummaryCard({ icon: Icon, label, value, unit, note, tone = 'indigo' }) {
    const tones = {
        indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-100',
        blue: 'bg-blue-50 text-blue-700 ring-blue-100',
        emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
        amber: 'bg-amber-50 text-amber-700 ring-amber-100',
        violet: 'bg-violet-50 text-violet-700 ring-violet-100',
        slate: 'bg-slate-100 text-slate-700 ring-slate-200',
    };
    return (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm sm:p-5">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
                    <div className="mt-2 flex items-baseline gap-1.5">
                        <span className="text-2xl font-black tabular-nums text-slate-800">{formatAmount(value)}</span>
                        <span className="text-xs font-semibold text-slate-500">{unit}</span>
                    </div>
                    {note && <p className="mt-1 text-[11px] leading-4 text-slate-500">{note}</p>}
                </div>
                <div className={`hidden sm:block rounded-xl p-2.5 ring-1 ${tones[tone] || tones.indigo}`}>
                    <Icon size={17} />
                </div>
            </div>
        </div>
    );
}

function Balance({ value, unit, emphasize = false }) {
    const amount = number(value);
    return (
        <span className={`inline-flex items-baseline gap-1 tabular-nums ${emphasize ? 'font-black text-slate-800' : 'font-semibold text-slate-600'}`}>
            <span>{formatAmount(amount)}</span>
            <span className="text-[11px] font-medium text-slate-500">{unit}</span>
        </span>
    );
}

function Usage({ leave, unit, showPeriod }) {
    return (
        <div className="flex flex-col gap-0.5">
            <Balance value={leave?.used_this_year ?? leave?.used} unit={unit} emphasize />
            {showPeriod && leave?.used_this_year != null && (
                <span className="whitespace-nowrap text-[11px] text-slate-500">
                    Dönem <Balance value={leave.used} unit={unit} />
                </span>
            )}
        </div>
    );
}

function EmployeeCard({ entry, params, year, showPeriod }) {
    const annual = entry.annual || {};
    const excuse = entry.excuse || {};
    return (
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-slate-800">{entry.name || 'İsimsiz çalışan'}</h3>
                    <p className="mt-0.5 truncate text-xs text-slate-500">{entry.department || 'Bölüm belirtilmedi'}</p>
                </div>
                <EmployeeLeaveButton entry={entry} params={params} variant="link" />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[11px] font-bold text-slate-500">Yıllık · {year} kullanılan</p>
                    <div className="mt-1"><Usage leave={annual} unit="gün" showPeriod={showPeriod} /></div>
                    <p className="mt-2 text-[11px] font-bold text-slate-500">Güncel kalan</p>
                    <div className="mt-1"><Balance value={annual.remaining} unit="gün" emphasize /></div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[11px] font-bold text-slate-500">Mazeret · {year} kullanılan</p>
                    <div className="mt-1"><Usage leave={excuse} unit="saat" showPeriod={showPeriod} /></div>
                    <p className="mt-2 text-[11px] font-bold text-slate-500">Güncel kalan</p>
                    <div className="mt-1"><Balance value={excuse.remaining} unit="saat" emphasize /></div>
                </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                <span>Planlı yıllık izin <b className="text-slate-700">{formatAmount(annual.planned)} gün</b></span>
                {annual.overdue_accrual_date && <span className="text-amber-700">Bekleyen hak ediş {formatDate(annual.overdue_accrual_date)}</span>}
                <span>Sonraki hak ediş <b className="text-slate-700">{formatDate(annual.next_accrual_date)}</b></span>
                {number(annual.advance_used) !== 0 && <span>Avans kullanımı <b className="text-slate-700">{formatAmount(annual.advance_used)} gün</b></span>}
            </div>
        </article>
    );
}

export default function LeaveAnalysisTab() {
    const ctx = useAnalytics();
    const params = analysisPeriod(ctx, ctx.fiscalMonthAt(ctx.monthOffset));
    return <LeaveOverview queryParams={params} refreshKey={ctx.refreshKey} />;
}

export function LeaveOverview({ queryParams, refreshKey, directory = false }) {
    const result = useTeamLeave(directory ? queryParams : { ...queryParams, include_frequency: 1 }, refreshKey);
    return <LeaveResults result={result} queryParams={queryParams} directory={directory} />;
}

export function LeaveResults({ result, queryParams, directory = false }) {
    const { data, loading, error, unavailable, retry } = result;
    const [search, setSearch] = useState('');

    const employees = useMemo(() => {
        const rows = data?.employees || [];
        const query = search.trim().toLocaleLowerCase('tr-TR');
        if (!query) return rows;
        return rows.filter((row) => `${row.name || ''} ${row.department || ''}`.toLocaleLowerCase('tr-TR').includes(query));
    }, [data?.employees, search]);

    const year = data?.summary?.annual_used_this_year != null ? data.as_of?.slice(0, 4) : null;
    const showPeriod = data?.start_date !== `${year}-01-01` || data?.end_date !== `${year}-12-31`;
    const columns = useMemo(() => [
        {
            title: 'Çalışan',
            dataIndex: 'name',
            key: 'name',
            sorter: (a, b) => (a.name || '').localeCompare(b.name || '', 'tr'),
            render: (_, row) => (
                <div className="min-w-[150px]">
                    <div className="font-bold text-slate-700">{row.name || 'İsimsiz çalışan'}</div>
                    <div className="text-[11px] text-slate-500">{row.department || 'Bölüm belirtilmedi'}</div>
                </div>
            ),
        },
        {
            title: year ? `Yıllık · ${year} kullanılan` : 'Yıllık kullanılan', key: 'annual_used',
            sorter: (a, b) => number(a.annual?.used_this_year ?? a.annual?.used) - number(b.annual?.used_this_year ?? b.annual?.used),
            render: (_, row) => <Usage leave={row.annual} unit="gün" showPeriod={showPeriod} />,
        },
        {
            title: 'Planlı yıllık', key: 'annual_planned',
            sorter: (a, b) => number(a.annual?.planned) - number(b.annual?.planned),
            render: (_, row) => <Balance value={row.annual?.planned} unit="gün" />,
        },
        {
            title: 'Güncel yıllık kalan', key: 'annual_remaining',
            sorter: (a, b) => number(a.annual?.remaining) - number(b.annual?.remaining),
            render: (_, row) => <Balance value={row.annual?.remaining} unit="gün" emphasize />,
        },
        {
            title: 'Avans kullanılan', key: 'advance_used',
            sorter: (a, b) => number(a.annual?.advance_used) - number(b.annual?.advance_used),
            render: (_, row) => <Balance value={row.annual?.advance_used} unit="gün" />,
        },
        {
            title: year ? `Mazeret · ${year} kullanılan` : 'Mazeret kullanılan', key: 'excuse_used',
            sorter: (a, b) => number(a.excuse?.used_this_year ?? a.excuse?.used) - number(b.excuse?.used_this_year ?? b.excuse?.used),
            render: (_, row) => <Usage leave={row.excuse} unit="saat" showPeriod={showPeriod} />,
        },
        {
            title: 'Güncel mazeret kalan', key: 'excuse_remaining',
            sorter: (a, b) => number(a.excuse?.remaining) - number(b.excuse?.remaining),
            render: (_, row) => <Balance value={row.excuse?.remaining} unit="saat" emphasize />,
        },
        {
            title: 'Sonraki hak ediş', key: 'next_accrual_date',
            sorter: (a, b) => (a.annual?.next_accrual_date || '').localeCompare(b.annual?.next_accrual_date || ''),
            render: (_, row) => (
                <div className="whitespace-nowrap text-xs text-slate-600">
                    {formatDate(row.annual.next_accrual_date)}
                    {row.annual.overdue_accrual_date && <p className="text-amber-700">Hak ediş bekliyor</p>}
                </div>
            ),
        },
        {
            title: 'Detay', key: 'detail', fixed: 'end', width: 126,
            render: (_, row) => <EmployeeLeaveButton entry={row} params={queryParams} variant="link" />,
        },
    ], [queryParams, year, showPeriod]);

    if (loading && !data) return <LoadingSkeleton rows={2} />;

    if (error || unavailable) {
        return (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
                <p role="status" className="text-sm font-semibold text-slate-700">
                    {unavailable ? 'İzin hizmeti henüz hazır değil. Birazdan yeniden deneyin.' : 'İzin bilgileri yüklenemedi.'}
                </p>
                <button onClick={retry} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700">
                    <RefreshCw size={13} /> Yeniden yükle
                </button>
            </div>
        );
    }

    if (!data || !data.employees?.length) return <EmptyState icon={Users} message="Bu filtrelerle eşleşen çalışan bulunamadı." />;

    const summary = data.summary || {};
    const employeeCount = summary.employee_count ?? data.employees.length;

    return (
        <div className="space-y-4">
            {!directory && (
                <div className="grid grid-cols-2 gap-3 xl:grid-cols-3 sm:gap-4">
                    <SummaryCard icon={Users} label="Ekip kapsamı" value={employeeCount} unit="kişi" tone="indigo" />
                    <SummaryCard icon={CalendarDays} label={year ? `Yıllık izin · ${year} kullanılan` : 'Kullanılan yıllık izin'}
                        value={summary.annual_used_this_year ?? summary.annual_used} unit="gün"
                        note={year && showPeriod && `Seçili dönemde ${formatAmount(summary.annual_used)} gün`} tone="blue" />
                    <SummaryCard icon={CalendarClock} label="Yıllık · planlı" value={summary.annual_planned} unit="gün" note="İleri tarihli onaylı izinler" tone="violet" />
                    <SummaryCard icon={CalendarDays} label="Yıllık · güncel kalan" value={summary.annual_remaining} unit="gün" note="Avans dahil net bakiye" tone="emerald" />
                    <SummaryCard icon={Clock3} label={year ? `Mazeret izni · ${year} kullanılan` : 'Kullanılan mazeret izni'}
                        value={summary.excuse_used_this_year ?? summary.excuse_used} unit="saat"
                        note={year && showPeriod && `Seçili dönemde ${formatAmount(summary.excuse_used)} saat`} tone="amber" />
                    <SummaryCard icon={Clock3} label="Mazeret · güncel kalan" value={summary.excuse_remaining} unit="saat" note="Takvim yılı bakiyesi" tone="slate" />
                </div>
            )}

            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                    <div>
                        <h2 className="text-sm font-black text-slate-800">Çalışan bazında izinler</h2>
                        <p className="mt-1 text-[11px] text-slate-500">{data.start_date ? dateRange(data.start_date, data.end_date) : 'Her çalışanın kendi mali takvimi kullanıldı'}
                            {' · '}{year && 'Kullanım 1 Ocak’tan başlar. '}Net bakiyeler {formatDate(data.as_of)} itibarıyla geçerli.</p>
                    </div>
                    <Input
                        allowClear
                        prefix={<Search size={14} className="text-slate-500" />}
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Çalışan veya bölüm ara"
                        aria-label="Çalışan veya bölüm ara"
                        className="!w-full sm:!w-64"
                    />
                </div>

                {!directory && data.frequency && employees.length > 0 && (
                    <LeaveFrequency frequency={data.frequency} employees={employees} future={data.start_date > data.as_of} />
                )}

                {employees.length ? (
                    <>
                        <div className="hidden md:block">
                            <Table
                                columns={columns}
                                dataSource={employees}
                                rowKey={(row) => row.employee_id}
                                size="small"
                                loading={loading}
                                pagination={employees.length > 12 ? { pageSize: 12, showSizeChanger: false } : false}
                                scroll={{ x: 1180 }}
                            />
                        </div>
                        <div className="grid gap-3 p-3 md:hidden">
                            {employees.map((entry) => <EmployeeCard key={entry.employee_id} entry={entry} params={queryParams} year={year} showPeriod={showPeriod} />)}
                        </div>
                    </>
                ) : <EmptyState icon={Search} message="Aramanızla eşleşen çalışan bulunamadı." />}
            </section>
        </div>
    );
}
