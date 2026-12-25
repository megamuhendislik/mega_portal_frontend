import EmployeeLeaveSummary from '../../components/leave/EmployeeLeaveSummary';

export default function AccountingLeaveSummary({ employeeId, summary }) {
    if (!employeeId || !summary?.employee_id || String(summary.employee_id) !== String(employeeId)) return null;

    return (
        <section className="rounded-lg border border-slate-200 bg-white p-3 sm:p-4">
            <h3 className="mb-3 text-sm font-bold text-slate-700">Güncel izin özeti</h3>
            <div className="overflow-x-auto">
                <div className="min-w-[300px] max-w-xl">
                    <EmployeeLeaveSummary entry={summary} variant="member" />
                </div>
            </div>
        </section>
    );
}
