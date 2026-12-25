export const questions = [
    {
        id: 'focus', title: 'Bir projeyi açınca ilk neyi görmek istersin?',
        options: [
            ['overview', 'İşin amacı ve sorumlu ekip', 'Hangi iş için yapılıyor, kim yürütüyor, ne zaman bitecek?'],
            ['progress', 'Aşamalar ve görevler', 'Ne tamamlandı, sırada ne var, kim ilgileniyor?'],
            ['impact', 'İhtiyaç ve beklenen fayda', 'Hangi birim istedi, hangi sorunu çözecek?'],
        ],
    },
    {
        id: 'proposal', title: 'Çalışanlar hangi konularda öneri verebilsin?',
        options: [
            ['both', 'Yeni fikirler ve geliştirmeler', 'Bir fikir sunsun veya bir projenin içinden öneri yazsın.'],
            ['new', 'Yeni proje fikirleri', 'Henüz başlamamış işler için talep oluştursun.'],
            ['existing', 'Mevcut projeler', 'Bir proje seçerek eksik ya da iyileştirme bildirsin.'],
        ],
    },
    {
        id: 'people', title: 'Çalışma ekiplerini nasıl kuralım?',
        options: [
            ['shared', 'Projeler arasında paylaşılabilen ekipler', 'Aynı kişi birden fazla ekipte, bir ekip farklı projelerde çalışabilir.'],
            ['dedicated', 'Her projeye özel bir ekip', 'Her yeni proje için üyeler tek tek seçilir.'],
            ['department', 'Mevcut departmanlar', 'Portaldaki birim ve çalışan listesi esas alınır.'],
        ],
    },
    {
        id: 'access', title: 'Şirkete açıldığında kim neyi görebilsin?',
        options: [
            ['published', 'Yayımlanan projeler ve ekipler', 'Çalışanlar ayrıca kendi önerilerini takip eder.'],
            ['visible', 'Projeler, ekipler ve tüm öneriler', 'Çalışanlar başkalarının sunduğu fikirleri de görür.'],
            ['limited', 'Yalnızca kendi ekibinin ayrıntıları', 'Diğer projeler için sadece ad ve kısa açıklama görünür.'],
        ],
    },
    {
        id: 'decisions', title: 'Bir önerinin projeye dönüşmesine kim karar versin?',
        options: [
            ['admin', 'Sistem yöneticisi', 'Admin değerlendirir, yanıtlar ve projeyi açar.'],
            ['lead', 'Ekip sorumlusu ve admin', 'Önce ekip sorumlusu görüş bildirir, son kararı admin verir.'],
            ['vote', 'Çalışanların oyları ve admin', 'Çalışanlar fikirleri destekler, admin önceliklendirir.'],
        ],
    },
    {
        id: 'follow', title: 'İlerlemeyi hangi ayrıntıda takip edelim?',
        options: [
            ['status', 'Durum ve hedef tarih', 'Örneğin geliştirme, test ve tamamlanma aşamaları.'],
            ['tasks', 'Görevler ve sorumlular', 'Her işin bir sorumlusu ve teslim tarihi olur.'],
            ['updates', 'Haftalık güncellemeler', 'Ekip, tamamlanan işleri ve engelleri kısaca paylaşır.'],
        ],
    },
];

export function readDraft(value) {
    let parsed;
    try { parsed = JSON.parse(value); } catch { return {}; }
    const answers = {};
    for (const q of questions) {
        const saved = parsed?.[q.id];
        const note = typeof saved?.note === 'string' ? saved.note.slice(0, 1000) : '';
        const choice = q.options.find(([id]) => id === saved?.choice)?.[0];
        if (note || choice) answers[q.id] = { choice, note };
    }
    return answers;
}

export function answered(entry) {
    return Boolean(entry?.choice || entry?.note?.trim());
}

export function summary(answers) {
    const lines = ['# Program projeleri', 'İlk sürüm yalnızca adminlere açık.'];
    for (const q of questions) {
        const entry = answers[q.id];
        const selected = q.options.find(([id]) => entry?.choice === id);
        lines.push('', '## ' + q.title, selected?.[1] ?? (answered(entry) ? '' : 'Henüz karar verilmedi.'));
        if (selected) lines.push(selected[2]);
        if (entry?.note?.trim()) lines.push(entry.note.trim());
    }
    return lines.filter((line, i) => line || lines[i-1]).join('\n');
}
