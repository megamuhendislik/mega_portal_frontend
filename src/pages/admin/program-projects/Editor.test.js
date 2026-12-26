import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSsrTestServer } from '../../../test-utils/createSsrTestServer.js';

test('Ekipte çoklu seçim yedi rol sunar, mevcut ve özel rolleri değiştirmeden kaydeder', async t => {
    const vite = await createSsrTestServer();
    t.after(() => vite.close());
    const { default: Editor } = await vite.ssrLoadModule('/src/pages/admin/program-projects/Editor.jsx');
    const people = [{id: 3, name: 'Ali'}, {id: 4, name: 'Ece'}];
    const item = {id: 1, members: [3, 4], roles: {3: 'Yazılım Geliştirici · Koordinatör', 4: 'Saha testi'}};
    const html = renderToStaticMarkup(createElement(Editor, {
        kind: 'teams', item, data: { admin: true, company: false, programs: [], people },
    }));
    assert.match(html, /name="role-3" value="Yazılım Geliştirici · Koordinatör"/);
    assert.match(html, /name="role-4" value="Saha testi"/);
    assert.doesNotMatch(html, /datalist|Test kullanıcısı|İş analisti/);
    const first = html.split('aria-label="Ali">')[1].split('</details>')[0];
    assert.equal(first.match(/type="checkbox"/g).length, 7);
    assert.equal(first.match(/type="checkbox"[^>]*checked/g).length, 2);
    for (const role of ['Yazılım', 'Koordinatör', 'Proje Sorumlusu', 'Kalite Kontrol',
        'Teknik Danışman', 'Teknik Kontrol', 'Test ve Doğrulama']) assert.ok(first.includes(role));
});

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
        const description = render({ id: 2, inputs: 'Güzergâh', outputs: 'Havza & akış' });
        assert.match(description, /name="inputs"[^>]*>Güzergâh</);
        assert.match(description, /name="outputs"[^>]*>Havza &amp; akış</);
        const employee = renderToStaticMarkup(createElement(Editor, {
            kind: 'projects', data: {...data, admin:false, company:true},
        }));
        assert.deepEqual([...employee.matchAll(/ name="([^"]+)"/g)].map(m => m[1]), ['title','purpose']);
        assert.doesNotMatch(employee, /Yalnızca sistem yöneticileri|Şirket panosunda yayımla/);
    } finally {
        await vite.close();
    }
});

test('Departmanlar yalnızca yöneticinin proje formunda çoklu seçilir, eski veriler korunur', async t => {
    const vite = await createSsrTestServer();
    t.after(() => vite.close());
    const { default: Editor } = await vite.ssrLoadModule('/src/pages/admin/program-projects/Editor.jsx');
    const departments = [{ id: 11, name: 'Üretim', code: 'U1' }, { id: 12, name: 'Planlama', code: 'P1' }];
    const render = (item, options, kind = 'projects') => renderToStaticMarkup(createElement(Editor, {
        kind, item, data: { admin: true, projects: [], teams: [], programs: [], people: [], departments, ...options },
    }));
    const item = { id: 1, departments: [11, 12] };
    const html = render(item);
    assert.match(html, /İlgili departmanlar/);
    assert.match(html, /aria-label="Departman adı veya kodu ara"/);
    assert.match(html, /Üretim, Planlama/);
    assert.equal(html.match(/type="checkbox"[^>]*checked/g).length, 2);
    assert.match(html, /Seçimi temizle/);
    assert.match(render({ id: 1, departments: [11, 13] }), /1 departman artık aktif değil/);
    assert.match(render(null), /İlgili departmanlar/);
    assert.doesNotMatch(render(null), /type="checkbox"[^>]*checked|Seçimi temizle/);
    assert.doesNotMatch(render(item, { departments: undefined }), /İlgili departmanlar/);
    assert.doesNotMatch(render(item, { admin: false }), /İlgili departmanlar|Üretim/);
    assert.doesNotMatch(render(null, {}, 'teams'), /İlgili departmanlar|Üretim/);
});
