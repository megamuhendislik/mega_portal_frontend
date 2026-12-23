/**
 * Pre-defined metric explanations as a lookup.
 */
export const METRIC_EXPLANATIONS = {
    efficiency: {
        title: 'Mesai Doluluğu (Normal)',
        content: (
            <>
                <p><strong className="text-white">Formül:</strong> (Normal + Dış Görev + İzin/Rapor) ÷ Pro-rata Yükümlülük × 100, capped 100</p>
                <p className="text-slate-400">Normal yalnız kart mesaisidir. Dış görev ve izin/rapor hedefe katkı sayılır. Fazla Mesai HARİÇ. Yükümlülük = devam eden dönemde geçen iş günlerinin toplam saat hedefi.</p>
                <p className="text-slate-400">"Toplam Yapılan Mesai" (N+Fazla Mesai) ve "Fazla Mesai/Yükümlülük", "Eksik/Yükümlülük" ayrı metrikler — Mesai Analizi tabında detay.</p>
            </>
        ),
    },
    worked_hours: {
        title: 'Toplam Çalışma',
        content: (
            <>
                <p><strong className="text-white">Formül:</strong> Normal + Dış Görev + İzin/Rapor + Onaylı Fazla Mesai</p>
                <p className="text-slate-400">Mesai Takibi'ndeki toplam iş ile aynı.</p>
                <p className="text-slate-400">Mola süreleri düşülür, fazla mesai ayrıca eklenir.</p>
            </>
        ),
    },
    overtime: {
        title: 'Fazla Mesai',
        content: (
            <>
                <p><strong className="text-white">Formül:</strong> Σ onaylı fazla mesai talebi süresi ÷ 3600</p>
                <p className="text-slate-400">Mesai Takibi ve bordro ile aynı kaynak.</p>
                <p className="text-slate-400">Onay bekleyen ve talep edilmemiş süre dahil değil.</p>
            </>
        ),
    },
    missing_hours: {
        title: 'Kayıp Saat',
        content: (
            <>
                <p><strong className="text-white">Formül:</strong> Σ (Hedef Saat − Çalışılan Saat) [negatif ise 0]</p>
                <p className="text-slate-400">Günlük hedef saatin altında çalışılan sürelerin toplamı.</p>
                <p className="text-slate-400">Geç gelme, erken çıkış ve devamsızlık buna dahildir.</p>
            </>
        ),
    },
    health_score: {
        title: 'Ekip Sağlık Skoru',
        content: (
            <>
                <p><strong className="text-white">Formül:</strong> Ağırlıklı ortalama (0-100)</p>
                <ul className="list-disc list-inside space-y-0.5 text-slate-400">
                    <li>Mesai Doluluğu: %40</li>
                    <li>Devam oranı: %40</li>
                    <li>Kayıp oranı: %20</li>
                </ul>
                <p className="text-slate-400">≥80 Mükemmel, ≥60 İyi, &lt;60 Geliştirilmeli</p>
            </>
        ),
    },
    attendance_rate: {
        title: 'Devam Oranı',
        content: (
            <>
                <p><strong className="text-white">Formül:</strong> (Devamsız Olmayan Kayıt ÷ Toplam Attendance Kayıt) × 100</p>
                <p className="text-slate-400"><strong className="text-slate-200">Düşürür:</strong> Sadece sistemin "ABSENT" işaretlediği günler (no-show / kart çekilmemiş iş günü).</p>
                <p className="text-slate-400"><strong className="text-slate-200">Düşürmez:</strong> Onaylı yıllık izin, mazeret, sağlık raporu, dış görev — bu günler için sistem otomatik "APPROVED" attendance kaydı oluşturduğundan "gelmiş" sayılır.</p>
                <p className="text-slate-400"><strong className="text-slate-200">Hariç:</strong> Hafta sonu ve tatil günleri (kayıt oluşmaz).</p>
                <p className="text-slate-400 italic">Yani metrik aslında "ABSENT olmama oranı"dır.</p>
            </>
        ),
    },
    meal_rate: {
        title: 'FM Yemek Oranı',
        content: (
            <>
                <p><strong className="text-white">Formül:</strong> (Yemek Alınan Onaylı FM Günü ÷ Toplam Onaylı FM Günü) × 100</p>
                <p className="text-slate-400">Sadece <strong className="text-slate-200">onaylı fazla mesai</strong> günleri payda. FM yapılmayan günler hesaba dahil değil.</p>
                <p className="text-slate-400"><strong className="text-slate-200">Yoğunluk:</strong> Toplam onaylı FM saati ÷ toplam yemek = "her yemek başına X saat OT" (modal'da görünür).</p>
                <p className="text-slate-400 italic">Eski "Yemek/İş Günü" hesabı 2026-05-04'te kaldırıldı (anlamsızdı, çoğu çalışanda %0 görünüyordu).</p>
            </>
        ),
    },
    break_minutes: {
        title: 'Ortalama Mola',
        content: (
            <>
                <p><strong className="text-white">Formül:</strong> Σ (Mola Süresi) ÷ Çalışılan Gün Sayısı</p>
                <p className="text-slate-400">potential_break_seconds üzerinden hesaplanır.</p>
                <p className="text-slate-400">60 dk altı = iyi, 60-75 dk = normal, 75+ dk = uzun.</p>
            </>
        ),
    },
    ot_meal_correlation: {
        title: 'Fazla Mesai-Yemek Eşleştirmesi',
        content: (
            <>
                <p><strong className="text-white">Formül:</strong> (Fazla Mesai Günlerinde Yemek Alınan Gün ÷ Toplam Fazla Mesai Günü) × 100</p>
                <p className="text-slate-400">Fazla mesai yapılan günlerde yemek siparişi verip vermediğini gösterir.</p>
                <p className="text-slate-400">≥80% İyi, ≥50% Orta, &lt;50% Düşük.</p>
            </>
        ),
    },
    approval_rate: {
        title: 'Onay Oranı',
        content: (
            <>
                <p><strong className="text-white">Formül:</strong> (Onaylanan Talep ÷ Toplam Talep) × 100</p>
                <p className="text-slate-400">Bekleyen talepler hesaplamaya dahil değildir.</p>
            </>
        ),
    },
    decision_time: {
        title: 'Ort. Karar Süresi',
        content: (
            <>
                <p><strong className="text-white">Formül:</strong> Σ (Karar Tarihi − Oluşturma Tarihi) ÷ Karar Verilen Talep Sayısı</p>
                <p className="text-slate-400">Sadece karara bağlanmış talepler üzerinden hesaplanır.</p>
            </>
        ),
    },
};
