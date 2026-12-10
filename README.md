# Lumina – Electron İstemci

Lumina yönetim paneli için Electron masaüstü istemcisi. Arayüz React + Vite ile yazılmıştır; masaüstü kabuğu Electron'dur.

## Gereksinimler
- Node.js 18+ ve npm
- Windows için build alırken PowerShell (`build.ps1`), Linux için `build_linux.sh`

## Kurulum
```bash
npm install
```

## Geliştirme
```bash
npm run dev
```
Vite sunucusunu (`http://localhost:5173`) başlatır ve Electron penceresini açar.

## Derleme
```bash
npm run build          # sadece web arayüzünü derler (dist/)
npm run electron:build # Electron paketini oluşturur (electron-builder)
```

## Lisans
MIT – ayrıntılar için [LICENSE](LICENSE) dosyasına bakın.
