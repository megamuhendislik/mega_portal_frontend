import React, { useMemo } from 'react';
import { Target, TrendingUp, Clock, AlertTriangle, CalendarDays } from 'lucide-react';
import KPICard from '../../shared/KPICard';
import { fmtSaDk } from '../../../../../utils/dateUtils';
import { WORK_RATES, averageRates, formatRate, workRates } from './workRates';

const visuals = {
    normal: { icon: Target, gradient: 'indigo', subtitle: 'Dış görev ve izin/rapor dahil' },
    overtime: { icon: Clock, gradient: 'amber', subtitle: 'Onaylı fazla mesai / Yükümlülük' },
    missing: { icon: AlertTriangle, gradient: 'red', subtitle: 'Eksik süre / Yükümlülük' },
    leave: { icon: CalendarDays, gradient: 'cyan', subtitle: 'Normal karşılama oranına dahil' },
    total: { icon: TrendingUp, gradient: 'emerald', subtitle: 'Onaylı fazla mesai dahil' },
};

export default function KPIStrip({ employees, kpi }) {
    const rates = useMemo(() => employees ? averageRates(employees) : workRates(kpi), [employees, kpi]);
    const totals = useMemo(() => employees && ({
        overtime: employees.reduce((sum, e) => sum + (e.ot_hours ?? 0), 0),
        missing: employees.reduce((sum, e) => sum + (e.missing_hours ?? 0), 0),
    }), [employees]);

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
            {WORK_RATES.map(({ key, name, formula, desc }) => {
                const { icon, gradient, subtitle } = visuals[key];
                const value = formatRate(rates?.[key]);
                const teamSubtitle = totals?.[key] != null
                    ? `Kişi ortalaması · Toplam ${fmtSaDk(totals[key])}`
                    : 'Kişi ortalaması';
                return (
                    <KPICard
                        key={key}
                        className="min-w-0 !p-4 [&_p]:!text-white/90 [&_h3]:text-2xl 2xl:[&_h3]:text-3xl"
                        title={name}
                        value={value}
                        suffix={value === '—' ? '' : '%'}
                        icon={icon}
                        gradient={gradient}
                        subtitle={employees ? teamSubtitle : subtitle}
                        delta={key === 'normal' && rates ? kpi?.vs_prev?.efficiency : null}
                        info={{
                            title: name,
                            content: <>
                                <p className="font-semibold text-white">{formula}</p>
                                <p>{desc}</p>
                                <p>Devam eden dönemde bugüne kadarki yükümlülük kullanılır.</p>
                                {employees && <p>Ortalama, yükümlülüğü olan çalışanların bireysel oranlarından hesaplanır.</p>}
                            </>,
                        }}
                    />
                );
            })}
        </div>
    );
}
