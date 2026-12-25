import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSsrTestServer } from '../../test-utils/createSsrTestServer.js';

test('ekip, çalışan ve detay görünümünde takvim yılı kullanımı ve güncel bakiyeler birbirini tutar', async () => {
    const vite = await createSsrTestServer();
    try {
        const { default: Summary } = await vite.ssrLoadModule('/src/components/leave/EmployeeLeaveSummary.jsx');
        const entry = {
            as_of: '2026-12-25',
            annual: { used: 1, used_this_year: 4.5, remaining: -1.5 },
            excuse: { used: 1.75, used_this_year: 6.25, remaining: 11.75 },
        };
        const render = (variant, person) => renderToStaticMarkup(React.createElement(Summary, { variant, entry: person }))
            .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
        for (const variant of ['team', 'dialog', 'panel']) {
            const text = render(variant, entry);
            for (const value of ['2026', 'Yıllık', 'Mazeret', '4,5 gün', '-1,5 gün', '6,25 saat', '11,75 saat']) {
                assert.ok(text.includes(value), variant + ' ' + value);
            }
            assert.doesNotMatch(text, /\b1 gün|\b1,75 saat/);
        }
        const { LeaveDetail } = await vite.ssrLoadModule('/src/components/leave/EmployeeLeaveButton.jsx');
        const detail = renderToStaticMarkup(React.createElement(LeaveDetail, {
            data: { as_of: entry.as_of, start_date: '2026-12-25', end_date: '2027-01-25', employees: [entry] },
        })).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
        assert.match(detail, /4,5 gün.*6,25 saat.*Seçili dönem.*1 gün.*1,75 saat/);
        const legacy = render('team', { annual: { used: 2, remaining: 0 }, excuse: { used: 3, remaining: 4 } });
        assert.match(legacy, /0 gün/);
        assert.match(legacy, /4 saat/);
        assert.doesNotMatch(legacy, /2 gün|3 saat|NaN/);
    } finally {
        await vite.close();
    }
});

test('ekip satırı ve mesai detayında iki yenileme tarihi, bakiyelerle birlikte açıkça görünür', async () => {
    const vite = await createSsrTestServer();
    try {
        const { default: Button } = await vite.ssrLoadModule('/src/components/leave/EmployeeLeaveButton.jsx');
        const entry = {
            employee_id: 27, name: 'Deniz Örnek', as_of: '2026-12-25',
            annual: { used_this_year: 4, remaining: 10, next_accrual_date: '2027-03-16' },
            excuse: { used_this_year: 1.75, remaining: 16.25 },
        };
        const visible = el => renderToStaticMarkup(el).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
        const team = person => visible(React.createElement(Button, {
            entry: person, variant: 'team', params: { fiscal_year: 2027, fiscal_month: 1 },
        }));
        const check = text => {
            assert.match(text, /Yenileme/);
            assert.match(text, /Yıllık.*4 gün.*10 gün.*16\.03\.2027/);
            assert.match(text, /Mazeret.*1,75 saat.*16,25 saat.*01\.01\.2027/);
        };
        check(team(entry));
        assert.match(team({ ...entry, as_of: '2027-01-01' }), /01\.01\.2028/);
        assert.match(team({ ...entry, annual: { remaining: 0 } }), /Belirtilmedi/);
        assert.match(team({ ...entry, annual: { ...entry.annual, overdue_accrual_date: '2026-03-16' } }),
            /16\.03\.2026/);
        const { MemberLeaveSummary } = await vite.ssrLoadModule('/src/components/leave/TeamMemberLeave.jsx');
        const member = person => visible(React.createElement(MemberLeaveSummary, { entry: person }));
        check(member(entry));
        assert.match(member(entry), /Deniz Örnek/);
        assert.equal(member(null), '');
    } finally {
        await vite.close();
    }
});

test('onaylı geçmiş sadece açık yönetici izniyle görünür, özel izinler ve eski yıllar kaybolmaz', async () => {
    const vite = await createSsrTestServer();
    try {
        const { LeaveDetail } = await vite.ssrLoadModule('/src/components/leave/EmployeeLeaveButton.jsx');
        const approved_history = [
            { source: 'request', id: 1, start_date: '2026-12-25', end_date: '2026-12-25',
                start_time: '09:00', end_time: '10:45', approved_on: '2026-12-24',
                type: 'EXCUSE_LEAVE', type_name: 'Mazeret İzni', state: 'used', hours: 1.75 },
            { source: 'special', id: 1, start_date: '2011-02-18', end_date: '2011-02-20',
                type: 'MARRIAGE', type_name: 'Evlilik İzni', state: 'used', days: 3 },
        ];
        const render = can_view_history => renderToStaticMarkup(React.createElement(LeaveDetail, {
            data: { as_of: '2026-12-25', start_date: '2026-12-25', end_date: '2027-01-25',
                employees: [{ can_view_history, approved_history, history: approved_history, annual: {}, excuse: {} }] },
        })).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
        for (const denied of [false, undefined]) {
            assert.doesNotMatch(render(denied), /Onaylı izin|2011|Evlilik|09:00/);
        }
        const text = render(true);
        for (const part of ['Onaylı izin geçmişi', '2011', 'Evlilik İzni', '3 gün', '1,75 saat', '09:00', '10:45', '24.12.2026']) {
            assert.ok(text.includes(part), part);
        }
    } finally {
        await vite.close();
    }
});
