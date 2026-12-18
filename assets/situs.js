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
    infoBayar: `Transfer ke salah satu:

BANK
BRI      : 1234-56-789012-34-5
SeaBank  : 9012 3456 7890
a.n. RIFKI PARTOGI PANJAITAN

E-WALLET (a.n. RIFKI PARTOGI PANJAITAN)
GoPay     : 0812-xxxx-xxxx
OVO       : 0812-xxxx-xxxx
DANA      : 0812-xxxx-xxxx
ShopeePay : 0812-xxxx-xxxx`,
  waktuAktivasi: 'maksimal 1x24 jam setelah bukti pembayaran diterima',

  // Cadangan bila database sedang tidak bisa dihubungi. Harga resmi tetap dari tabel "paket" di Supabase.
  paketCadangan: [
    { kode: '1-bulan',  nama: 'Paket 1 Bulan',  bulan: 1,  harga: 25000, unggulan: false },
    { kode: '3-bulan',  nama: 'Paket 3 Bulan',  bulan: 3,  harga: 49000, unggulan: true },
    { kode: '12-bulan', nama: 'Paket 12 Bulan', bulan: 12, harga: 99000, unggulan: false }
  ]
};
