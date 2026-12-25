import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matching, progressFor, initials } from './board.js';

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
    assert.deepEqual(matching(data, 'projects', 'ışık', 'DONE'), []);
    assert.equal(initials('ipek ışık'), 'İI');
});
test('İlerleme oranı görev sayısından hesaplanır, boş projeye tahmin atanmaz', () => {
    assert.equal(progressFor(data.projects[0], {}).percent, null);
    assert.equal(progressFor(data.projects[0], {2:{total:3,done:2}}).percent, 67);
});
