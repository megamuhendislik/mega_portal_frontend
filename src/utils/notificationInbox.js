import { formatIstanbulDate } from './dateUtils.js';

// İki sayfa arasında yeni bildirim gelirse ortak satırı çoğaltma.
export function appendNotifications(previous, incoming) {
    const byId = new Map(previous.map(item => [item.id, item]));
    for (const item of incoming) byId.set(item.id, item);
    return [...byId.values()];
}

export function notificationAge(value, now = Date.now()) {
    const timestamp = Date.parse(value);
    if (!Number.isFinite(timestamp)) return '';
    const minutes = Math.floor((now - timestamp) / 60000);
    if (minutes < 1) return 'Az önce';
    if (minutes < 60) return minutes + ' dk önce';
    if (minutes < 1440) return Math.floor(minutes / 60) + ' saat önce';
    if (minutes < 10080) return Math.floor(minutes / 1440) + ' gün önce';
    return formatIstanbulDate(value);
}
