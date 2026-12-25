import assert from 'node:assert/strict';
import test from 'node:test';
import { questions, readDraft, answered, summary } from './questions.js';

test('geçerli tercihler ve serbest yanıtlar yenilemede korunur', () => {
    const sample = Object.fromEntries(questions.map(q => [q.id, { choice: q.options[1][0], note: 'Türkçe bir not' }]));
    const restored = readDraft(JSON.stringify(sample));
    assert.deepEqual(restored, sample);
    assert.ok(questions.every(q => answered(restored[q.id])));
    for (const q of questions) assert.ok(summary(restored).includes(q.options[1][1]));
    assert.match(summary(restored), /Türkçe bir not/);
});

test('bozuk kayıt, eskimiş seçenek ve boş metin bir tercihe dönüşmez', () => {
    for (const v of [null, '[]', 'bozuk', '{"focus":{"choice":"old","note":42}}']) {
        assert.deepEqual(readDraft(v), {});
    }
    assert.equal(answered({note:'  '}), false);
    assert.equal(answered({note:'Sadece yönetim'}), true);
    assert.equal(summary({}).match(/Henüz karar verilmedi/g).length, questions.length);
});

test('her adımın ayrı anahtarı var ve gelecekteki erişim kararı admin sınırını değiştirmez', () => {
    assert.equal(new Set(questions.map(q => q.id)).size, questions.length);
    assert.match(summary({ access: { choice: 'visible' } }), /yalnızca adminlere açık/);
    assert.equal(readDraft(JSON.stringify({access:{note:'a'.repeat(1020)}})).access.note.length,1000);
});
