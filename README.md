<div align="center">

<img src="icon.png" alt="Lumina logo" width="128" height="128" />

# Lumina

**Lumina** yönetim paneli için masaüstü istemcisi: sohbet, sesli kanallar, rol yönetimi ve moderasyon tek bir uygulamada.

[![Lisans: MIT](https://img.shields.io/badge/lisans-MIT-blue.svg)](LICENSE)
[![Electron](https://img.shields.io/badge/Electron-28-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

</div>

---

## Özellikler

- **Sohbet:** kanal tabanlı mesajlaşma, tepkiler, çıkartmalar (sticker) ve dosya yükleme
- **Sesli kanallar:** LiveKit ile çoklu katılımcılı sesli görüşme ve oda yönetimi
- **Soundboard:** kısa ses efektleri, ses seviyesi ve sessize alma
- **Arkadaşlar ve özel arama:** arkadaş listesi, gelen çağrı bildirimleri
- **Roller ve izinler:** sunucu ve kanal bazında rol ile izin ayarları
- **Moderasyon paneli:** uyarı, yasak ve raporlar
- **Otomatik güncelleme:** imzalı manifest ile doğrulanan güncellemeler
- **Çoklu sunucu:** birden fazla sunucuya kayıtlı bağlantı

## Ekran Görüntüleri

> Buraya uygulamanın ekran görüntülerini ekleyebilirsiniz. Örnek: `docs/screenshots/chat.png` dosyasını koyup aşağıdaki satırı açın.
>
> `![Sohbet ekranı](docs/screenshots/chat.png)`

## Hızlı Başlangıç

```bash
npm install
npm run dev
```

Geliştirme sunucusu `http://localhost:5173` adresinde açılır ve Electron penceresi otomatik başlar.

## Derleme

| Komut | Açıklama |
| --- | --- |
| `npm run build` | Web arayüzünü derler (`dist/`) |
| `npm run electron:build` | Electron paketini oluşturur (`dist-electron/`) |
| `npm run typecheck` | TypeScript tip kontrolü |

## Proje Yapısı

```
electron/   Electron ana süreç ve preload betikleri
src/        React arayüzü (bileşenler, hook'lar, stiller)
public/     Statik dosyalar, çıkartmalar ve ikonlar
scripts/    Güncelleme anahtarı üretimi ve manifest imzalama
```

## Katkıda Bulunma

Hata bildirmek ya da özellik önermek için [Issues](https://github.com/Rbg4445/Lumina/issues) sayfasını kullanabilirsiniz.

## Lisans

Bu proje [MIT Lisansı](LICENSE) ile lisanslanmıştır. © 2026 Resul Bugra
