import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSsrTestServer } from '../../../test-utils/createSsrTestServer.js';

test('Admin panosunda proje formu şirket paylaşımını göstermez ve teknik onayı korur', async () => {
    const vite = await createSsrTestServer();
    try {
        const { default: Editor } = await vite.ssrLoadModule('/src/pages/admin/program-projects/Editor.jsx');
        const data = { admin: true, company: false, projects: [], teams: [], programs: [], people: [] };
        const render = item => renderToStaticMarkup(createElement(Editor, { kind: 'projects', item, data }));
        const draft = render(null);
        const planned = render({ id: 1, published: true, status: 'PLANNED' });
        for (const html of [draft, planned]) {
            assert.match(html, /Yalnızca sistem yöneticileri görebilir/);
            assert.doesNotMatch(html, /name="published"|value="DONE"/);
            assert.deepEqual([...html.matchAll(/name="status"[^>]*value="([A-Z]+)"/g)].map(m => m[1]),
                ['PLANNED', 'ACTIVE', 'TESTING', 'PAUSED']);
        }
        assert.match(render({ id: 2, status: 'DONE' }), /value="DONE"/);
        const employee = renderToStaticMarkup(createElement(Editor, {
            kind: 'projects', data: {...data, admin:false, company:true},
        }));
        assert.deepEqual([...employee.matchAll(/ name="([^"]+)"/g)].map(m => m[1]), ['title','purpose']);
        assert.doesNotMatch(employee, /Yalnızca sistem yöneticileri|Şirket panosunda yayımla/);
    } finally {
        await vite.close();
    }
});
