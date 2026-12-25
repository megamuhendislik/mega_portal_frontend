import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSsrTestServer } from '../test-utils/createSsrTestServer.js';

test('Beklenen, normal ve eksiği saniye hassasiyetinde toplar ve bölünmüş günde hedefi tekrarlamaz', async () => {
    const vite = await createSsrTestServer();
    try {
        const { default: Table } = await vite.ssrLoadModule('/src/components/AttendanceLogTable.jsx');
        const expected = rows => {
            const logs = rows.map((row, id) => ({ id, work_date: '2026-12-24', day_target_seconds: 32400, ...row }));
            const html = renderToStaticMarkup(React.createElement(Table, { logs }));
            return [...html.matchAll(/<tr\b[^>]*>(.*?)<\/tr>/gs)].slice(1).map(([, contents]) =>
                [...contents.matchAll(/<td\b[^>]*>(.*?)<\/td>/gs)][5][1]);
        };
        const first = { normal_seconds: 32188, normal_minutes: 536 };
        assert.deepEqual(expected([{ ...first, missing_seconds: 212, missing_minutes: 3 }]), ['9s 0dk']);
        assert.deepEqual(expected([
            first, { normal_seconds: 212, normal_minutes: 3 }, { record_type: 'overtime', total_minutes: 9 },
        ]), ['8s 56dk 28sn', '3dk 32sn', '-']);
        assert.deepEqual(expected([
            { record_type: 'leave', normal_seconds: 0, leave_credit_seconds: 5400 },
            { normal_minutes: 420, missing_minutes: 30 },
        ]), ['1s 30dk', '7s 30dk']);
    } finally {
        await vite.close();
    }
});
