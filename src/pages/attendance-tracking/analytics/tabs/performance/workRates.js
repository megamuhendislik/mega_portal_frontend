// Kartlar, kişi karnesi ve yardım penceresi aynı ad ve sırayı kullanır.
export const WORK_RATES = [
    {
        key: 'normal', name: 'Normal Mesai Karşılama Oranı',
        formula: '(Normal mesai + dış görev + izin/rapor) ÷ yükümlülük × 100',
        desc: 'Dış görev ve geçerli izinler hedefe sayılır. Bu oran en fazla %100 gösterilir.',
    },
    {
        key: 'overtime', name: 'Fazla Mesai Oranı',
        formula: 'Onaylı fazla mesai ÷ yükümlülük × 100',
        desc: 'Yalnızca onaylanmış fazla mesai süreleri hesaba katılır.',
    },
    {
        key: 'missing', name: 'Eksik Mesai Oranı',
        formula: 'Eksik mesai ÷ yükümlülük × 100',
        desc: 'Eksik kalan sürenin dönem yükümlülüğündeki payını gösterir.',
    },
    {
        key: 'leave', name: 'İzin / Rapor Oranı',
        formula: 'Hedefe sayılan izin ve rapor süresi ÷ yükümlülük × 100',
        desc: 'Bu süre normal mesai karşılama oranına zaten dahildir. Toplama bir kez katılır.',
    },
    {
        key: 'total', name: 'Fazla Mesai Dahil Karşılama Oranı',
        formula: '(Normal mesai + dış görev + izin/rapor + onaylı fazla mesai) ÷ yükümlülük × 100',
        desc: 'Onaylı fazla mesaiyle birlikte hedefin ne kadarının karşılandığını gösterir. %100’ü aşabilir.',
    },
];

const formatter = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const formatRate = value => Number.isFinite(value) ? formatter.format(value) : '—';

export function workRates(row) {
    // Yeni API saniye bazlı oranları verir. null, ölçülebilir yükümlülük olmadığını belirtir.
    if (row.target_rates !== undefined) return row.target_rates;

    // Önceki API sürümü ve önbellekteki raporlar için saatlerden hesapla.
    const target = row.prorated_target_hours ?? row.target_hours;
    if (row.has_target === false || !(target > 0)) return null;
    const leave = row.leave_credit_hours ?? 0;
    const contribution = row.contribution_hours ?? ((row.normal_hours ?? 0) + (row.duty_hours ?? 0) + leave);
    const overtime = row.overtime_hours ?? row.ot_hours ?? 0;
    const total = row.total_worked_hours ?? row.worked_hours ?? (contribution + overtime);
    const percent = hours => Math.max(0, hours * 100 / target);
    return {
        normal: Math.min(100, percent(contribution)),
        overtime: percent(overtime),
        missing: Math.min(100, percent(row.missing_hours ?? 0)),
        leave: percent(leave),
        total: percent(total),
    };
}

export function averageRates(employees) {
    const rows = employees.map(workRates).filter(Boolean);
    if (!rows.length) return null;
    return Object.fromEntries(WORK_RATES.map(({ key }) => [
        key, rows.reduce((sum, row) => sum + row[key], 0) / rows.length,
    ]));
}
