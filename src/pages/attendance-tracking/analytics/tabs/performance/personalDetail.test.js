import assert from 'node:assert/strict';
import test from 'node:test';
import { dayCredits, mealCard, forEmployee, targetRatio, leaveBalance } from './personalDetail.js';

test('yemek oranı yalnız onaylı fazla mesai günlerinden hesaplanır', () => {
    const card = mealCard({ meal_days_on_ot: 3, approved_ot_days: 4, meal_orders: 8, meal_working_days: 20 });
    assert.equal(card.value, 75);
    assert.equal(card.suffix, '%');
    assert.equal(mealCard({ meal_days_on_ot: 0, approved_ot_days: 0 }).value, '—');
    assert.equal(mealCard({ meal_days_on_ot: 0, approved_ot_days: 3 }).value, 0);
    assert.equal(mealCard({ meal_orders: 2, meal_working_days: 18 }).value, '2/18');
});

test('hedef olmadığında oran ölçülemez, ölçülmüş sıfır korunur', () => {
    assert.equal(targetRatio({ has_target: false, prorated_target_hours: 12 }, 75), '—');
    assert.equal(targetRatio({ has_target: true, prorated_target_hours: 0 }, 0), '—');
    assert.equal(targetRatio({ has_target: true, prorated_target_hours: 40 }, 0), 0);
    assert.equal(targetRatio({ has_target: true, prorated_target_hours: 40 }, 125), 125);
});

test('yıllık izin avansı eksi gösterilir ve hesaplanmış bakiye önceliklidir', () => {
    assert.equal(leaveBalance({ leave_remaining: -2, leave_total: 20, leave_used: 18 }), -2);
    assert.equal(leaveBalance({ leave_total: 12, leave_used: 13 }), -1);
});

test('yanıttaki kişi eşleşmezse bir başkasının verisi gösterilmez', () => {
    const result = { kpi: { employee: { id: 42, name: 'Test' } } };
    assert.equal(forEmployee(result, 7), null);
    assert.equal(forEmployee(result, '42'), result);
});

test('hedefe katkıda izin, rapor, dış görev ve ziyaret birer defa sayılır, fazla mesai ayrı kalır', () => {
    const day = dayCredits({
        worked: 7.5, normal: 4, duty: 1.5, report: 1, hospital_visit_hours: 0.5,
        hospital_visit_seconds: 3600, leave: 2, ot: 1,
    });
    assert.equal(day.covered, 9);
    assert.equal(day.visit, 0.5);
    assert.equal(day.total, 10);
});

test('kısa izin yuvarlamada kaybolmaz, yalnız ziyaret varsa saniyeler saate çevrilir', () => {
    assert.equal(dayCredits({ leave: 0.02 }).covered, 0.02);
    assert.equal(dayCredits({ hospital_visit_seconds: 1800 }).covered, 0.5);
    assert.equal(dayCredits({ worked: 6, duty: 1, report: 1, ot: 1 }).normal, 3);
});
