import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { LeaveOverview } from './attendance-tracking/analytics/tabs/LeaveAnalysisTab';
import { getIstanbulFiscalMonth, getIstanbulYear } from '../utils/dateUtils';
import useFiscalPeriods from '../hooks/useFiscalPeriods';
import SkeletonLoader from './attendance-tracking/analytics/shared/SkeletonLoader';
import { yearRange } from '../components/leave/leaveDisplay';

// Personel yönetimi yetkisi olmayan yöneticiler için yalnızca ekip izinleri.
export default function TeamLeaveDirectory({ analysis = false }) {
    return analysis ? <FiscalDirectory /> : <Directory current={getIstanbulYear()} />;
}

function FiscalDirectory() {
    const { current, loading } = useFiscalPeriods();
    if (loading) return <SkeletonLoader variant="section" />;
    return <Directory analysis current={current?.year ?? getIstanbulFiscalMonth().year} />;
}

function Directory({ analysis = false, current }) {
    const { id } = useParams();
    const [year, setYear] = useState(current);
    const queryParams = analysis ? { fiscal_year: year } : yearRange(year);
    if (id) queryParams.employee_ids = id;
    return (
        <div className="space-y-5">
            {id && <Link to="/employees" className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-700">
                <ChevronLeft size={16} />Çalışanlar
            </Link>}
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">{analysis ? 'İzin Analizi' : 'Çalışanlar'}</h1>
                    <p className="mt-1 text-sm text-slate-500">Ekibinizin yıllık izinleri ve mazeret izinleri</p>
                </div>
                <select aria-label="İzin yılı" className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
                    value={year} onChange={event => setYear(Number(event.target.value))}>
                    {Array.from({ length: 7 }, (_, i) => current + 1 - i).map(y => <option key={y} value={y}>{analysis ? `Mali yıl · ${y}` : y}</option>)}
                </select>
            </header>
            <LeaveOverview directory={!analysis} queryParams={queryParams} />
        </div>
    );
}
