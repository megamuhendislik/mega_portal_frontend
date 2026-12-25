import { formatAmount, formatDate, hasAmount, nextExcuseRenewal } from './leaveDisplay';

const amount = (value, unit) => hasAmount(value) ? `${formatAmount(value)} ${unit}` : '—';

export default function EmployeeLeaveSummary({ entry, variant }) {
    const team = variant === 'team';
    const showRenewals = team || variant === 'member';
    const year = entry.as_of?.slice(0, 4);
    const rows = [
        ['Yıllık', entry.annual, 'gün', entry.annual?.next_accrual_date],
        ['Mazeret', entry.excuse, 'saat', nextExcuseRenewal(entry.as_of)],
    ];
    const heading = `font-semibold text-slate-600 ${team ? 'text-[10px]' : 'text-xs'}`;
    const grid = showRenewals ? 'grid-cols-[auto_1fr_1fr_auto]' : 'grid-cols-[1fr_1.3fr_1fr]';
    return (
        <span className={`block min-w-0 flex-1 text-right tabular-nums ${team ? 'text-[11px] leading-[18px]' : 'text-sm'}`}>
            <span className={`grid items-center ${grid} ${team ? 'gap-x-2' : 'gap-x-2 gap-y-2 sm:gap-x-5'}`}>
                <span className={`${heading} text-left`}>{year || 'İzin'}</span>
                <span className={heading}>{year ? 'Kullanılan' : 'Bu yıl kullanılan'}</span>
                <span className={heading}>{showRenewals ? 'Kalan' : 'Güncel kalan'}</span>
                {showRenewals && <span className={heading}>Yenileme</span>}
                {rows.map(([label, leave, unit, renewal]) => (
                    <span className="contents" key={label}>
                        <span className="text-left font-medium text-slate-700">{label}</span>
                        <span className="font-semibold text-slate-800">{amount(leave?.used_this_year, unit)}</span>
                        <span className={`font-bold ${leave?.remaining < 0 ? 'text-red-700' : 'text-teal-800'}`}>
                            {amount(leave?.remaining, unit)}
                        </span>
                        {showRenewals && <span className="font-medium text-slate-700">{formatDate(renewal)}</span>}
                    </span>
                ))}
            </span>
            {showRenewals && entry.annual?.overdue_accrual_date && (
                <span className="mt-1 block text-left text-[11px] font-semibold text-amber-800">
                    Bekleyen hak ediş · {formatDate(entry.annual.overdue_accrual_date)}
                </span>
            )}
            {!team && entry.as_of && <span className="mt-2 block text-left text-[11px] font-normal text-slate-600">
                Net bakiyeler {formatDate(entry.as_of)} itibarıyla geçerli.
            </span>}
        </span>
    );
}
