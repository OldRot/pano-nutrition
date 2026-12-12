# iOS Native App Build Guide (Capacitor)

Mevcut React/Vite PWA uygulaması **Capacitor** ile native iOS uygulamasına (IPA) dönüştürüldü.

## 📦 Hazırlanmış Dosyalar

```
nutrition-pwa/
├── ios/
│   ├── App/
│   │   ├── App.xcodeproj          # Xcode proje dosyası
│   │   ├── App.xcworkspace        # Xcode workspace (bunu açın)
│   │   ├── App/
│   │   │   ├── Info.plist         # ✅ Güncellendi (izinler, orientasyon, vs.)
│   │   │   ├── Assets.xcassets/
│   │   │   │   ├── AppIcon.appiconset/     # ✅ 20 ikon boyutu tanımlandı
│   │   │   │   ├── Splash.imageset/        # ✅ Splash screen tanımlandı
│   │   │   │   └── Contents.json
│   │   │   ├── Base.lproj/
│   │   │   │   └── LaunchScreen.storyboard # ✅ Mevcut
│   │   │   ├── AppDelegate.swift
│   │   │   ├── SceneDelegate.swift
│   │   │   └── capacitor.config.json
│   │   └── Podfile                # CocoaPods bağımlılıkları
│   └── generate-assets.sh         # macOS'ta ikon/splash üretmek için
├── capacitor.config.ts            # ✅ Capacitor konfigürasyonu
└── package.json                   # ✅ Capacitor pluginleri eklendi
```

## 🚀 macOS'ta Build Alma (Gerekli)

**Windows'ta IPA üretemezsiniz.** macOS + Xcode gereklidir.

### 1. macOS'a Kopyalayın
```bash
# Projeyi macOS'a kopyalayın (git, zip, vs.)
cd nutrition-pwa
```

### 2. Bağımlılıkları Kurun
```bash
npm install
cd ios/App
pod install          # CocoaPods bağımlılıkları
cd ../..
```

### 3. Web Asset'lerini Sync Edin
```bash
npm run build        # dist/ oluşturur
npx cap sync ios     # iOS'a kopyalar
```

### 4. İkon ve Splash Screen Oluşturun
```bash
cd ios
chmod +x generate-assets.sh
./generate-assets.sh
# VEYA Xcode'da Assets.xcassets → AppIcon'a manuel ekleyin
```

### 5. Xcode'da Açın
```bash
open ios/App/App.xcworkspace
```

### 6. Xcode Ayarları
- **Signing & Capabilities**: Team seçin, Bundle ID: `com.pano.nutrition`
- **General → App Icons**: AppIcon.appiconset seçili olmalı
- **General → Launch Screen**: LaunchScreen storyboard seçili
- **Deployment Target**: iOS 16.0+

### 7. Build & Archive
```
Product → Archive → Distribute App
- TestFlight / App Store Connect
- Ad Hoc (IPA dosyası)
```

## 📱 Kurulu Capacitor Pluginleri

| Plugin | Açıklama |
|--------|----------|
| `@capacitor/splash-screen` | Native splash screen |
| `@capacitor/status-bar` | Status bar kontrolü |
| `@capacitor/keyboard` | Klavye davranışı |
| `@capacitor/camera` | Kamera/fotoğraf erişimi |
| `@capacitor/filesystem` | Dosya sistemi erişimi |
| `@capacitor/preferences` | Key-value storage (localStorage alternatifi) |
| `@capacitor/network` | Ağ durumu takibi |

## ⚙️ Info.plist İzinleri (Hazır)

```xml
<key>NSCameraUsageDescription</key>
<string>Yemeklerinizi fotoğraflayarak beslenme analizi yapmak için kamera erişimi gerekir.</string>
<key>NSPhotoLibraryUsageDescription</key>
<string>Galerinizden yemek fotoğrafı seçerek analiz yapmak için erişim gerekir.</string>
<key>NSPhotoLibraryAddUsageDescription</key>
<string>Analiz sonuçlarını kaydetmek için fotoğraf kütüphanesi erişimi.</string>
```

## 🎨 App Icon Boyutları (Assets.xcassets/AppIcon.appiconset)

| Cihaz | Boyut | Scale | Dosya |
|-------|-------|-------|-------|
| iPhone | 20×20 | @2x, @3x | Icon-20@2x.png, Icon-20@3x.png |
| iPhone | 29×29 | @1x, @2x, @3x | Icon-29.png, @2x, @3x |
| iPhone | 40×40 | @2x, @3x | Icon-40@2x.png, @3x |
| iPhone | 60×60 | @2x, @3x | Icon-60@2x.png, @3x |
| iPad | 20×20 | @1x, @2x | Icon-20.png, @2x |
| iPad | 29×29 | @1x, @2x | Icon-29.png, @2x |
| iPad | 40×40 | @1x, @2x | Icon-40.png, @2x |
| iPad | 76×76 | @1x, @2x | Icon-76.png, @2x |
| iPad Pro | 83.5×83.5 | @2x | Icon-83.5@2x.png |
| App Store | 1024×1024 | @1x | Icon-1024.png |

## 🔧 Capacitor Konfigürasyonu (capacitor.config.ts)

```typescript
{
  appId: 'com.pano.nutrition',
  appName: 'Pano',
  webDir: 'dist',
  ios: {
    contentInset: 'always',      // Safe area inset'leri tanı
    scrollEnabled: true,
    limitsNavBarToVisibleBounds: true,
    preferredContentMode: 'mobile',
    allowsLinkPreview: false
  },
  plugins: {
    SplashScreen: { launchShowDuration: 2000, backgroundColor: '#f3efe5' },
    StatusBar: { style: 'default', backgroundColor: '#f3efe5', overlaysWebView: false },
    Keyboard: { resize: 'body', style: 'dark' }
  }
}
```

## 📋 TestFlight / App Store Checklist

- [ ] Bundle ID: `com.pano.nutrition` (Apple Developer'da kayıtlı olmalı)
- [ ] Version: 1.0.0 / Build: 1
- [ ] App Icons: Tüm boyutlar dolu (uğurlu üçgen yok)
- [ ] Launch Screen: LaunchScreen.storyboard çalışıyor
- [ ] Camera/Photo Library izinleri Info.plist'te var
- [ ] Privacy Policy URL (App Store Connect'te gerekli)
- [ ] App Store Connect'te uygulama oluşturuldu
- [ ] TestFlight build yüklendi
- [ ] İç test edildi (iPhone/iPad, portrait/landscape)

## 🐛 Yaygın Sorunlar

| Sorun | Çözüm |
|-------|-------|
| `pod install` hata | `cd ios/App && pod deintegrate && pod install` |
| İkonlar görünmüyor | Xcode → Clean Build Folder → generate-assets.sh tekrar |
| Splash beyaz geliyor | SplashScreen plugin ayarları, LaunchScreen storyboard |
| Kamera çalışmıyor | Info.plist izinleri + Capacitor Camera plugin izinleri |
| localStorage boş | `@capacitor/preferences` kullanın (native storage) |

## 🔄 Güncelleme Süreci

```bash
# Kod değişikliği yapın
npm run build
npx cap sync ios
# Xcode'da tekrar Archive yapın
```

## 📱 TestFlight'ta Test Etme

1. App Store Connect → TestFlight → Internal Testing
2. Test kullanıcıları ekleyin (Apple ID ile)
3. TestFlight uygulaması üzerinden indirip test edin

---

**Not:** Bu proje Windows'ta geliştirildi, native iOS build **sadece macOS + Xcode ile** alınabilir. Windows'ta `npx cap sync ios` çalışır ama `xcodebuild` veya `Archive` çalışmaz.