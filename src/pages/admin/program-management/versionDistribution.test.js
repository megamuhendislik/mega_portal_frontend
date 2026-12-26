import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSsrTestServer } from '../../../test-utils/createSsrTestServer.js';
import { currentVersion, deviceVersion, distribution } from './versionDistribution.js';

const first = {
    id: 11, user: 1, user_name: 'Işıl Şen', user_username: 'isil', hwid: 'a',
    device_name: 'Ofis', version_source: 'telemetry', status: 'ACTIVE',
    reported_version: '1.10', reported_at: '2026-01-01T22:30:00Z', last_version: '1.2',
};
const entries = [
    first,
    { ...first, id: 12, hwid: 'b', device_name: 'Saha', version_source: 'login', reported_version: null },
    { ...first, id: 13, user: 2, user_name: 'Ada', user_username: 'ada' },
    { ...first, id: 14, user: 3, user_name: 'Ece', user_username: 'ece', hwid: 'c', status: 'BLOCKED',
        version_source: 'unknown', reported_version: null },
];

test('Güncel sürüm otomatik gelir, ilk bildirim beklenirken sahte bir sürüm gösterilmez', () => {
    assert.equal(currentVersion({ current_version: '', telemetry_version: null }), '');
    assert.equal(currentVersion({ current_version: '1.0.0', telemetry_version: null }), '');
    assert.equal(currentVersion({ current_version: '2.3' }), '2.3');
    assert.equal(currentVersion({ telemetry_version: 'V2.3' }), '2.3');
    assert.equal(currentVersion({ current_version: '1.10', telemetry_version: '1.10' }), '1.10');
});

test('Son geçerli telemetri, giriş ve bilinmeyen kaynak ayrıdır. Eski API de çalışır', () => {
    assert.deepEqual(deviceVersion(first), { version: '1.10', source: 'telemetry', time: first.reported_at });
    assert.equal(deviceVersion(entries[1]).version, '1.2');
    assert.equal(deviceVersion(entries[3]).version, null);
    assert.equal(deviceVersion({ last_version: '1.4' }).source, 'login');
    assert.equal(deviceVersion({ last_version: '1.4', last_device_info: { app_version: '2.5' } }).version, '2.5');
});

test('Her hesap ve her donanım bir kez sayılır, ortak cihazın iki erişim kaydı da korunur', () => {
    const { accounts, deviceCount, versions } = distribution(entries);
    assert.equal(accounts.length, 3);
    assert.equal(deviceCount, 3);
    assert.deepEqual(accounts[0].devices.map(row => row.id), [11, 12]);
    assert.deepEqual(versions, [
        { version: '1.10', users: 2, devices: 1 },
        { version: '1.2', users: 1, devices: 1 },
        { version: null, users: 1, devices: 1 },
    ]);
    assert.equal(distribution(entries, { status: 'ACTIVE' }).deviceCount, 2);
    assert.equal(distribution(entries, { version: null }).accounts[0].user, 3);
    assert.equal(distribution(entries, { search: 'ışıl', version: '1.2' }).accounts[0].devices[0].id, 12);
    assert.equal(distribution(entries, { search: 'SAHA' }).accounts.length, 1);
    assert.equal(distribution(entries, { search: 'bulunmuyor' }).accounts.length, 0);
    const missingId = distribution([{ ...first, hwid: '' }]);
    assert.equal(missingId.deviceCount, 0);
    assert.equal(missingId.accounts[0].devices.length, 1);
});

test('Cihaz listesinde tek hesap başlığı, ayrı izinler ve İstanbul bildirim saati gösterilir', async t => {
    const vite = await createSsrTestServer();
    t.after(() => vite.close());
    const { default: DevicesTab } = await vite.ssrLoadModule('/src/pages/admin/program-management/DevicesTab.jsx');
    const render = accessList => renderToStaticMarkup(createElement(DevicesTab, { accessList, current: '1.10' }));
    const html = render(entries);
    assert.equal(html.match(/Işıl Şen/g)?.length, 1);
    assert.match(html, /02.01.2026 01:30/);
    assert.match(html, /Engelli/);
    assert.match(html, /İzin ver/);
    assert.match(html, /Bilinmiyor/);
    assert.match(html, /Sürüm dağılımı/);
    assert.match(render([]), /Henüz kayıtlı cihaz yok/);
});
