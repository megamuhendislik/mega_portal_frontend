import { CalendarDays, Check, CircleDashed, ClipboardList, Lightbulb, LockKeyhole, UsersRound } from 'lucide-react';

function WorkshopDrawing() {
    return <svg className="pp-workshop" viewBox="0 0 390 142" aria-hidden="true">
        <defs>
            <pattern id="pp-grid" width="40" height="20" patternUnits="userSpaceOnUse">
                <path d="M0 0 40 20M40 0 0 20" stroke="#659797" strokeWidth=".6" fill="none" opacity=".32" />
            </pattern>
            <g id="pp-module">
                <path d="M0 0 34-17 68 0 34 17Z" fill="#c8f1e8"/>
                <path d="M0 0v14l34 17V17Z" fill="#7ecdc4"/>
                <path d="M34 17v14l34-17V0Z" fill="#368d8b"/>
                <path d="M8 0l26-13L60 0 34 13Z" fill="#387f82" />
                <path d="M11 2l23-11L57 2M34-8v20M22-3l22 11" fill="none" />
            </g>
            <g id="pp-support">
                <path d="M0 0v27l5 3V3Z" fill="#43878b"/>
                <path d="M5 3v27l5-3V0Z" fill="#285c69"/>
            </g>
        </defs>
        <path fill="#143949" d="M0 0h390v142H0z"/>
        <path fill="url(#pp-grid)" d="M0 0h390v142H0z"/>
        <g stroke="#8bc7c6" strokeWidth=".7" strokeLinejoin="round" fill="none">
            <path d="m45 84 135 67m-61-103 149 74m-154-88-81 41m216 55 99-50" strokeDasharray="4 4"/>
            <path d="M24 55 92 21h43M336 24h-30l-38 19M294 120h40l32-16"/>
            <g fill="#88e2c6"><circle cx="135" cy="21" r="2"/><circle cx="336" cy="24" r="2"/><circle cx="366" cy="104" r="2"/></g>
            <use href="#pp-support" x="61" y="64"/><use href="#pp-support" x="130" y="98"/>
            <use href="#pp-support" x="217" y="95"/><use href="#pp-support" x="309" y="52"/>
            <path d="m56 60 61-30 92 46 64-32 49 24-124 62Z" fill="#22566a" transform="translate(0 -9)"/>
            <path d="m56 51 142 70 124-62v7l-124 62L56 58Z" fill="#3a7f84"/>
            <path d="m60 51 57-28m-46 33 56-28m-46 33 56-28M91 66l57-28m-47 33 57-28m-47 33 57-28m-46 33 56-28m-46 33 56-28m-46 33 56-28m-46 33 56-28m-46 33 56-28m-46 33 56-28m-46 33 56-28m-46 33 56-28" opacity=".67"/>
            <path d="m207 69 47 22m-37-27 47 22m-37-27 47 22m-37-27 47 22m-37-27 47 22m-37-27 47 22m-37-27 47 22"/>
            <use href="#pp-module" transform="translate(121 52) scale(.74)"/>
            <use href="#pp-module" transform="translate(173 78) scale(.86)"/>
            <use href="#pp-module" transform="translate(225 54) scale(.86)"/>
            <g stroke="#f5ba6a">
                <path d="m94 75 8-4V28l-8 4zm8-47 38-19v43l-5 2V18l-33 16Z" fill="#b27544"/>
                <path d="M94 32v43l-6-3V29l46-23 6 3Z" fill="#ffd39a"/>
                <path d="m114 28 9-5v8l-9 5zM118 34v9m-4 2 4-2 5 2" fill="#f1a85f"/>
            </g>
            <path d="m282 53 24-12v-7l-16-8-23 12v7z" fill="#66a8a4"/>
            <path d="m267 38 15 8 24-12-16-8z" fill="#cef7e9"/>
            <path d="M282 46v7"/>
        </g>
    </svg>;
}

const examples = {
    overview: [['Atölye Otomasyonu', 'Ece Yalın ve 2 ekip üyesi'], ['Hedef tarih', '12 Şubat 2027']],
    progress: [['İş emri ekranı', 'Arda Işık · Tamamlandı'], ['Karekod okuyucu', 'Ece Yalın · Geliştiriliyor']],
    impact: [['Talep eden birim', 'Üretim'], ['Beklenen fayda', 'İş emri arama süresini kısaltmak']],
    both: [['Yeni fikir', 'Bakım hatırlatıcısı'], ['Projeye öneri', 'İş emrini karekodla açma']],
    new: [['Yeni proje fikri', 'Bakım hatırlatıcısı'], ['Değerlendirme', 'Admin incelemesi bekliyor']],
    existing: [['İlgili proje', 'Atölye iş takibi'], ['Öneri', 'İş emrini karekodla açma']],
    shared: [['Atölye Otomasyonu', 'Ece, Arda ve Elif'], ['Elif’in diğer ekibi', 'Saha Uygulamaları']],
    dedicated: [['Atölye iş takibi', 'Projeye özel 3 kişilik ekip'], ['Sorumlu', 'Ece Yalın']],
    department: [['Üretim departmanı', 'Departman üyeleri birlikte çalışır.'], ['Birim sorumlusu', 'Arda Işık']],
    published: [['Çalışan görünümü', 'Yayımlanan proje ve ekipler'], ['Önerilerim', '1 fikir inceleniyor']],
    visible: [['Çalışan görünümü', 'Yayımlanan proje ve ekipler'], ['Ortak öneri listesi', '2 fikir inceleniyor']],
    limited: [['Benim ekibim', 'Proje ayrıntıları ve ekip üyeleri'], ['Diğer ekipler', 'Yalnızca ad ve amaç']],
    admin: [['Yeni öneri', 'İş emrini karekodla açma'], ['Değerlendiren', 'Sistem yöneticisi']],
    lead: [['İlk görüş', 'Ekip sorumlusu'], ['Son karar', 'Sistem yöneticisi']],
    vote: [['Çalışan desteği', '12 kişi bu öneriyi destekledi.'], ['Öncelik kararı', 'Sistem yöneticisi']],
    status: [['Durum', 'Geliştiriliyor'], ['Hedef tarih', '12 Şubat 2027']],
    tasks: [['Tamamlandı', 'İş emri ekranı · Arda Işık'], ['Sıradaki görev', 'Karekod testi · Elif Tan']],
    updates: [['Bu hafta', 'İş emri ekranı tamamlandı.'], ['Engel', 'Karekod okuyucu bekleniyor.']],
};

const symbols = {
    focus: [UsersRound, CalendarDays], people: [UsersRound, UsersRound],
    access: [LockKeyhole, Lightbulb], proposal: [Lightbulb, ClipboardList],
    decisions: [Lightbulb, UsersRound], follow: [Check, CircleDashed],
};

export default function ProjectPreview({ question, choice, openExample }) {
    const key = choice ?? question.options[0][0];
    return <aside className="pp-preview" aria-label="Seçime göre örnek görünüm">
        <div className="pp-diagram"><WorkshopDrawing /><span>Örnek görünüm</span></div>
        <div className="pp-preview-body" aria-live="polite">
            <span className="pp-status" data-status="ACTIVE">Geliştiriliyor</span>
            <h3>Atölye iş takibi</h3>
            <p>Üretim ekibi, iş emirlerini kesimden sevkiyata kadar tek ekrandan takip eder.</p>
            <div className="pp-facts">
                {examples[key].map(([heading, text], index) => {
                    const Icon = key === 'overview' ? symbols.focus[index] : question.id === 'focus' ? [ClipboardList, CircleDashed][index] : symbols[question.id][index];
                    return <div key={heading}><Icon size={18} /><div><strong>{heading}</strong><small>{text}</small></div></div>;
                })}
            </div>
            <button type="button" className="pp-text" onClick={openExample}>Proje listesine geç</button>
        </div>
    </aside>;
}
