# YTConv

Aplikasi web full-stack **YouTube to MP3 & MP4 Converter** menggunakan **Next.js (App Router)**, **TypeScript**, dan **Tailwind CSS** dengan arsitektur serverless streaming yang siap di-deploy ke **Vercel**.

## Fitur Utama

- **Preview Metadata Otomatis**: Thumbnail, judul, durasi, dan nama channel dimuat otomatis saat tautan valid (`youtube.com`, `youtu.be`, `youtube.com/shorts/...`) ditempelkan.
- **Format & Kualitas**:
  - Audio **MP3**: `128 kbps`, `192 kbps`, `320 kbps`
  - Video **MP4**: `360p`, `720p`, `1080p`
- **Serverless Streaming**: Route Handler `/api/download` mengalirkan file langsung melalui `ReadableStream` tanpa menyimpan file ke disk lokal server.
- **Modular Converter Adapter**: Siap disambungkan ke **Cobalt API** atau **custom yt-dlp/ffmpeg worker** via environment variable (`CONVERTER_API_URL`).
- **Validasi Ketat & Rate Limiting**: Validasi hostname & ID video 11 karakter di client/server + pembatasan request per IP.
- **Dark Mode / Light Mode** & UI responsif mobile-first.

## Menjalankan Secara Lokal

```bash
npm install
cp .env.example .env.local
npm run dev
```

Buka `http://localhost:3000`.
