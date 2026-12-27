import api from '../../../services/api';

export function projectRequest(method, path, payload) {
    return api.request({
        method, url:path, data:payload,
        ...(payload instanceof FormData && {headers:{'Content-Type':undefined}, timeout:300000}),
    });
}

export function explainError(e) {
    const body = e.response?.data;
    if (e.response?.status === 413) return 'Dosyaların toplam boyutu 50 MB’ı aşamaz.';
    if (e.response?.status === 403) return 'Bu işlem için yetkin yok.';
    const hint = body && typeof body === 'object' && Object.values(body).flat().find(v => typeof v === 'string');
    return hint || 'İşlem tamamlanamadı. Bağlantını kontrol edip tekrar dene.';
}
