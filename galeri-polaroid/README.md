# Galeri Shafa (Telegram + Vercel)

Login tetap sama. File (foto, video, dokumen, maks. 100 MB per file) disimpan di
channel Telegram lewat bot, lalu otomatis disalin ke channel backup. Daftar file
disimpan di Vercel Blob (hanya metadata, bukan isi file).

## Cara kerja singkat
- Browser memotong file jadi bagian 4 MB (batas request Vercel ±4,5 MB). Tiap bagian
  dikirim ke `/api/upload/part`, lalu dikirim bot ke channel utama sebagai satu pesan.
- `/api/upload/finish` meminta Telegram menyalin pesan ke channel backup
  (`copyMessages`, tanpa unggah ulang) dan menulis indeks.
- `/api/file/<id>` menyambung bagian-bagiannya lagi saat dilihat atau diunduh,
  mendukung Range (video bisa digeser). Thumbnail dibuat di browser.
- Enam channel: `MAIN` dan `BACKUP` untuk masing-masing foto, video, dan file.

## Pemasangan
1. **Bot**: di Telegram buka @BotFather, kirim `/newbot`, simpan tokennya.
2. **Admin channel**: jadikan bot admin di keenam channel dengan izin
   *Post messages* dan *Delete messages*.
3. **ID channel**: kirim satu pesan di tiap channel, lalu buka di browser
   `https://api.telegram.org/bot<TOKEN>/getUpdates` dan catat `chat.id`
   (berawalan `-100`). Jangan kirim token ke siapa pun atau ke chat AI.
4. **Blob**: di Vercel buka proyek galeri, Storage, Create, Blob, lalu hubungkan
   ke proyek. `BLOB_READ_WRITE_TOKEN` terisi otomatis.
5. **Environment Variables** (lihat `.env.example`): `LOGIN_PASSWORD`, `SESSION_SECRET`,
   `TG_BOT_TOKEN`, `TG_MAIN_PHOTO`, `TG_MAIN_VIDEO`, `TG_MAIN_FILES`,
   `TG_BACKUP_PHOTO`, `TG_BACKUP_VIDEO`, `TG_BACKUP_FILES`. Variabel `IMAGEKIT_*`
   tidak dipakai lagi. Redeploy setelah mengisi.

## Batas yang perlu diketahui
- Bot hanya boleh mengunduh file sampai 20 MB, makanya file dipecah jadi bagian 4 MB.
- Hapus: indeks langsung dihapus; pesan di channel utama dihapus sebisanya
  (Telegram bisa menolak menghapus pesan lama). Salinan di channel backup tidak dihapus.
- Telegram membatasi kecepatan kirim (sekitar 20 pesan/menit ke satu channel). File 100 MB
  (25 bagian) bisa memakan beberapa menit; bagian yang kena batas diulang otomatis.
- Backup ada di akun Telegram yang sama, jadi bukan cadangan yang sepenuhnya terpisah.
- File dengan ekstensi berbahaya (.exe, .html, .svg, .js, dll.) ditolak, dan file selain
  foto/video/PDF selalu diunduh, tidak dibuka di browser.

## Uji lokal tanpa Telegram asli
    npm install
    node test/run-mock.mjs &          # Telegram palsu di port 9911
    # set env: TG_API_BASE=http://localhost:9911 TG_BOT_TOKEN=TESTTOKEN SHAFA_STORE_DIR=/tmp/shafa
    # dan TG_* channel, SESSION_SECRET, LOGIN_PASSWORD, lalu: npx next dev -p 3010
    node test/e2e.mjs                 # 34 pemeriksaan
