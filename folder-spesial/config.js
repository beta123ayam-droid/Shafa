// ===== FILE YANG KAMU EDIT =====
// Ganti teks di dalam tanda kutip. Biarkan tanda kutip dan koma tetap ada.
window.PENGATURAN = {
  // Alamat aplikasi galeri-polaroid (tanpa garis miring di akhir).
  // PENTING: setelah dihosting, WAJIB diganti dengan alamat Vercel galeri,
  // misalnya https://galeri-foto.vercel.app
  // (localhost hanya jalan di komputer yang sedang menjalankan galeri).
  // Tes di komputer: http://localhost:3000
  galeriUrl: 'https://shafa-galeri-polaroid.vercel.app',

  // Foto yang diubah jadi gambar garis. Taruh file-nya di folder ini.
  // Kalau file tidak ada, yang tampil sketsa orang contoh.
  foto: 'foto.jpg',

  // Gambar latar (statis, tanpa animasi). Taruh file-nya di folder ini. Kosongkan ('') kalau tidak mau.
  latar: 'latar.jpg',

  // Warna halaman: 'samudra' (latar samudra hijau-merah yang bergerak, gambar tetap hitam putih), 'hitam-putih' (kertas putih, tinta hitam) atau 'pastel' (latar gelap, garis merah muda-biru).
  tema: 'hitam-putih',

  // Jenis gambar di foto.jpg:
  //   'sketsa' = gambar tinta/pensil hitam di kertas putih (guratannya dipakai langsung).
  //   'foto'   = foto biasa (yang diambil hanya garis tepinya; paling bagus latar polos/gelap).
  jenisFoto: 'sketsa',

  // Isi animasi sketsa:
  //   'kontur' = garis luar objek tergambar dulu, lalu garis-garis di dalamnya, lalu foto asli menimpa dari atas ke bawah.
  //   'luar'  = hanya garis luar objek yang tergambar, lalu foto asli menimpa dari atas ke bawah.
  //   'penuh' = seluruh goresan tergambar dari atas, lalu berganti foto asli mulai dari muka.
  garis: 'kontur',

  // Area yang tidak digambar sketsanya (mata, hidung, mulut, alis): [kiri, atas, kanan, bawah] sebagai pecahan 0-1
  // dari foto.jpg. Kosongkan dengan [] kalau tidak mau. Geser angkanya kalau foto diganti.
  kosongkan: [0.26, 0.17, 0.54, 0.36],

  // Video pembuka (taruh file di folder ini). Diputar paling awal: HP harus landscape,
  // setelah selesai HP diminta kembali potret, baru masuk ke tampilan utama. Kosongkan ('') kalau tidak mau.
  video: 'intro.mp4',

  // Nama dia
  nama: 'Najwa Shafa Az-zahra',

  // Judul di atas nama
  judul: 'Selamat ulang tahun',

  // Kalimat yang muncul kata demi kata. Pakai \n untuk pindah baris.
  pesan: 'selamat ulang tahun shafa walaupun kadang ngeselin tapi lu asik. \n semoga panjang umur, sehat selalu, murah hati,jangan gamon lagi dan jangan marah-marah terus.\n Apa yang udah lu mulai harus lu akhiri.',

  // Tulisan di tombol
  tombol: 'Buka galeri',

  // Opsional: nama file lagu di folder ini (misal 'lagu.mp3').
  // Kalau diisi, muncul layar "Ketuk untuk mulai" supaya lagu bisa langsung diputar.
  musik: '',

  // Banyaknya garis, 0 sampai 1. Naikkan kalau garis terlalu sedikit,
  // turunkan kalau terlalu ramai.
  detail: 0.6
};
