// Açılışta gösterilen bildirimler — GET /notifications/popups/ yanıtını kuyruğa çevirir.
const TONES = ['INFO', 'SUCCESS', 'WARNING', 'ERROR'];

export function popupTone(type) {
    return TONES.includes(type) ? type : 'INFO';
}

export function normalizePopupQueue(data) {
    const rows = Array.isArray(data) ? data : data?.results;
    if (!Array.isArray(rows)) return [];
    const seen = new Set();
    const queue = [];
    for (const row of rows) {
        if (!row || typeof row !== 'object') continue;
        const { id, title, message, type, link } = row;
        if (id === null || id === undefined || seen.has(id)) continue;
        if (typeof title !== 'string' || !title.trim()) continue;
        seen.add(id);
        queue.push({
            id,
            title,
            message: typeof message === 'string' ? message : '',
            type: popupTone(type),
            link: typeof link === 'string' && link ? link : null,
        });
    }
    return queue;
}
