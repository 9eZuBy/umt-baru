// Gambar khas tiap bab untuk kartu di daftar Materi. Digambar dengan SVG kecil, jadi tidak ada file yang diunduh dari penyimpanan.
// Bab dikenali dari namanya (kategori). Pola yang lebih khusus ditulis lebih dulu, misalnya "Fungsi Kuadrat" sebelum "Fungsi".
// Kelas: p garis putih, e garis emas, r garis redup, d garis putus-putus, P isi putih, E isi emas, R isi redup.
const WARNA_BAB = {
  ungu: ['#7c3aed', '#4c1d95'], biru: ['#2563eb', '#1e3a8a'], magenta: ['#b626c9', '#6b1a75'], toska: ['#0d8f83', '#134e4a'],
  nila: ['#4f46e5', '#312e81'], mawar: ['#d61f4b', '#7f1433'], langit: ['#0c86ad', '#154a60'], hijau: ['#0b8a5f', '#064e3b']
};
const titikBab = (kelas, r, ...xy) => xy.map(([x, y]) => `<circle class="${kelas}" cx="${x}" cy="${y}" r="${r}"/>`).join('');
const garisBab = (kelas, d) => `<path class="${kelas}" d="${d}"/>`;
const teksBab = (x, y, besar, isi, kelas) => `<text class="${kelas || 'P'}" x="${x}" y="${y}" font-size="${besar}">${isi}</text>`;
const GAMBAR_BAB = [
  [/aljabar/i, 'nila', () => '<rect class="R" x="30" y="20" width="44" height="44" rx="6"/><rect class="p" x="30" y="20" width="44" height="44" rx="6"/><rect class="E" x="82" y="20" width="15" height="44" rx="4"/><rect class="P" x="105" y="20" width="15" height="15" rx="4"/>' + teksBab(52, 50, 22, 'x²', 'P miring')],
  [/kalkulus/i, 'langit', () => garisBab('R', 'M46 68V46C64 20 88 24 108 34V68z') + garisBab('r', 'M30 10V76M20 68H134') + garisBab('p', 'M34 60C54 14 84 20 126 40') + garisBab('e', 'M46 68V45M108 68V33')],
  [/eksponen/i, 'ungu', () => garisBab('r', 'M22 72H128') + garisBab('P', 'M28 72v-6h13v6zM49 72V60h13v12zM70 72V48h13v24zM91 72V26h13v46z') + garisBab('e', 'M26 60C62 56 88 42 104 12M96 16l8-4 3 9')],
  [/logaritma/i, 'biru', () => garisBab('r', 'M34 10V76M22 60H132') + garisBab('e', 'M40 76C44 44 66 30 128 22') + titikBab('P', 3.5, [47, 54.7], [80, 31.9]) + garisBab('d', 'M80 32V60') + teksBab(104, 52, 20, 'log')],
  [/kuadrat/i, 'magenta', () => garisBab('r', 'M18 66H134') + garisBab('d', 'M74 8V74') + garisBab('p', 'M42 12C54 74 94 74 106 12') + titikBab('E', 5, [74, 58.5])],
  [/pertidaksamaan|nilai mutlak/i, 'hijau', () => garisBab('p', 'M16 54H138M24 48l-8 6 8 6M130 48l8 6-8 6') + garisBab('E', 'M52 51h50v6H52z') + '<circle class="p" style="fill:#0a6f50" cx="52" cy="54" r="5.5"/><circle class="p" style="fill:#0a6f50" cx="102" cy="54" r="5.5"/>' + teksBab(77, 36, 22, '|x| &lt; a')],
  [/sistem persamaan/i, 'toska', () => garisBab('r', 'M30 10V76M20 66H132') + garisBab('p', 'M34 16L118 70M36 64L120 18') + titikBab('E', 6, [75.2, 42.5])],
  [/program linear/i, 'nila', () => garisBab('R', 'M32 68V28L70 38 98 68z') + garisBab('p', 'M32 10V68H134') + garisBab('p', 'M24 26L122 51M58 24L104 74') + titikBab('E', 5.5, [70.5, 38])],
  [/polinom|suku banyak/i, 'mawar', () => garisBab('r', 'M16 44H138') + garisBab('p', 'M22 74C34 -14 58 0 72 44S104 84 128 12') + titikBab('E', 5, [27.4, 44], [72, 44], [115.8, 44])],
  [/fungsi/i, 'langit', () => '<rect class="R" x="52" y="20" width="50" height="46" rx="10"/><rect class="p" x="52" y="20" width="50" height="46" rx="10"/>' + teksBab(77, 51, 24, 'f', 'P miring') + garisBab('e', 'M34 43h14M43 38l5 5-5 5M106 43h14M115 38l5 5-5 5') + teksBab(25, 48, 16, 'x', 'P miring') + teksBab(130, 48, 16, 'y', 'P miring')],
  [/sigma/i, 'ungu', () => garisBab('e tebal', 'M94 26V18H58L78 43 58 68H94V60') + teksBab(76, 12, 11, 'n', 'P miring') + teksBab(76, 83, 11, 'i = 1', 'P miring')],
  [/barisan|deret/i, 'biru', () => [1, 2, 3, 4].map((n, i) => Array.from({ length: n }, (_, j) => `<rect class="${i === 3 ? 'E' : 'P'}" x="${32 + i * 21}" y="${60 - j * 15}" width="13" height="12" rx="3"/>`).join('')).join('') + garisBab('r', 'M24 76H124')],
  [/induksi/i, 'magenta', () => garisBab('r', 'M18 72H136') + '<g class="P"><rect x="100" y="28" width="8" height="44" rx="2"/><rect x="82" y="28" width="8" height="44" rx="2" transform="rotate(12 86 72)"/><rect x="62" y="28" width="8" height="44" rx="2" transform="rotate(26 66 72)"/></g><rect class="E" x="40" y="28" width="8" height="44" rx="2" transform="rotate(42 44 72)"/>' + garisBab('e', 'M34 22c8-8 20-9 29-3M57 14l6 5-7 4')],
  [/matriks/i, 'toska', () => garisBab('p', 'M50 14H40V72H50M104 14h10V72h-10') + ['2', '5', '1', '3'].map((n, i) => teksBab(62 + (i % 2) * 30, 38 + (i > 1) * 26, 20, n, i % 3 ? 'P' : 'E')).join('')],
  [/logika/i, 'nila', () => '<circle class="R" cx="62" cy="42" r="28"/><circle class="R" cx="94" cy="42" r="28"/>' + garisBab('E', 'M78 19a28 28 0 0 1 0 46a28 28 0 0 1 0-46z') + '<circle class="p" cx="62" cy="42" r="28"/><circle class="p" cx="94" cy="42" r="28"/>' + teksBab(49, 48, 16, 'p', 'P miring') + teksBab(108, 48, 16, 'q', 'P miring')],
  [/trigonometri/i, 'mawar', () => garisBab('R', 'M28 68H112V16z') + garisBab('p', 'M28 68H112V16zM102 68V58h10') + garisBab('e', 'M50 68a22 22 0 0 0-3.5-12') + teksBab(61, 63, 15, 'θ', 'E miring')],
  [/vektor/i, 'langit', () => garisBab('d', 'M100 62L124 24M56 22L124 24') + garisBab('p', 'M32 62H98M90 56l9 6-9 6M32 62L55 24M46 29l10-7 2 12') + garisBab('e', 'M32 62L120 26M109 25l12 0-7 9')],
  [/transformasi/i, 'hijau', () => garisBab('d', 'M77 8V78') + garisBab('P', 'M62 20V62H28z') + garisBab('E', 'M92 20V62h34z') + garisBab('p', 'M66 12c7-5 15-5 22 0M83 7l5 5-7 2')],
  [/lingkaran/i, 'ungu', () => '<circle class="R" cx="68" cy="43" r="30"/><circle class="p" cx="68" cy="43" r="30"/>' + garisBab('p', 'M68 43L89.2 21.8') + garisBab('e', 'M74 6.6L120 52.6') + titikBab('P', 3, [68, 43]) + titikBab('E', 4.5, [89.2, 21.8])],
  [/kerucut/i, 'biru', () => garisBab('p', 'M44 14L102 76M102 14L44 76') + '<ellipse class="p" cx="73" cy="14" rx="29" ry="7"/><path class="p" d="M44 76a29 7 0 0 0 58 0"/><path class="r" d="M44 76a29 7 0 0 1 58 0"/><ellipse class="e" cx="73" cy="28" rx="18" ry="5" transform="rotate(-14 73 28)"/>'],
  [/dimensi|ruang/i, 'magenta', () => garisBab('R', 'M44 30H92V74H44z') + garisBab('r', 'M62 14V58H110M62 58L44 74') + garisBab('p', 'M44 30H92V74H44zM44 30L62 14H110L92 30M110 14V58L92 74') + garisBab('e', 'M44 74L110 14') + titikBab('E', 4, [44, 74], [110, 14])],
  [/limit/i, 'toska', () => garisBab('r', 'M30 8V76M20 68H134') + garisBab('p', 'M34 62C52 58 62 46 73 38M83 31C94 24 106 20 126 18') + '<circle class="e" cx="78" cy="34.5" r="5"/>' + garisBab('d', 'M78 42V68') + garisBab('e', 'M50 34l12 0M57 29l5 5-5 5M106 40H94M99 35l-5 5 5 5')],
  [/turunan|diferensial/i, 'nila', () => garisBab('r', 'M28 8V76M18 68H134') + garisBab('p', 'M34 64C70 64 92 50 106 10') + garisBab('e', 'M56 69.5L112 25.6') + titikBab('E', 5, [80, 50.7])],
  [/integral/i, 'mawar', () => garisBab('R', 'M60 68V32.7C74.5 20.2 87.7 37.3 112 24.2V68z') + garisBab('r', 'M44 68H134') + garisBab('p', 'M50 46C72 6 86 50 126 14M60 32.7V68M112 24.2V68') + garisBab('e tebal', 'M40 16c-9-6-13 2-13 12v28c0 10-4 18-13 12')],
  [/statistik/i, 'langit', () => garisBab('r', 'M22 72H132') + garisBab('P', 'M28 72V60h15v12zM47 72V44h15v28zM66 72V28h15v44zM85 72V44h15v28zM104 72V60h15v12z') + garisBab('e', 'M22 60C48 56 54 16 73.5 16S99 56 126 60')],
  [/pencacahan|kombinatorik/i, 'hijau', () => garisBab('p', 'M34 43L68 22M34 43L68 64M68 22L104 12M68 22L104 32M68 64L104 54M68 64L104 76') + titikBab('E', 6, [34, 43]) + titikBab('P', 5, [68, 22], [68, 64]) + titikBab('P', 4, [104, 12], [104, 32], [104, 54], [104, 76])],
  [/peluang|probabilitas/i, 'ungu', () => '<g transform="rotate(-10 58 46)"><rect class="P" x="36" y="24" width="44" height="44" rx="9"/><g fill="#5b21b6">' + [[47, 35], [69, 35], [58, 46], [47, 57], [69, 57]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4"/>`).join('') + '</g></g><g transform="rotate(14 106 32)"><rect class="E" x="90" y="16" width="32" height="32" rx="7"/><g fill="#5b21b6"><circle cx="99" cy="25" r="3"/><circle cx="106" cy="32" r="3"/><circle cx="113" cy="39" r="3"/></g></g>']
];
// Mengembalikan { warna, src } untuk nama bab, atau null kalau belum ada gambarnya (kartu memakai ikon buku seperti biasa).
function gambarBab(nama) {
  const b = GAMBAR_BAB.find(([pola]) => pola.test(nama));
  if (!b) return null;
  const gaya = 'path,rect,circle,ellipse{stroke-linecap:round;stroke-linejoin:round}.p,.e,.r,.d{fill:none;stroke:#fff;stroke-width:2.6}.e{stroke:#fbbf24;stroke-width:3}.tebal{stroke-width:5}.r{stroke:rgba(255,255,255,.38);stroke-width:2}.d{stroke:rgba(255,255,255,.6);stroke-width:2;stroke-dasharray:1 5}.P{fill:#fff}.E{fill:#fbbf24}.R{fill:rgba(255,255,255,.18)}text{font-family:Georgia,"Times New Roman",serif;font-weight:700;text-anchor:middle}.miring{font-style:italic}';
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><style>' + gaya + '</style>' + b[2]() + '</svg>';
  return { warna: WARNA_BAB[b[1]], src: 'data:image/svg+xml,' + encodeURIComponent(svg) };
}
