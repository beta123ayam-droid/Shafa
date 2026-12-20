# Folder Spesial: Halaman Pembukaan (animasi garis + ucapan)

Halaman pertama yang dilihat dia. Fotomu diubah jadi gambar garis yang
tergambar sendiri dengan kilau, lalu muncul ucapan kata demi kata, lalu tombol
ke galeri-polaroid.

## Yang diedit: hanya `config.js` dan satu foto
- `foto.jpg`: gambar yang digambar ulang sebagai garis. Bawaan: sketsa tinta
  hitam di kertas putih (`jenisFoto: 'sketsa'`). Kalau pakai foto biasa, ubah
  `jenisFoto: 'foto'` (paling bagus foto berdua atau siluet dengan latar
  polos/gelap, latar ramai membuat garis berantakan). Atur `detail` kalau garis
  kurang pas. Kalau file tidak ada, yang tampil sketsa orang contoh.
- `latar`: gambar latar statis (`latar.jpg`), tanpa animasi. `foto.jpg` sebaiknya dipotong pas di sekitar objek (latar putih polos) karena itu yang digambar animasi di atas latar.
- `tema`: `'hitam-putih'` (bawaan, tema yang dites), `'pastel'`, atau `'samudra'`.
- Tata letak: gambar memenuhi layar, tulisan (judul, nama, pesan, tombol) menumpuk di atasnya, tepat di bawah objek. Pakai gambar potret tegak (sekitar 9:16) dengan ruang kosong di bawah objek, latar putih/krem (bukan berwarna), supaya garis terdeteksi bersih.
- `nama`, `judul`, `pesan`, `tombol`, `galeriUrl` di `config.js`.
- `musik` (opsional): taruh file lagu di folder ini, tulis namanya di config.
  Akan muncul layar "Ketuk untuk mulai" supaya lagu bisa diputar.

## Letak folder
    (folder induk)/
      galeri-polaroid/    aplikasi galeri (Next.js)
      folder-spesial/     folder ini
        index.html        tampilan dan animasi (tidak perlu diedit)
        config.js         nama, pesan, foto, musik, alamat galeri
        foto.jpg          fotomu (kamu tambahkan sendiri)

## Tes di komputer
`foto.js` adalah salinan `foto.jpg`, dan `gambar.js` adalah salinan `gambar_1.jpg`, `gambar_2.jpg`, `gambar_3.jpg`, supaya animasi jalan saat `index.html` diklik dua kali. Kalau kamu ganti salah satu gambar itu, buat ulang salinannya (atau pakai `npx serve` di bawah, tanpa foto.js dan gambar.js).

Jalankan `npm run dev` di `galeri-polaroid`. Buka `index.html` dengan klik dua
kali. Kalau foto tidak muncul karena browser memblokir file lokal, jalankan
`npx serve folder-spesial` lalu buka alamat yang ditampilkan.

## Hosting (proyek Vercel terpisah)
1. Push folder ini ke GitHub, lalu di Vercel: Add New > Project >
   Framework Preset **Other**, tanpa build command. Deploy.
2. Ganti `galeriUrl` di `config.js` dengan alamat Vercel galeri, push lagi.
   Kalau masih `localhost`, tombol tidak akan jalan di HP (muncul pesan peringatan).

## Menghubungkan sebaliknya (opsional)
Di proyek galeri di Vercel, tambahkan environment variable `LANDING_URL`
berisi alamat halaman ini, lalu Redeploy.

## Urutan animasi
Bawaan: tiga tahap sketsa pensil, lalu foto asli menimpa.
1. `gambar_1.jpg` (kerangka kepala) tergambar dari atas ke bawah.
2. `gambar_2.jpg` (karangan bunga dan kerangka badan): hanya guratan baru yang tergambar; garis bantu tahap 1 yang hilang memudar.
3. `gambar_3.jpg` (kerudung dan garis bersih): sama, hanya guratan baru yang tergambar; garis bantu tahap 2 memudar.
4. `foto.jpg` asli menimpa dengan animasi menyapu dari atas ke bawah. Tidak dipakai di tema `pastel`.

Ketiga gambar tahap harus satu ukuran dan satu posisi dengan `foto.jpg` (kertas dan potongan sama). Waktu tiap tahap diatur di `TH` (`index.html`).

Kalau salah satu dari `gambar_1.jpg`, `gambar_2.jpg`, `gambar_3.jpg` tidak ada, dipakai animasi lama dari `foto.jpg` (`garis` di `config.js`):
- `'kontur'` (bawaan): garis luar objek tergambar dulu, lalu garis-garis di dalamnya (wajah, bunga, kain), lalu `foto.jpg` asli menimpa dengan animasi menyapu dari atas ke bawah.
- `'luar'`: hanya garis luar, lalu foto menyapu dari atas.
- `'penuh'`: seluruh goresan tergambar dari atas; saat sampai di muka (`YF` di `index.html`) langsung berganti foto asli.

Pakai foto berlatar putih/terang polos supaya kertasnya tembus pandang.
