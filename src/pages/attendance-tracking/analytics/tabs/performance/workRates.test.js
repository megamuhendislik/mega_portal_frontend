import test from 'node:test';
import { applyPresets } from './helpers.js';
import assert from 'node:assert/strict';
import { WORK_RATES, workRates, formatRate, averageRates } from './workRates.js';

const personal = {
    has_target: true, target_hours: 778.5, prorated_target_hours: 756,
    normal_hours: 700.47, duty_hours: 0, leave_credit_hours: 43.25, contribution_hours: 743.72,
    missing_hours: 12.28, overtime_hours: 14.95, total_worked_hours: 758.66,
    normal_completion_pct: 98, total_completion_pct: 100, ot_to_target_pct: 2,
};

test('kartlar onaylı fazla mesai oranını ikinci, fazla mesai dahil karşılamayı son sırada gösterir', () => {
    assert.deepEqual(WORK_RATES.map(rate => rate.name), [
        'Normal Mesai Karşılama Oranı', 'Fazla Mesai Oranı', 'Eksik Mesai Oranı',
        'İzin / Rapor Oranı', 'Fazla Mesai Dahil Karşılama Oranı',
    ]);
    const rates = workRates(personal);
    assert.deepEqual(WORK_RATES.map(({ key }) => formatRate(rates[key])),
        ['98,38', '1,98', '1,62', '5,72', '100,35']);
});

test('dakikalık mesai için yuvarlanmış saatler yerine sunucunun saniyelerden hesapladığı oran kullanılır', () => {
    const exact = { normal: 100, overtime: 0.19, missing: 0, leave: 0, total: 100.19 };
    const result = workRates({ ...personal, prorated_target_hours: 9, overtime_hours: 0.02, target_rates: exact });
    assert.deepEqual(result, exact);
    assert.equal(formatRate(result.overtime), '0,19');
    assert.equal(formatRate(result.normal), '100,00');
    assert.equal(formatRate(result.leave), '0,00');
});

test('hedefi olmayan kişi için oran yoktur, sıfır girişli ölçülebilir gün korunur', () => {
    assert.equal(workRates({ ...personal, target_rates: null }), null);
    assert.equal(workRates({ ...personal, has_target: false }), null);
    assert.equal(workRates({ ...personal, prorated_target_hours: 0 }), null);
    assert.equal(workRates({}), null);
    assert.equal(formatRate(null), '—');
    assert.equal(formatRate(undefined), '—');
    const rates = workRates({ ...personal, contribution_hours: 0, total_worked_hours: 0, overtime_hours: 0 });
    assert.equal(formatRate(rates.normal), '0,00');
    assert.equal(formatRate(rates.total), '0,00');
});

test('eski ekip yanıtında dış görev ve izin bir kez sayılır, toplam %100 üstüne çıkabilir', () => {
    const row = { target_hours: 8, normal_hours: 5, duty_hours: 2, leave_credit_hours: 2,
        ot_hours: 1, missing_hours: 0, worked_hours: 10 };
    assert.deepEqual(workRates(row), { normal: 100, overtime: 12.5, missing: 0, leave: 25, total: 125 });
});

test('ekip ortalamasına yalnız ölçülebilir oranlar girer', () => {
    const a = { target_rates: { normal: 100, overtime: 1.76, missing: 0, leave: 0, total: 101.76 } };
    const b = { target_rates: { normal: 90, overtime: 0, missing: 10, leave: 5, total: 90 } };
    assert.deepEqual(averageRates([a, b, {target_rates: null}]),
        { normal: 95, overtime: 0.88, missing: 5, leave: 2.5, total: 95.88 });
    assert.equal(averageRates([{target_rates: null}]), null);
});

test('hızlı filtreler kartta görünen küsuratlı oranlara göre çalışır', () => {
    const row = {
        normal_completion_pct: 80, ot_to_target_pct: 25, missing_to_target_pct: 15,
        target_rates: { normal: 79.85, overtime: 24.96, missing: 14.76, leave: 0, total: 104.81 },
    };
    assert.deepEqual(applyPresets([row], ['high_ot', 'high_missing']), []);
    assert.deepEqual(applyPresets([row, { target_rates: null }], ['underfilling']), [row]);
});
