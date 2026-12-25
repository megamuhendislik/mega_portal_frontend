import { formatAmount, formatDate, hasAmount } from './leaveDisplay';

const amount = (value, unit) => hasAmount(value) ? `${formatAmount(value)} ${unit}` : '—';

export default function EmployeeLeaveSummary({ entry, variant }) {
    const team = variant === 'team';
    const year = entry.as_of?.slice(0, 4);
    const rowClass = team
        ? 'grid grid-cols-[3.25rem_1fr_1fr] gap-x-1 items-center'
        : 'grid grid-cols-[1fr_1.3fr_1fr] gap-x-2 items-center py-1.5';
    const rows = [
        ['Yıllık', entry.annual, 'gün'],
        ['Mazeret', entry.excuse, 'saat'],
    ];
    return (
        <span className={`block min-w-0 flex-1 text-right tabular-nums ${team ? 'text-[11px] leading-[18px]' : 'text-sm'}`}>
            <span className={`${rowClass} font-semibold text-slate-600 ${team ? 'text-[10px]' : 'border-b border-teal-200 text-xs'}`}>
                <span className="text-left">{year || 'İzin'}</span>
                <span>{year ? 'Kullanılan' : 'Bu yıl kullanılan'}</span>
                <span>{team ? 'Kalan' : 'Güncel kalan'}</span>
            </span>
            {rows.map(([label, leave, unit]) => (
                <span className={rowClass} key={label}>
                    <span className="text-left font-medium text-slate-700">{label}</span>
                    <span className="font-semibold text-slate-800">{amount(leave?.used_this_year, unit)}</span>
                    <span className={`font-bold ${leave?.remaining < 0 ? 'text-red-700' : 'text-teal-800'}`}>
                        {amount(leave?.remaining, unit)}
                    </span>
                </span>
            ))}
            {!team && entry.as_of && <span className="mt-1 block text-left text-[11px] font-normal text-slate-600">
                Net bakiyeler {formatDate(entry.as_of)} itibarıyla geçerli.
            </span>}
        </span>
    );
}
