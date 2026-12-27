export const attachmentTypes = '.png,.jpg,.jpeg,.webp,.pdf,.doc,.docx,.xls,.xlsx,.mp4,.webm,.mov';
const extensions = attachmentTypes.split(',');
const limit = 50 * 1024 * 1024;

export function attachmentError(files, multiple = true) {
    if (!multiple && files.length > 1) return 'Mesaja tek dosya ekleyebilirsin. Diğer ekleri kaldır.';
    for (const file of files) {
        if (!file.size) return file.name + ' boş bir dosya. Bu eki kaldır.';
        if (!extensions.some(ext => file.name.toLowerCase().endsWith(ext))) {
            return file.name + ' desteklenmiyor. Bu eki kaldır.';
        }
    }
    return files.reduce((sum, file) => sum + file.size, 0) > limit
        ? 'Eklerin toplamı 50 MB’ı aşıyor. Bir dosya kaldır veya daha küçük bir dosya seç.' : '';
}

export function withAttachments(values, files) {
    if (!files.length) return values;
    const payload = new FormData();
    payload.set('payload', JSON.stringify(values));
    for (const file of files) payload.append('file', file);
    return payload;
}
