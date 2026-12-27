import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSsrTestServer } from '../../../test-utils/createSsrTestServer.js';

test('Atölye gelen talepleri', async t => {
    const vite = await createSsrTestServer();
    t.after(() => vite.close());
    const { IncomingRequests, Applications } = await vite.ssrLoadModule('/src/pages/admin/program-projects/ProjectDetail.jsx');
    const { boardDrawer, pendingRequestCount } = await vite.ssrLoadModule('/src/pages/admin/program-projects/board.js');
    const proposal = { id: 3, title: 'Yeni araç', status: 'NEW', description: 'Öneri metni', authors: [9], kind: 'NEW' };
    const entry = { id: 3, project: 1, kind: 'JOIN', status: 'PENDING', applicant: 9,
        message: 'Başvuru metni', created_at: '2026-12-27T08:00:00Z' };
    const data = {
        admin: true, can_edit_requests: true, me: 1, people: [{ id: 9, name: 'Derya Test' }],
        projects: [{ id: 1, title: 'Ölçü kontrolü' }],
        proposals: [proposal, { ...proposal, id: 4, status: 'ACCEPTED', title: 'Onaylı öneri' }],
        applications: [entry, { ...entry, id: 4, status: 'DECLINED', message: 'Kapanan başvuru' }],
    };
    const render = (options, Component = IncomingRequests) => renderToStaticMarkup(createElement(Component,
        { data: {...data, ...options} }));

    await t.test('Başvuru ve öneriyi birlikte gösterir, kapalı talepler ekrana gelmez', () => {
        assert.equal(boardDrawer('inbox', data), 'inbox');
        assert.equal(boardDrawer('applications', data), 'inbox');
        assert.equal(pendingRequestCount(data), 2);
        assert.equal(pendingRequestCount({...data, admin:false}), 0);
        assert.equal(pendingRequestCount({...data, admin:false, me:9}), 1);
        assert.equal(pendingRequestCount({...data, proposals:[{...proposal, status:'REVIEW'}]}), 2);
        const html = render();
        assert.match(html, /Başvuru metni/);
        assert.match(html, /Yeni araç/);
        assert.match(html, /Tüm durumlar/);
        assert.doesNotMatch(html, /Onaylı öneri|Kapanan başvuru/);
        assert.equal(html.match(/>Düzenle</g)?.length, 2);
        assert.match(render({applications:[], proposals:[]}), /Bekleyen talep yok/);
    });

    await t.test('Talep özeti proje, sahip, İstanbul saati ve uzun mesajı açma seçeneği içerir', () => {
        const applications = [{ ...entry, message: 'Uzun talep metni '.repeat(30) + 'Son satır' }];
        for (const view of [render({ applications }), render({ admin: false, me: 9, applications }, Applications)]) {
            assert.match(view, /Ölçü kontrolü/);
            assert.match(view, /Derya Test/);
            assert.match(view, /27\.12\.2026 · 11:00/);
            assert.match(view, /Yanıt bekliyor/);
            assert.match(view, /aria-expanded="false"[^>]*>Devamını oku/);
            assert.doesNotMatch(view, /Son satır/);
        }
        assert.doesNotMatch(render(), /Devamını oku/);
    });

    await t.test('Yetkisiz erişim doğrudan bağlantıda ve içerikte kapalıdır', () => {
        for (const user of [
            {admin:false, is_admin:true, roles:['PROJECT_MANAGER']},
            {admin:false, roles:['Koordinatör']}, {can_edit_requests:false}, {can_edit_requests:undefined},
        ]) {
            assert.equal(boardDrawer('inbox', {...data, ...user}), null);
            assert.equal(render(user), '');
        }
        assert.equal(boardDrawer('inbox', null), null);
        assert.equal(boardDrawer('applications', {admin:false}), 'applications');
        assert.equal(boardDrawer('teams', {admin:false}), 'teams');
        assert.equal(boardDrawer('constructor', data), null);
    });

    await t.test('Başvurularım eski işlevini korur, düzenleme sadece ayrı bölümde görünür', () => {
        const own = render({admin:false, me:9}, Applications);
        assert.match(own, /Başvuru metni/);
        assert.doesNotMatch(own, /Düzenle|Değerlendir|Yeni araç/);
        assert.doesNotMatch(render({}, Applications), /Düzenle/);
        assert.match(render({}, Applications), /Değerlendir/);
    });

    await t.test('Ekler yönetici ve başvuranın listesinde görünür, diğer çalışanlara açılmaz', () => {
        const applications = [{...entry, attachments:[{id:5, filename:'çizim.png'}, {id:6, filename:'not.pdf'}]}];
        for (const html of [render({applications}), render({applications, admin:false, me:9}, Applications)]) {
            assert.match(html, /Başvuru ekleri/);
            assert.match(html, /çizim\.png/);
            assert.match(html, /not\.pdf/);
        }
        assert.doesNotMatch(render({applications, admin:false, me:10}, Applications), /Başvuru ekleri|çizim\.png|not\.pdf/);
    });
});
