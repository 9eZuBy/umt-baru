// Isi yang ditampilkan di halaman depan. Setiap kali materi, video, e-book, atau kartu latihan baru tayang, tambahkan judulnya di sini.
// Jumlah materi dan jumlah soal di halaman depan dihitung otomatis dari daftar ini.
const ISI = {
  soalPerKuis: 7,          // setiap materi dan setiap video punya 7 soal kuis
  soalPerLatihan: 10,      // setiap topik latihan punya 10 soal
  bab: [
    { nama: 'Eksponen', materi: ['Pengantar: Apa Itu Pangkat?', 'Sifat-sifat Pangkat', 'Pangkat Nol dan Pangkat Negatif', 'Bentuk Akar', 'Pangkat Pecahan', 'Fungsi Eksponen dan Grafiknya', 'Persamaan Eksponen', 'Pertidaksamaan Eksponen', 'Penerapan Eksponen'] },
    { nama: 'Logaritma', materi: ['Pengantar: Apa Itu Logaritma?', 'Menghitung Nilai Logaritma', 'Sifat-sifat Logaritma', 'Mengubah Basis Logaritma', 'Fungsi Logaritma dan Grafiknya', 'Persamaan Logaritma', 'Pertidaksamaan Logaritma', 'Penerapan Logaritma'] },
    { nama: 'Persamaan dan Fungsi Kuadrat', materi: ['Pengantar Persamaan Kuadrat', 'Pemfaktoran Persamaan Kuadrat', 'Kuadrat Sempurna dan Rumus ABC', 'Diskriminan dan Jenis Akar', 'Jumlah dan Hasil Kali Akar', 'Fungsi Kuadrat dan Grafiknya', 'Menyusun Fungsi Kuadrat dari Grafik', 'Pertidaksamaan Kuadrat', 'Penerapan Nilai Maksimum dan Minimum'] },
    { nama: 'Sistem Persamaan', materi: ['Pengantar Sistem Persamaan', 'Metode Substitusi dan Eliminasi', 'Banyaknya Penyelesaian Sistem Linear', 'Sistem Persamaan Linear Tiga Variabel', 'Menyusun Sistem dari Soal Cerita', 'Sistem Persamaan Linear dan Kuadrat', 'Sistem Dua Persamaan Kuadrat'] },
    { nama: 'Pertidaksamaan dan Nilai Mutlak', materi: ['Pertidaksamaan Linear dan Garis Bilangan', 'Pertidaksamaan dengan Banyak Faktor', 'Pertidaksamaan Pecahan', 'Pertidaksamaan Bentuk Akar', 'Nilai Mutlak sebagai Jarak', 'Persamaan Nilai Mutlak', 'Pertidaksamaan Nilai Mutlak'] },
    { nama: 'Program Linear', materi: ['Pertidaksamaan Linear Dua Variabel', 'Sistem Pertidaksamaan Linear', 'Model Matematika dari Soal Cerita', 'Nilai Optimum dengan Titik Pojok', 'Garis Selidik dan Keadaan Khusus'] },
    { nama: 'Fungsi', materi: ['Pengertian Fungsi', 'Domain dan Range', 'Fungsi Komposisi', 'Fungsi Invers', 'Invers Komposisi dan Fungsi Komponen', 'Fungsi Pecahan dan Grafiknya'] },
    { nama: 'Polinomial', belumLengkap: true, materi: ['Pengertian dan Operasi Polinomial', 'Pembagian Polinomial', 'Teorema Sisa'] }   // hapus belumLengkap kalau bab ini sudah selesai
  ],
  // Bab yang belum ada materinya. Kalau sudah tayang, pindahkan ke daftar "bab" di atas.
  babBerikutnya: ['Notasi Sigma', 'Barisan dan Deret', 'Induksi Matematika', 'Matriks', 'Logika', 'Trigonometri', 'Vektor', 'Transformasi Geometri', 'Lingkaran', 'Irisan Kerucut', 'Dimensi Tiga', 'Limit', 'Turunan', 'Integral', 'Statistika', 'Kaidah Pencacahan', 'Peluang'],
  latihan: ['Aljabar', 'Barisan dan Deret', 'Eksponen', 'Fungsi', 'Fungsi Kuadrat', 'Kalkulus', 'Lingkaran', 'Logaritma', 'Matriks', 'Peluang', 'Polinomial', 'Program Linear', 'Sistem Persamaan', 'Statistika', 'Transformasi Geometri', 'Trigonometri', 'Vektor'],
  video: ['Pengantar: Apa Itu Pangkat?', 'Sifat-sifat Pangkat', 'Pangkat Nol dan Pangkat Negatif', 'Bentuk Akar', 'Akar Sekawan', 'Pangkat Pecahan', 'Fungsi Eksponen dan Grafiknya', 'Persamaan Eksponen', 'Pembuktian Sifat Penjumlahan Sinus Dua Sudut', 'Pembuktian Aturan Cosinus'],
  ebook: ['Aljabar Elementer', 'Pertidaksamaan Aljabar', 'Pengantar Kalkulus', 'Logika Matematika']
};
