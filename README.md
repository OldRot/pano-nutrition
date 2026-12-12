# Pano — Kişisel Beslenme Takibi

Apple cihazlarda kullanılmak üzere tasarlanmış mobil öncelikli PWA. Fotoğraf veya metinle yemek eklenir; kcal, protein, karbonhidrat ve yağ hedefleri cihazda tutulur.

## Neler var?

- **Hedef kurulumu** — hazır şablonlar veya yaş/boy/kilo/hareket düzeyine göre Mifflin-St Jeor hesaplayıcısı
- **Fotoğraf veya metinle yemek ekleme** — AI varsa görselden, yoksa yerel katalogdan analiz
- **Manuel giriş** — analiz olmadan doğrudan makro girme
- **Düzenleme** — eklenen kaydın adını, tarihini ve makrolarını düzeltme
- **Tekrar ekle** — son yemeklerden tek dokunuşla kopyalama
- **Günlük takip** — kalan kalori/makro, öğün listesi, 7 günlük mini grafik
- **Su takibi** — günlük bardak hedefi ve gün bazında kayıt
- **Takvim** — aylık kayıt görünümü, günlere hızlı geçiş, aylık ortalama
- **Yedekleme** — tüm veriyi JSON olarak dışa/içe aktarma
- **Kota koruması** — fotoğraflar tarayıcıda sıkıştırılır; depolama dolunca kayıtlar korunur

## Çalıştırma

```bash
npm install
cp .env.example .env
npm run dev
```

Uygulama `http://localhost:5173`, API `http://localhost:8787` adresinde çalışır.

## Yapay zekâ analizi

`.env` dosyasına `OPENAI_API_KEY` ekleyin. Anahtar yalnızca Express sunucusunda kalır. Anahtar yoksa uygulama yerel gıda kataloğu ve USDA FoodData Central ile tahmini analiz yapar.

```env
OPENAI_API_KEY=...
OPENAI_MODEL=gpt-4.1-mini
USDA_API_KEY=...
```

Yerel analiz, "150 g tavuk ve 1 dilim ekmek" gibi çoklu yemek cümlelerini parçalayıp her bileşeni ayrı eşleştirir. Miktar yazılmazsa 100 g varsayılır; `yarım`, `çeyrek`, `iki adet`, `bir kase` gibi ifadeler anlaşılır.

### Ayrı backend (GitHub Pages vb.)

Ön yüzü statik hostlarken API’yi ayrı bir sunucuda çalıştırmak için build öncesi `VITE_API_BASE_URL` ayarlayın (örn. `https://api.example.com`). Bu adres sonunda `/api` içermeden verilmelidir; istekler `${VITE_API_BASE_URL}/api/...` şeklinde gider.

**Hızlı yol (Render/Railway benzeri):**
1. Bu repo’yu backend olarak deploy edin (Node). Başlangıç komutu: `npm install && npm run build && npm start` (veya ayrı build adımı). `PORT` ortam değişkeni kullanılır.
2. Ortam değişkenlerini ekleyin: `OPENAI_API_KEY` (opsiyonel), `OPENAI_MODEL` (örn. `gpt-4.1-mini`), `USDA_API_KEY` (opsiyonel), `JWT_SECRET` (üretimde zorunlu, rastgele uzun değer).
3. Deploy sonrası verdiği URL’i ön yüz build’inde kullanın:
   ```bash
   VITE_API_BASE_URL=https://pano-api.onrender.com npm run build
   ```
4. CORS: sunucu `cors()` kullandığı için farklı origin’den istekler kabul edilir.

### Google ile giriş (opsiyonel)

Google Cloud Console’da OAuth 2.0 istemcisi oluşturun; yetkili yönlendirme URI’lerine ekleyin:
- Yerel: `http://localhost:8787/api/auth/google/callback`
- Canlı: `https://SENIN-ALANIN/api/auth/google/callback`

Sunucu ortam değişkenleri: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`; opsiyonel `GOOGLE_REDIRECT_URI`, `APP_BASE_URL`.

### Tek sunucu olarak Render'da yayınlama (önerilen)

Express hem API hem de `dist` ön yüzünü sunuyor. Render’da **Web Service** oluşturun:
- Build Command: `npm install && npm run build`
- Start Command: `npm start`
- Environment: `NODE_VERSION` (ör. 20), ve istersen `OPENAI_API_KEY`, `OPENAI_MODEL`, `USDA_API_KEY`
- Render otomatik `PORT` atar; uygulama bunu kullanır.

Bu şekilde tek URL ile hem arayüz hem API çalışır (kullanıcı zorlanmadan girer).

## Apple cihazda kullanım (iOS PWA)

### Hızlı başlangıç
1. Uygulamayı bir **HTTPS** sunucusunda yayınlayın (iOS PWA için HTTPS zorunludur)
2. Safari'de adresi açın
3. **Paylaş** butonuna basın → **Ana Ekrana Ekle** seçin
4. Ana ekrandan açın; uygulama tam ekran (standalone) modunda çalışır

### iOS PWA Özellikleri
- ✅ **Tam ekran çalışma** — Adres çubuğu ve tarayıcı chrome'ı gizlenir
- ✅ **Ana ekran ikonu** — 180x180, 167x167, 152x152, 120x120, 76x76, 60x60, 58x58, 40x40, 29x29 boyutlarında optimize edilmiş ikonlar
- ✅ **Splash ekranlar** — Tüm iPhone/iPad modelleri için portrait splash screen'ler
- ✅ **Offline çalışma** — Service Worker ile kabuk ve varlıklar önbelleğe alınır
- ✅ **Yükleme banner'ı** — Safari'de ilk ziyaretinizde "Ana Ekrana Ekle" ipucu gösterilir
- ✅ **Güvenli alan desteği** — Dynamic Island, Home Indicator, notch alanları için `env(safe-area-inset-*)` kullanımı
- ✅ **Kısayollar** — Ana ekran ikonuna uzun basarak "Yemek Ekle" ve "Geçmiş" hızlı erişimi

### Test etme (Geliştirme)
```bash
# Yerel ağ üzerinden test için (iPhone/iPad aynı WiFi'de olmalı)
npm run dev -- --host 0.0.0.0
# Sonra iOS cihazdan http://<bilgisayar-ip>:5173 adresini açın
```

### Üretim Dağıtımı
```bash
npm run build    # dist/ klasörüne üretim derlemesi
npm start        # API + dist sunucusu (HTTPS için reverse proxy önerilir)
```

**Önemli:** iOS'ta PWA çalışması için **HTTPS** zorunludur. Geliştirme sırasında `mkcert` ile yerel sertifika oluşturabilir veya `ngrok`/`cloudflare tunnel` kullanabilirsiniz.

## Veri Gizliliği
- Yemek geçmişi, su kayıtları ve hedefler tarayıcının **yerel deposunda (localStorage)** tutulur
- Fotoğraf analiz sırasında API'ye gönderilir; sunucuda **kalıcı dosya olarak saklanmaz**
- Fotoğraflar cihazda saklanmadan önce küçültülüp JPEG'e çevrilir
- Analitik, üçüncü taraf takip veya reklam yoktur

## Komutlar

```bash
npm run dev        # geliştirme (Vite + Express)
npm run build      # üretim derlemesi (TypeScript + Vite)
npm start          # API + dist sunucusu
npm test           # testler (Vitest)
npm run typecheck  # TypeScript kontrolü
```

## GitHub Pages (statik yayın)

Bu repo’da `.github/workflows/deploy.yml` var. GitHub’da repo açtıktan sonra push edin ve **Settings → Pages → Source: GitHub Actions** seçin. Not: Varsayılan olarak Pages yalnızca ön yüzü sunar; `/api` (AI analizi) çalışmaz, **Manuel giriş** ve **Besin Kütüphanesi** kullanılabilir. AI analizi için ayrı bir backend deploy edip build’de `VITE_API_BASE_URL` ayarlayabilirsiniz.

> Uygulama genel beslenme takibi amaçlıdır; tıbbi tavsiye yerine geçmez.
