import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSsrTestServer } from '../../../test-utils/createSsrTestServer.js';
import { shareLabels } from './shares.js';

test('Paylaşım önerileri türlerini korur, yönetici onayıyla taslak açar', async t => {
    const vite = await createSsrTestServer();
    t.after(() => vite.close());
    const { ProposalDetail } = await vite.ssrLoadModule('/src/pages/admin/program-projects/Proposal.jsx');
    const render = (changes, admin = true) => renderToStaticMarkup(createElement(ProposalDetail, {
        item: { id: 8, title: 'Denetim', kind: 'NEW', status: 'REVIEW', description: 'Ortak açıklama',
            solution: 'Özel çözüm', ...changes },
        data: { admin, me: 1, company: true, projects: [{ id: 2, title: 'Mevcut paylaşım' }],
            teams: [], people: [], messages: [], applications: [], proposals: [{ id: 8, ...changes }] },
    }));
    for (const [share_kind, label] of Object.entries(shareLabels)) {
        const review = render({ share_kind });
        assert.ok(review.includes(label));
        assert.match(review, /Onayla ve taslak oluştur/);
        assert.match(review, /Özel çözüm/);
        const outside = render({ share_kind, published: true, status: 'ACCEPTED' }, false);
        assert.ok(outside.includes(label));
        assert.match(outside, /Ortak açıklama/);
        assert.doesNotMatch(outside, /Özel çözüm|Yönetici incelemesi|Onayla ve taslak oluştur/);
    }
    assert.match(render({}), /Onayla ve proje oluştur/);
    const linked = render({ kind: 'IMPROVE', project: 2 });
    assert.match(linked, /Mevcut paylaşım/);
    assert.match(linked, /Öneriyi onayla/);
    assert.doesNotMatch(linked, /Onayla ve taslak oluştur/);
});
