import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSsrTestServer } from '../../test-utils/createSsrTestServer.js';

test('muhasebe yalnız seçili kişinin güncel izin özetini ve iki yenileme tarihini gösterir', async () => {
    const vite = await createSsrTestServer();
    try {
        const { default: Summary } = await vite.ssrLoadModule('/src/pages/accounting/AccountingLeaveSummary.jsx');
        const entry = {
            employee_id: 24,
            as_of: '2026-12-25',
            annual: { used_this_year: 5.5, remaining: -1, next_accrual_date: '2027-04-08' },
            excuse: { used_this_year: 2.75, remaining: 15.25 },
            history: [{ reason: 'Özel açıklama' }],
        };
        const render = (employeeId, summary) =>
            renderToStaticMarkup(React.createElement(Summary, { employeeId, summary }));
        const html = render('24', entry);
        const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
        assert.match(text, /2026 Kullanılan Kalan Yenileme/);
        assert.match(text, /Yıllık 5,5 gün -1 gün 08\.04\.2027/);
        assert.match(text, /Mazeret 2,75 saat 15,25 saat 01\.01\.2027/);
        assert.match(text, /25\.12\.2026 itibarıyla/);
        assert.doesNotMatch(html, /<button|<a\b|Özel açıklama|İzin Detayı/i);
        assert.equal(render(null, entry), '');
        assert.equal(render(25, entry), '');
        assert.equal(render(24, undefined), '');
        assert.equal(render(24, { ...entry, employee_id: null }), '');
        assert.match(render(24, { ...entry, as_of: '2027-01-01' }), /01\.01\.2028/);
    } finally {
        await vite.close();
    }
});
