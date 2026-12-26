import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSsrTestServer } from '../../../test-utils/createSsrTestServer.js';

test('Proje özeti, yorum ve özel görüşme farklı yetkilere göre gösterilir', async t => {
    const vite = await createSsrTestServer();
    t.after(() => vite.close());
    const { ProjectDetail } = await vite.ssrLoadModule('/src/pages/admin/program-projects/ProjectDetail.jsx');
    const item = { id: 9, title: 'Analiz', status: 'ACTIVE', purpose: 'Alanı belirler.', inputs: 'Özel girdi', outputs: 'Havza' };
    const sample = { project: 9, author: 'Test', created_at: '2026-12-25T12:45:00Z' };
    const data = {
        company: true, admin: false, me: 1, applications: [], tasks: [], teams: [], proposals: [], releases: [], progress: {},
        messages: [
            { ...sample, id: 1, category: 'REMARK', body: 'İlk yorum' },
            { ...sample, id: 2, category: 'REMARK', body: 'İkinci yorum' },
            { ...sample, id: 3, category: 'REMARK', project: 6, body: 'Başka proje' },
            { ...sample, id: 4, category: 'COMMENT', body: 'Özel görüşme metni' },
            { ...sample, id: 5, category: 'ARCHIVED', body: 'Eski ekran' },
        ],
    };
    const render = (project, options) => renderToStaticMarkup(createElement(ProjectDetail, {
        item: { ...item, ...project }, data: { ...data, ...options },
    }));
    await t.test('Sürüm ayarını yalnız yönetici değiştirir, teknik onaylar geçmişte kalır', () => {
        const linked = {status:'DONE', program_name:'Analiz', program_version:'1.10', version_override:''};
        const history = [{...sample, id:1, version:'1.0.0', technical_approval:true, notes:'İlk sürüm'}];
        const options = {admin:true, people:[], releases:history};
        const automatic = render(linked, options);
        assert.match(automatic, /Sürüm 1\.10/);
        assert.match(automatic, /Elle ayarla/);
        assert.doesNotMatch(automatic, /Otomatiğe dön/);
        const manual = render({...linked, version_override:'1.4'}, options);
        assert.match(manual, /Sürüm 1\.4/);
        assert.match(manual, /Otomatiğe dön/);
        assert.match(manual, /Program Yönetimi · 1\.10/);
        assert.match(manual, /Sürüm geçmişi.*1\.0\.0.*Teknik onaylı.*İlk sürüm/s);
        const pending = render({...linked, program_version:null}, options);
        assert.match(pending, /Sürüm bekleniyor/);
        assert.doesNotMatch(pending, /Sürüm 1\.0\.0/);
        const viewer = render({...linked, version_override:'1.4'});
        assert.match(viewer, /Sürüm 1\.4/);
        assert.doesNotMatch(viewer, /Elle ayarla<|Otomatiğe dön|Atölye sürümünü düzenle/);
        assert.doesNotMatch(render({}, options), /Elle ayarla|Atölye sürümünü düzenle/);
    });
    const reader = render({ can_read_remarks: false });
    assert.match(reader, /Proje özeti/);
    assert.match(reader, /class="ppd-paper ppd-overview" data-status="ACTIVE"/);
    assert.match(reader, /Proje takibi/);
    assert.doesNotMatch(reader, /Projeyi düzenle|Proje ekibini düzenle/);
    for (const text of ['Ne yapar?', 'Alanı belirler.', 'Havza', 'Yorum yaz', 'Gönder']) assert.ok(reader.includes(text));
    assert.doesNotMatch(reader, /Özel girdi|İlk yorum|Yorumlar \(|Özel görüşme metni|Eski ekran/);
    const manager = render({ can_read_remarks: true });
    assert.match(manager, /Özel girdi/);
    assert.match(manager, /İkinci yorum.*İlk yorum/s);
    assert.doesNotMatch(manager, /Özel görüşme metni|Başka proje|Eski ekran/);
    const ready = render({ status: 'DONE', team: 12, authorized: true, app_url: 'https://example.org/' }, {
        admin: true, company: false, people: [{ id: 1, name: 'Ada' }],
        teams: [{ id: 12, name: 'Test ekibi', members: [1], roles: { 1: 'Yazılım Geliştirici · Koordinatör' } }],
        progress: { 9: { total: 3, done: 3 } },
    });
    assert.match(ready, /ppd-overview" data-status="DONE"/);
    assert.match(ready, /Uygulamayı aç/);
    assert.match(ready, /Yazılım · Koordinatör/);
    assert.match(ready, /3 \/ 3 görev tamamlandı/);
    assert.match(ready, /Proje ekibini düzenle/);
    for (const html of [render({ private: true, can_read_remarks: true }), render({}, { admin: true, company: false })]) {
        assert.match(html, /Özel görüşme metni/);
        assert.match(html, /Özel girdi/);
        assert.equal(html.match(/İlk yorum/g).length, 1);
        assert.doesNotMatch(html, /Başka proje|Eski ekran/);
    }
});
