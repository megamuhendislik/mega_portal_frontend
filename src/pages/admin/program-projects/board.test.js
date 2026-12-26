import { test } from 'node:test';
import assert from 'node:assert/strict';
import { departmentNames, matching, memberRoles, progressFor, initials, orderProjects, roleNames } from './board.js';

test('Atölye rol adları kısa gösterilir, proje sorumlusu otomatik olarak ekip lideri olmaz', () => {
    assert.deepEqual(roleNames('Yazılım Geliştirici · Koordinatör · Yazılım'), ['Yazılım', 'Koordinatör']);
    assert.deepEqual(roleNames('Yazılım geliştirici ·  Saha testi'), ['Yazılım', 'Saha testi']);
    const team = {lead: 4, roles: {2: 'Proje Sorumlusu', 4: 'kalite kontrol'}};
    assert.equal(memberRoles(team, 2), 'Proje Sorumlusu');
    assert.equal(memberRoles(team, 4), 'Ekip lideri · Kalite Kontrol');
    assert.equal(memberRoles(team, 6), '');
});

const data = {
    projects: [{ id: 2, team: 4, title: 'İş takibi', status: 'ACTIVE' }, {id: 3, status: 'DONE'}],
    teams: [{id: 4, name: 'Üretim', members: [8], roles: {8: 'Süreç uzmanı'}}],
    people: [{id: 8, name: 'Ece Işık'}],
    proposals: [{id: 1, project: 2, title: 'Yeni liste', authors: [8]}],
};
test('Türkçe aramada kişiler, ekipler, roller ve proje bağlantıları', () => {
    for (const query of ['İŞ', 'ışık', 'ÜRETİM', 'uzmanı']) {
        assert.equal(matching(data, 'projects', query)[0].id, 2);
    }
    assert.equal(matching(data, 'teams', 'iş takibi')[0].id, 4);
    assert.equal(matching(data, 'proposals', 'ece')[0].id, 1);
    assert.equal(matching(data, 'proposals', 'üretim')[0].id, 1);
    assert.deepEqual(matching(data, 'projects', 'ışık', 'DONE'), []);
    assert.equal(initials('ipek ışık'), 'İI');
});
test('İlerleme oranı görev sayısından hesaplanır, boş projeye tahmin atanmaz', () => {
    assert.equal(progressFor(data.projects[0], {}).percent, null);
    assert.equal(progressFor(data.projects[0], {2:{total:3,done:2}}).percent, 67);
});
test('Bağlı departmanlar ve ekip birlikte süzülür, öneri ilgili projenin bağlantılarını kullanır', () => {
    const board = {
        ...data,
        departments:[{id:12,name:'Sanat Yapıları'}, {id:16,name:'Ulaştırma'}],
        projects:[{...data.projects[0], departments:[12,16]}, {...data.projects[1], departments:[]}],
        proposals:[...data.proposals, {id:2, project:null}],
    };
    const ids = (kind, filters, search = '', status = '') =>
        matching(board, kind, search, status, filters).map(item => item.id);
    assert.deepEqual(ids('projects', {department:'16', team:'4'}, 'SANAT YAPILARI', 'ACTIVE'), [2]);
    assert.deepEqual(ids('projects', {department:'12', team:'4'}, '', 'DONE'), []);
    assert.deepEqual(ids('projects', {department:'16', team:'9'}), []);
    assert.deepEqual(ids('projects', {department:'none', team:'none'}), [3]);
    assert.deepEqual(ids('proposals', {department:'12', team:'4'}), [1]);
    assert.deepEqual(ids('proposals', {department:'none'}), [2]);
    assert.deepEqual(ids('proposals', {}, 'ulaştırma'), [1]);
    assert.deepEqual(departmentNames(board, {departments:[12,17]}), ['Sanat Yapıları','Pasif departman']);
    assert.deepEqual(departmentNames(data, data.projects[0]), []);
});
test('Proje sıralaması Türkçe adları karşılaştırır ve eksik tarih veya ilerlemeyi sona alır', () => {
    const projects = [
        { id: 1, title: 'İmalat 2' },
        { id: 2, title: 'Işık', due_date: '2027-02-01' },
        { id: 3, title: 'İmalat 1', due_date: '2027-01-01' },
    ];
    const progress = { 2: { total: 1, done: 0 }, 3: { total: 5, done: 3 } };
    const ids = key => orderProjects(projects, key, progress).map(p => p.id);
    assert.deepEqual(ids('name'), [2, 3, 1]);
    assert.deepEqual(ids('due'), [3, 2, 1]);
    assert.deepEqual(ids('progress'), [3, 2, 1]);
    assert.deepEqual(ids('priority'), [1, 2, 3]);
});
