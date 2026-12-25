import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSsrTestServer } from '../../test-utils/createSsrTestServer.js';
import { analysisPeriod, dateRange, detailParams, formatAmount, loadLeaveOverview, leaveFailure } from './leaveDisplay.js';

const month = { year: 2026, month: 12, startDate: '2026-11-26', endDate: '2026-12-25' };
const filters = { department_ids: '2', exclude_employee_ids: '5,9' };
const queryParams = {
    ...filters, min_normal_completion_pct: 35, start_date: month.startDate, end_date: month.endDate,
};

test('mali yıl seçimi tek aylık detay aralığı ve mesai eşiğiyle sınırlanmaz', () => {
    assert.deepEqual(analysisPeriod({ queryParams, viewMode: 'yearly', selectedYear: 2027 }, month),
        { ...filters, fiscal_year: 2027 });
});

test('mali ayın sınırlarını sunucu çözer, elle girilen tarihler korunur', () => {
    assert.deepEqual(analysisPeriod({ queryParams, viewMode: 'monthly' }, month),
        { ...filters, fiscal_year: 2026, fiscal_month: 12 });
    const custom = { ...queryParams, end_date: '2026-12-24' };
    assert.deepEqual(analysisPeriod({ queryParams: custom, viewMode: 'monthly' }, month),
        { ...filters, start_date: '2026-11-26', end_date: '2026-12-24' });
});

test('kişi geçmişinde yıl değiştirilince ekip ve kişi korunur, mali tarih filtresi kalkar', () => {
    const params = { ...filters, fiscal_year: 2026, fiscal_month: 12 };
    assert.deepEqual(detailParams(params, 42, ''), { ...params, detail_id: 42 });
    assert.deepEqual(detailParams(params, 42, '2025'), {
        ...filters, detail_id: 42, start_date: '2025-01-01', end_date: '2025-12-31',
    });
    assert.equal(detailParams({ scope: 'directory' }, 42, '2025').scope, 'directory');
});

test('izin tutarları ve dönem tarihleri Türkçe biçimlendirilir', () => {
    assert.equal(formatAmount(-1.75), '-1,75');
    assert.equal(dateRange('2026-12-25', '2027-01-25'), '25.12.2026 – 25.01.2027');
    assert.equal(dateRange('2026-12-24', '2026-12-24'), '24.12.2026');
});

test('izin düğmesi kapsam dışındaki çalışan için görünmez, panel net bakiyeyi ve yenilemeyi verir', async () => {
    const vite = await createSsrTestServer();
    try {
        const { default: Button } = await vite.ssrLoadModule('/src/components/leave/EmployeeLeaveButton.jsx');
        const render = entry => renderToStaticMarkup(React.createElement(Button, { entry, variant: 'panel' }));
        assert.equal(render(null), '');
        const html = render({
            name: 'Ayşe Demir', as_of: '2026-12-24',
            annual: { used: 1, used_this_year: 5, remaining: -1.5, next_accrual_date: '2027-02-28' },
            excuse: { used: 3, used_this_year: 3, remaining: 4 },
        });
        assert.match(html, /Ayşe Demir izin detayları/);
        assert.match(html, /-1,5 gün/);
        assert.match(html, /28\.02\.2027/);
        assert.match(html, /Bu yıl kullanılan yıllık izin 5 gün/);
        assert.match(html, /Bu yıl kullanılan mazeret izni 3 saat/);
        assert.match(html, /Sonraki hak ediş <strong/);
        assert.match(html, /24\.12\.2026 itibarıyla/);

        const small = renderToStaticMarkup(React.createElement(Button, {
            entry: { name: 'Ayşe Demir', annual: { remaining: 5 } },
        }));
        assert.match(small, />5 gün izin<\/button>/);

    } finally {
        await vite.close();
    }
});

test('eski API yanıtı ile yetkisiz veya bulunamayan kişi yanıtları ayrılır', () => {
    const missingRoute = { response: { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } } };
    assert.deepEqual(leaveFailure(missingRoute, false), { unavailable: true });
    assert.deepEqual(leaveFailure(missingRoute, true), { error: missingRoute });
    for (const status of [401, 403, 404, 500]) {
        const error = { response: { status, headers: { 'content-type': 'application/json' } } };
        assert.deepEqual(leaveFailure(error, false), { error });
    }
});

test('eski API dönem ve takvim yılını aynı kişi ve ekip kapsamıyla birleştirir', async () => {
    const params = { fiscal_year: 2027, fiscal_month: 1, detail_id: 42, ...filters };
    const row = { employee_id: 42, annual: { used: 1, remaining: 8 }, excuse: { used: 0, remaining: 3 } };
    const month = { as_of: '2026-12-25', start_date: '2026-12-25', end_date: '2027-01-25',
        employees: [row], summary: { annual_used: 1, excuse_used: 0 } };
    const year = { ...month, start_date: '2026-01-01', end_date: '2026-12-31',
        employees: [{ ...row, annual: { used: 7 }, excuse: { used: 4.5 } }],
        summary: { annual_used: 7, excuse_used: 4.5 } };
    const calls = [];
    const load = async query => {
        calls.push(query);
        return query.fiscal_year ? month : year;
    };
    const combined = await loadLeaveOverview(params, load);
    assert.deepEqual(calls, [params, { ...filters, detail_id: 42, start_date: '2026-01-01', end_date: '2026-12-31' }]);
    assert.deepEqual(combined.employees[0].annual, { used: 1, used_this_year: 7, remaining: 8 });
    assert.deepEqual(combined.employees[0].excuse, { used: 0, used_this_year: 4.5, remaining: 3 });
    assert.equal(combined.summary.annual_used_this_year, 7);
    assert.equal(combined.summary.excuse_used_this_year, 4.5);
    assert.equal(combined.summary.annual_used, 1);
    const current = await loadLeaveOverview({}, load);
    assert.equal(current.employees[0].annual.used_this_year, 7);
    assert.equal(calls.length, 3);
    let requests = 0;
    assert.equal(await loadLeaveOverview(params, async () => { requests++; return combined; }), combined);
    assert.equal(requests, 1);
    for (const fallback of [null, { ...year, employees: [{ ...row, employee_id: 77 }] }, { ...year, as_of: '2027-01-01' }]) {
        const result = await loadLeaveOverview(params, async query => {
            if (query.fiscal_year) return month;
            if (!fallback) throw new Error('offline');
            return fallback;
        });
        assert.equal(result, month);
    }
});
