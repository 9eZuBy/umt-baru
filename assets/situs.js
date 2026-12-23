// Pengaturan situs. Edit bagian ini saja untuk mengganti teks, kontak, dan info pembayaran.
const SITUS = {
  nama: 'UMT Academy',
  videoPerkenalan: 'AiBmbdDu6yw', // ID video YouTube (Unlisted) untuk beranda
  whatsapp: '6285961160545',      // format internasional tanpa + dan spasi
  email: 'umt.math.6174@gmail.com',
  instagram: 'https://instagram.com/umt.6174',
  youtube: 'https://youtube.com/@umt6174',
  tiktok: 'https://tiktok.com/@umt6174',

  // ISI DENGAN DATA PEMBAYARAN ASLI ANDA (baris baru dipertahankan)
  infoBayar: 'Transfer ke salah satu:\n\nBANK\nSeaBank : 901165420223\nBRI : 515301015679507\n\nE-WALLET (ShopeePay, GoPay, DANA)\nNomor : 085961160545\n\nAtas nama : RIFKI PARTOGI PANJAITAN',
  waktuAktivasi: 'maksimal 1x24 jam setelah bukti pembayaran diterima',

  // Cadangan bila database sedang tidak bisa dihubungi. Harga resmi tetap dari tabel "paket" di Supabase.
  paketCadangan: [
    { kode: '1-bulan',  nama: 'Paket 1 Bulan',  bulan: 1,  harga: 25000, unggulan: false },
    { kode: '3-bulan',  nama: 'Paket 3 Bulan',  bulan: 3,  harga: 49000, unggulan: true },
    { kode: '12-bulan', nama: 'Paket 12 Bulan', bulan: 12, harga: 99000, unggulan: false }
  ]
};
