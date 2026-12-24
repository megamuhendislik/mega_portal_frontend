import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSsrTestServer } from '../../test-utils/createSsrTestServer.js';
import { analysisPeriod, dateRange, detailParams, formatAmount, leaveFailure } from './leaveDisplay.js';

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
        const html = render({ name: 'Ayşe Demir', annual: { used: 5, remaining: -1.5, next_accrual_date: '2027-02-28' } });
        assert.match(html, /Ayşe Demir izin detayları/);
        assert.match(html, /-1,5 gün/);
        assert.match(html, /28\.02\.2027/);
        assert.match(html, /Bu yıl kullanılan 5 gün/);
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
