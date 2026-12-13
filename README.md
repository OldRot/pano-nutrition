<p align="center">
  <img src="assets/cover.svg" alt="Pano — Personal Nutrition Tracking Application" width="900">
</p>

<h1 align="center">Pano — Kişisel Beslenme Takip Uygulaması</h1>
<p align="center"><strong>Personal Nutrition Tracking Application</strong></p>

<p align="center">
  <a href="https://nutrition-pwa.onrender.com"><strong>Canlı Uygulama / Live App</strong></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React_%2B_TypeScript-3178C6?style=for-the-badge" alt="React + TypeScript">
  <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge" alt="Vite">
  <img src="https://img.shields.io/badge/Express-000000?style=for-the-badge" alt="Express">
  <img src="https://img.shields.io/badge/PWA-5A0FC8?style=for-the-badge" alt="PWA">
  <img src="https://img.shields.io/badge/Platform-iOS_%C2%B7_Android_%C2%B7_Desktop-lightgrey?style=for-the-badge" alt="iOS, Android, Desktop">
</p>

Pano, mobil öncelikli bir kişisel beslenme takip uygulamasıdır. Fotoğraf veya metinle yemek eklenir; kalori ve makro besinler yapay zekâ ile — ya da yapay zekâ yoksa yerel besin kataloğu ve USDA FoodData Central ile — tahmin edilir. **iOS, Android ve masaüstünde** (PWA olarak kurulabilir şekilde) çalışır.

*Pano is a mobile-first personal nutrition tracking PWA that runs on iOS, Android and desktop.*

## Özellikler

- **Hedef kurulumu** — hazır şablonlar veya yaş/boy/kilo/hareket düzeyine göre Mifflin–St Jeor hesaplayıcısı
- **Fotoğraf veya metinle yemek ekleme** — yapay zekâ varsa görselden, yoksa yerel katalogdan analiz
- **Manuel giriş** — analiz olmadan doğrudan makro girme
- **Besin kütüphanesi** — Türkçe/İngilizce arama, kategori filtreleri ve porsiyon ölçekleme
- **Kayıt düzenleme ve tekrar ekleme** — son yemeklerden tek dokunuşla kopyalama
- **Günlük takip** — kalan kalori/makro, öğün listesi, 7 günlük mini grafik
- **Su takibi** — günlük bardak hedefi ve gün bazında kayıt
- **Takvim** — aylık kayıt görünümü, günlere hızlı geçiş, aylık ortalama
- **Hesap ve senkronizasyon** — e-posta veya Google ile giriş, kullanıcı verisi senkronu
- **Yedekleme** — tüm veriyi JSON olarak dışa/içe aktarma
- **Kota koruması** — fotoğraflar tarayıcıda sıkıştırılır; depolama dolunca kayıtlar korunur

## Teknolojiler

- **Ön yüz:** React + TypeScript + Vite, PWA (manifest + service worker)
- **Arka uç:** Node.js + Express (AI analizi, kimlik doğrulama, veri senkronu)
- **Veri:** Tarayıcı yerel deposu + isteğe bağlı hesap senkronu
- **Besin verisi:** USDA FoodData Central + yerel katalog

## Kurulum (yerel)

```bash
npm install
cp .env.example .env   # ortam değişkenlerini düzenleyin
npm run dev
```

Uygulama `http://localhost:5173`, API `http://localhost:8787` adresinde çalışır.

| Komut | Açıklama |
|-------|----------|
| `npm run dev` | Geliştirme (Vite + Express) |
| `npm run build` | Üretim derlemesi (TypeScript + Vite) |
| `npm start` | API + ön yüz sunucusu |
| `npm test` | Testler (Vitest) |
| `npm run typecheck` | Tip kontrolü |

## Ortam değişkenleri

```env
OPENCODE_API_KEY=...     # isteğe bağlı (önerilen): OpenCode Console API anahtarı
AI_MODEL=muse-ember-1.1-free  # varsayılan; OpenCode Go inference üzerinden, görsel destekli
OPENAI_API_KEY=...       # alternatif: doğrudan OpenAI anahtarı
OPENAI_MODEL=gpt-4.1-mini
USDA_API_KEY=...         # isteğe bağlı: USDA FoodData Central
JWT_SECRET=...           # üretimde zorunlu, rastgele uzun değer
GOOGLE_CLIENT_ID=...     # isteğe bağlı: Google ile giriş
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=...
APP_BASE_URL=...
```

AI analizi için `OPENCODE_API_KEY` tanımlıysa istekler OpenCode Go uç noktasına (`https://opencode.ai/inference/go/openai`) `muse-ember-1.1-free` modeliyle gider (görsel + yapılandırılmış JSON destekler; ücretsiz modelde istekler 30 gün saklanır, eğitim amaçlı kullanılmaz). Anahtar yoksa anahtarsız Pollinations Classic katmanı (`openai-fast`, yalnızca metin; fotoğraf görülemez) kullanılır ve `AI_KEYLESS_ENABLED=0` ile kapatılabilir. Anahtarı yalnızca Render **Environment** değişkeni olarak ekleyin, sohbete/koda yazmayın. `/api/health` yanıtındaki `model` alanı canlıda hangi modelin etkin olduğunu gösterir.

Yerel analiz, "150 g tavuk ve 1 dilim ekmek" gibi çoklu yemek cümlelerini parçalayıp her bileşeni ayrı eşleştirir. Miktar yazılmazsa 100 g varsayılır; `yarım`, `çeyrek`, `iki adet`, `bir kase` gibi ifadeler anlaşılır. Fotoğraf analiz sırasında API'ye gönderilir; sunucuda kalıcı dosya olarak saklanmaz ve fotoğraflar cihazda saklanmadan önce küçültülüp JPEG'e çevrilir.

## Yayınlama (Render — tek servis, önerilen)

Express hem API'yi hem de derlenmiş ön yüzü sunar. Render'da **Web Service** oluşturun:

- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start`
- **Environment:** `NODE_VERSION` (örn. 20) ve yukarıdaki değişkenler (`PORT` Render tarafından atanır)

Ayrı backend + statik ön yüz kurulumunda ön yüz build'inden önce `VITE_API_BASE_URL=https://api.example.com` ayarlayın (sonunda `/api` olmadan).

## PWA olarak kurulum

- **Android (Chrome):** Menü → "Uygulamayı yükle" / "Ana ekrana ekle"
- **iOS (Safari):** Paylaş → "Ana Ekrana Ekle"
- **Masaüstü (Chrome/Edge):** Adres çubuğundaki kurulum simgesi

HTTPS gereklidir. Uygulama tam ekran (standalone) modda, çevrimdışı kabuk ve güvenli alan desteğiyle çalışır.

## Gizlilik

Yemek geçmişi, su kayıtları ve hedefler tarayıcının yerel deposunda tutulur (giriş yapılmışsa hesabınızla senkronize edilir). Fotoğraflar sunucuda kalıcı dosya olarak saklanmaz. Analitik, üçüncü taraf takip veya reklam yoktur.

> Uygulama genel beslenme takibi amaçlıdır; tıbbi tavsiye yerine geçmez.

---

<p align="center">TAILLESS FOX arşivi · Rot © 2026</p>
