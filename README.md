# Mega Portal Frontend

React 19 ve Vite tabanlı arayüz Ant Design ve Tailwind CSS kullanır. Kurulu Vite sürümü Node.js 20.19 ve üzeri 20.x sürümlerini veya Node.js 22.12 ve üzerini destekler.

## Yerel geliştirme

Komutları bu dizinde çalıştırın. `npm ci` kilit dosyasına göre temiz kurulum yapar ve mevcut `node_modules` dizinini yeniler.

```bash
npm ci
npm run dev
```

Geliştirme sunucusu varsayılan olarak `http://localhost:5173` adresinde açılır. [API istemcisi](src/services/api.js) varsayılan olarak `http://localhost:8000/api` kullanır. Farklı bir sunucu için `.env.local` içinde `VITE_API_URL` değerini `/api` yolunu içerecek şekilde ayarlayın.

## Test ve derleme

```bash
node --test "src/**/*.test.js"
npm run lint -- --max-warnings 0
npm run build
npm run preview
```

Test komutu, dosya kalıplarını destekleyen Node.js sürümlerinde iç içe dizinleri de tarar. Alternatif olarak macOS veya Linux'ta `find src -name '*.test.js' -print0 | xargs -0 node --test` çalıştırabilirsiniz. Üretim çıktısı `dist/` dizinine yazılır. Railway komutları [railway.json](railway.json) içindedir.

## Kaynaklar

- [Sayfa yolları ve erişim kontrolleri](src/App.jsx)
- [Oturum ve yetki yönetimi](src/context/AuthProvider.jsx)
- [Veri yenileme](src/hooks/useSmartPolling.js)
- [Tarihsel proje notları](docs/MEGA_PORTAL_PLAYBOOK.md)
