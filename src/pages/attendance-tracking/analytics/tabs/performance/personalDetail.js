export function mealCard(summary) {
    const { meal_days_on_ot: meals, approved_ot_days: days } = summary;
    if (meals == null || days == null) {
        return { label: 'Yemek Oranı', value: `${summary.meal_orders || 0}/${summary.meal_working_days || 0}` };
    }
    return {
        label: 'FM Yemek Oranı',
        value: days > 0 ? Math.round(meals / days * 100) : '—',
        suffix: days > 0 ? '%' : '',
    };
}

export function targetRatio(kpi, value) {
    if (kpi.has_target === false || (kpi.prorated_target_hours ?? kpi.target_hours) <= 0) return '—';
    return value ?? '—';
}

export function leaveBalance(summary) {
    return summary.leave_remaining ?? ((summary.leave_total ?? 0) - (summary.leave_used ?? 0));
}

export function forEmployee(data, selectedId) {
    return data?.kpi && String(data.kpi.employee?.id) === String(selectedId) ? data : null;
}

export function dayCredits(day) {
    const { duty = 0, report = 0, leave = 0, ot = 0 } = day;
    // worked, görev ve raporu içerir. İzin ve hastane kredileri ayrıca gelir.
    const normal = day.normal ?? Math.max(0, (day.worked || 0) - duty - report - ot);
    const visit = day.hospital_visit_hours ?? (day.hospital_visit_seconds ?? 0) / 3600;
    const covered = normal + duty + report + leave + visit;
    return { normal, covered, visit, total: covered + ot };
}
