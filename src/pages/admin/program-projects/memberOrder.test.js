import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSsrTestServer } from '../../../test-utils/createSsrTestServer.js';

const members = [1, 2, 3, 4, 5, 6, 7];
const order = [6, 5, 7, 3, 4, 2, 1];
const team = { id: 9, name: 'Tasarım', members, roles: { 1: 'Yazılım' }, lead: 2 };
const project = { id: 7, title: 'Kontrol', status: 'ACTIVE', team: 9, member_order: order, last_member_count: 2 };
const data = {
    admin: true, company: true, me: 5, teams: [team], projects: [project], progress: {},
    proposals: [], applications: [], messages: [], tasks: [], releases: [],
    people: members.map(id => ({ id, name: 'Deneme ' + id })),
};
const names = html => [...html.matchAll(/Deneme (\d)/g)].map(hit => Number(hit[1]));

test('Projeye özel üye sırası', async t => {
    const vite = await createSsrTestServer();
    t.after(() => vite.close());
    const { default: Whiteboard } = await vite.ssrLoadModule('/src/pages/admin/program-projects/Whiteboard.jsx');
    const { ProjectDetail } = await vite.ssrLoadModule('/src/pages/admin/program-projects/ProjectDetail.jsx');
    const detail = (item, board = data) => renderToStaticMarkup(createElement(ProjectDetail, { item, data: board }));

    await t.test('Kart ve listede yedinci çalışan da görünür, ortak ekipli projelerin sırası karışmaz', () => {
        const second = { ...project, id: 8, member_order: [4, 5, 3, 7, 6, 1, 2] };
        for (const list of [false, true]) {
            const html = renderToStaticMarkup(createElement(Whiteboard, {
                data: { ...data, projects: [project, second] }, filters: { list },
            }));
            assert.deepEqual(names(html), [...order, ...second.member_order]);
            assert.doesNotMatch(html, /kişi daha/);
        }
    });

    await t.test('Detayda proje sırası ve mevcut roller korunur, düzenleme yalnız Atölye yöneticisindedir', () => {
        const html = detail(project);
        assert.deepEqual(names(html), order);
        assert.match(html, /Sırayı düzenle/);
        assert.match(html, /Deneme 2.*?Ekip lideri.*?Deneme 1.*?Yazılım/s);
        const viewer = detail(project, {...data, admin: false, is_admin: true});
        assert.deepEqual(names(viewer), order);
        assert.doesNotMatch(viewer, /Sırayı düzenle/);
        assert.deepEqual(team.members, [1, 2, 3, 4, 5, 6, 7]);
    });

    await t.test('Sırası değişemeyen ekipte ve eski API ile düzenleme açılmaz', () => {
        const old = { id: 7, title: 'Kontrol', status: 'ACTIVE', team: 9 };
        assert.doesNotMatch(detail(old), /Sırayı düzenle/);
        assert.deepEqual(names(detail(old)), members);
        for (const [ids, count] of [[[], 0], [[1], 0], [[3, 1], 1]]) {
            assert.doesNotMatch(detail({...project, member_order: ids, last_member_count: count},
                {...data, teams:[{...team, members:ids}]}), /Sırayı düzenle/);
        }
        assert.match(detail({...project, member_order:[1, 2]}, {...data, teams:[{...team, members:[1, 2]}]}),
            /Sırayı düzenle/);
    });
});
