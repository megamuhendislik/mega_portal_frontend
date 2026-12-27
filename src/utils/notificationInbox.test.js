import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendNotifications, notificationAge } from './notificationInbox.js';

test('Bildirimler sayfa sınırında tekrarlanmaz ve okundu bilgisi güncel kalır', () => {
    const first = [{id:3}, {id:2, is_read:false}];
    const second = [{id:2, is_read:true}, {id:1}];
    assert.deepEqual(appendNotifications(first, second), [{id:3}, {id:2, is_read:true}, {id:1}]);
    assert.equal(first[1].is_read, false);
});

test('Bildirim zamanı göreli, eski tarihler ise İstanbul gününe göre gösterilir', () => {
    const now = Date.parse('2026-12-28T12:00:00Z');
    assert.equal(notificationAge('2026-12-28T11:59:59Z', now), 'Az önce');
    assert.equal(notificationAge('2026-12-28T11:56:00Z', now), '4 dk önce');
    assert.equal(notificationAge('2026-12-28T09:00:00Z', now), '3 saat önce');
    assert.equal(notificationAge('2026-12-18T22:00:00Z', now), '19.12.2026');
    assert.equal(notificationAge('', now), '');
});
