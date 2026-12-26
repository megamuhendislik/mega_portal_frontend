# Mega Portal arayüzü

React 19, Vite, Ant Design ve Tailwind. Kullanıcıya görünen metinler Türkçe. Kurulum ve ortam değişkenleri [README](README.md) içinde.

## Değişikliğe nereden başlamalı?

Önce [rotayı](src/App.jsx) bul. `lazyRetry` ile açılan sayfanın yolunu, `ProtectedRoute` koşulunu ve [menüyü](src/layouts/MainLayout.jsx) birlikte kontrol et. API çağrısından ilgili backend yoluna geç. Aşağıdaki yollar `src/` altındadır.

| Görev | Başlangıç | Yakın test veya ikinci dosya |
| --- | --- | --- |
| Giriş, oturum yenileme, yetki | [AuthProvider](src/context/AuthProvider.jsx), [API istemcisi](src/services/api.js) | [useAuth](src/context/AuthContext.js), [güvenli yönlendirme testi](src/utils/safeNext.test.js) |
| İzin, kartsız giriş ve talep formu | [RequestForms](src/components/request-forms/RequestForms.jsx) | [çakışma testi](src/components/request-forms/RequestForms.overlap.test.js) |
| Gelen talepler, fazla mesai onayı | [Gelenler](src/pages/requests/IncomingRequestsTab.jsx), [yönetici kuyruğu](src/pages/requests/AdminApprovalQueueTab.jsx) | [onay aşamaları testi](src/components/requests/OvertimeApprovalStages.test.js) |
| Puantaj ve süre gösterimi | [AttendanceTracking](src/pages/AttendanceTracking.jsx) | [süre biçimi testi](src/pages/attendance-tracking/timeFormat.test.js) |
| Ekip analizi ve oranlar | [AnalyticsProvider](src/pages/attendance-tracking/analytics/AnalyticsProvider.jsx), aynı dizinde `tabs/` | [oran hesapları testi](src/pages/attendance-tracking/analytics/tabs/performance/workRates.test.js) |
| Sistem sağlığı ve toplu yeniden hesaplama (TYR / FRC) | [RecalculationAuditTab](src/pages/admin/system-health/RecalculationAuditTab.jsx) | [denetim güvenliği testi](src/pages/admin/system-health/recalculationAuditSafety.test.js) |
| Personel, organizasyon, takvim | [Personel](src/pages/Employees.jsx), [organizasyon](src/pages/OrganizationChart.jsx) | [takvim](src/pages/CalendarPage.jsx), [çalışma düzenleri](src/pages/WorkSchedules.jsx) |

## Davranışı koru

- Mega Atölye kartı, liste görünümü ve proje detayı API'nin `member_order` sırasını eksiksiz gösterir. Doğukan ve Mehmet'ten yalnızca biri üyeyse son kişi odur. İkisi de üyeyse son iki sıradadır. Atölye yöneticisi proje içinden diğer üyeleri ve son iki kişiyi kendi grupları içinde sıralayabilir. Üyelik ve yetki formlarını bu işlem için kullanma. [Sıralama testleri](src/pages/admin/program-projects/memberOrder.test.js) ile doğrula.
- API tabanı `VITE_API_URL` içinde `/api` içerir. Ortak istemcinin 401 kuyruğunu, kalıcı ve geçici oturumu, sekmeler arası çıkışı koru. Yetki sunucuda da denetlenir.
- İstanbul tarihleri için [dateUtils](src/utils/dateUtils.js), görünür sekmede yenileme için [useSmartPolling](src/hooks/useSmartPolling.js) kullan. Dönem sınırlarını [API'den](src/utils/fiscalPeriods.js) al.
- Dosya silmeden önce dinamik importları, [yardım metnindeki](src/data/helpContent.js) görsel yollarını ve JSX testlerini ara. SSR test sunucusu [test-utils](src/test-utils/createSsrTestServer.js) altındadır.

## Doğrulama

`npm ci` ile temiz kurulum yapabilirsin. Tek dosya ve tüm kontroller için sırasıyla çalıştır.

```sh
npm test -- src/utils/safeNext.test.js
npm test
npm run lint -- --max-warnings 0
npm run build
```

Etkilenen sayfada yetki, boş veri ve hata durumlarını kontrol et. `main` push'u [Railway](railway.json) üzerinden canlıya çıkar. Dağıtım durumunu, günlükleri ve sayfayı doğrula.
