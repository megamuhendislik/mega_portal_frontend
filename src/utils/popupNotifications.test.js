import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizePopupQueue, popupTone } from './popupNotifications.js';

const row = (id, extra = {}) => ({ id, title: `Başlık ${id}`, message: 'Metin', type: 'INFO', link: null, ...extra });

test('popupTone: bilinen türler aynen döner', () => {
    for (const t of ['INFO', 'SUCCESS', 'WARNING', 'ERROR']) assert.equal(popupTone(t), t);
});

test('popupTone: bilinmeyen ya da boş değer INFO sayılır', () => {
    for (const t of ['CRITICAL', 'warning', 'constructor', '', null, undefined, 5, {}]) {
        assert.equal(popupTone(t), 'INFO');
    }
});

test('düz dizi kuyruğa çevrilir', () => {
    assert.deepEqual(normalizePopupQueue([row(1), row(2)]), [row(1), row(2)]);
});

test('results içindeki dizi de kabul edilir', () => {
    assert.deepEqual(normalizePopupQueue({ count: 1, results: [row(7)] }), [row(7)]);
});

test('dizi ya da results dışındaki girdi boş liste verir', () => {
    const inputs = [null, undefined, '', 'abc', 5, true, {}, { results: null }, { results: 'x' }, { results: {} }];
    for (const data of inputs) assert.deepEqual(normalizePopupQueue(data), []);
});

test('nesne olmayan öğeler atılır', () => {
    assert.deepEqual(normalizePopupQueue([null, 'x', 5, undefined, [1, 2], row(3)]), [row(3)]);
});

test('id null ya da undefined ise öğe atılır, 0 geçerlidir', () => {
    const queue = normalizePopupQueue([
        { title: 'Kimliksiz' },
        row(null),
        row(undefined),
        row(0),
    ]);
    assert.deepEqual(queue.map((n) => n.id), [0]);
});

test('başlığı boş ya da yalnız boşluk olan öğe atılır', () => {
    const queue = normalizePopupQueue([
        row(1, { title: '' }),
        row(2, { title: '   \n\t' }),
        row(3, { title: null }),
        row(4, { title: undefined }),
        row(5, { title: 12 }),
        row(6),
    ]);
    assert.deepEqual(queue.map((n) => n.id), [6]);
});

test('aynı id yalnız ilk görüldüğünde kalır', () => {
    const queue = normalizePopupQueue([
        row(1, { title: 'İlk' }),
        row(2),
        row(1, { title: 'Tekrar' }),
    ]);
    assert.deepEqual(queue.map((n) => [n.id, n.title]), [[1, 'İlk'], [2, 'Başlık 2']]);
});

test('öğe yalnız beklenen alanlara indirgenir', () => {
    const [item] = normalizePopupQueue([{
        id: 9, title: 'Duyuru', message: 'Satır 1\nSatır 2', type: 'WARNING', link: '/requests',
        created_at: '2026-11-21T09:00:00+03:00', is_read: false,
    }]);
    assert.deepEqual(item, { id: 9, title: 'Duyuru', message: 'Satır 1\nSatır 2', type: 'WARNING', link: '/requests' });
});

test('eksik mesaj boş metin, eksik link null, bilinmeyen tür INFO olur', () => {
    const queue = normalizePopupQueue([
        { id: 1, title: 'Yalın' },
        { id: 2, title: 'Boş alanlar', message: null, type: 'OZEL', link: '' },
        { id: 3, title: 'Metin olmayan mesaj', message: { a: 1 }, type: 'ERROR', link: null },
    ]);
    assert.deepEqual(queue, [
        { id: 1, title: 'Yalın', message: '', type: 'INFO', link: null },
        { id: 2, title: 'Boş alanlar', message: '', type: 'INFO', link: null },
        { id: 3, title: 'Metin olmayan mesaj', message: '', type: 'ERROR', link: null },
    ]);
});

test('sıra korunur', () => {
    const queue = normalizePopupQueue([row(30), row(4), null, row(30), row(11, { title: ' ' }), row(2)]);
    assert.deepEqual(queue.map((n) => n.id), [30, 4, 2]);
});
