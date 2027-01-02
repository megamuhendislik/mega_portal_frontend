import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSsrTestServer } from '../../../test-utils/createSsrTestServer.js';
import { matching, pendingRequestCount } from './board.js';
import { inCollection, ideaInCollection, checkShareFile, sharePayload } from './shares.js';

const projects = [
    {id:1, title:'Eski araç', purpose:'Pafta üretir', status:'DONE'},
    {id:2, title:'Yerleşim', status:'ACTIVE'},
    {id:3, title:'Denetim', status:'PLANNED', team:7, published:true, member_order:[9,6],
        share:{kind:'CLAUDE_SKILL', has_file:true, filename:'SKILL.md', author:9, source_project:1}},
    {id:4, title:'El kitabı', status:'PLANNED', share:{kind:'MARKDOWN', author:6, filename:'rehber.md', review_pending:true}},
    {id:5, title:'Metraj', status:'PLANNED', share:{kind:'SHOWCASE', author:6, review_pending:false}},
];
const data = {
    me:2, admin:false, company:true, people:[{id:9,name:'İpek Kaya'},{id:6,name:'Can Ak'}],
    teams:[{id:7,name:'Denetim ekibi',members:[6,9]}], projects, messages:[], progress:{}, applications:[],
    releases:[], tasks:[], proposals:[
        {id:8,title:'Kesit kontrolü',kind:'IMPROVE',project:3,status:'REVIEW',supports:0},
        {id:9,title:'Yeni rehber',kind:'NEW',share_kind:'MARKDOWN',status:'NEW',supports:0},
    ],
};

test('Yapılmış işler tamamlanmış projeleri kopyalamadan gösterir, konu filtresi bağlı fikirleri de bulur', () => {
    const ids = k => projects.filter(p => inCollection(p,k)).map(p => p.id);
    assert.deepEqual(ids('ALL'),[1,2,3,4,5]);
    assert.deepEqual(ids('PROJECT'),[1,2]);
    assert.deepEqual(ids('SHOWCASE'),[1,5]);
    assert.deepEqual(ids('MARKDOWN'),[4]);
    assert.deepEqual(ids('CLAUDE_SKILL'),[3]);
    assert.ok(ideaInCollection(data.proposals[0],projects,'CLAUDE_SKILL'));
    assert.ok(!ideaInCollection(data.proposals[0],projects,'MARKDOWN'));
    assert.ok(ideaInCollection(data.proposals[1],projects,'MARKDOWN'));
    for (const term of ['SKILL.md','Denetim ekibi','Claude']) {
        assert.deepEqual(matching(data,'projects',term).map(p => p.id),[3]);
    }
    assert.deepEqual(matching(data,'projects','Eski araç').map(p => p.id),[1,3]);
});

test('Dosya seçiminde tür, boş içerik ve boyut denetlenir, dosyasız paylaşım JSON kalır', () => {
    assert.match(checkShareFile('MARKDOWN',{name:'metin.pdf',size:20}),/\.md/);
    assert.match(checkShareFile('MARKDOWN',{name:'bos.md',size:0}),/İçeriği/);
    assert.match(checkShareFile('MARKDOWN',{name:'geniş.md',size:1048577}),/1 MB/);
    assert.equal(checkShareFile('MARKDOWN',{name:'liste.MD',size:1048576}),'');
    assert.match(checkShareFile('CLAUDE_SKILL',{name:'not.md',size:2}),/SKILL.md/);
    const file = new File(['# Liste'],'SKILL.md');
    assert.equal(checkShareFile('CLAUDE_SKILL',file),'');
    assert.deepEqual(sharePayload({kind:'SHOWCASE'},null),{kind:'SHOWCASE'});
    const body = sharePayload({kind:'CLAUDE_SKILL'},file);
    assert.deepEqual(JSON.parse(body.get('payload')),{kind:'CLAUDE_SKILL'});
    assert.equal(body.get('file').name,'SKILL.md');
});

test('Pano ve paylaşım detayı', async t => {
    const vite = await createSsrTestServer();
    t.after(() => vite.close());
    const load = name => vite.ssrLoadModule('/src/pages/admin/program-projects/'+name+'.jsx');
    const {default:Board} = await load('Whiteboard');
    const {ProjectDetail,IncomingRequests} = await load('ProjectDetail');
    const render = (component,props) => renderToStaticMarkup(createElement(component,{data,...props}));
    await t.test('Kart ve liste paylaşımda ekip sırasını korur ve yalnız ilgili fikirleri getirir', () => {
        for (const list of [true,false]) {
            const html = render(Board,{filters:{collection:'CLAUDE_SKILL',list}});
            assert.match(html,/Çalışma paylaş/);
            assert.match(html,/Kesit kontrolü/);
            assert.doesNotMatch(html,/Yeni rehber|Metraj|El kitabı|Yeni proje/);
            assert.match(html,/Denetim ekibi.*İpek Kaya.*Can Ak/);
        }
    });
    await t.test('Okur paylaşılan dosyayı görebilir, ekip içi araçlar ve özel yönetim açılmaz', () => {
        const html = render(ProjectDetail,{item:projects[2]});
        assert.match(html,/SKILL.md/);
        assert.match(html,/Önizle/);
        assert.match(html,/Fikir öner/);
        assert.match(html,/Ekibe başvur/);
        assert.match(html,/Eski araç/);
        assert.doesNotMatch(html,/Ekip sohbeti|Paylaşımı düzenle|Son sürüm notu|İncele ve yayımla/);
        assert.match(render(ProjectDetail,{item:projects[0]}),/İlgili çalışmalar.*Denetim/);
    });
    await t.test('Gelen kutusu yalnız çalışan paylaşımını yöneticiye gösterir, özel taslakları bekleyen saymaz', () => {
        const manager={...data,admin:true,can_edit_requests:true,proposals:[]};
        assert.equal(pendingRequestCount(manager),1);
        assert.equal(pendingRequestCount(data),0);
        assert.equal(render(IncomingRequests), '');
        const html = render(IncomingRequests,{data:manager});
        assert.match(html,/El kitabı/);
        assert.doesNotMatch(html,/Metraj/);
    });
});
