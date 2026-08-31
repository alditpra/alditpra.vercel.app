# Orbit Akademik — SvelteKit + Vercel

Situs akademik hybrid untuk Alditpra, S.Kom., M.Kom. Proyek ini memakai SvelteKit dengan `adapter-vercel`: halaman utama dan shell Drive diprerender, sedangkan isi Google Drive diambil oleh Vercel Function agar kredensial tidak pernah dikirim ke browser.

## Fitur

- Dua halaman prerender: `/` dan `/drive/`, ditambah endpoint server-side `/api/drive`.
- AI Context, Prompt Lab, Model Podium, dan Drive Akademik.
- Filter, pencarian lokal, pagination, Prompt Builder, dan favorit.
- Browser Drive dinamis dengan skeleton loading, error/retry, navigasi folder, breadcrumb, pencarian, serta tampilan grid/list.
- Deep link detail melalui `?context=` atau `?prompt=`.
- Empat palet gelap dengan preferensi tersimpan di browser.
- Navigasi tetap base-safe bila aplikasi ditempatkan di bawah subpath.
- Fallback baca penuh untuk katalog statis; halaman Drive menjelaskan bahwa koneksi dinamis memerlukan JavaScript.
- Metadata Open Graph, Twitter Card, Person JSON-LD, robots, sitemap, dan 404 mandiri.
- Dialog detail dimuat saat dibutuhkan agar JavaScript awal tetap ringkas.
- Font lokal; tidak ada CDN produksi atau pelacak pihak ketiga.

## Persyaratan

- Node.js 22.12 atau lebih baru.
- npm yang mengikuti instalasi Node.js.

## Menjalankan proyek

```bash
npm ci
npm run dev
```

Perintah penting:

```bash
npm run validate        # validasi seluruh data JSON
npm run check           # type-check TypeScript dan Svelte
npm test                # unit test
npm run build           # build Vercel ke .vercel/output/
npm run validate:build  # audit artefak produksi
npm run preview         # preview hasil build
```

Tes browser memerlukan Chromium:

```bash
npx playwright install chromium
npm run test:e2e
```

`test:e2e` membangun situs, menjalankan server statis lokal, lalu menguji interaksi, layout responsif, aksesibilitas, deep link, penyimpanan lokal, fallback tanpa JavaScript, metadata, dan 404.

## Struktur

```text
.
├── src/
│   ├── app.css
│   ├── app.html
│   ├── lib/
│   │   ├── actions/       # efek DOM dengan cleanup
│   │   ├── components/    # katalog, dialog, layout, section, UI
│   │   ├── data/          # sumber konten lokal saat build
│   │   ├── server/        # integrasi Google Drive khusus server
│   │   ├── state/         # state aplikasi dan localStorage
│   │   ├── types/         # tipe data bersama
│   │   └── utils/         # logika murni dan metadata
│   └── routes/            # halaman dan endpoint statis
├── static/                # avatar/logo, font, dan social image
├── schemas/               # kontrak JSON
├── tests/                 # unit dan Playwright
├── tools/                 # validator dan server test
├── svelte.config.js
└── vite.config.ts
```

## Mengelola konten

AI Context, Prompt, profil, navigasi, dan Model Podium berada di `src/lib/data/` dan diimpor saat build. Google Drive menjadi satu-satunya sumber yang diambil saat runtime melalui endpoint milik situs sendiri.

### Drive Akademik

Halaman `/drive/` memuat shell terlebih dahulu dan menampilkan enam kartu skeleton. Setelah JavaScript aktif, browser memanggil `/api/drive`; endpoint mengautentikasi service account di server lalu hanya membaca isi folder yang sedang dibuka. Subfolder dimuat saat dipilih dan folder yang sudah dibuka di-cache selama lima menit di browser. Respons server juga di-cache selama lima menit dengan stale-while-revalidate sepuluh menit, sehingga cold load tidak perlu merayapi seluruh pohon Drive dan perubahan muncul tanpa deploy ulang.

Permintaan subfolder memakai `?folderId=`. Server memeriksa rantai parent hingga `GOOGLE_DRIVE_FOLDER_ID`, sehingga ID folder lain yang kebetulan dapat diakses service account tidak dapat digunakan melalui endpoint situs.

Persiapan Google:

1. Aktifkan Google Drive API pada sebuah proyek Google Cloud.
2. Buat service account dan unduh key JSON-nya.
3. Bagikan hanya folder yang ingin ditampilkan kepada alamat `client_email` service account sebagai **Viewer**.
4. Salin ID folder dari URL Google Drive.

Konfigurasikan environment variable berikut di Vercel:

```text
GOOGLE_DRIVE_FOLDER_ID=ID_FOLDER_YANG_DIBAGIKAN
GOOGLE_DRIVE_ROOT_NAME=Drive Akademik
GOOGLE_SERVICE_ACCOUNT_JSON={isi key JSON service account}
SITE_URL=https://nama-proyek.vercel.app/
```

Salin `.env.example` menjadi `.env` untuk pengembangan lokal. Jangan menambahkan `.env` atau key JSON asli ke Git. `src/lib/data/drive.json` hanya menyimpan label awal untuk shell prerender dan sengaja tidak berisi daftar file produksi.

Endpoint hanya meminta ID, nama, jenis MIME, ukuran, dan tautan buka. `modifiedTime` tidak diminta, sehingga waktu pembaruan tidak tampil. File tetap mengikuti izin Google Drive masing-masing; tautan privat akan meminta pengunjung login ke Google.

### Prompt

Edit `src/lib/data/prompts.json`. Variabel Prompt Builder memakai kurung ganda dan nama alfanumerik/garis bawah:

```json
{
  "id": "prompt-021",
  "featured": false,
  "category": "Akademik",
  "title": "Judul Prompt",
  "summary": "Fungsi singkat prompt.",
  "tags": ["riset", "analisis"],
  "prompt": "Analisis {{topik}} pada bidang {{bidang}}."
}
```

### AI Context

Edit `src/lib/data/contexts.json`:

```json
{
  "id": "context-014",
  "featured": true,
  "type": "Persona",
  "category": "Akademik",
  "title": "Nama Context",
  "summary": "Fungsi singkat context.",
  "tags": ["riset", "akurasi"],
  "lang": "id-ID",
  "context": "Isi context lengkap."
}
```

`type` mendukung `Persona`, `Workflow`, `Guardrail`, dan `Instruction`.

### Profil, navigasi, dan Model Podium

- `profile.json`: identitas, hero, kontak, keahlian, footer, dan social image.
- `navigation.json`: urutan serta visibilitas menu desktop/mobile.
- `model-podium.json`: tiga model podium dan model penonton.

Navigasi bawah pada mobile menampilkan empat kontrol utama: Konteks, Prompt, Model, dan Lainnya. Favorit serta Drive berada di dalam menu Lainnya; urutannya tetap mengikuti `navigation.json`.

Jalankan `npm run validate` setiap kali data berubah. Validator memeriksa schema, ID unik, referensi, URL, batas item, urutan podium, dan variabel prompt.

## Deployment ke Vercel

1. Push proyek ke repository GitHub.
2. Impor repository tersebut dari dashboard Vercel; framework SvelteKit akan terdeteksi otomatis.
3. Tambahkan seluruh environment variable Drive dan `SITE_URL` pada **Settings → Environment Variables**.
4. Deploy. Push berikutnya ke branch produksi akan memicu deployment otomatis.

Untuk domain root Vercel, biarkan `BASE_PATH` kosong. `SITE_URL` harus berupa URL publik absolut dengan garis miring terakhir agar canonical, robots, sitemap, dan Open Graph memakai alamat yang sama. Jika masih memakai host contoh saat build lokal, metadata otomatis menjadi `noindex, nofollow`.

## Penyimpanan dan privasi

Favorit, palet, dan isian Prompt Builder diproses di perangkat pengguna. Kunci yang dipakai adalah `orbit-favorites` dan `orbit-palette`. Isian prompt tidak dikirim ke server. Kredensial Drive hanya tersedia di Vercel Function; bundle browser hanya menerima metadata folder/file yang memang hendak ditampilkan.

## Aset dan merek

`static/profile-cat.png` dipakai sebagai avatar hero, favicon, serta logo header setelah avatar hero terlewati saat menggulir. Logo awal header dan logo footer memakai huruf A berbentuk lingkaran yang dibuat dengan CSS. Lisensi Manrope dan JetBrains Mono tersedia di `static/fonts/`. Glyph provider AI mengikuti aset/panduan merek masing-masing; seluruh merek dagang tetap milik pemiliknya.
