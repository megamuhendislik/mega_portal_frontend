import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createSsrTestServer } from '../test-utils/createSsrTestServer.js';

test('Sol menü günlük işlemleri önde tutar ve sadece yetkili bağlantıları gösterir', async t => {
    const vite = await createSsrTestServer();
    t.after(() => vite.close());
    const { default: MainLayout } = await vite.ssrLoadModule('/src/layouts/MainLayout.jsx');
    const { AuthContext } = await vite.ssrLoadModule('/src/context/AuthContext.js');
    const original = globalThis.window;
    globalThis.window = { innerWidth: 1280 };
    t.after(() => {
        if (original === undefined) delete globalThis.window;
        else globalThis.window = original;
    });

    function links(user, permissions = []) {
        const value = { user, hasPermission: code => permissions.includes(code) };
        const markup = renderToStaticMarkup(createElement(MemoryRouter, null,
            createElement(AuthContext.Provider, { value }, createElement(MainLayout))));
        const nav = markup.match(/<nav\b[^>]*>(.*?)<\/nav>/s)[1];
        return Array.from(nav.matchAll(/href="([^"]+)"/g), match => match[1]);
    }

    const daily = ['/', '/attendance', '/requests', '/calendar'];
    const workshop = '/admin/program-projects';
    const withWorkshop = [...daily, workshop];
    const basic = links({});
    assert.deepEqual(basic.slice(0, daily.length), daily);
    assert.ok(!basic.includes(workshop) && !basic.includes('/analytics') && !basic.includes('/employees'));
    const pilot = links({program_projects_enabled:true, program_projects_company:true});
    assert.deepEqual(pilot.slice(0, withWorkshop.length), withWorkshop);
    assert.deepEqual(pilot.filter(path => path !== workshop), basic);
    assert.deepEqual(links({has_team:true}).slice(4, 6), ['/analytics', '/employees']);
    assert.deepEqual(links({}, ['PAGE_ACCOUNTING', 'PAGE_REPORTS']).slice(4, 6), ['/reports', '/accounting']);
    assert.ok(!links({is_admin:true}).includes(workshop));
    const admin = links({is_admin:true, program_projects_enabled:true, program_projects_manager:true});
    assert.deepEqual(admin.slice(0, withWorkshop.length + 1), [...withWorkshop, '/analytics']);
    assert.equal(new Set(admin).size, admin.length);
    assert.deepEqual(admin.slice(-3), ['/admin/system-health', '/system-data-management', '/debug/attendance']);
});
