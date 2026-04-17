# Sistem Hidup Harman — Vercel Deployment

## Struktur
```
/
├── api/
│   └── sync.js          ← Serverless function (Google Drive sync)
├── public/
│   ├── index.html       ← Halaman utama
│   ├── style.css        ← Semua style
│   └── app.js           ← Semua JavaScript
├── vercel.json          ← Konfigurasi Vercel
└── package.json
```

## Deploy ke Vercel

### 1. Login Vercel
```bash
npm i -g vercel
vercel login
```

### 2. Deploy
```bash
vercel --prod
```
URL akan seperti: `https://sistem-hidup-harman.vercel.app`

### 3. Setup Google OAuth (untuk sync Drive)
1. Buka [console.cloud.google.com](https://console.cloud.google.com)
2. Create project → **APIs & Services → Credentials**
3. Create OAuth 2.0 Client ID → Web application
4. Authorized JavaScript origins: tambahkan URL Vercel-mu
5. Salin **Client ID**
6. Buka aplikasi → klik ☁️ di header → Setup Cloud → masukkan Client ID

## Fitur
- 🧭 Grand Why & Purpose of Life
- 🔭 Visi & Misi (10/5/1 tahun)
- 🎯 Master Goal List
- ⚡ Master Habit List (dengan habit stacking)
- ✅ Habit Tracker harian dengan navigasi ke hari lalu
- 📈 Grafik 5 periode (Harian/Mingguan/Bulanan/Tahunan/Keseluruhan)
- 🔒 Login PIN (tersimpan di browser)
- ☁️ Sync ke Google Drive
