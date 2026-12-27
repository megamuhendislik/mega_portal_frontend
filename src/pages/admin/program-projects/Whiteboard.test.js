import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSsrTestServer } from '../../../test-utils/createSsrTestServer.js';

const data = {
    admin: true, company: false, teams: [], people: [{id: 9, name: 'İpek Kaya'}],
    projects: [
        { id: 1, title: 'Üretim takibi', status: 'ACTIVE', purpose: 'Detayda görünen uzun amaç', team: 3 },
        { id: 2, title: 'Teklif defteri', status: 'DONE' },
    ],
    progress: { 1: { done: 2, total: 3 } },
    proposals: [
        { id: 1, title: 'Vardiya notu', project: 1, status: 'REVIEW', kind: 'REVISION', private: true, authors: [9], supports: 3 },
        { id: 2, title: 'Teklif özeti', project: 2, status: 'ACCEPTED', kind: 'NEW', supports: 0 },
        { id: 3, title: 'Eski fikir', status: 'DECLINED', kind: 'NEW', supports: 0 },
    ],
    messages: [{ proposal: 1 }, { project: 1 }, { proposal: 1 }],
};

test('Atölye panosu', async t => {
    const vite = await createSsrTestServer();
    t.after(() => vite.close());
    const { default: Whiteboard } = await vite.ssrLoadModule('/src/pages/admin/program-projects/Whiteboard.jsx');
    const render = (filters, entries = data) => renderToStaticMarkup(createElement(Whiteboard, {data: entries, filters}));

    await t.test('Eski revizyon kartı ve liste satırı aynı geliştirme türünü gösterir', async () => {
        const { proposalKinds } = await vite.ssrLoadModule('/src/pages/admin/program-projects/board.js');
        assert.deepEqual(Object.keys(proposalKinds), ['NEW', 'IMPROVE']);
        for (const list of [false, true]) {
            const html = render({list});
            assert.match(html, />Geliştirme</);
            assert.doesNotMatch(html, /Revizyon/);
        }
    });

    await t.test('Kart ve liste aynı Atölye sürümünü gösterir, eski onay yeni program sürümünün önüne geçmez', () => {
        const project = {...data.projects[1], program_name:'Teklif', program_version:'1.10', version_override:''};
        const releases = [{project:2, technical_approval:true, version:'1.0.0'}];
        for (const list of [false, true]) {
            const card = changes => render({list}, {...data, projects:[{...project, ...changes}], releases});
            assert.match(card(), /Sürüm 1\.10/);
            assert.doesNotMatch(card(), /Sürüm 1\.0\.0/);
            assert.match(card({version_override:'1.4'}), /Sürüm 1\.4/);
            assert.match(card({program_version:null}), /Sürüm bekleniyor/);
            assert.doesNotMatch(card({program_version:null}), /Sürüm 1\.0\.0/);
            assert.match(card({program_name:'', program_version:null}), /Sürüm 1\.0\.0/);
        }
    });

    await t.test('Kart ve liste başlıklarında simgeler dekoratiftir ve sayaçlar filtreyi izler', () => {
        for (const list of [false, true]) {
            const html = render({list, openOnly: true});
            const headings = [...html.matchAll(/<h2[^>]*><svg[^>]*aria-hidden="true".*?<\/svg>([^<]+)<\/h2><span class="pp-count">(\d+)<\/span>/g)];
            assert.deepEqual(headings.map(match => match.slice(1)), [['Projeler', '1'], ['Öneriler', '1']]);
        }
    });

    await t.test('Kart, ekip adı ve üyelerin tam adlarıyla birlikte proje özetini gösterir', () => {
        const entry = {...data, people:[...data.people,{id:10,name:'Özlem Çelik'}],
            teams:[{id:3, name:'Saha kontrol ekibi', members:[9,10]}]};
        const html = render({}, entry);
        assert.match(html, /Saha kontrol ekibi/);
        assert.match(html, /Özlem Çelik/);
        assert.match(html, /2 kişi/);
        assert.match(html, /Detayda görünen uzun amaç/);
        assert.match(render({list:true}, entry), /Özlem Çelik/);
        assert.doesNotMatch(html, /pp-paper|pp-tray|pp-tabs/);
        assert.match(render({search:'uzun amaç'}), /Üretim takibi/);
    });

    await t.test('Proje ve öneri aynı kimlikle ayrı açılır, ekip ve ilerleme uydurulmaz', () => {
        const html = render();
        assert.match(html, /id="pp-board-projects-1"/);
        assert.match(html, /id="pp-board-proposals-1"/);
        assert.match(html, /2\/3 görev/);
        assert.match(html, /%67/);
        assert.match(html, /Ekip atanmadı/);
        assert.doesNotMatch(html, /Henüz görev yok|0\/0 görev/);
        assert.match(html, /İpek Kaya/);
        assert.match(html, /2 mesaj/);
        assert.match(html, /3 destek/);
        assert.equal(html.match(/Üretim takibi/g).length, 2);
        assert.doesNotMatch(html, /öneriden oluşturuldu/i);
    });
    await t.test('Filtreler kartların üstünde yer alır, yetkili kullanıcı bağlı departmanları görür', () => {
        const entry = {...data, departments:[{id:7,name:'Yazılım Grubu'}],
            projects:[{...data.projects[0],departments:[7]}, data.projects[1]]};
        const html = render({department:'7'}, entry);
        assert.match(html, /aria-expanded="false" aria-controls="pp-board-options"/);
        assert.match(html, /id="pp-board-options" hidden/);
        assert.match(html, /Filtreler<span class="pp-count">1<\/span>/);
        assert.match(html, /Yazılım Grubu \(1\)/);
        assert.match(html, /pp-card-departments/);
        assert.match(html, /1 proje, 1 öneri/);
        assert.doesNotMatch(html, /Teklif defteri/);
        for (const label of ['Departman','Sorumlu ekip','Proje durumu','Öneri durumu','Projeleri sırala']) {
            const index = html.indexOf('aria-label="' + label + '"');
            assert.ok(index > 0 && index < html.indexOf('class="pp-whiteboard"'), label);
        }
        assert.doesNotMatch(render({}, {...entry, admin:false, departments:[], projects:data.projects}),
            /aria-label="Departman"|pp-card-departments/);
    });
    await t.test('Yayımlanan kartta paylaşılan görseller mesajlar olmadan görünür, liste görselsiz kalır', () => {
        const project = {...data.projects[0], published:true, screen_ids:[71,72]};
        const company = {...data, company:true, admin:false, projects:[project], messages:[], proposals:[]};
        const html = render({}, company);
        assert.match(html, /class="pp-snapshot".*Görsel yükleniyor.*class="pp-screen-count".*<\/svg>2<\/span>/s);
        assert.doesNotMatch(html, /program-messages|görev|%67/);
        assert.doesNotMatch(render({list:true}, company), /pp-snapshot/);
        assert.doesNotMatch(render({}, {...company, projects:[{...project, published:false}]}), /pp-snapshot/);
    });
    await t.test('Eski API’de yalnızca yönetici kapak ekini görür, hazır sürüm görev sayısı uydurmaz', () => {
        const cover = {id:77, project:2, category:'COMMENT', filename:'proje-ekrani-kiris.png'};
        const entries = {...data, messages:[cover], releases:[{project:2, technical_approval:true, version:'1.0.0'}]};
        const html = render({}, entries);
        assert.match(html, /pp-snapshot/);
        assert.match(html, /Sürüm 1.0.0/);
        assert.doesNotMatch(html, /Henüz görev yok|proje-ekrani-kiris.png|program-messages/);
        assert.doesNotMatch(render({list:true}, entries), /pp-snapshot/);
        assert.doesNotMatch(render({}, {...entries, admin:false}), /pp-snapshot/);
        for (const change of [{filename:'taslak.png'}, {filename:'proje-ekrani-deneme.svg'},
            {proposal:1}, {project:9}, {category:'UPDATE'}, {id:'../1'}]) {
            assert.doesNotMatch(render({}, {...entries, messages:[{...cover,...change}]}), /pp-snapshot/);
        }
    });
    await t.test('Açık işler görünümünde hazır proje ile karara bağlanan öneriler gizlenir', () => {
        const html = render({openOnly: true});
        assert.doesNotMatch(html, /Teklif defteri|Teklif özeti|Eski fikir/);
        assert.match(html, /Vardiya notu/);
        assert.match(html, /Üretim takibi/);
        assert.match(html, /1 proje, 1 öneri/);
    });
    await t.test('Ortak arama bağlı projeyi bulur, filtrelenmiş liste veri yokmuş gibi görünmez', () => {
        const html = render({search: 'ÜRETİM'});
        assert.match(html, /Vardiya notu/);
        assert.doesNotMatch(html, /Teklif defteri/);
        const absent = render({search: 'Geçersiz'});
        assert.match(absent, /Filtreleri temizle/);
        assert.doesNotMatch(absent, /pp-invite/);
    });
    await t.test('Boş panoda iki ayrı oluşturma seçeneği bulunur', () => {
        const html = render({}, {...data, projects: [], proposals: []});
        assert.match(html, /Yeni proje<\/button>/);
        assert.match(html, /Yeni fikir ekle/);
        assert.doesNotMatch(html, /pp-notes|Panoda ara/);
    });
    await t.test('Çalışan ve yetkisiz admin fikir sunar, yeni proje açamaz ve ekip dışı görev sayısını göremez', () => {
        const company = {...data, company:true, admin:false, is_admin:true, proposals:[]};
        for (const list of [true,false]) {
            for (const projects of [[], data.projects]) {
                const html = render({list}, {...company, projects});
                assert.equal(html.match(/Yeni fikir öner/g)?.length, 1);
                assert.doesNotMatch(html, /Yeni fikir ekle|Yeni proje|İlk projeyi ekle|otomatik oluşturulur|görev|%67/);
            }
            const member = render({list}, {...company, projects:[{...data.projects[0], private:true}]});
            assert.match(member, /Yeni fikir öner/);
            assert.match(member, /2\/3 görev/);
            assert.doesNotMatch(member, /Yeni proje/);
        }
    });
    await t.test('Fikir ekleme tek yerde kalır ve boş öneri sütunu yer kaplamaz', () => {
        for (const html of [render({}), render({list:true}), render({search:'Yok'}), render({}, {...data, proposals:[]})]) {
            assert.equal(html.match(/Yeni fikir ekle/g)?.length, 1);
            assert.doesNotMatch(html, /Yeni fikir öner/);
            assert.equal(html.match(/Yeni proje<\/button>/g)?.length, 1);
            assert.ok(html.indexOf('Yeni fikir ekle') < html.indexOf('class="pp-notes"') || !html.includes('class="pp-notes"'));
        }
        assert.doesNotMatch(render({}, {...data, proposals:[]}), /data-lane="proposals"/);
    });
    await t.test('Özel erişim olmayan önerinin yazar ve mesajları görünmez', () => {
        const html = render({}, {...data, proposals:[{...data.proposals[0],private:false}]});
        assert.doesNotMatch(html, /İpek Kaya|2 mesaj/);
        assert.match(html, /Vardiya notu/);
    });
});
