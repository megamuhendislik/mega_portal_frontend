import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSsrTestServer } from '../../../test-utils/createSsrTestServer.js';

test('Atölye yöneticisi her çalışan grubunun hatırlatma sıklığını bağımsız seçebilir', async t => {
    const vite = await createSsrTestServer();
    t.after(() => vite.close());
    const { ReminderFrequencies } = await vite.ssrLoadModule('/src/pages/admin/program-projects/ReminderSettings.jsx');
    const values = {engineer:'TWICE_WEEKLY', technician:'OFF', project_manager:'BIWEEKLY'};
    const render = disabled => renderToStaticMarkup(createElement(ReminderFrequencies, {values, disabled}));
    const html = render(false);
    assert.equal(html.match(/<select/g)?.length, 3);
    for (const [key, group] of [['engineer','Mühendisler'], ['technician','Teknik ressamlar'], ['project_manager','Proje müdürleri']]) {
        const row = html.split('<label').find(part => part.includes(group));
        assert.ok(row?.includes('name="' + key + '"'));
        assert.ok(row.includes('value="' + values[key] + '" selected=""'));
        for (const choice of ['OFF','TWICE_WEEKLY','WEEKLY','BIWEEKLY','MONTHLY']) {
            assert.ok(row.includes('value="' + choice + '"'));
        }
    }
    assert.equal(render(true).match(/disabled=""/g)?.length, 3);
});
