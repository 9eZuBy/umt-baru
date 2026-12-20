// Fungsi bersama. Dimuat setelah config.js dan situs.js.
// Membuat elemen tanpa innerHTML supaya data dari database aman.
function h(tag, atribut, ...anak) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(atribut || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const a of anak.flat()) if (a != null && a !== false) e.append(a.nodeType ? a : document.createTextNode(a));
  return e;
}
const rupiah = (n) => 'Rp' + Number(n).toLocaleString('id-ID');
const tanggal = (iso) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
const sisaHari = (iso) => Math.ceil((new Date(iso) - Date.now()) / 864e5);
const idYoutube = (s) => (/^[\w-]{11}$/.test(s) ? s : null);
const idDrive = (s) => (/^[\w-]{10,80}$/.test(s) ? s : null);

// Hanya izinkan tujuan internal yang dikenal setelah login.
function tujuanAman(next, cadangan) {
  return ['dashboard', 'join'].includes(next) ? '../' + next + '/' : cadangan;
}
const param = (k) => new URLSearchParams(location.search).get(k);

// Ambil paket dari database; jika gagal pakai cadangan.
async function muatPaket() {
  try {
    const { data, error } = await db.from('paket').select('kode,nama,bulan,harga,unggulan').order('urutan');
    if (!error && data && data.length) return data;
  } catch (e) { /* abaikan */ }
  return SITUS.paketCadangan;
}
const perBulan = (p) => rupiah(Math.round(p.harga / p.bulan));

// Tampilkan menu sesuai status login.
async function tandaiAuth() {
  let user = null;
  try { user = (await db.auth.getUser()).data.user; } catch (e) { /* abaikan */ }
  document.body.classList.add(user ? 'masuk' : 'keluar');
  return user;
}
async function keluar() { await db.auth.signOut(); location.href = location.pathname.includes('/dashboard') ? '../' : './'; }

// Sesi: satu akun hanya untuk satu perangkat (yang terakhir masuk).
function idSesi(sesi) {
  try { return JSON.parse(atob(sesi.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).session_id || null; }
  catch (e) { return null; }
}
async function ambilSesi() { try { await db.rpc('ambil_sesi'); } catch (e) { /* abaikan */ } }

function pesanError(e) {
  const m = (e && e.message) || '';
  if (/Invalid login/i.test(m)) return 'Email atau kata sandi salah.';
  if (/already registered|already been registered/i.test(m)) return 'Email sudah terdaftar. Silakan masuk.';
  if (/Password should be/i.test(m)) return 'Kata sandi minimal 6 karakter.';
  if (/rate limit|too many/i.test(m)) return 'Terlalu banyak percobaan. Tunggu beberapa menit.';
  if (/not confirmed/i.test(m)) return 'Email belum dikonfirmasi. Cek kotak masuk Anda.';
  return m || 'Terjadi kesalahan. Coba lagi.';
}

// Header + footer dipakai bersama agar konsisten.
function pasangKerangka(root) {
  const awal = root === '' ? '' : root;
  const header = h('header', { class: 'atas' }, h('div', { class: 'wrap' },
    h('a', { class: 'logo', href: awal || './' }, h('img', { src: root + 'assets/logo-192.png', alt: 'Logo UMT Academy', width: '40', height: '40' }), h('span', {}, 'UMT', h('b', {}, 'academy'))),
    h('nav', { class: 'menu' },
      root === '' ? h('a', { class: 'tautan', href: '#paket' }, 'Paket') : null,
      root === '' ? h('a', { class: 'tautan', href: '#faq' }, 'FAQ') : null,
      h('a', { class: 'btn kecil garis', 'data-auth': 'keluar', href: root + 'login/' }, 'Masuk'),
      h('a', { class: 'btn kecil', 'data-auth': 'keluar', href: root + 'join/' }, 'Beli akses'),
      h('a', { class: 'btn kecil', 'data-auth': 'masuk', href: root + 'dashboard/' }, 'Dashboard'))));
  document.body.prepend(header);
  const f = $('#footer');
  if (f) f.replaceWith(h('footer', { class: 'bawah' }, h('div', { class: 'wrap' },
    h('div', {}, '© ' + new Date().getFullYear() + ' ' + SITUS.nama + '. Belajar matematika sampai paham.'),
    h('div', { class: 'sosial' },
      h('a', { href: 'https://wa.me/' + SITUS.whatsapp, target: '_blank', rel: 'noopener' }, 'WhatsApp'),
      h('a', { href: SITUS.instagram, target: '_blank', rel: 'noopener' }, 'Instagram'),
      h('a', { href: SITUS.youtube, target: '_blank', rel: 'noopener' }, 'YouTube'),
      h('a', { href: SITUS.tiktok, target: '_blank', rel: 'noopener' }, 'TikTok'),
      h('a', { href: 'mailto:' + SITUS.email }, 'Email')))));
}
