import EmployeeLeaveButton from './EmployeeLeaveButton';
import EmployeeLeaveSummary from './EmployeeLeaveSummary';
import { useTeamLeave } from './useTeamLeave';

export function MemberLeaveSummary({ entry, params }) {
    if (!entry) return null;
    return (
        <section aria-label="Çalışanın izinleri"
            className="flex flex-col gap-4 rounded-2xl border border-teal-100 bg-teal-50/60 p-3 sm:p-5 lg:flex-row lg:items-center lg:gap-8">
            <div className="min-w-0 lg:flex-1">
                <h2 className="text-base font-bold text-slate-900">{entry.name}</h2>
                <p className="text-xs text-slate-600">{entry.department}</p>
            </div>
            <div className="min-w-0 lg:w-1/2">
                <EmployeeLeaveSummary entry={entry} variant="member" />
            </div>
            <EmployeeLeaveButton entry={entry} params={params} variant="link" />
        </section>
    );
}

export default function TeamMemberLeave({ employeeId, year, month }) {
    const params = { employee_ids: String(employeeId), fiscal_year: year, fiscal_month: month };
    const { byId, error, retry } = useTeamLeave(params);
    if (error) return (
        <button type="button" onClick={retry} className="text-sm font-semibold text-amber-800">
            İzin bilgileri alınamadı. Tekrar dene
        </button>
    );
    return <MemberLeaveSummary entry={byId[employeeId]} params={params} />;
}
