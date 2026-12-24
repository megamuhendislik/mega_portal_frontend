import test from 'node:test';
import assert from 'node:assert/strict';
import { getFiscalMonth } from './AnalyticsContext.js';
import { analysisPeriod } from '../../../components/leave/leaveDisplay.js';

const january = { year: 2027, month: 1, start_date: '2026-12-25', end_date: '2027-01-25', is_current: true };
const december = { year: 2026, month: 12, start_date: '2026-11-26', end_date: '2026-12-24' };
const periods = [january, december];

test('25 Aralık, sunucunun Ocak 2027 dönemini açar ve önceki ay 24 Aralık’ta kapanır', () => {
    const current = getFiscalMonth(0, january, periods);
    const previous = getFiscalMonth(-1, january, periods);
    assert.deepEqual(current, {
        year: 2027, month: 1, label: 'Ocak 2027', startDate: '2026-12-25', endDate: '2027-01-25',
    });
    assert.deepEqual(previous, {
        year: 2026, month: 12, label: 'Aralık 2026', startDate: '2026-11-26', endDate: '2026-12-24',
    });
    assert.equal(getFiscalMonth(1, january, periods).label, 'Şubat 2027');
});

test('özel kesimde aylık izin sorgusu kişi takvimlerini, elle değiştirilen aralık tam tarihleri kullanır', () => {
    const month = getFiscalMonth(0, january, periods);
    const queryParams = { department_ids: '2', start_date: january.start_date, end_date: january.end_date };
    const ctx = { queryParams, viewMode: 'monthly' };
    assert.deepEqual(analysisPeriod(ctx, month), { department_ids: '2', fiscal_year: 2027, fiscal_month: 1 });
    queryParams.start_date = '2026-12-27';
    assert.deepEqual(analysisPeriod(ctx, month), queryParams);
});
