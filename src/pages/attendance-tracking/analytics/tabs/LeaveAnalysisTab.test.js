import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSsrTestServer } from '../../../../test-utils/createSsrTestServer.js';

test('Ocak mali ayında Aralık itibarıyla takvim yılı kullanımı, dönem kullanımı ve bakiye ayrı görünür', async () => {
    const vite = await createSsrTestServer();
    try {
        const { LeaveResults } = await vite.ssrLoadModule('/src/pages/attendance-tracking/analytics/tabs/LeaveAnalysisTab.jsx');
        const employee = {
            employee_id: 1, name: 'Deniz Örnek',
            annual: { used: 1, used_this_year: 8, remaining: 6.5, planned: 0 },
            excuse: { used: 0.5, used_this_year: 3.25, remaining: 14.75 },
        };
        const render = person => {
            const data = { as_of: '2026-12-25', start_date: '2026-12-25', end_date: '2027-01-25',
                employees: [person], summary: {
                    annual_used: 1, annual_planned: 0, annual_remaining: 6.5,
                    excuse_used: 0.5, excuse_remaining: 14.75,
                    ...(person.annual.used_this_year != null && { annual_used_this_year: 10, excuse_used_this_year: 5.5 }),
                } };
            const html = renderToStaticMarkup(React.createElement(LeaveResults, {
                result: { data }, queryParams: { fiscal_year: 2027, fiscal_month: 1 },
            }));
            return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
        };
        const text = render(employee);
        for (const value of ['2026', 'Deniz Örnek', '8 gün', '6,5 gün', '3,25 saat', '14,75 saat', '1 gün', '0,5 saat', '10 gün', '5,5 saat']) {
            assert.ok(text.includes(value), value);
        }
        const legacy = render({ ...employee, annual: { used: 2, remaining: 3, planned: 0 }, excuse: { used: 2.75, remaining: 15.25 } });
        assert.match(legacy, /2 gün/);
        assert.match(legacy, /2,75 saat/);
        assert.doesNotMatch(legacy, /NaN/);
    } finally {
        await vite.close();
    }
});
