# Arsip Latis — Museum Mpu Purwa (Web AR)

Website mobile koleksi artefak **Museum Mpu Purwa** yang dibangun persis mengikuti desain dan prototype animasi Figma, dilengkapi **Scan AR Camera** berbasis **MindAR** (image marker kartu artefak → objek 3D `.glb`).

## Fitur Utama
- **Koleksi Artefak (`#/koleksi`)**: 17 kartu artefak (Arca, Prasasti, Arsitektur), filter kategori, dan halaman **Pencarian Artefak** (`#/pencarian`) dengan riwayat pencarian.
- **Detail Kartu (`#/artefak/:slug`)**: Animasi 3D Card Flip otomatis + interaktif (ketuk atau geser untuk membalik depan/belakang & 3D tilt), animasi orbit emas & kilau bintang sesuai Figma, tombol favorit, foto artefak asli, metadata, dan deskripsi sejarah.
- **Scan AR Camera (`#/scan` → `#/scan/kamera`)**:
  - **Tips Scan Kartu** dengan animasi garis pemindai & bingkai sudut bercahaya.
  - **Kamera AR MindAR** (`targets/targets.mind`) yang menampilkan model 3D **`Arca_Dwarapala_1.glb`** berdiri di atas kartu artefak secara real-time (dapat diputar dengan geser jari).
  - Modal panduan **Cara scan kartu** (`?`) & notifikasi **Kartu tidak teridentifikasi**.
  - Alur **Reveal 4,6 detik** (animasi 360° flip, sunburst rays, kilau emas) → **Hasil Scan** → **Detail Kartu**.
- **Cara Main (`#/cara-main/1`..`7`)**: 7 langkah panduan bermain lengkap dengan animasi orbit cincin emas dan indikator titik Smart Animate.

## Deploy ke GitHub → Vercel (Gratis & HTTPS Otomatis)

> Kamera Web AR (MindAR) **wajib berjalan di HTTPS** saat dibuka di HP. Vercel otomatis menyediakan HTTPS.

1. Push folder ini ke repository GitHub Anda:
   ```bash
   git init
   git add .
   git commit -m "Initial Arsip Latis Web AR"
   git branch -M main
   git remote add origin https://github.com/<username>/<nama-repo>.git
   git push -u origin main
   ```
2. Buka [vercel.com](https://vercel.com) → **Add New → Project** → pilih repository GitHub Anda.
3. Pada pengaturan build:
   - **Framework Preset**: `Other`
   - **Build Command**: *(kosongkan)*
   - **Output Directory**: `public` *(sudah diatur otomatis oleh `vercel.json`)*
4. Klik **Deploy**. Setelah selesai, buka URL `https://<nama-proyek>.vercel.app` di HP Anda dan izinkan akses kamera untuk mencoba fitur AR!

## Mengatur Target AR & Model 3D Tambahan
Buka `public/js/data.js` bagian `AR_TARGETS`:
```js
export const AR_TARGETS = [
  { index: 0, slug: 'dwarapala', model: 'models/Arca_Dwarapala_1.glb' },
  { index: 1, slug: 'nandiswara', model: null }
];
```
- `index` mengikuti urutan target kartu saat Anda meng-compile `public/targets/targets.mind`.
- Untuk menambah model 3D artefak lain, simpan file `.glb` ke `public/models/` lalu isi properti `model`.
