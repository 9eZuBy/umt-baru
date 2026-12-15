# UMTacademy versi sederhana

1. Buat proyek di supabase.com.
2. SQL Editor: tempel seluruh isi `supabase.sql`, klik Run. (Kalau tabel `members` sudah pernah dibuat, jalankan hanya bagian yang belum.)
3. Authentication > Sign In / Providers > Email: matikan "Confirm email" (hanya untuk uji coba).
4. Storage > materi-pro: unggah `contoh-materi.html`.
5. Isi `assets/config.js` dengan Project URL dan publishable key.
6. Buat repo GitHub BARU, unggah semua file ini, aktifkan Settings > Pages (branch main).
7. Uji: daftar, masuk, buka PRO (harus tertulis "belum aktif").
8. Table Editor > members: isi `aktif_sampai` (misalnya 2027-12-31), muat ulang halaman PRO. Materi harus muncul.

Belum ada: reset sandi, notifikasi Telegram, unggah bukti bayar. Ditambahkan setelah inti ini berjalan.
