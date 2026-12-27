import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSsrTestServer } from '../../../test-utils/createSsrTestServer.js';
import { hasPendingJoin } from './joinRequests.js';

const team = {id:3, name:'Deneme ekibi', members:[]};
const project = {id:4, team:3, title:'Üretim'};
const proposal = {id:6, project:4, kind:'IMPROVE', status:'REVIEW', published:true,
    title:'Öneri', description:'Ortak açıklama', solution:'Özel içerik', note:'Özel not', supports:0};
const join = {applicant:9, kind:'JOIN', status:'PENDING', proposal:6};
const data = {me:9, admin:false, is_admin:true, company:true, applications:[join],
    proposals:[proposal], projects:[project], teams:[team], people:[], messages:[]};

test('Bir projeye ve önerisine yapılan bekleyen katılım başvuruları bir kez gösterilir', () => {
    const projects = {...data, proposals:[proposal, {id:7, project:4}, {id:8,project:null}]};
    for (const request of [join, {...join, proposal:null, project:4}]) {
        const board = {...projects, applications:[request]};
        assert.equal(hasPendingJoin(board, {project:4}), true);
        assert.equal(hasPendingJoin(board, {proposal:6}), true);
        assert.equal(hasPendingJoin(board, {proposal:7}), true);
        assert.equal(hasPendingJoin(board, {proposal:8}), false);
        assert.equal(hasPendingJoin(board, {project:9}), false);
    }
    for (const changes of [{status:'DECLINED'}, {applicant:8}, {kind:'ACCESS'}]) {
        assert.equal(hasPendingJoin({...data, applications:[{...join,...changes}]}, {proposal:6}), false);
    }
    const standalone = {...data, proposals:[{id:6,project:null},{id:7,project:null}]};
    assert.equal(hasPendingJoin(standalone, {proposal:6}), true);
    assert.equal(hasPendingJoin(standalone, {proposal:7}), false);
});

test('Sistem admini ekip ve öneriden başvurabilir, özel yönetim işlemlerini göremez', async t => {
    const vite = await createSsrTestServer();
    t.after(() => vite.close());
    const { TeamDetail } = await vite.ssrLoadModule('/src/pages/admin/program-projects/Teams.jsx');
    const { ProposalDetail, Thread } = await vite.ssrLoadModule('/src/pages/admin/program-projects/Proposal.jsx');
    for (const [Component, item] of [[TeamDetail,team], [ProposalDetail,proposal]]) {
        const render = (board, row = item) => renderToStaticMarkup(createElement(Component, {data:board, item:row}));
        const outside = render({...data, applications:[]});
        assert.match(outside, /Ekibe başvur/);
        assert.doesNotMatch(outside, /Ekibi düzenle|Özel içerik|Özel not|Yönetici incelemesi|Özel görüşme/);
        const pending = render(data);
        assert.match(pending, /Başvurun onay bekliyor/);
        assert.doesNotMatch(pending, /Ekibe başvur/);
        const member = {...team, members:[data.me]};
        const internal = render({...data, teams:[member]}, item === team ? member : item);
        assert.doesNotMatch(internal, /Ekibe başvur|Başvurun onay bekliyor|Ekibi düzenle|Yönetici incelemesi/);
        assert.match(render({...data, admin:true}), /Ekibi düzenle|Yönetici incelemesi/);
    }
    const thread = admin => renderToStaticMarkup(createElement(Thread, {project:4, data:{...data, admin}}));
    assert.match(thread(true), /Ekip güncellemesi/);
    assert.doesNotMatch(thread(false), /Ekip güncellemesi|Şirket güncellemesi/);
    assert.match(thread(false), /aria-label="Mesaj türü"/);
    assert.match(thread(false), /Ekibe mesaj yaz/);
    const privateThread = renderToStaticMarkup(createElement(Thread, {proposal:4, data}));
    assert.match(privateThread, /Mesajını yaz/);
    assert.doesNotMatch(privateThread, /Ekibe mesaj yaz|Ekip güncellemesi/);
});
