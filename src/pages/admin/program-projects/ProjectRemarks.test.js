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
        company: true, admin: false, me: 1, applications: [], tasks: [], teams: [], releases: [], progress: {}, people: [],
        messages: [
            { ...sample, id: 1, category: 'REMARK', body: 'İlk yorum' },
            { ...sample, id: 2, category: 'REMARK', body: 'İkinci yorum' },
            { ...sample, id: 3, category: 'REMARK', project: 6, body: 'Başka proje' },
            { ...sample, id: 4, category: 'COMMENT', body: 'Özel görüşme metni' },
            { ...sample, id: 5, category: 'ARCHIVED', body: 'Eski ekran' },
            { ...sample, id: 6, category: 'UPDATE', body: 'İç durum güncellemesi' },
            { ...sample, id: 7, category: 'FEEDBACK', body: 'Metrajı kontrol edelim', is_pinned: true },
            { ...sample, id: 8, category: 'THANKS', body: 'Teşekkürler', mine: true },
            { ...sample, id: 9, project:null, proposal:7, category:'COMMENT', body:'Özel öneri yazışması' },
            { ...sample, id: 10, category:'COMMENT', body:'Kart görseli açıklaması', filename:'proje-ekrani-deneme.png' },
        ],
        proposals: [{id:7, title:'Bağlı fikir', project:9, status:'ACCEPTED', private:true}],
    };
    const render = (project, options) => renderToStaticMarkup(createElement(ProjectDetail, {
        item: { ...item, ...project }, data: { ...data, ...options },
    }));
    await t.test('Gelişmeler bölümü kaldırıldığında ekip güncellemeleri yalnızca sohbette kalır', () => {
        for (const admin of [false, true]) {
            const html = render({private:true, can_read_remarks:true}, {admin});
            assert.doesNotMatch(html, /Gelişmeler|Sohbete git/);
            assert.match(html, /role="log".*Ekip güncellemesi.*İç durum güncellemesi/s);
            assert.equal(html.match(/İç durum güncellemesi/g).length, 1);
            assert.match(html, /Görevler.*Sürümler.*Öneriler/s);
        }
        const empty = render({status:'DONE'}, {admin:true, messages:[]});
        assert.doesNotMatch(empty, /Gelişmeler|Henüz güncelleme yok|Sohbete git/);
    });
    await t.test('Sürüm ayarını yalnız yönetici değiştirir, teknik onaylar geçmişte kalır', () => {
        const linked = {status:'DONE', program_name:'Analiz', program_version:'1.10', version_override:''};
        const history = [{...sample, id:1, version:'1.0.0', technical_approval:true, notes:'İlk sürüm'}];
        const options = {admin:true, people:[], releases:history};
        const automatic = render(linked, options);
        assert.match(automatic, /Sürüm 1\.10/);
        assert.match(automatic, /Elle ayarla/);
        assert.match(automatic, /Sürüm notu paylaş/);
        assert.doesNotMatch(render({...linked, program_version:'1.0.0'}, options), /Sürüm notu paylaş/);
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
    await t.test('Ekip dışı kullanıcı ve müdür için genel bilgiler, proje görselleri ve güncel paylaşım görünür', () => {
        const project = {
            published:true, private:false, screen_ids:[41,42], status:'DONE', team: 12, program_name:'Analiz', program_version:'1.4',
            authorized:true, app_url:'https://example.org/', guide_url:'https://example.org/guide',
        };
        const options = {
            people: [{ id:2, name:'Ada' }], teams:[{ id:12, name:'Test ekibi', members:[2] }],
            tasks: [{ ...sample, id:1, title:'Ekip görevi', status:'TODO', assignee:2 }],
            proposals:[{ ...sample, id:1, title:'Özel teklif' }], progress:{ 9:{ total:3, done:2 } },
            releases: [
                { ...sample, id:5, version:'1.4', technical_approval:false, notes:'Test notu' },
                { ...sample, id:4, version:'1.4.0', technical_approval:true, notes:'Eski not' },
                { ...sample, id:3, version:'1.4', technical_approval:true, notes:'Güncel not' },
                { ...sample, id:2, version:'1.4', technical_approval:true, notes:'Tekrarlı not' },
                { ...sample, id:1, project:8, version:'1.4', technical_approval:true, notes:'Diğer proje' },
            ],
        };
        for (const can_read_remarks of [true, false]) {
            const view = render({ ...project, can_read_remarks }, options);
            for (const text of ['Proje özeti', 'Ne yapar?', 'Alanı belirler.', 'Test ekibi', 'Ada',
                'Sürüm 1.4', 'Güncel not', 'Fikir öner', 'Ekibe başvur']) assert.ok(view.includes(text), text);
            assert.match(view, /Analiz görsellerini büyüt.*Görsel yükleniyor.*2 görsel/s);
            assert.doesNotMatch(view, /Projeyi düzenle|Proje ekibini düzenle|Görüşmeler|Proje takibi|Yorum yap|Yorum yaz|Görevler|görev tamamlandı/);
            assert.doesNotMatch(view, /Girdiler|Özel girdi|Çıktılar|Havza|İlk yorum|Ekip görevi|Özel görüşme metni|Eski ekran|İç durum güncellemesi/);
            assert.doesNotMatch(view, /Ekip sohbeti|Sabitlenen mesaj|Metrajı kontrol edelim|Teşekkürler|Özel öneri yazışması/);
            assert.doesNotMatch(view, /Sürüm geçmişi|Test notu|Eski not|Diğer proje|Tekrarlı not|Özel teklif|example\.org|Sürüm notu paylaş/);
        }
        for (const changes of [{published:false}, {screen_ids:[]}, {screen_ids:undefined}]) {
            assert.doesNotMatch(render({...project, ...changes}, options), /ppd-photo|görsellerini büyüt/);
        }
        const changed = render({ ...project, version_override:'1.5' }, options);
        assert.match(changed, /Bu sürüm için henüz paylaşım yok/);
        assert.doesNotMatch(changed, /Güncel not|Eski not|Test notu/);
    });
    await t.test('Katılım durumunda sadece kendi başvurusu dikkate alınır', () => {
        const attempt = { ...sample, id:5, kind:'JOIN', status:'PENDING', applicant:2, message:'Başkasının mesajı' };
        const project = { private:false, published:true, can_read_remarks:true };
        const initial = render(project, { applications:[attempt] });
        assert.match(initial, /pp-main pp-join" type="button" aria-haspopup="dialog"[^>]*>.*?Ekibe başvur/s);
        assert.doesNotMatch(initial, /Not ekle|Başvuruyu gönder/);
        assert.doesNotMatch(initial, /<textarea/);
        assert.ok(initial.indexOf('Ekibe başvur') < initial.indexOf('Proje özeti'));
        assert.equal(initial.match(/Ekibe başvur/g).length, 1);
        const view = render(project, { applications:[attempt, { ...attempt, id:6, applicant:1, message:'Katılım isteğim' }] });
        assert.match(view, /Başvurun onay bekliyor/);
        assert.doesNotMatch(view, /Başkasının mesajı|Ekibe başvur|Değerlendir/);
    });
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
        assert.match(html, /Havza/);
        assert.match(html, /Yorum yaz/);
        assert.match(html, /Ekip sohbeti.*Sabitlenen mesaj.*Metrajı kontrol edelim.*role="log".*İlk yorum.*İkinci yorum.*Özel görüşme metni.*Teşekkürler.*Ekibe mesaj yaz/s);
        assert.equal(html.match(/role="log"/g).length, 1);
        assert.equal(html.match(/<textarea/g).length, 1);
        assert.equal(html.match(/İlk yorum/g).length, 1);
        assert.doesNotMatch(html, /Başka proje|Eski ekran|Özel öneri yazışması|Kart görseli açıklaması|>Görüşmeler</);
    }
    assert.match(ready, /Sabitlemeyi kaldır/);
    assert.match(ready, /Mesajı sabitle/);
    assert.doesNotMatch(render({private:true, can_read_remarks:true}), /Mesajı sabitle|Sabitlemeyi kaldır/);
    const empty = render({private:true, can_read_remarks:true}, {messages:[]});
    assert.match(empty, /Henüz mesaj yok/);
    assert.doesNotMatch(empty, /Sabitlenen mesaj/);
});
