// Dashboard anggota. Semua data dibatasi oleh aturan keamanan (RLS) di database.
const MENU = [['beranda','Beranda'],['materi','Materi'],['video','Video'],['latihan','Latihan'],['ebook','E-book'],['akun','Akun']];
const S = { user: null, member: null, konten: [], progres: new Map(), aktif: false, scroll: {}, soal: [], jawab: new Map(), kesulitan: 0, topik: '', sid: null, sesiLain: false, pilih: new Map() };
const TINGKAT = { 1: 'Mudah', 2: 'Sedang', 3: 'Sulit' };
const isi = () => $('#isi');
const ganti = (...anak) => isi().replaceChildren(...anak.flat().filter(Boolean));

async function mulai() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) { location.replace('../login/?next=dashboard'); return; }
  S.user = user;
  document.body.prepend(h('header', { class: 'atas atas-dash' }, h('div', { class: 'wrap' },
    h('a', { class: 'logo', href: '../' }, h('img', { src: '../assets/logo-192.png', alt: 'Logo UMT Academy', width: '40', height: '40' }), h('span', {}, 'UMT', h('b', {}, 'academy'))),
    h('nav', { class: 'menu' }, h('a', { class: 'tautan', href: '../' }, 'Beranda situs'), h('button', { class: 'btn kecil garis', onclick: keluar }, 'Keluar')))));
  pasangIngatTab();
  $('#samping').append(...MENU.map(([k, t]) => h('a', { href: '#' + k, 'data-k': k }, ikonGaris(k), h('span', {}, t))));
  const { data: { session } } = await db.auth.getSession();
  S.sid = session ? idSesi(session) : null;
  const { data: m } = await db.from('members').select('*').maybeSingle();
  S.member = m || {};
  S.sesiLain = !!(m && m.sesi_id && S.sid && m.sesi_id !== S.sid);
  S.aktif = !S.sesiLain && !!(m && m.aktif_sampai && new Date(m.aktif_sampai) > new Date());
  if (S.aktif) {
    const [k, p] = await Promise.all([
      db.from('konten').select('id,jenis,judul,deskripsi,kategori,urutan,tipe,sumber').order('urutan'),
      db.from('progres').select('konten_id,selesai,terakhir_dibuka')
    ]);
    S.konten = k.data || [];
    (p.data || []).forEach(r => S.progres.set(r.konten_id, r));
  }
  await muatTunggu();
  addEventListener('hashchange', arah);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') cekSesi(); });
  setInterval(() => { if (document.visibilityState === 'visible') cekSesi(); }, 15000);
  window.addEventListener('focus', cekSesi);
  // kabar langsung dari server saat akun masuk di perangkat lain (butuh Realtime aktif; kalau belum, pengecekan tiap 15 detik tetap jalan)
  try {
    db.channel('sesi-' + user.id)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'members', filter: 'id=eq.' + user.id },
        (p) => { const b = p && p.new; if (b && b.sesi_id && S.sid && b.sesi_id !== S.sid && !S.sesiLain) { S.sesiLain = true; S.aktif = false; arah(); } })
      .subscribe();
  } catch (e) { /* abaikan */ }
  arah();
}

// Bila akun ini dipakai masuk di perangkat lain, sesi ini ditolak.
async function cekSesi() {
  if (S.sesiLain || !S.sid) return;
  const { data } = await db.from('members').select('sesi_id').maybeSingle();
  if (data && data.sesi_id && data.sesi_id !== S.sid) { S.sesiLain = true; S.aktif = false; arah(); }
}

function halSesiLain() {
  ganti(h('div', { class: 'kotak kunci' }, h('div', { class: 'ik' }, ikonGaris('hp')),
    h('h2', {}, 'Akunmu sedang dipakai di perangkat lain'),
    h('p', { class: 'redup', style: 'margin:8px auto 18px;max-width:460px' }, 'Satu akun hanya untuk satu pengguna dan satu perangkat pada satu waktu. Ada yang baru masuk dengan akun ini di perangkat lain, jadi sesi di sini dihentikan. Kalau itu kamu, masuk lagi di sini. Kalau bukan kamu, segera ganti kata sandi.'),
    h('div', { style: 'display:flex;gap:10px;justify-content:center;flex-wrap:wrap' },
      h('button', { class: 'btn emas', onclick: async () => { await db.auth.signOut(); location.href = '../login/?next=dashboard'; } }, 'Keluar & masuk lagi'))));
}

// Ingat tampilan terakhir tiap tab (Materi, Video, Latihan, E-book). Disimpan di browser: tidak memakai egress.
const TABS = ['materi', 'video', 'latihan', 'ebook'];
const kunciTab = () => 'umt:tab:' + (S.user ? S.user.id : '');
function bacaTab() { try { return JSON.parse(localStorage.getItem(kunciTab()) || '{}') || {}; } catch (e) { return {}; } }
function tulisTab(o) { try { localStorage.setItem(kunciTab(), JSON.stringify(o)); } catch (e) { /* penyimpanan penuh atau dimatikan */ } }
function catatTab(tab, nilai) { const o = bacaTab(); if (nilai) o[tab] = nilai; else delete o[tab]; tulisTab(o); }
function catatRun(r) { const o = bacaTab(); o.run = r; tulisTab(o); }
function hapusRun() { const o = bacaTab(); if (o.run) { delete o.run; tulisTab(o); } }
function hashValid(hs) {
  const [k, ...r] = String(hs || '').replace(/^#/, '').split('/'); let id = r.join('/'); try { id = decodeURIComponent(id); } catch (e) { /* biarkan */ }
  if (k === 'lihat' || k === 'kuis' || k === 'buku') return S.konten.some(x => x.id === id);
  if (k === 'seri') return S.konten.some(x => x.jenis === 'materi' && (x.kategori || 'Umum') === id);
  return false;
}
function pasangIngatTab() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('.samping a[data-k], a[data-resume]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    const tab = a.dataset.k || a.dataset.resume;
    if (!TABS.includes(tab)) return;
    const sekarang = (document.querySelector('.samping a.on') || {}).dataset;
    if (sekarang && sekarang.k === tab) {              // menekan tab yang sedang aktif = kembali ke daftarnya
      catatTab(tab, null);
      if (tab === 'latihan') { hapusRun(); if (S.soal && location.hash === '#latihan') { e.preventDefault(); daftarLatihan(); } }
      return;
    }
    if (tab === 'latihan') { S.lanjutLatihan = true; return; }
    const simpan = bacaTab()[tab];
    if (simpan && hashValid(simpan)) { e.preventDefault(); location.hash = simpan.slice(1); }
    else if (simpan) catatTab(tab, null);
  });
}

function arah() {
  const [k, ...sisa] = (location.hash.slice(1) || 'beranda').split('/');
  let id = sisa.join('/'); try { id = decodeURIComponent(id); } catch (e) { /* biarkan */ }
  document.body.style.overflow = '';
  const menuAktif = k === 'lihat' || k === 'kuis' ? (S.konten.find(x => x.id === id) || {}).jenis : k === 'seri' ? 'materi' : k === 'buku' ? 'ebook' : k;
  document.querySelectorAll('.samping a').forEach(a => a.classList.toggle('on', a.dataset.k === menuAktif));
  if (S.aktif && !S.sesiLain && TABS.includes(menuAktif)) { if (['lihat', 'seri', 'buku', 'kuis'].includes(k)) catatTab(menuAktif, location.hash); else if (k === menuAktif && k !== 'latihan') catatTab(menuAktif, null); }
  scrollTo(0, 0);
  if (S.sesiLain) return halSesiLain();
  if (k === 'akun') return halAkun();
  if (k === 'beranda' || !MENU.some(m => m[0] === k) && !['lihat', 'seri', 'buku', 'kuis'].includes(k)) return halBeranda();
  if (!S.aktif) return halKunci();
  if (k === 'lihat') return halLihat(id);
  if (k === 'seri') return halSeri(id);
  if (k === 'buku') return halBuku(id);
  if (k === 'kuis') return halKuis(id);
  if (k === 'latihan') return halLatihan();
  return halDaftar(k);
}

// Pesanan yang belum dibayar: info pembayaran dan tombol WhatsApp tetap bisa dibuka lagi setelah halaman pesanan ditutup.
async function muatTunggu() {
  try {
    const { data } = await db.from('pesanan').select('kode,paket,harga,status,dibuat').eq('status', 'menunggu').order('dibuat', { ascending: false }).limit(1);
    S.tunggu = (data || []).find(o => o.status === 'menunggu') || null;
  } catch (e) { S.tunggu = null; }
}
function kartuBayar(o) {
  const paket = 'Paket ' + String(o.paket).replace(/-/g, ' ');
  const wa = 'https://wa.me/' + SITUS.whatsapp + '?text=' + encodeURIComponent('Halo Admin UMTacademy, saya ingin mengonfirmasi pembayaran.\n\nKode pesanan: ' + o.kode + '\nPaket: ' + paket + '\nTotal: ' + rupiah(o.harga) + '\nEmail akun: ' + S.user.email + '\n\nBerikut saya lampirkan bukti pembayarannya. Mohon dicek dan diaktifkan aksesnya. Terima kasih.');
  return h('section', { class: 'kotak', style: 'max-width:640px;margin:20px 0' }, h('span', { class: 'badge tunggu' }, 'Menunggu pembayaran'),
    h('h2', { style: 'margin:10px 0 4px;font-size:1.4rem' }, 'Selesaikan pembayaranmu'),
    h('p', { class: 'redup', style: 'margin-bottom:14px' }, 'Transfer sesuai total, lalu kirim bukti dan kode pesanan lewat WhatsApp.'),
    h('div', { class: 'kode' }, o.kode),
    h('div', { style: 'margin-top:12px' }, h('div', { class: 'baris' }, h('span', { class: 'redup' }, 'Paket'), h('b', {}, paket)),
      h('div', { class: 'baris' }, h('span', { class: 'redup' }, 'Total bayar'), h('b', { class: 'emas' }, rupiah(o.harga)))),
    h('div', { class: 'info-bayar' }, SITUS.infoBayar),
    h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;margin:14px 0' },
      h('a', { class: 'btn emas', href: wa, target: '_blank', rel: 'noopener' }, 'Konfirmasi via WhatsApp'),
      h('a', { class: 'btn garis', href: '../join/?paket=' + encodeURIComponent(o.paket) }, 'Ganti paket')),
    h('p', { style: 'font-size:.9rem;margin-bottom:8px' }, 'Setelah WhatsApp terbuka, lampirkan foto atau tangkapan layar bukti transfer, lalu kirim.'),
    h('p', { class: 'redup', style: 'font-size:.9rem' }, 'Sudah mengirim bukti? Akses aktif ' + SITUS.waktuAktivasi + '. Muat ulang halaman ini untuk melihat statusnya.'));
}

function halKunci() {
  const exp = S.member.aktif_sampai;
  if (S.tunggu) { ganti(h('h1', {}, exp ? 'Masa aksesmu sudah berakhir' : 'Akses belum aktif'), kartuBayar(S.tunggu)); return; }
  ganti(h('div', { class: 'kotak kunci' }, h('div', { class: 'ik' }, ikonGaris('kunci')),
    h('h2', {}, exp ? 'Masa aksesmu sudah berakhir' : 'Akses belum aktif'),
    h('p', { class: 'redup', style: 'margin:8px 0 18px' }, exp ? 'Berakhir pada ' + tanggal(exp) + '. Progres belajarmu tetap tersimpan.' : 'Pilih paket untuk membuka materi, video, dan latihan soal.'),
    h('a', { class: 'btn emas', href: '../join/' }, exp ? 'Perpanjang akses' : 'Beli akses')));
}

// Ikon garis (SVG statis, bukan data pengguna) supaya bentuknya sama di semua perangkat.
const GARIS = {
  beranda: 'M4 11l8-7 8 7v8.500a1 1 0 0 1-1 1h-4.500V14h-5v6.500H5a1 1 0 0 1-1-1z',
  akun: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20.500c.6-3.700 3.600-6 7.500-6s6.900 2.300 7.500 6',
  kunci: 'M6 10.500h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zM8 10.500V8a4 4 0 0 1 8 0v2.500M12 14.500v2.500',
  hp: 'M8 2.500h8a1.500 1.500 0 0 1 1.500 1.500v16a1.500 1.500 0 0 1-1.500 1.500H8A1.500 1.500 0 0 1 6.500 20V4A1.500 1.500 0 0 1 8 2.500zM11 18.500h2',
  putar: 'M8 5.500v13l10.500-6.500z',
  daftar: 'M5 7h14M5 12h14M5 17h14',
  materi: 'M12 6.5C10 5 7 4.5 3.5 4.5v13c3.5 0 6.500.5 8.500 2 2-1.500 5-2 8.500-2v-13C17 4.500 14 5 12 6.500zM12 6.500v13',
  video: 'M4 5.500h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1zM10 9.200v5.600l4.800-2.800z',
  latihan: 'M4 20h4L19 9a2.100 2.100 0 0 0-3-3L5 17zM14 8l3 3M13 20h7',
  ebook: 'M6 3.500h12.500v17H6.500A2 2 0 0 1 4.500 18.500V5A1.500 1.500 0 0 1 6 3.500zM4.500 18.500a2 2 0 0 1 2-2h12M9 7.500h5.500',
  waktu: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 7.500V12l3 2',
  kuis: 'M8 4.500H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-14a1 1 0 0 0-1-1h-2M9 3.500h6v3H9zM9 13.500l2 2 4-4.500',
  kanan: 'M9 5.500l6.500 6.500L9 18.500'
};
function ikonGaris(n) {
  const N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'), p = document.createElementNS(N, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ig ig-' + n); s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', GARIS[n]); s.append(p); return s;
}

// Isi yang ditawarkan di banner: yang terakhir dibuka dan belum selesai; kalau sudah selesai, yang berikutnya.
function pilihLanjut() {
  const sudah = (k) => !!(S.progres.get(k.id) || {}).selesai;
  const terakhir = [...S.progres.values()].filter(p => p.terakhir_dibuka).sort((a, b) => b.terakhir_dibuka.localeCompare(a.terakhir_dibuka))
    .map(p => S.konten.find(k => k.id === p.konten_id)).find(Boolean);
  if (terakhir) {
    if (!sudah(terakhir)) return { k: terakhir, tag: 'Lanjutkan belajar' };
    const u = urutanTampil(terakhir.jenis), n = u.slice(u.indexOf(terakhir) + 1).find(k => !sudah(k));
    if (n) return { k: n, tag: 'Berikutnya untukmu' };
  }
  const k = ['materi', 'video', 'ebook'].flatMap(urutanTampil).find(x => !sudah(x));
  return k ? { k, tag: S.progres.size ? 'Berikutnya untukmu' : 'Mulai dari sini' } : null;
}

async function halBeranda() {
  const nama = (S.member.nama || S.user.email.split('@')[0]).split(' ')[0];
  const sisa = S.aktif ? sisaHari(S.member.aktif_sampai) : 0;
  const hampir = S.aktif && sisa <= 7;
  const kepala = h('div', { class: 'br-kepala' }, h('div', {}, h('h1', {}, 'Halo, ' + nama), h('p', { class: 'redup' }, S.aktif ? 'Mau belajar apa hari ini?' : 'Selamat datang di UMT Academy.')),
    S.aktif ? h('a', { class: 'br-akses' + (hampir ? ' hampir' : ''), href: hampir ? '../join/' : '#akun', title: 'Aktif sampai ' + tanggal(S.member.aktif_sampai) },
      ikonGaris('waktu'), h('span', {}, 'Akses ' + sisa + ' hari lagi'), hampir ? h('b', {}, 'Perpanjang') : null) : null);
  const exp = S.member.aktif_sampai;
  if (!S.aktif && S.tunggu) { ganti(kepala, kartuBayar(S.tunggu)); return; }
  if (!S.aktif) { ganti(kepala, h('div', { class: 'kotak kunci', style: 'margin-top:20px' }, h('h2', {}, exp ? 'Masa aksesmu sudah berakhir' : 'Akses belum aktif'), h('p', { class: 'redup', style: 'margin:8px 0 18px' }, exp ? 'Berakhir pada ' + tanggal(exp) + '. Progres belajarmu tetap tersimpan.' : 'Kamu belum punya paket aktif. Jika sudah membayar, tunggu verifikasi lalu muat ulang halaman ini.'), h('a', { class: 'btn emas', href: '../join/' }, exp ? 'Perpanjang akses' : 'Beli akses'))); return; }

  const sudah = (k) => !!(S.progres.get(k.id) || {}).selesai;
  const total = S.konten.length, selesai = S.konten.filter(sudah).length, persen = total ? Math.round(selesai / total * 100) : 0;
  const pilih = pilihLanjut();
  let banner;
  if (pilih) {
    const k = pilih.k, v = k.jenis === 'video' && k.tipe === 'youtube' ? idYoutube(k.sumber) : null;
    const dibuka = S.progres.has(k.id), kata = { materi: ['Mulai baca', 'Lanjut baca'], video: ['Tonton', 'Lanjut menonton'], ebook: ['Buka e-book', 'Lanjut membaca'] }[k.jenis];
    banner = h('section', { class: 'br-banner' },
      h('div', { class: 'br-teks' }, h('span', { class: 'br-tag' }, pilih.tag), h('h2', {}, k.judul),
        h('p', {}, { materi: 'Materi', video: 'Video', ebook: 'E-book' }[k.jenis] + ' · ' + (k.kategori || 'Umum')),
        h('a', { class: 'btn emas', href: (k.jenis === 'ebook' ? '#buku/' : '#lihat/') + k.id }, kata[dibuka ? 1 : 0])),
      h('div', { class: 'br-gambar' + (v ? ' ada' : '') }, v ? h('img', { src: 'https://i.ytimg.com/vi/' + v + '/mqdefault.jpg', alt: '', referrerpolicy: 'no-referrer' }) : ikonGaris(k.jenis)));
  } else banner = h('section', { class: 'br-banner' }, h('div', { class: 'br-teks' }, h('span', { class: 'br-tag' }, total ? 'Semua selesai' : 'Segera hadir'),
    h('h2', {}, total ? 'Kamu sudah menyelesaikan semua isi' : 'Isi sedang disiapkan'), h('p', {}, 'Asah lagi dengan latihan soal.'), h('a', { class: 'btn emas', href: '#latihan', 'data-resume': 'latihan' }, 'Buka latihan')));

  const angka = (teks) => { const b = h('b', {}, '–'); return [b, h('div', {}, b, h('span', {}, teks))]; };
  const [bJawab, eJawab] = angka('soal dijawab'), [bBenar, eBenar] = angka('jawaban benar');
  const ring = h('div', { class: 'cincin br-cincin', style: '--p:' + persen }, h('span', {}, persen + '%'));
  const ringkas = h('section', { class: 'br-kartu br-ringkas' }, ring,
    h('div', { class: 'br-angka' }, h('div', {}, h('b', {}, selesai + '/' + total), h('span', {}, 'konten selesai')), eJawab, eBenar));

  const baris = (jenis, judul, sel, tot, satuan, dibuka = 0) => {
    const ket = h('small', {}, tot == null ? 'Memuat…' : (dibuka ? dibuka + ' dibuka · ' : '') + sel + ' dari ' + tot + ' ' + satuan), bar = h('i', { style: 'width:' + (tot ? Math.round(sel / tot * 100) : 0) + '%' });
    const el = h('a', { class: 'br-baris', href: '#' + jenis, 'data-resume': jenis }, h('span', { class: 'br-ik' }, ikonGaris(jenis)),
      h('span', { class: 'br-isi' }, h('span', { class: 'br-atas' }, h('b', {}, judul), ket), h('span', { class: 'mini-bar' }, bar)), ikonGaris('kanan'));
    return { el, gagal: () => { ket.textContent = 'Belum bisa dimuat'; }, isi: (s, t) => { ket.textContent = s + ' dari ' + t + ' ' + satuan; bar.style.width = (t ? Math.round(s / t * 100) : 0) + '%'; } };
  };
  const per = (j, judul) => { const a = S.konten.filter(k => k.jenis === j); return baris(j, judul, a.filter(sudah).length, a.length, 'selesai', a.filter(k => S.progres.has(k.id) && !sudah(k)).length).el; };
  const latihan = baris('latihan', 'Latihan', 0, null, 'benar');
  const progres = h('section', { class: 'br-kartu' }, h('h3', {}, 'Progres belajar'), per('materi', 'Materi'), per('video', 'Video'), latihan.el, per('ebook', 'E-book'));
  const kuis = h('section', { class: 'br-kartu', hidden: true });
  const bawah = h('div', { class: 'br-bawah satu' }, progres, kuis);
  ganti(kepala, hampir && S.tunggu ? kartuBayar(S.tunggu) : null, h('div', { class: 'br-atas-grid' }, banner, ringkas), bawah);

  // Angka jawaban dan kuis menyusul supaya halaman langsung tampil.
  try {
    const [j, bank, peta] = await Promise.all([ambilSemua(() => db.from('jawaban').select('soal_id,benar').order('soal_id')), db.from('soal').select('id').is('konten_id', null), muatKuis()]);
    if (j.error || bank.error) throw j.error || bank.error;
    const jawab = j.data || [], benar = new Set(jawab.filter(r => r.benar).map(r => r.soal_id)), dijawab = new Set(jawab.map(r => r.soal_id));
    bJawab.textContent = jawab.length;
    bBenar.textContent = jawab.length ? Math.round(benar.size / jawab.length * 100) + '%' : '–';
    latihan.isi(bank.data.filter(x => benar.has(x.id)).length, bank.data.length);   // dihitung sama seperti di tab Latihan
    // Kuis yang menunggu: isinya sudah selesai dipelajari, atau kuisnya sudah mulai dikerjakan.
    const tunggu = S.konten.filter(k => peta.has(k.id)).map(k => { const ids = peta.get(k.id); return { k, n: ids.length, d: ids.filter(i => dijawab.has(i)).length }; })
      .filter(x => x.d < x.n && (x.d || sudah(x.k))).slice(0, 3);
    if (tunggu.length) {
      kuis.append(h('h3', {}, 'Kuis menunggu'), ...tunggu.map(x => h('a', { class: 'br-baris', href: '#kuis/' + x.k.id }, h('span', { class: 'br-ik emas' }, ikonGaris('kuis')),
        h('span', { class: 'br-isi' }, h('b', { class: 'br-judul' }, x.k.judul), h('small', {}, x.d ? x.n - x.d + ' soal lagi' : x.n + ' soal')), ikonGaris('kanan'))));
      kuis.hidden = false; bawah.classList.remove('satu');
    }
  } catch (e) { latihan.gagal(); }
}

// ---------- Rumus matematika (LaTeX) di deskripsi: $...$ sebaris, $$...$$ satu baris penuh ----------
let katexMuat = null;
function muatKatex() {
  if (window.katex) return Promise.resolve();
  if (!katexMuat) katexMuat = new Promise((ok, gagal) => {
    const V = 'https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/';
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = V + 'katex.min.css'; document.head.append(l);
    const sc = document.createElement('script'); sc.src = V + 'katex.min.js'; sc.onload = ok;
    sc.onerror = () => { katexMuat = null; gagal(new Error('KaTeX gagal dimuat')); }; document.head.append(sc);
  });
  return katexMuat;
}
// Di dalam srcdoc, tautan "#bagian" dianggap alamat dashboard dan malah membuka halaman login. Jadi digulir langsung di tempat.
function siapkanMateri(html) {
  const skrip = '<script>(function(){var lompat=false,kirim=false,tunggu=0;' +
    'function diBawah(){var d=document.documentElement;return innerHeight+scrollY>=d.scrollHeight-30}' +
    'function cek(){if(kirim||lompat||!diBawah())return;clearTimeout(tunggu);tunggu=setTimeout(function(){if(!kirim&&!lompat&&diBawah()){kirim=true;parent.postMessage({umt:"akhir-materi"},"*")}},700)}' +
    '["wheel","touchmove","keydown","mousedown"].forEach(function(n){addEventListener(n,function(){lompat=false;cek()},{passive:true})});addEventListener("scroll",cek,{passive:true});' +
    'document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest(\'a[href^="#"]\');if(!a)return;e.preventDefault();lompat=true;' +
    'var t=document.getElementById(decodeURIComponent(a.getAttribute("href").slice(1)));' +
    'if(t)t.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});});})();<\/script>';
  return html.includes('</body>') ? html.replace('</body>', () => skrip + '</body>') : html + skrip;
}
// Gambar soal (SVG dari database) dipasang sebagai <img> supaya isinya tidak bisa menjalankan skrip.
function gambarSoal(svg) {
  if (!svg) return null;
  const judul = (svg.match(/<title>([^<]*)<\/title>/) || [])[1] || 'Gambar soal';
  return h('img', { class: 'gambar-soal', alt: judul, src: 'data:image/svg+xml,' + encodeURIComponent(svg) });
}
function isiMat(el, teks) {
  el.textContent = teks;
  if (!teks.includes('$')) return el;
  muatKatex().then(() => {
    const anak = []; let akhir = 0, m; const re = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
    while ((m = re.exec(teks))) {
      if (m.index > akhir) anak.push(teks.slice(akhir, m.index));
      const span = document.createElement('span');
      try { katex.render((m[1] || m[2]).trim(), span, { throwOnError: false, displayMode: !!m[1] }); anak.push(span); }
      catch (e) { anak.push(m[0]); }
      akhir = re.lastIndex;
    }
    if (akhir < teks.length) anak.push(teks.slice(akhir));
    el.replaceChildren(...anak);
  }).catch(() => {});
  return el;
}

// Deskripsi panjang: tampil ringkas (3 baris) dengan tombol "Selengkapnya"
function deskripsiLipat(teks) {
  const p = isiMat(h('p', { class: 'redup mat ringkas', style: 'margin:0' }), teks);
  const wadah = h('div', { class: 'desk-lipat', style: 'margin-top:8px' }, p);
  if (teks.length > 140) {
    const t = h('button', { type: 'button', class: 'desk-tombol', 'aria-expanded': 'false' }, h('span', {}, 'Selengkapnya'), h('i', { class: 'chev' }));
    t.onclick = () => { const buka = p.classList.toggle('ringkas') === false; t.firstChild.textContent = buka ? 'Lebih sedikit' : 'Selengkapnya'; t.classList.toggle('terbuka', buka); t.setAttribute('aria-expanded', String(buka)); };
    wadah.append(t);
  } else p.classList.remove('ringkas');
  return wadah;
}

const bukaKonten = (k) => { S.scroll[k.jenis] = scrollY; location.hash = 'lihat/' + k.id; };

function barisVideo(k, no) {
  const p = S.progres.get(k.id);
  const v = k.tipe === 'youtube' ? idYoutube(k.sumber) : null;
  return h('button', { class: 'item video-item', onclick: () => bukaKonten(k) },
    h('span', { class: 'thumb' }, v ? h('img', { src: 'https://i.ytimg.com/vi/' + v + '/mqdefault.jpg', alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : ikonGaris('video'), h('span', { class: 'putar' }, ikonGaris('putar'))),
    h('span', { class: 'isi' }, h('b', {}, (no ? no + '. ' : '') + k.judul), k.deskripsi ? isiMat(h('small', { class: 'mat' }), k.deskripsi) : null,
      p && p.selesai ? h('span', { class: 'lencana-baris' }, h('span', { class: 'badge ok' }, 'Selesai')) : p ? h('span', { class: 'lencana-baris' }, h('span', { class: 'badge buka' }, 'Dibuka')) : null));
}

function barisItem(k, no) {
  const p = S.progres.get(k.id);
  return h('button', { class: 'item', onclick: () => bukaKonten(k) },
    h('span', { class: 'ik' }, ikonGaris(k.jenis)),
    h('span', { class: 'isi' }, h('b', {}, (no ? no + '. ' : '') + k.judul), k.deskripsi ? isiMat(h('small', { class: 'mat' }), k.deskripsi) : null),
    p && p.selesai ? h('span', { class: 'badge ok' }, 'Selesai') : p ? h('span', { class: 'badge buka' }, 'Dibuka') : null);
}

// Urutan yang sama dengan yang tampil di daftar (dikelompokkan per kategori) dipakai untuk tombol sebelumnya/berikutnya.
function kelompok(jenis, daftar) {
  const grup = new Map();
  (daftar || S.konten.filter(k => k.jenis === jenis)).forEach(k => {
    const n = k.kategori || 'Umum';
    if (!grup.has(n)) grup.set(n, []);
    grup.get(n).push(k);
  });
  return grup;
}
const urutanTampil = (jenis) => [...kelompok(jenis).values()].flat();

// Kartu playlist: satu kartu per kategori, thumbnail bertumpuk (3D), klik untuk membuka daftar video berurutan.
const bukaPlaylist = new Set();
function kartuPlaylist(nama, arr, sel, terbuka) {
  const v = arr[0].tipe === 'youtube' ? idYoutube(arr[0].sumber) : null;
  const lanjut = arr.find(k => !(S.progres.get(k.id) || {}).selesai);
  const buka = terbuka || bukaPlaylist.has(nama);
  const isi = h('div', { class: 'daftar playlist-isi', hidden: !buka }, arr.flatMap((k, i) => [barisVideo(k, i + 1), kartuKuis(k)]));
  const panah = h('span', { class: 'panah', 'aria-hidden': 'true' });
  const kepala = h('button', { class: 'item playlist-kepala', 'aria-expanded': String(buka) },
    h('span', { class: 'tumpuk' + (arr.length > 2 ? ' t3' : arr.length > 1 ? ' t2' : '') },
      h('span', { class: 'lapis l2' }), h('span', { class: 'lapis l1' }),
      h('span', { class: 'thumb' }, v ? h('img', { src: 'https://i.ytimg.com/vi/' + v + '/mqdefault.jpg', alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : ikonGaris('video'),
        h('span', { class: 'jml' }, ikonGaris('daftar'), String(arr.length)))),
    h('span', { class: 'isi' }, h('b', {}, nama),
      h('small', {}, arr.length + ' video · ' + sel + '/' + arr.length + ' selesai'),
      h('span', { class: 'mini-bar' }, h('i', { style: 'width:' + Math.round(sel / arr.length * 100) + '%' })),
      h('span', { class: 'lencana-baris' }, sel === arr.length ? h('span', { class: 'badge ok' }, 'Selesai') : sel ? h('span', { class: 'badge buka' }, 'Lanjut: video ' + (arr.indexOf(lanjut) + 1)) : null)),
    panah);
  kepala.classList.toggle('terbuka', buka);
  kepala.onclick = () => {
    const b = isi.hidden; isi.hidden = !b; kepala.classList.toggle('terbuka', b);
    kepala.setAttribute('aria-expanded', String(b)); b ? bukaPlaylist.add(nama) : bukaPlaylist.delete(nama);
  };
  return h('div', { class: 'playlist' }, kepala, isi);
}

// ---------- E-book: rak buku + ingatan halaman (disimpan di browser) ----------
const bacaGet = (id) => { try { return JSON.parse(localStorage.getItem('umt-baca-' + id)) || null; } catch (e) { return null; } };
const bacaSet = (id, v) => { try { localStorage.setItem('umt-baca-' + id, JSON.stringify(v)); } catch (e) { /* abaikan */ } };
// Sampul = halaman pertama PDF, dibuat sekali di browser lalu disimpan (kecil, JPEG) agar tidak mengunduh ulang.
const sampulKey = (k) => 'umt-sampul-' + k.id;
const sampulGet = (k) => { try { const v = JSON.parse(localStorage.getItem(sampulKey(k))); return v && v.s === k.sumber ? v.d : null; } catch (e) { return null; } };
let antrianSampul = Promise.resolve();
function buatSampul(k) {
  const kerja = async () => {
    const [lib, { data: { session } }] = await Promise.all([muatPdfJs(), db.auth.getSession()]);
    if (!session) throw new Error('belum masuk');
    const pdf = await lib.getDocument({ url: k.sumber, httpHeaders: { Authorization: 'Bearer ' + session.access_token },
      disableAutoFetch: true, disableStream: true, rangeChunkSize: 131072 }).promise;
    try {
      const p = await pdf.getPage(1), v1 = p.getViewport({ scale: 1 });
      const vp = p.getViewport({ scale: 420 / v1.width });
      const c = document.createElement('canvas'); c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      await p.render({ canvasContext: ctx, viewport: vp }).promise;
      const d = c.toDataURL('image/jpeg', 0.78); c.width = c.height = 0;
      try { localStorage.setItem(sampulKey(k), JSON.stringify({ s: k.sumber, d })); } catch (e) { /* penyimpanan penuh: tak masalah */ }
      return d;
    } finally { pdf.destroy(); }
  };
  const hasil = antrianSampul.then(kerja);       // satu per satu supaya ringan
  antrianSampul = hasil.catch(() => {});
  return hasil;
}
function elSampul(k) {
  let hue = 0; for (const c of k.judul) hue = (hue * 31 + c.charCodeAt(0)) % 360;
  const p = S.progres.get(k.id), selesai = p && p.selesai;
  const sampul = h('span', { class: 'sampul', style: '--h:' + (250 + hue % 60) },
    h('span', { class: 'sampul-ikon' }, ikonGaris('ebook')), h('span', { class: 'sampul-judul' }, k.judul),
    selesai ? h('span', { class: 'buku-tanda' }, '✓') : null);
  const pasang = (d) => { const img = h('img', { class: 'sampul-img', src: d, alt: '', draggable: 'false' }); sampul.classList.add('ada-gambar'); sampul.prepend(img); };
  if (k.tipe === 'r2') { const d = sampulGet(k); if (d) pasang(d); else buatSampul(k).then(pasang).catch(() => {}); }
  return sampul;
}
const persenBaca = (k) => {
  const p = S.progres.get(k.id), b = bacaGet(k.id);
  return p && p.selesai ? 100 : (b && b.total ? Math.round(b.n / b.total * 100) : 0);
};
function kartuBuku(k) {
  const selesai = (S.progres.get(k.id) || {}).selesai, persen = persenBaca(k);
  return h('button', { class: 'buku', onclick: () => { S.scroll.ebook = scrollY; location.hash = 'buku/' + k.id; }, title: k.judul },
    elSampul(k), h('span', { class: 'buku-judul' }, k.judul),
    h('span', { class: 'buku-info' }, persen ? (selesai ? 'Selesai' : 'Dibaca ' + persen + '%') : 'Belum dibaca'),
    h('span', { class: 'mini-bar' }, h('i', { style: 'width:' + persen + '%' })));
}

// ---------- Materi: kartu seri per kategori -> halaman seri (hero, progres, kartu berurutan) -> baca layar penuh ----------
const hashSeri = (nama) => '#seri/' + encodeURIComponent(nama);
// Penjelasan singkat isi bab, tampil saat kartu bab dibuka. Kuncinya nama kategori (huruf kecil); bab tanpa penjelasan tetap menampilkan daftar materinya.
const RINGKAS_BAB = {
  'eksponen': 'Bab ini membahas perkalian berulang yang ditulis sebagai pangkat, sifat-sifatnya, bentuk akar, serta persamaan dan pertidaksamaan yang memuat pangkat.',
  'logaritma': 'Bab ini membahas cara mencari pangkat yang belum diketahui, sifat-sifat logaritma, serta persamaan, pertidaksamaan, dan penerapannya.',
  'persamaan dan fungsi kuadrat': 'Bab ini membahas cara menyelesaikan persamaan kuadrat, hubungan antara akar-akarnya, serta grafik parabola dan penerapannya.',
  'sistem persamaan': 'Bab ini membahas cara mencari nilai beberapa variabel yang memenuhi dua persamaan atau lebih sekaligus.',
  'pertidaksamaan dan nilai mutlak': 'Bab ini membahas cara mencari semua nilai yang memenuhi sebuah pertidaksamaan, serta arti nilai mutlak sebagai jarak.',
  'program linear': 'Bab ini membahas cara mencari hasil terbesar atau terkecil ketika pilihan kita dibatasi oleh beberapa syarat.',
  'fungsi': 'Bab ini membahas aturan yang memasangkan setiap masukan dengan tepat satu hasil, lalu cara menggabungkan dan membalik aturan itu.',
  'polinomial': 'Bab ini membahas suku banyak, mulai dari operasi dan pembagiannya sampai cara mencari faktor dan akarnya.',
  'notasi sigma': 'Bab ini membahas cara menulis penjumlahan yang panjang secara ringkas, beserta sifat-sifat yang memudahkan perhitungannya.',
  'barisan dan deret': 'Bab ini membahas pola bilangan, cara mencari suku tertentu, dan cara menjumlahkan banyak suku sekaligus.',
  'induksi matematika': 'Bab ini membahas cara membuktikan bahwa sebuah pernyataan berlaku untuk semua bilangan asli.',
  'matriks': 'Bab ini membahas susunan bilangan dalam baris dan kolom, operasinya, serta penggunaannya untuk menyelesaikan sistem persamaan.',
  'logika matematika': 'Bab ini membahas cara menentukan benar atau salahnya sebuah pernyataan dan cara menarik kesimpulan yang sah.',
  'trigonometri': 'Bab ini membahas hubungan antara sudut dan panjang sisi segitiga, lalu memperluasnya ke semua sudut, grafik, dan persamaan.',
  'vektor': 'Bab ini membahas besaran yang mempunyai panjang dan arah, operasinya, serta cara mencari sudut dan proyeksi.',
  'transformasi geometri': 'Bab ini membahas cara memindahkan, mencerminkan, memutar, dan mengubah ukuran bangun pada bidang koordinat.',
  'lingkaran': 'Bab ini membahas sifat-sifat lingkaran, persamaannya pada bidang koordinat, dan garis yang menyinggungnya.',
  'irisan kerucut': 'Bab ini membahas parabola, elips, dan hiperbola, yaitu kurva yang muncul ketika sebuah kerucut dipotong oleh bidang datar.',
  'dimensi tiga': 'Bab ini membahas kedudukan titik, garis, dan bidang di dalam ruang, serta cara menghitung jarak dan sudutnya.',
  'limit': 'Bab ini membahas nilai yang didekati sebuah fungsi, cara menghitungnya dalam berbagai bentuk, dan arti fungsi yang kontinu.',
  'turunan': 'Bab ini membahas laju perubahan sebuah fungsi, aturan untuk menghitungnya, serta penggunaannya pada garis singgung, grafik, dan nilai terbesar atau terkecil.',
  'integral': 'Bab ini membahas kebalikan dari turunan, cara menghitungnya, serta penggunaannya untuk mencari luas daerah dan volume benda putar.',
  'statistika': 'Bab ini membahas cara menyajikan data, mencari nilai yang mewakilinya, mengukur penyebarannya, dan melihat hubungan antara dua data.',
  'kaidah pencacahan': 'Bab ini membahas cara menghitung banyak kemungkinan tanpa menuliskan semuanya, termasuk permutasi dan kombinasi.',
  'peluang': 'Bab ini membahas cara mengukur besarnya kemungkinan suatu kejadian, sampai distribusi binomial dan distribusi normal.',
};
const bukaBab = new Set();   // bab yang sedang dibuka, supaya tetap terbuka saat kembali ke halaman ini
function kartuSeri(nama, arr, sel) {
  const sudah = (k) => !!(S.progres.get(k.id) || {}).selesai;
  const lanjut = arr.find(k => !sudah(k));
  const g = typeof gambarBab === 'function' ? gambarBab(nama) : null;   // gambar khas bab; tanpa itu dipakai ikon buku
  const ringkas = RINGKAS_BAB[nama.toLowerCase()];
  const buka = bukaBab.has(nama);
  const isi = h('div', { class: 'bab-isi', hidden: !buka },
    ringkas ? h('p', {}, ringkas) : null,
    h('b', { class: 'bab-sub' }, 'Isi bab ini'),
    h('ol', { class: 'bab-daftar' }, arr.map((k, i) => h('li', { class: sudah(k) ? 'tuntas' : '' },
      h('span', { class: 'bab-no', 'aria-hidden': 'true' }, sudah(k) ? '✓' : String(i + 1)), h('span', {}, k.judul)))),
    h('button', { class: 'btn emas bab-buka', onclick: () => { S.scroll.materi = scrollY; location.hash = hashSeri(nama).slice(1); } }, 'Buka materi'));
  const kepala = h('button', { class: 'item playlist-kepala seri-kepala', 'aria-expanded': String(buka) },
    h('span', { class: 'tumpuk' + (arr.length > 2 ? ' t3' : arr.length > 1 ? ' t2' : '') + (g ? ' bab' : ''), style: g ? '--b1:' + g.warna[0] + ';--b2:' + g.warna[1] : '' },
      h('span', { class: 'lapis l2' }), h('span', { class: 'lapis l1' }),
      h('span', { class: 'thumb thumb-materi' }, g ? h('img', { src: g.src, alt: '', draggable: 'false' }) : ikonGaris('materi'), h('span', { class: 'jml' }, ikonGaris('daftar'), String(arr.length)))),
    h('span', { class: 'isi' }, h('b', {}, nama),
      h('small', {}, arr.length + ' materi · ' + sel + '/' + arr.length + ' selesai'),
      h('span', { class: 'mini-bar' }, h('i', { style: 'width:' + Math.round(sel / arr.length * 100) + '%' })),
      h('span', { class: 'lencana-baris' }, sel === arr.length ? h('span', { class: 'badge ok' }, 'Selesai') : sel ? h('span', { class: 'badge buka' }, 'Lanjut: materi ' + (arr.indexOf(lanjut) + 1)) : null)),
    h('span', { class: 'panah', 'aria-hidden': 'true' }));
  const kartu = h('div', { class: 'bab-kartu' + (buka ? ' terbuka' : '') }, kepala, isi);
  kepala.classList.toggle('terbuka', buka);
  kepala.onclick = () => {
    const b = isi.hidden; isi.hidden = !b; kartu.classList.toggle('terbuka', b); kepala.classList.toggle('terbuka', b);
    kepala.setAttribute('aria-expanded', String(b)); b ? bukaBab.add(nama) : bukaBab.delete(nama);
  };
  return kartu;
}

function halSeri(nama) {
  const arr = S.konten.filter(k => k.jenis === 'materi' && (k.kategori || 'Umum') === nama);
  if (!arr.length) return halDaftar('materi');
  const sudah = (k) => !!(S.progres.get(k.id) || {}).selesai;
  const sel = arr.filter(sudah).length, persen = Math.round(sel / arr.length * 100);
  const lanjut = arr.find(k => !sudah(k)) || arr[0];
  const mulaiTeks = sel === 0 ? 'Mulai belajar' : sel === arr.length ? 'Baca ulang dari awal' : 'Lanjutkan: ' + lanjut.judul;
  const hero = h('section', { class: 'hero-seri' },
    h('a', { class: 'hero-kembali', href: '#materi' }, '← Semua materi'),
    h('span', { class: 'hero-tag' }, 'Materi'),
    h('h1', {}, nama),
    h('div', { class: 'hero-chip' }, h('span', {}, arr.length + ' materi'), h('span', {}, '✓ ' + sel + ' selesai')),
    h('button', { class: 'btn emas hero-btn', onclick: () => { location.hash = 'lihat/' + (sel === arr.length ? arr[0] : lanjut).id; } }, mulaiTeks));
  const prog = h('div', { class: 'seri-prog' }, h('div', { class: 'pl-info' }, h('span', {}, sel + ' dari ' + arr.length + ' materi selesai'), h('b', {}, persen + '%')),
    h('div', { class: 'bar' }, h('i', { style: 'width:' + persen + '%' })));
  const kartu = arr.flatMap((k, n) => {
    const p = S.progres.get(k.id);
    return [h('article', { class: 'kartu-materi' + (sudah(k) ? ' tuntas' : '') },
      h('span', { class: 'km-no' }, sudah(k) ? '✓' : String(n + 1)),
      h('div', { class: 'km-isi' },
        h('b', {}, k.judul),
        k.deskripsi ? isiMat(h('small', { class: 'mat' }), k.deskripsi) : null,
        h('div', { class: 'km-aksi' },
          h('button', { class: 'btn kecil emas', onclick: () => { location.hash = 'lihat/' + k.id; } }, sudah(k) ? 'Baca lagi' : p ? 'Lanjut baca' : 'Baca materi'),
          sudah(k) ? h('span', { class: 'badge ok' }, 'Selesai') : p ? h('span', { class: 'badge buka' }, 'Dibuka') : null))), kartuKuis(k)];
  });
  ganti(hero, prog, h('h2', { class: 'seri-judul' }, 'Daftar materi'), h('div', { class: 'seri-daftar' }, kartu));
}

function halBuku(id) {
  const k = S.konten.find(x => x.id === id);
  if (!k || k.jenis !== 'ebook') return halDaftar('ebook');
  const selesai = (S.progres.get(k.id) || {}).selesai, persen = persenBaca(k), b = bacaGet(k.id);
  const teksMulai = selesai ? 'Baca ulang' : b && b.n > 1 ? 'Lanjutkan membaca · hal. ' + b.n : 'Mulai Membaca';
  const tSelesai = h('button', { class: 'btn garis', disabled: !!selesai }, selesai ? '✓ Sudah selesai' : 'Tandai selesai');
  tSelesai.onclick = async () => { tSelesai.disabled = true; await simpanProgres(k.id, true); halBuku(id); };
  ganti(
    h('a', { href: '#ebook', class: 'btn kecil garis' }, '← E-book'),
    h('div', { class: 'buku-detail' },
      h('div', { class: 'bd-sampul' }, elSampul(k)),
      h('div', { class: 'bd-isi' },
        h('span', { class: 'badge' }, k.kategori || 'Umum'),
        h('h1', {}, k.judul),
        h('div', { class: 'bd-meta' }, h('span', {}, 'E-book PDF'), h('span', {}, selesai ? '✓ Selesai' : persen ? 'Dibaca ' + persen + '%' : 'Belum dibaca')),
        h('div', { class: 'mini-bar bd-bar' }, h('i', { style: 'width:' + persen + '%' })),
        h('div', { class: 'bd-tombol' }, h('button', { class: 'btn emas besar', onclick: () => { location.hash = 'lihat/' + k.id; } }, teksMulai), tSelesai),
        k.deskripsi ? h('div', { class: 'bd-desk' }, h('h3', {}, 'Tentang e-book ini'), deskripsiLipat(k.deskripsi)) : null)));
}

// Pembaca layar penuh untuk materi & e-book. "Perkecil layar" kembali ke halaman induk (seri / detail buku).
// Muncul saat siswa menggulir sampai akhir materi. Progres baru disimpan kalau siswa menjawab sudah selesai.
async function popupAkhirMateri(k, { sudah, segar, daftar }) {
  const di = location.hash, semua = urutanTampil('materi'), berikut = semua[semua.indexOf(k) + 1];
  let soal = 0, dijawab = 0;
  try {
    const ids = (await muatKuis()).get(k.id) || []; soal = ids.length;
    if (soal) dijawab = (await db.from('jawaban').select('soal_id', { count: 'exact', head: true }).in('soal_id', ids)).count || 0;
  } catch (e) { /* tanpa info kuis, pilihan lain tetap tampil */ }
  if (location.hash !== di || document.querySelector('dialog[open]')) return;
  const lama = sudah(), awal = lama ? '' : 'Sudah, ';
  const dlg = h('dialog', { class: 'konfirmasi selesai-pop', tabindex: '-1', 'aria-labelledby': 'akhir-judul' });
  const tutup = () => { dlg.close(); dlg.remove(); };
  const galat = h('p', { class: 'err', role: 'status', hidden: true }, 'Progres belum tersimpan. Periksa internetmu, lalu coba lagi.');
  const pilihan = [];
  if (soal && dijawab < soal) pilihan.push([dijawab ? 'lanjutkan kuis (' + (soal - dijawab) + ' soal lagi)' : 'kerjakan kuis (' + soal + ' soal)', () => { location.hash = 'kuis/' + k.id; }]);
  if (berikut) pilihan.push(['lanjut ke materi berikutnya', () => { location.hash = 'lihat/' + berikut.id; }]);
  pilihan.push(['kembali ke daftar materi', daftar]);
  const aksi = pilihan.map(([teks, fn], i) => { const t = awal + teks; return h('button', { type: 'button', class: 'btn ' + (i ? 'garis' : 'emas'), onclick: async () => {
    if (!sudah()) {
      const tb = [...dlg.querySelectorAll('button')]; tb.forEach(b => { b.disabled = true; }); galat.hidden = true;
      const ok = await simpanProgres(k.id, true).catch(() => false);
      if (!ok) { tb.forEach(b => { b.disabled = false; }); galat.hidden = false; return; }
      segar();
    }
    tutup(); fn();
  } }, t[0].toUpperCase() + t.slice(1)); });
  dlg.append(h('div', { class: 'pop-cek pop-buku' }, ikonGaris('materi')), h('h3', { id: 'akhir-judul' }, 'Kamu sudah sampai di akhir'),
    h('p', { class: 'redup' }, (lama ? 'Mau ke mana setelah ' : 'Sudah selesai membaca ') + '"' + k.judul.replace(/\?$/, '') + '"?'), galat,
    h('div', { class: 'pop-aksi' }, ...aksi, h('button', { type: 'button', class: 'pop-nanti', onclick: tutup }, lama ? 'Tetap di sini' : 'Belum, masih mau membaca')));
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); tutup(); });
  dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); tutup(); } });   // Esc menutup pop-up saja, bukan materinya
  dlg.addEventListener('click', (e) => { if (e.target === dlg) tutup(); });
  window.addEventListener('hashchange', () => { if (dlg.isConnected) tutup(); }, { once: true });
  document.body.append(dlg); dlg.showModal(); dlg.focus();
}

async function halBaca(k) {
  const id = k.id;
  const induk = k.jenis === 'ebook' ? '#buku/' + id : hashSeri(k.kategori || 'Umum');
  const urut = k.jenis === 'materi' ? S.konten.filter(x => x.jenis === 'materi' && (x.kategori || 'Umum') === (k.kategori || 'Umum')) : [k];
  const sesudah = urut[urut.indexOf(k) + 1];
  const sudah = () => !!(S.progres.get(id) || {}).selesai;
  const area = h('div', { class: 'penampil' }, h('p', { class: 'redup' }, 'Memuat…'));
  const tutup = () => { location.hash = induk.slice(1); };
  const tombol = h('button', { class: 'btn kecil garis' }); const tanyaLanjut = () => { if (k.jenis === 'ebook') { return popupSelesai({ judul: 'E-book selesai dibaca', teks: 'Kerja bagus! Kamu bisa kembali ke halaman buku atau memilih e-book lain.', kembali: { label: 'Kembali ke halaman buku', fn: tutup } }); } const semuaM = urutanTampil('materi'), berikut = semuaM[semuaM.indexOf(k) + 1]; const kembali = { label: 'Kembali ke daftar materi', fn: tutup }; if (!berikut) return popupKonten(id, { judul: 'Materi selesai', teks: 'Ini materi terakhir. Kamu sudah sampai di akhir.', kembali }); const baruKat = (berikut.kategori || 'Umum') !== (k.kategori || 'Umum'); return popupKonten(id, { judul: 'Materi selesai', teks: (baruKat ? 'Kategori berikutnya: ' + (berikut.kategori || 'Umum') + '. Mulai dari ' : 'Berikutnya: ') + '"' + berikut.judul + '".', lanjut: { label: baruKat ? 'Ke kategori ' + (berikut.kategori || 'Umum') : 'Materi berikutnya', fn: () => { location.hash = 'lihat/' + berikut.id; } }, kembali }); };
  const segar = () => {
    tombol.textContent = sudah() ? (sesudah ? 'Berikutnya →' : '✓ Selesai') : 'Tandai selesai';
    tombol.disabled = sudah() && !sesudah;
  };
  tombol.onclick = async () => {
    if (sudah() && sesudah) { location.hash = 'lihat/' + sesudah.id; return; }
    tombol.disabled = true; await simpanProgres(id, true); segar(); tanyaLanjut();
  };
  const tKuis = tombolKuis(k.jenis === 'materi' ? id : null);
  const bingkai = h('div', { class: 'bingkai penuh' },
    h('div', { class: 'penuh-bar' }, judulBar(k.judul), tKuis, tombol, h('button', { class: 'btn kecil emas pb-tutup', title: 'Perkecil layar', 'aria-label': 'Perkecil layar', onclick: tutup }, '✕', h('span', { class: 'pb-teks' }, ' Perkecil layar'))), area);
  const esc = (e) => { if (e.key === 'Escape') tutup(); };
  document.addEventListener('keydown', esc);
  window.addEventListener('hashchange', () => document.removeEventListener('keydown', esc), { once: true });
  ganti(bingkai);
  document.body.style.overflow = 'hidden';
  segar();
  simpanProgres(id, false);
  try {
    if (k.tipe === 'drive') {
      const d = idDrive(k.sumber); if (!d) throw new Error('ID file tidak valid');
      area.replaceChildren(h('iframe', { class: 'materi', src: 'https://drive.google.com/file/d/' + d + '/preview', title: k.judul, allowfullscreen: true }));
    } else if (k.tipe === 'r2') {
      await tampilPdf(k, area);
    } else {
      const { data, error } = await db.storage.from('materi-pro').download(k.sumber);
      if (error) throw error;
      const frame = h('iframe', { class: 'materi', sandbox: 'allow-scripts', title: k.judul, srcdoc: siapkanMateri(await data.text()), allowfullscreen: true });
      const dengar = (e) => {
        if (e.source !== frame.contentWindow || !e.data || e.data.umt !== 'akhir-materi') return;
        window.removeEventListener('message', dengar);      // cukup sekali setiap materi dibuka
        popupAkhirMateri(k, { sudah, segar, daftar: tutup });
      };
      window.addEventListener('message', dengar);
      window.addEventListener('hashchange', () => window.removeEventListener('message', dengar), { once: true });
      area.replaceChildren(frame);
    }
  } catch (e) { area.replaceChildren(h('p', { class: 'err' }, 'Konten tidak bisa dimuat: ' + (e.message || 'coba lagi nanti.'))); }
}

// Pencarian materi: yang tampil adalah materinya, bukan hanya babnya. Semua kata harus ada di judul, penjelasan, atau nama bab.
function hasilCariMateri(q) {
  const rapi = (t) => String(t || '').toLowerCase().replace(/[$\\{}]/g, '');
  const kata = rapi(q).split(/\s+/).filter(Boolean), cocok = (t) => kata.every(w => rapi(t).includes(w));
  const sudah = (k) => !!(S.progres.get(k.id) || {}).selesai;
  const bab = [], judul = [], lain = [];
  kelompok('materi').forEach((arr, nama) => {
    if (cocok(nama)) bab.push(kartuSeri(nama, arr, arr.filter(sudah).length));
    arr.forEach((k, i) => { if (cocok(k.judul)) judul.push([k, nama, i + 1]); else if (cocok(k.judul + ' ' + (k.deskripsi || '') + ' ' + nama)) lain.push([k, nama, i + 1]); });
  });
  const materi = [...judul, ...lain];   // yang judulnya cocok tampil lebih dulu
  if (!materi.length) return [h('p', { class: 'redup' }, 'Tidak ada materi yang cocok dengan "' + q + '". Coba kata lain yang lebih pendek.')];
  return [bab.length ? h('div', { class: 'kat' }, 'Bab') : null, ...bab, h('div', { class: 'kat', role: 'status' }, materi.length + ' materi ditemukan'),
    h('div', { class: 'cari-daftar' }, materi.map(([k, nama, no]) => h('article', { class: 'kartu-materi' + (sudah(k) ? ' tuntas' : '') },
      h('span', { class: 'km-no' }, sudah(k) ? '✓' : String(no)),
      h('div', { class: 'km-isi' }, h('b', {}, k.judul), h('span', { class: 'km-bab' }, 'Bab ' + nama + ' · materi ' + no),
        k.deskripsi ? isiMat(h('small', { class: 'mat' }), k.deskripsi) : null,
        h('div', { class: 'km-aksi' }, h('button', { class: 'btn kecil emas', onclick: () => { location.hash = 'lihat/' + k.id; } }, sudah(k) ? 'Baca lagi' : 'Baca materi'),
          h('a', { class: 'btn kecil garis', href: hashSeri(nama) }, 'Lihat bab'))))))].filter(Boolean);
}

function halDaftar(jenis) {
  const judul = { materi: 'Materi', video: 'Video pembelajaran', ebook: 'E-book' }[jenis];
  const daftar = S.konten.filter(k => k.jenis === jenis);
  const selesaiN = daftar.filter(k => (S.progres.get(k.id) || {}).selesai).length;
  const kotak = h('div', {});
  const cari = h('input', { type: 'search', placeholder: jenis === 'materi' ? 'Cari materi atau bab…' : 'Cari…', 'aria-label': jenis === 'materi' ? 'Cari materi atau bab' : 'Cari' });
  const gambar = () => {
    const q = cari.value.trim().toLowerCase();
    if (jenis === 'materi' && q && daftar.length) { kotak.replaceChildren(...hasilCariMateri(cari.value.trim())); return; }
    const hasil = daftar.filter(k => (k.judul + ' ' + (k.deskripsi || '')).toLowerCase().includes(q));
    kotak.replaceChildren();
    if (!hasil.length) { kotak.append(h('p', { class: 'redup' }, daftar.length ? 'Tidak ada yang cocok.' : 'Belum ada konten di bagian ini.')); return; }
    let no = 0;
    kelompok(jenis, hasil).forEach((arr, nama) => {
      const sel = arr.filter(k => (S.progres.get(k.id) || {}).selesai).length;
      if (jenis === 'video') { kotak.append(kartuPlaylist(nama, arr, sel, !!q)); return; }
      if (jenis === 'ebook') { kotak.append(h('div', { class: 'kat' }, nama + ' · ' + sel + '/' + arr.length + ' selesai'), h('div', { class: 'rak' }, arr.map(kartuBuku))); return; }
      kotak.append(kartuSeri(nama, arr, sel));
    });
  };
  cari.addEventListener('input', gambar);
  ganti(h('h1', {}, judul), daftar.length ? h('p', { class: 'redup' }, selesaiN + ' dari ' + daftar.length + ' selesai') : null, h('div', { class: 'alat' }, cari), kotak); gambar();
  scrollTo(0, S.scroll[jenis] || 0);
}

async function simpanProgres(id, selesai) {
  const baris = { user_id: S.user.id, konten_id: id };
  if (selesai) baris.selesai = true; else baris.terakhir_dibuka = new Date().toISOString();
  const { error } = await db.from('progres').upsert(baris, { onConflict: 'user_id,konten_id' });
  if (!error) S.progres.set(id, { ...(S.progres.get(id) || {}), konten_id: id, ...baris });
  return !error;
}

async function halLihat(id) {
  const k = S.konten.find(x => x.id === id);
  if (!k) return halDaftar('materi');
  if (k.jenis !== 'video') return halBaca(k);
  const semua = urutanTampil(k.jenis);
  const perKat = k.jenis === 'video';               // video: sebelumnya/berikutnya hanya di dalam satu kategori
  const urut = perKat ? semua.filter(x => (x.kategori || 'Umum') === (k.kategori || 'Umum')) : semua;
  const i = urut.findIndex(x => x.id === id);
  const sebelum = urut[i - 1], sesudah = urut[i + 1];
  const katBerikut = perKat && !sesudah ? semua[semua.indexOf(urut[urut.length - 1]) + 1] : null;   // video pertama kategori berikutnya
  const area = h('div', { class: 'penampil' }, h('p', { class: 'redup' }, 'Memuat…'));
  const bars = [];
  let segarkan = null;
  const sudah = () => !!(S.progres.get(id) || {}).selesai;
  const lanjutKe = async () => {
    if (sesudah) { location.hash = 'lihat/' + sesudah.id; return; }
    if (katBerikut) {
      const ya = await konfirmasi({ judul: 'Ini video terakhir di kategori ' + (k.kategori || 'Umum'),
        teks: 'Berikutnya kamu akan masuk ke kategori ' + (katBerikut.kategori || 'Umum') + ', mulai dari video pertama: "' + katBerikut.judul + '".',
        ya: 'Lanjut ke kategori ' + (katBerikut.kategori || 'Umum'), batal: 'Tetap di sini' });
      if (ya) { location.hash = 'lihat/' + katBerikut.id; return; }
      perbarui(); return;
    }
    location.hash = k.jenis;
  };
  const buatBar = () => {
    const tSelesai = h('button', { class: 'btn kecil garis' }, '');
    const tLanjut = h('button', { class: 'btn kecil emas' }, '');
    const sebelumnya = sebelum
      ? h('a', { class: 'btn kecil garis', href: '#lihat/' + sebelum.id }, '← Sebelumnya')
      : h('span', {});
    tSelesai.onclick = async () => { tSelesai.disabled = true; await simpanProgres(id, true); perbarui(); const tujuan = sesudah || katBerikut; const baruKat = !sesudah && katBerikut; popupKonten(id, { judul: 'Video selesai', teks: tujuan ? (baruKat ? 'Kategori berikutnya: ' + (katBerikut.kategori || 'Umum') + '. Mulai dari ' : 'Berikutnya: ') + '"' + tujuan.judul + '".' : 'Ini video terakhir. Kamu sudah sampai di akhir.', lanjut: tujuan ? { label: baruKat ? 'Ke kategori ' + (katBerikut.kategori || 'Umum') : 'Video berikutnya', fn: () => { location.hash = 'lihat/' + tujuan.id; } } : null, kembali: { label: 'Kembali ke daftar video', fn: () => { location.hash = 'video'; } } }); };
    tLanjut.onclick = async () => { tLanjut.disabled = true; if (!sudah()) await simpanProgres(id, true); perbarui(); await lanjutKe(); };
    const el = h('div', { class: 'nav-materi' }, sebelumnya, h('div', { class: 'tengah' }, tombolKuis(id), tSelesai, tLanjut));
    bars.push({ tSelesai, tLanjut });
    return el;
  };
  const perbarui = () => { if (segarkan) segarkan(); bars.forEach(({ tSelesai, tLanjut }) => {
    tSelesai.textContent = sudah() ? '✓ Sudah selesai' : 'Tandai selesai';
    tSelesai.disabled = sudah();
    tLanjut.disabled = false;
    tLanjut.textContent = sesudah ? (sudah() ? 'Berikutnya →' : 'Selesai & lanjut →') : katBerikut ? (sudah() ? 'Kategori berikutnya →' : 'Selesai & kategori berikutnya →') : (sudah() ? 'Kembali ke daftar' : 'Selesai & kembali');
  }); };
  const bingkai = h('div', { class: 'bingkai' });
  const tutup = () => { bingkai.classList.remove('penuh'); document.body.style.overflow = ''; };
  const buka = () => {
    bingkai.classList.add('penuh'); document.body.style.overflow = 'hidden';
    window.addEventListener('hashchange', tutup, { once: true });
  };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && bingkai.classList.contains('penuh')) tutup(); });
  const bilahPenuh = h('div', { class: 'penuh-bar' }, judulBar(k.judul),
    h('button', { class: 'btn kecil emas pb-tutup', title: 'Perkecil layar', 'aria-label': 'Perkecil layar', onclick: tutup }, '✕', h('span', { class: 'pb-teks' }, ' Perkecil layar')));
  bingkai.append(bilahPenuh, area);
  const penuh = h('button', { class: 'btn kecil garis', onclick: buka }, '⛶ Layar penuh');
  if (perKat) {
    const buatPanel = () => {
      const kat = k.kategori || 'Umum';
      const isiBar = h('i'); const teks = h('span', {}), persen = h('b', {});
      const cari = h('input', { type: 'search', placeholder: 'Cari video…', 'aria-label': 'Cari video' });
      const daftar = h('div', { class: 'pl-daftar' });
      const gambar = () => {
        const q = cari.value.toLowerCase();
        daftar.replaceChildren(...urut.map((x, n) => ({ x, n })).filter(({ x }) => x.judul.toLowerCase().includes(q)).map(({ x, n }) => {
          const done = (S.progres.get(x.id) || {}).selesai;
          return h('a', { class: 'pl-item' + (x.id === id ? ' aktif' : ''), href: '#lihat/' + x.id },
            h('span', { class: 'pl-no' }, x.id === id ? ikonGaris('putar') : String(n + 1)), h('span', { class: 'pl-judul' }, x.judul),
            h('span', { class: 'pl-cek' + (done ? ' ok' : ''), 'aria-label': done ? 'Selesai' : 'Belum selesai' }, done ? '✓' : ''));
        }));
        if (!daftar.children.length) daftar.append(h('p', { class: 'redup', style: 'padding:8px' }, 'Tidak ada yang cocok.'));
      };
      cari.addEventListener('input', gambar);
      const segar = () => {
        const n = urut.filter(x => (S.progres.get(x.id) || {}).selesai).length, p = Math.round(n / urut.length * 100);
        teks.textContent = n + ' dari ' + urut.length + ' video selesai'; persen.textContent = p + '%'; isiBar.style.width = p + '%'; gambar();
      };
      segarkan = segar;
      return h('aside', { class: 'pl-panel' }, h('h3', {}, kat), h('div', { class: 'bar' }, isiBar),
        h('div', { class: 'pl-info' }, teks, persen), cari, daftar);
    };
    ganti(
      h('div', { class: 'jejak' }, h('a', { href: '#video', class: 'btn kecil garis' }, '← Kembali'), h('span', { class: 'redup' }, (k.kategori || 'Umum') + ' · video ' + (i + 1) + ' dari ' + urut.length)),
      h('div', { class: 'putar-grid' },
        h('div', { class: 'putar-kiri' }, bingkai,
          h('h1', { style: 'margin:16px 0 8px' }, k.judul),
          k.kategori ? h('span', { class: 'badge' }, k.kategori) : null,
          k.deskripsi ? deskripsiLipat(k.deskripsi) : null,
          h('div', { style: 'margin:16px 0' }, buatBar())),
        buatPanel()));
  } else
  ganti(
    h('div', { class: 'jejak' },
      h('a', { href: '#' + k.jenis, class: 'btn kecil garis' }, '← Daftar ' + ({ materi: 'materi', video: 'video', ebook: 'e-book' }[k.jenis])),
      h('span', { class: 'redup' }, (perKat ? (k.kategori || 'Umum') + ' · ' : '') + (perKat ? 'video ' : '') + (i + 1) + ' dari ' + urut.length)),
    h('h1', { style: 'margin:16px 0 8px' }, k.judul),
    k.kategori ? h('span', { class: 'badge' }, k.kategori) : null,
    k.deskripsi ? deskripsiLipat(k.deskripsi) : null,
    h('div', { style: 'margin:16px 0 12px' }, buatBar()),
    k.tipe === 'youtube' ? null : h('div', { class: 'alat-penuh' }, penuh),
    bingkai,
    h('div', { style: 'margin:18px 0' }, buatBar()));
  perbarui();
  simpanProgres(id, false);
  try {
    if (k.tipe === 'youtube') {
      const v = idYoutube(k.sumber); if (!v) throw new Error('ID video tidak valid');
      area.replaceChildren(h('div', { class: 'video' }, h('iframe', { src: 'https://www.youtube-nocookie.com/embed/' + v + '?rel=0&modestbranding=1&playsinline=1&iv_load_policy=3&autoplay=1', title: k.judul, allowfullscreen: true, allow: 'autoplay;encrypted-media;picture-in-picture' })));
    } else if (k.tipe === 'drive') {
      const d = idDrive(k.sumber); if (!d) throw new Error('ID file tidak valid');
      area.replaceChildren(h('iframe', { class: 'materi', src: 'https://drive.google.com/file/d/' + d + '/preview', title: k.judul, allowfullscreen: true }));
    } else if (k.tipe === 'r2') {
      await tampilPdf(k, area);
    } else {
      const { data, error } = await db.storage.from('materi-pro').download(k.sumber);
      if (error) throw error;
      area.replaceChildren(h('iframe', { class: 'materi', sandbox: 'allow-scripts', title: k.judul, srcdoc: siapkanMateri(await data.text()), allowfullscreen: true }));
    }
  } catch (e) { area.replaceChildren(h('p', { class: 'err' }, 'Konten tidak bisa dimuat: ' + (e.message || 'coba lagi nanti.'))); }
}

// ---------- PDF tertutup (Cloudflare R2 lewat Worker) ----------
let pdfjsMuat = null;
function muatPdfJs() {
  if (pdfjsMuat) return pdfjsMuat;
  const V = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  pdfjsMuat = new Promise((ok, gagal) => {
    const s = document.createElement('script'); s.src = V + 'pdf.min.js';
    s.onload = async () => {
      try {
        const t = await (await fetch(V + 'pdf.worker.min.js')).text();
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([t], { type: 'text/javascript' }));
        ok(window.pdfjsLib);
      } catch (e) { gagal(e); }
    };
    s.onerror = () => gagal(new Error('Penampil PDF tidak bisa dimuat'));
    document.head.appendChild(s);
  });
  pdfjsMuat.catch(() => { pdfjsMuat = null; });
  return pdfjsMuat;
}

async function tampilPdf(k, area) {
  const u = new URL(k.sumber);
  if (u.protocol !== 'https:') throw new Error('Alamat PDF tidak valid');
  const [lib, { data: { session } }] = await Promise.all([muatPdfJs(), db.auth.getSession()]);
  if (!session) throw new Error('Silakan masuk lagi');
  const res = await fetch(u.href, { headers: { Authorization: 'Bearer ' + session.access_token } });
  if (!res.ok) { let m = ''; try { m = (await res.json()).error; } catch (e) { /* abaikan */ } throw new Error(m || 'PDF tidak bisa dibuka'); }
  const pdf = await lib.getDocument({ data: new Uint8Array(await res.arrayBuffer()) }).promise;
  addEventListener('hashchange', () => pdf.destroy(), { once: true });

  const gulung = h('div', { class: 'pdf-gulung' });
  const nama = 'UMT Academy · ' + ((S.user && S.user.email) || '');
  const tanda = h('div', { class: 'pdf-tanda', 'aria-hidden': 'true' }, Array.from({ length: 80 }, () => h('span', {}, nama)));
  const kotakPdf = h('div', { class: 'pdf-kotak' }, gulung, tanda, h('div', { class: 'pdf-hal-info' }, ''));
  kotakPdf.addEventListener('contextmenu', (e) => e.preventDefault());
  area.replaceChildren(kotakPdf);

  const info = kotakPdf.querySelector('.pdf-hal-info');
  const halaman = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const p = await pdf.getPage(n);
    const v1 = p.getViewport({ scale: 1 });
    const kotakHal = h('div', { class: 'pdf-hal', style: 'aspect-ratio:' + v1.width + '/' + v1.height }, h('span', { class: 'redup' }, 'Halaman ' + n));
    gulung.append(kotakHal);
    halaman.push({ n, p, kotakHal, sudah: false });
  }
  // zoom: hanya aktif di mode layar penuh (tombol, cubit dua jari, Ctrl+scroll / cubit trackpad)
  const ZMIN = 0.5, ZMAX = 3;
  let z = 1, tunda = 0;
  const penuhAktif = () => { const bk = kotakPdf.closest('.bingkai'); return !!(bk && bk.classList.contains('penuh')); };
  const lebarDasar = () => Math.max(200, Math.min(gulung.clientWidth - 20, 1100));
  const terapkan = () => {
    const w = Math.round(lebarDasar() * z);
    halaman.forEach(it => { it.kotakHal.style.width = z === 1 ? '' : w + 'px'; it.kotakHal.style.maxWidth = z === 1 ? '' : 'none'; });
  };
  const gambar = async (it) => {
    if (it.sudah) return; it.sudah = true;
    const mine = it.v = (it.v || 0) + 1;
    const cssW = lebarDasar() * z;
    const v1 = it.p.getViewport({ scale: 1 });
    const px = Math.min(cssW * Math.min(window.devicePixelRatio || 1, 2), 3200);
    const vp = it.p.getViewport({ scale: px / v1.width });
    const c = document.createElement('canvas'); c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
    await it.p.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    if (it.v !== mine || !it.sudah) { c.width = c.height = 0; return; }
    it.kotakHal.replaceChildren(c);
  };
  const lepas = (it) => { // buang gambar halaman yang jauh dari layar agar memori tidak membengkak
    it.sudah = false; it.v = (it.v || 0) + 1;
    const c = it.kotakHal.querySelector('canvas'); if (c) { c.width = c.height = 0; }
    it.kotakHal.replaceChildren(h('span', { class: 'redup' }, 'Halaman ' + it.n));
  };
  const io = new IntersectionObserver((es) => es.forEach(e => {
    const it = halaman.find(x => x.kotakHal === e.target); if (!it) return;
    if (e.isIntersecting) gambar(it).catch(() => { it.sudah = false; });
    else if (it.sudah) lepas(it);
  }), { root: gulung, rootMargin: '900px 0px' });
  halaman.forEach(it => io.observe(it.kotakHal));
  const gambarUlang = () => halaman.forEach(it => { it.sudah = false; it.v = (it.v || 0) + 1; io.unobserve(it.kotakHal); io.observe(it.kotakHal); });

  const label = h('button', { class: 'pdf-zoom-label', title: 'Kembali ke 100%', onclick: () => setZoom(1) }, '100%');
  const setZoom = (nz, fx = .5, fy = .5) => {
    nz = Math.min(ZMAX, Math.max(ZMIN, Math.round(nz * 100) / 100));
    if (nz === z) return;
    const px = (gulung.scrollLeft + gulung.clientWidth * fx) / (gulung.scrollWidth || 1);
    const py = (gulung.scrollTop + gulung.clientHeight * fy) / (gulung.scrollHeight || 1);
    z = nz; terapkan();
    gulung.scrollLeft = px * gulung.scrollWidth - gulung.clientWidth * fx;
    gulung.scrollTop = py * gulung.scrollHeight - gulung.clientHeight * fy;
    label.textContent = Math.round(z * 100) + '%';
    clearTimeout(tunda); tunda = setTimeout(gambarUlang, 200);
  };
  kotakPdf.append(h('div', { class: 'pdf-zoom' },
    h('button', { title: 'Perkecil', onclick: () => setZoom(z / 1.25) }, '−'), label,
    h('button', { title: 'Perbesar', onclick: () => setZoom(z * 1.25) }, '+')));

  gulung.addEventListener('wheel', (e) => {
    if (!e.ctrlKey || !penuhAktif()) return;
    e.preventDefault();
    const r = gulung.getBoundingClientRect();
    setZoom(z * Math.exp(-e.deltaY * 0.01), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  }, { passive: false });
  let p0 = null;
  const jarak = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  gulung.addEventListener('touchstart', (e) => { if (e.touches.length === 2 && penuhAktif()) p0 = { d: jarak(e.touches), z }; }, { passive: true });
  gulung.addEventListener('touchmove', (e) => {
    if (!p0 || e.touches.length !== 2) return;
    e.preventDefault();
    const r = gulung.getBoundingClientRect();
    const cx = ((e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left) / r.width;
    const cy = ((e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top) / r.height;
    setZoom(p0.z * jarak(e.touches) / p0.d, cx, cy);
  }, { passive: false });
  gulung.addEventListener('touchend', (e) => { if (e.touches.length < 2) p0 = null; }, { passive: true });
  addEventListener('resize', () => { if (z !== 1) terapkan(); });
  const bk = kotakPdf.closest('.bingkai');
  if (bk) new MutationObserver(() => { if (!bk.classList.contains('penuh') && z !== 1) setZoom(1); }).observe(bk, { attributes: true, attributeFilter: ['class'] });

  const tunjuk = () => {
    const tengah = gulung.scrollTop + gulung.clientHeight / 3;
    let ada = halaman[0];
    for (const it of halaman) { if (it.kotakHal.offsetTop <= tengah) ada = it; else break; }
    info.textContent = 'Halaman ' + ada.n + ' / ' + pdf.numPages;
    garis.style.width = Math.round(ada.n / pdf.numPages * 100) + '%';
    clearTimeout(simpanT); simpanT = setTimeout(() => bacaSet(k.id, { n: ada.n, total: pdf.numPages }), 400);
  };
  const garis = h('i'); let simpanT = 0;
  kotakPdf.prepend(h('div', { class: 'pdf-prog' }, garis));
  const lama = bacaGet(k.id);
  if (lama && lama.n > 1 && lama.n <= pdf.numPages) {
    const lanjutBtn = h('button', { class: 'pdf-lanjut', type: 'button' }, 'Lanjut dari halaman ' + lama.n + ' ›');
    lanjutBtn.onclick = () => { const it = halaman[lama.n - 1]; if (it) gulung.scrollTo({ top: it.kotakHal.offsetTop - 10, behavior: 'smooth' }); lanjutBtn.remove(); };
    kotakPdf.append(lanjutBtn); setTimeout(() => lanjutBtn.remove(), 12000);
  }
  gulung.addEventListener('scroll', tunjuk, { passive: true }); tunjuk();
}

// ---------- Latihan soal ----------
// Kotak konfirmasi bergaya situs (pengganti confirm bawaan browser). Mengembalikan Promise<boolean>.
function judulBar(judul) { const pan = h('div', { class: 'jb-pan' }, judul); const btn = h('button', { class: 'jb-btn', type: 'button', 'aria-expanded': 'false', title: judul }, h('span', { class: 'jb-teks' }, judul), h('span', { class: 'jb-panah' }, '⌄')); const bungkus = h('div', { class: 'jb' }, btn, pan); const tutupPan = () => { bungkus.classList.remove('buka'); btn.setAttribute('aria-expanded', 'false'); }; btn.onclick = (e) => { e.stopPropagation(); const b = bungkus.classList.toggle('buka'); btn.setAttribute('aria-expanded', String(b)); }; document.addEventListener('click', (e) => { if (!bungkus.contains(e.target)) tutupPan(); }); return bungkus; } function popupSelesai({ judul, teks, lanjut, kembali, ekstra, detik = 5 }) { return new Promise((selesai) => { const dlg = document.createElement('dialog'); dlg.className = 'konfirmasi selesai-pop'; let sisa = detik, timer = null; const tutup = (fn) => { clearInterval(timer); if (dlg.open) dlg.close(); dlg.remove(); selesai(); if (fn) fn(); }; const bar = h('i'), hitung = h('small', { class: 'redup' }, ''); const aksi = []; if (ekstra) aksi.push(h('button', { type: 'button', class: 'btn emas', onclick: () => tutup(ekstra.fn) }, ekstra.label)); if (lanjut) aksi.push(h('button', { type: 'button', class: ekstra ? 'btn garis' : 'btn emas', onclick: () => tutup(lanjut.fn) }, lanjut.label + ' →')); if (kembali) aksi.push(h('button', { type: 'button', class: lanjut || ekstra ? 'btn garis' : 'btn emas', onclick: () => tutup(kembali.fn) }, kembali.label)); aksi.push(h('button', { type: 'button', class: 'btn-teks', onclick: () => tutup() }, 'Tetap di sini')); dlg.append(h('div', { class: 'pop-cek', 'aria-hidden': 'true' }, '✓'), h('h3', {}, judul), h('p', { class: 'redup' }, teks), ...(lanjut && !ekstra ? [h('div', { class: 'pop-waktu' }, h('span', { class: 'bar' }, bar), hitung)] : []), h('div', { class: 'pop-aksi' }, aksi)); dlg.addEventListener('cancel', (e) => { e.preventDefault(); tutup(); }); dlg.addEventListener('click', (e) => { if (e.target === dlg) tutup(); }); document.body.append(dlg); dlg.showModal(); if (lanjut && !ekstra) { const tulis = () => { hitung.textContent = 'Pindah otomatis dalam ' + sisa + ' detik'; }; tulis(); bar.style.transition = 'width ' + detik + 's linear'; bar.style.width = '100%'; requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = '0%'; })); timer = setInterval(() => { sisa -= 1; if (sisa <= 0) tutup(lanjut.fn); else tulis(); }, 1000); } }); } function konfirmasi({ judul, teks, ya = 'Ya', batal = 'Batal' }) {
  return new Promise((selesai) => {
    const dlg = document.createElement('dialog');
    dlg.className = 'konfirmasi';
    const tutup = (v) => { dlg.close(); dlg.remove(); selesai(v); };
    const btnYa = h('button', { type: 'button', class: 'btn', onclick: () => tutup(true) }, ya);
    dlg.append(h('h3', {}, judul), h('p', { class: 'redup' }, teks),
      h('div', { class: 'aksi-konfirmasi' }, h('button', { type: 'button', class: 'btn garis', onclick: () => tutup(false) }, batal), btnYa));
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); tutup(false); });          // tombol Esc
    dlg.addEventListener('click', (e) => { if (e.target === dlg) tutup(false); });         // klik di luar kotak
    document.body.append(dlg);
    dlg.showModal(); btnYa.focus();
  });
}

const acak = (arr) => [...arr].sort(() => Math.random() - .5);
const statusSoal = (id) => (S.jawab.has(id) ? (S.jawab.get(id) ? 'benar' : 'salah') : 'baru');

async function halLatihan() {
  ganti(h('h1', {}, 'Latihan soal'), h('p', { class: 'redup' }, 'Memuat soal…'));
  const [a, b] = await Promise.all([
    db.from('soal').select('id,topik,kesulitan,pertanyaan,pilihan,gambar').is('konten_id', null),
    ambilSemua(() => db.from('jawaban').select('soal_id,benar,dijawab').order('soal_id'))
  ]);
  if (a.error) { ganti(h('h1', {}, 'Latihan soal'), h('p', { class: 'err' }, 'Soal tidak bisa dimuat. Coba muat ulang halaman.')); return; }
  S.soal = a.data || [];
  S.jawab = new Map((b.data || []).map(r => [r.soal_id, r.benar]));
  S.pilih = new Map((b.data || []).map(r => [r.soal_id, r.dijawab]));
  const run = S.lanjutLatihan ? bacaTab().run : null; S.lanjutLatihan = false;
  if (run && Array.isArray(run.ids) && run.ids.length && run.i < run.ids.length) {   // lanjutkan latihan yang tadi ditinggal pindah tab
    const peta = new Map(S.soal.map(x => [x.id, x])), set = run.ids.map(id => peta.get(id)).filter(Boolean);
    if (set.length === run.ids.length) return jalankan(set, run.judul, { mulai: run.i, salahAwal: (run.salah || []).map(id => peta.get(id)).filter(Boolean) });
  }
  hapusRun();
  daftarLatihan();
}

// Urutan topik latihan mengikuti urutan bab di tab Materi. [pola nama topik, kata lain yang juga ditemukan kotak cari]
const URUT_LATIHAN = [[/aljabar/i, 'bentuk aljabar faktor'], [/eksponen/i, 'pangkat'], [/logaritma/i, 'log'], [/kuadrat/i, 'parabola'], [/sistem persamaan/i, 'spldv spltv'], [/pertidaksamaan|nilai mutlak/i, ''], [/program linear/i, 'optimum'], [/^fungsi$/i, 'invers komposisi'], [/polinom|suku banyak/i, 'suku banyak'], [/sigma/i, ''], [/barisan|deret/i, 'aritmetika geometri'], [/induksi/i, ''], [/matriks/i, 'determinan'], [/logika/i, ''], [/trigonometri/i, 'sinus cosinus tangen'], [/vektor/i, ''], [/transformasi/i, 'translasi refleksi rotasi dilatasi'], [/lingkaran/i, ''], [/kerucut/i, 'elips hiperbola parabola'], [/dimensi|ruang/i, ''], [/kalkulus/i, 'limit turunan integral'], [/limit/i, ''], [/turunan/i, ''], [/integral/i, ''], [/statistik/i, 'rata-rata median modus'], [/pencacahan/i, 'permutasi kombinasi'], [/peluang/i, 'permutasi kombinasi']];
const urutLatihan = (t) => { const i = URUT_LATIHAN.findIndex(r => r[0].test(t)); return i < 0 ? URUT_LATIHAN.length : i; };

function daftarLatihan() {
  S.tkt = S.tkt || {};
  const NAMA = { 1: 'Mudah', 2: 'Sedang', 3: 'Sulit' };
  const topikAda = [...new Set(S.soal.map(s => s.topik))].sort((x, y) => urutLatihan(x) - urutLatihan(y) || String(x).localeCompare(String(y), 'id'));
  const totalBenar = S.soal.filter(s => statusSoal(s.id) === 'benar').length;
  // Lambang khas tiap topik
  const ikon = (t) => { const x = String(t).toLowerCase(); return [['trigon', 'sin'], ['aljabar', 'x²'], ['kalkulus', '∫'], ['logika', 'p⇒q'], ['geometri', '△'], ['statistik', 'x̄'], ['peluang', 'P(A)'], ['matriks', '[ ]'], ['bilangan', '123']].find(r => x.includes(r[0])); };
  const kartu = (topik) => {
    const gb = typeof gambarBab === 'function' ? gambarBab(topik) : null;   // gambar bab yang sama dengan tab Materi
    const semua = S.soal.filter(s => s.topik === topik);
    const wadah = h('div', { class: 'kartu lat-topik' });
    const gambar = () => {
      const t = S.tkt[topik] || 0;
      const set = semua.filter(s => !t || s.kesulitan === t);
      const benar = set.filter(s => statusSoal(s.id) === 'benar').length;
      const salah = set.filter(s => statusSoal(s.id) === 'salah').length;
      const baru = set.length - benar - salah;
      const sisa = set.filter(s => statusSoal(s.id) !== 'benar');
      const sudahAda = benar + salah > 0;
      const persen = set.length ? Math.round(benar / set.length * 100) : 0;
      const judul = topik + (t ? ' · ' + NAMA[t] : '');
      const tingkat = [0, 1, 2, 3].filter(n => n === 0 || semua.some(s => s.kesulitan === n));
      const ulangi = async () => { if (await konfirmasi({ judul: 'Ulangi dari awal?', teks: 'Hasil terakhirmu untuk soal-soal ini akan diganti saat kamu menjawab lagi. Jawaban yang sudah ada tetap bisa kamu lihat sampai saat itu.', ya: 'Ya, ulangi', batal: 'Batal' })) jalankan(acak(set), judul); };
      const aksi = sudahAda
        ? [sisa.length ? h('button', { class: 'btn kecil', onclick: () => jalankan(acak(sisa), judul) }, 'Lanjutkan (' + sisa.length + ' lagi)') : h('button', { class: 'btn kecil', onclick: ulangi }, 'Ulangi'),
           h('button', { class: 'btn kecil garis', onclick: () => halReview(set, judul) }, 'Review'),
           sisa.length ? h('button', { class: 'btn-teks', onclick: ulangi }, 'Ulangi dari awal') : null]
        : [h('button', { class: 'btn kecil', onclick: () => jalankan(acak(set), judul) }, 'Mulai latihan')];
      wadah.replaceChildren(...[
        h('div', { class: 'lat-kepala' },
          h('div', { class: 'lat-ikon', 'aria-hidden': 'true', style: gb ? '--b1:' + gb.warna[0] + ';--b2:' + gb.warna[1] : '' }, gb ? h('img', { src: gb.src, alt: '', draggable: 'false' }) : (ikon(topik) || [])[1] || ikonGaris('latihan')),
          h('div', { class: 'lat-judul' }, h('h3', {}, topik),
            h('div', { class: 'meta' }, (set.length && benar === set.length ? '✓ Selesai · ' : '') + set.length + ' soal' + (salah ? ' · ' + salah + ' salah' : '') + (sudahAda && baru ? ' · ' + baru + ' belum' : ''))),
          h('div', { class: 'cincin', style: '--p:' + persen, title: benar + ' dari ' + set.length + ' benar' }, h('span', {}, persen + '%'))),
        tingkat.length > 2 ? h('div', { class: 'chips', role: 'group', 'aria-label': 'Tingkat kesulitan ' + topik },
          ...tingkat.map(n => h('button', { type: 'button', class: 'chip' + (n === t ? ' aktif' : ''), 'aria-pressed': String(n === t), onclick: () => { S.tkt[topik] = n; gambar(); } }, n ? NAMA[n] : 'Semua'))) : null,
        h('div', { class: 'aksi' }, ...aksi.filter(Boolean))
      ].filter(Boolean));
    };
    gambar();
    return wadah;
  };
  const semuaKartu = topikAda.map(t => [(t + ' ' + ((URUT_LATIHAN[urutLatihan(t)] || [])[1] || '')).toLowerCase(), kartu(t)]);
  const grid = h('div', { class: 'lat-grid' });
  const cari = h('input', { type: 'search', placeholder: 'Cari topik…', 'aria-label': 'Cari topik latihan', value: S.cariLatihan || '' });
  const saring = () => {
    S.cariLatihan = cari.value;
    const kata = cari.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const cocok = semuaKartu.filter(([teks]) => kata.every(x => teks.includes(x))).map(x => x[1]);
    grid.replaceChildren(...(cocok.length ? cocok : [h('p', { class: 'redup' }, 'Tidak ada topik yang cocok.')]));
  };
  cari.addEventListener('input', saring); saring();
  const bar = h('i'); setTimeout(() => bar.style.width = (S.soal.length ? Math.round(totalBenar / S.soal.length * 100) : 0) + '%', 50);
  ganti(h('h1', {}, 'Latihan soal'),
    h('p', { class: 'redup' }, S.soal.length ? totalBenar + ' dari ' + S.soal.length + ' soal sudah kamu jawab benar. Hasil terakhir tiap soal disimpan.' : 'Belum ada soal.'),
    S.soal.length ? h('div', { class: 'bar lat-total' }, bar) : null,
    S.soal.length ? h('div', { class: 'alat' }, cari) : null,
    S.soal.length ? grid : null);
}

// ---- Kuis per materi / video: soal khusus dari isi konten (soal.konten_id), terpisah dari bank Latihan ----
S.kuisN = S.kuisN || new Map();
async function jumlahKuis(id) {
  if (!id) return 0;
  if (S.kuisN.has(id)) return S.kuisN.get(id);
  const { count, error } = await db.from('soal').select('id', { count: 'exact', head: true }).eq('konten_id', id);
  const n = error ? 0 : (count || 0);
  if (!error) S.kuisN.set(id, n);
  return n;
}
function tombolKuis(id) {
  const t = h('button', { type: 'button', class: 'btn kecil garis', hidden: true, onclick: () => { location.hash = 'kuis/' + id; } }, 'Kuis');
  Promise.all([jumlahKuis(id), kuisSelesai(id)]).then(([n, selesai]) => {
    if (!n) return;
    if (selesai) { t.classList.add('kuis-ok'); t.title = 'Kuis sudah selesai dikerjakan, tinggal review'; t.replaceChildren(h('span', {}, '✓ Kuis', h('span', { class: 'kuis-ok-teks' }, ' selesai'), ' · Review')); }
    else t.replaceChildren(ikonGaris('kuis'), 'Kuis (' + n + ')');
    t.hidden = false;
  });
  return t;
}
// Kuis selesai kalau semua soalnya sudah dijawab. Kalau gagal dimuat, dianggap belum, supaya tombol kuis tetap tampil.
async function kuisSelesai(id) {
  if (!id) return false;
  try {
    const ids = (await muatKuis()).get(id) || [];
    if (!ids.length) return false;
    const { data, error } = await db.from('jawaban').select('soal_id').in('soal_id', ids);
    return !error && new Set((data || []).map(r => r.soal_id)).size >= ids.length;
  } catch (e) { return false; }
}
// Supabase mengirim paling banyak 1.000 baris sekali minta, jadi daftar panjang diambil bertahap. Kueri harus punya urutan tetap.
async function ambilSemua(kueri) {
  const data = [];
  for (;;) {
    const r = await kueri().range(data.length, data.length + 999);
    if (r.error) return { data: null, error: r.error };
    data.push(...r.data);
    if (r.data.length < 1000) return { data, error: null };
  }
}
S.kuisP = null;
function muatKuis() {
  if (!S.kuisP) S.kuisP = (async () => {
    const a = await ambilSemua(() => db.from('soal').select('id,konten_id').not('konten_id', 'is', null).order('id'));
    if (a.error) { S.kuisP = null; return new Map(); }
    const m = new Map();
    (a.data || []).forEach(r => { if (!m.has(r.konten_id)) m.set(r.konten_id, []); m.get(r.konten_id).push(r.id); });
    return m;
  })();
  return S.kuisP;
}
function kartuKuis(k) {
  const kar = h('article', { class: 'kartu-kuis', hidden: true });
  muatKuis().then(async (m) => {
    const ids = m.get(k.id) || [];
    if (!ids.length) return;
    const b = await db.from('jawaban').select('soal_id,benar').in('soal_id', ids);
    const rows = b.data || [], benar = rows.filter(r => r.benar).length, n = ids.length, sisa = n - rows.length;
    const label = rows.length === 0 ? 'Mulai kuis' : sisa > 0 ? 'Lanjutkan (' + sisa + ' lagi)' : 'Lihat review';
    kar.replaceChildren(...[
      h('span', { class: 'kk-ik' }, ikonGaris('kuis')),
      h('span', { class: 'kk-tx' }, h('b', {}, 'Kuis · ' + n + ' soal'), h('small', {}, rows.length ? (sisa > 0 ? rows.length + '/' + n + ' dijawab · ' + benar + ' benar' : '✓ Selesai · ' + benar + ' dari ' + n + ' benar') : 'dari isi ' + (k.jenis === 'video' ? 'video' : 'materi') + ' ini')),
      h('button', { class: 'btn kecil kk-btn', onclick: () => { location.hash = 'kuis/' + k.id; } }, label)
    ]);
    kar.hidden = false;
  });
  return kar;
}
async function popupKonten(id, p) {
  const n = await jumlahKuis(id);
  if (n) {
    p.ekstra = { label: 'Kerjakan kuis (' + n + ' soal)', fn: () => { location.hash = 'kuis/' + id; } };
    p.lanjut = null;
    p.teks = 'Kerjakan kuis untuk menguji pemahamanmu. Setelah kuis selesai, kamu bisa langsung lanjut ke yang berikutnya. Atau kembali ke daftar dulu.';
  }
  return popupSelesai(p);
}
async function halKuis(id) {
  const k = S.konten.find(x => x.id === id);
  if (!k) return halDaftar('materi');
  ganti(h('h1', {}, 'Kuis'), h('p', { class: 'redup' }, 'Memuat kuis…'));
  const a = await db.from('soal').select('id,topik,kesulitan,pertanyaan,pilihan,gambar').eq('konten_id', id).order('kesulitan').order('id');   // urutan tetap, supaya nomor soal tidak berubah saat kuis dibuka lagi
  if (a.error) { ganti(h('h1', {}, 'Kuis'), h('p', { class: 'err' }, 'Kuis tidak bisa dimuat. Coba muat ulang halaman.')); return; }
  const set = a.data || [];
  const kembali = { label: 'Kembali ke ' + (k.jenis === 'video' ? 'video' : 'materi'), fn: () => { location.hash = 'lihat/' + id; } };
  if (!set.length) { ganti(h('div', { class: 'jejak' }, h('button', { class: 'btn kecil garis', onclick: kembali.fn }, '← ' + kembali.label)), h('p', { class: 'redup', style: 'margin-top:14px' }, 'Belum ada kuis untuk ' + (k.jenis === 'video' ? 'video' : 'materi') + ' ini.')); return; }
  const b = await db.from('jawaban').select('soal_id,benar,dijawab').in('soal_id', set.map(x => x.id));
  if (b.error) { ganti(h('h1', {}, 'Kuis'), h('p', { class: 'err' }, 'Jawabanmu yang tersimpan tidak bisa dimuat. Coba muat ulang halaman.')); return; }
  S.jawab = new Map([...(S.jawab || new Map()), ...(b.data || []).map(r => [r.soal_id, r.benar])]);
  S.pilih = new Map([...(S.pilih || new Map()), ...(b.data || []).map(r => [r.soal_id, r.dijawab])]);
  const urut = urutanTampil(k.jenis), nx = urut[urut.indexOf(k) + 1];
  const nama = k.jenis === 'video' ? 'video' : 'materi';
  const setelah = nx
    ? { label: (nx.kategori || 'Umum') !== (k.kategori || 'Umum') ? 'Ke kategori ' + (nx.kategori || 'Umum') : (k.jenis === 'video' ? 'Video' : 'Materi') + ' berikutnya', fn: () => { location.hash = 'lihat/' + nx.id; } }
    : { label: 'Kembali ke daftar ' + nama, fn: () => { location.hash = k.jenis; } };
  const daftar = { label: 'Daftar ' + nama, fn: () => { location.hash = k.jenis === 'materi' ? hashSeri(k.kategori || 'Umum').slice(1) : k.jenis; } };
  const opsiKuis = { kembali, daftar, setelah, sekali: true, semua: set };
  if (set.every(x => S.jawab.has(x.id))) return halReview(set, 'Kuis · ' + k.judul, false, opsiKuis);   // kuis hanya sekali: yang sudah selesai hanya bisa di-review
  jalankan(set, 'Kuis · ' + k.judul, opsiKuis);
}

// Tombol kembali di atas kuis, latihan, dan review; kuis punya tambahan tombol ke daftar materi atau video.
const tombolKembali = (opsi, fn, teks) => h('div', { class: 'jejak-kiri' }, h('button', { class: 'btn kecil garis', onclick: fn }, teks),
  opsi.daftar ? h('button', { class: 'btn kecil garis', onclick: opsi.daftar.fn }, opsi.daftar.label) : null);

function jalankan(set, judul, opsi = {}) {
  const kemFn = opsi.kembali ? opsi.kembali.fn : () => { hapusRun(); daftarLatihan(); }, kemAtas = opsi.kembali ? '← ' + opsi.kembali.label : '← Daftar latihan', kemBawah = opsi.kembali ? opsi.kembali.label : 'Kembali ke daftar';
  // Kuis (sekali): semua soal ikut ditampilkan, mulai dari soal pertama yang belum dijawab. Soal yang sudah dijawab hanya bisa dilihat.
  const navAtas = () => tombolKembali(opsi, kemFn, kemAtas), sekali = !!opsi.sekali, sudah = (s) => sekali && S.jawab.has(s.id), belumPertama = () => { const n = set.findIndex(s => !S.jawab.has(s.id)); return n < 0 ? set.length : n; };
  const kunciSoal = new Map();
  let i = sekali ? belumPertama() : opsi.mulai || 0; const salah = (opsi.salahAwal || []).slice();
  const simpan = (n) => { if (!opsi.kembali) catatRun({ judul, ids: set.map(x => x.id), i: n, salah: salah.map(x => x.id) }); };
  const hasil = () => {
    if (!opsi.kembali) hapusRun();
    const total = opsi.semua || set, benar = opsi.sekali ? total.filter(x => S.jawab.get(x.id)).length : set.length - salah.length, persen = Math.round(benar / total.length * 100);
    ganti(h('h1', {}, 'Selesai 🎉'), h('div', { class: 'kotak kunci' }, h('div', { class: 'ik' }, persen === 100 ? '🏆' : persen >= 60 ? '👍' : '💪'),
      h('h2', {}, benar + ' dari ' + total.length + ' benar (' + persen + '%)'),
      h('p', { class: 'redup' }, judul),
      opsi.sekali ? h('div', { class: 'kuis-no', role: 'group', 'aria-label': 'Hasil tiap soal' }, total.map((x, n) => h('button', { type: 'button', class: S.jawab.get(x.id) ? 'benar' : 'salah', title: 'Buka review', 'aria-label': 'Soal ' + (n + 1) + (S.jawab.get(x.id) ? ', benar' : ', salah'), onclick: () => halReview(total, judul, false, opsi) }, String(n + 1)))) : null,
      h('div', { style: 'margin-top:16px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap' },
        opsi.setelah ? h('button', { class: 'btn emas', onclick: opsi.setelah.fn }, opsi.setelah.label + ' →') : null,
        salah.length && !opsi.sekali ? h('button', { class: opsi.setelah ? 'btn garis' : 'btn', onclick: () => jalankan(acak(salah), judul + ' (ulang)', opsi) }, 'Ulangi yang salah (' + salah.length + ')') : null,
        h('button', { class: (salah.length && !opsi.sekali) || opsi.setelah ? 'btn garis' : 'btn', onclick: () => halReview(opsi.semua || set, judul, false, opsi) }, 'Review jawaban'),
        h('button', { class: 'btn garis', onclick: kemFn }, kemBawah),
        opsi.daftar && !/daftar/.test(opsi.setelah.label) ? h('button', { class: 'btn garis', onclick: opsi.daftar.fn }, opsi.daftar.label) : null)),
      salah.length && !opsi.sekali ? h('div', { style: 'margin-top:18px' }, h('h3', { style: 'margin-bottom:8px' }, 'Perlu diulang'), h('div', { class: 'daftar' }, salah.map(s => h('div', { class: 'item', style: 'cursor:default' }, isiMat(h('span', { class: 'isi mat' }), s.pertanyaan))))) : null);
  };
  const tampil = () => {
    if (i >= set.length) return hasil();
    simpan(i);
    const s = set[i];
    const bahas = h('div'); const lanjut = h('button', { class: 'btn', hidden: true }, i + 1 === set.length ? 'Lihat hasil' : 'Soal berikutnya →');
    lanjut.onclick = () => { if (sekali) i = belumPertama(); else i++; tampil(); };
    const bar = h('i'), nomor = h('div', { class: 'kuis-no', role: 'group', 'aria-label': 'Nomor soal' });
    const gambarProgres = () => {
      if (!sekali) { bar.style.width = (i / set.length * 100) + '%'; return; }
      nomor.replaceChildren(...set.map((x, n) => h('button', { type: 'button', class: (sudah(x) ? 'sudah' : '') + (n === i ? ' kini' : ''), title: sudah(x) ? 'Lihat jawabanmu' : 'Buka soal ' + (n + 1),
        'aria-label': 'Soal ' + (n + 1) + (sudah(x) ? ', sudah dijawab' : ', belum dijawab'), 'aria-current': n === i ? 'step' : 'false', onclick: () => { if (n !== i) { i = n; tampil(); } } }, String(n + 1))));
      const n = belumPertama(); lanjut.textContent = n === set.length ? 'Lihat hasil' : 'Lanjut ke soal ' + (n + 1) + ' →';
    };
    const tampilJawaban = (idx, data) => {
      tombol.forEach(b => b.disabled = true); opsi.classList.add('selesai');
      tombol[data.kunci] && tombol[data.kunci].classList.add('benar');
      if (!data.benar && tombol[idx]) tombol[idx].classList.add('salah');
      bahas.replaceChildren(h('div', { class: 'bahas ' + (data.benar ? 'ok' : 'no') },
        h('b', {}, data.benar ? '✓ Benar!' : '✗ Kurang tepat. Jawaban yang benar: ' + ('ABCDEFGH'[data.kunci] || data.kunci + 1)),
        isiMat(h('p', { class: 'mat' }), data.pembahasan || 'Pembahasan untuk soal ini belum tersedia.'), gambarSoal(data.gambar_bahas)));
      lanjut.hidden = false;
    };
    const tombol = s.pilihan.map((teks, idx) => {
      const btn = h('button', { type: 'button' }, h('span', { class: 'huruf' }, 'ABCDEFGH'[idx] || idx + 1), isiMat(h('span', { class: 'teks mat' }), teks));
      btn.addEventListener('click', async () => {
        tombol.forEach(b => b.disabled = true); btn.classList.add('menunggu');
        const { data, error } = await db.rpc('periksa_jawaban', { p_soal: s.id, p_indeks: idx });
        btn.classList.remove('menunggu');
        if (error) { bahas.replaceChildren(h('p', { class: 'err' }, pesanError(error))); tombol.forEach(b => b.disabled = false); cekSesi(); return; }
        if (!data.benar) salah.push(s);
        S.jawab.set(s.id, data.benar); S.pilih.set(s.id, idx); kunciSoal.set(s.id, data); simpan(i + 1);
        tampilJawaban(idx, data); if (sekali) gambarProgres(); lanjut.focus();
      });
      return btn;
    });
    const opsi = h('div', { class: 'opsi' }, tombol);
    if (sudah(s)) {   // sudah dijawab sebelumnya: tampilkan jawaban dan pembahasannya, tidak bisa diubah
      tombol.forEach(b => b.disabled = true); lanjut.hidden = false;
      const isi = (k) => tampilJawaban(S.pilih.get(s.id), { ...k, benar: S.jawab.get(s.id) });
      if (kunciSoal.has(s.id)) isi(kunciSoal.get(s.id));
      else {
        const p = tombol[S.pilih.get(s.id)]; if (p) p.classList.add(S.jawab.get(s.id) ? 'benar' : 'salah');
        bahas.replaceChildren(h('p', { class: 'redup' }, 'Memuat pembahasan…'));
        db.rpc('ambil_review', { p_ids: [s.id] }).then(({ data, error }) => {
          if (error || !data || !data[0]) { bahas.replaceChildren(h('p', { class: 'err' }, error ? pesanError(error) : 'Pembahasan tidak bisa dimuat.')); if (error) cekSesi(); return; }
          kunciSoal.set(s.id, data[0]); isi(data[0]);
        });
      }
    }
    if (sekali) gambarProgres(); else setTimeout(gambarProgres, 30);
    ganti(h('div', { class: 'jejak' }, navAtas(),
      h('span', { class: 'redup' }, judul + ' · soal ' + (i + 1) + ' dari ' + set.length)),
      sekali ? nomor : h('div', { class: 'bar', style: 'margin:10px 0 14px' }, bar),
      h('div', { class: 'kotak soal' },
        h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, h('span', { class: 'badge' }, s.topik), h('span', { class: 'badge' }, TINGKAT[s.kesulitan] || '')),
        isiMat(h('div', { class: 'tanya mat' }), s.pertanyaan), gambarSoal(s.gambar), opsi, bahas, h('div', { style: 'margin-top:14px' }, lanjut)));
  };
  tampil();
}

// Review: lihat kembali jawabanmu, jawaban benar, dan pembahasan (hanya baca)
async function halReview(set, judul, hanyaSalah = false, opsi = {}) {
  const kemFn = opsi.kembali ? opsi.kembali.fn : daftarLatihan, kemAtas = opsi.kembali ? '← ' + opsi.kembali.label : '← Daftar latihan', kemBawah = opsi.kembali ? opsi.kembali.label : 'Kembali ke daftar';
  const dijawab = set.filter(s => S.jawab.has(s.id));
  ganti(h('div', { class: 'jejak' }, tombolKembali(opsi, kemFn, kemAtas), h('span', { class: 'redup' }, judul)),
    h('p', { class: 'redup', style: 'margin-top:14px' }, 'Memuat review…'));
  const { data, error } = await db.rpc('ambil_review', { p_ids: dijawab.map(s => s.id) });
  if (error) { ganti(h('div', { class: 'jejak' }, tombolKembali(opsi, kemFn, kemAtas)), h('p', { class: 'err', style: 'margin-top:14px' }, pesanError(error))); cekSesi(); return; }
  const kunci = new Map((data || []).map(r => [r.soal_id, r]));
  const benarN = dijawab.filter(s => S.jawab.get(s.id)).length;
  const tampilkan = dijawab.filter(s => !hanyaSalah || !S.jawab.get(s.id));
  const huruf = (n) => 'ABCDEFGH'[n] || String(n + 1);
  const chips = h('div', { class: 'chips' },
    h('button', { class: 'chip' + (hanyaSalah ? '' : ' on'), onclick: () => halReviewUlang(false) }, 'Semua (' + dijawab.length + ')'),
    h('button', { class: 'chip' + (hanyaSalah ? ' on' : ''), onclick: () => halReviewUlang(true) }, 'Yang salah (' + (dijawab.length - benarN) + ')'));
  const halReviewUlang = (v) => halReview(set, judul, v, opsi);
  const kartuSoal = (s, no) => {
    const k = kunci.get(s.id) || {}, pilih = S.pilih.get(s.id), benar = S.jawab.get(s.id);
    const opsi = h('div', { class: 'opsi selesai' }, s.pilihan.map((teks, idx) => {
      const cls = idx === k.kunci ? 'benar' : (idx === pilih ? 'salah' : '');
      return h('button', { type: 'button', disabled: true, class: cls },
        h('span', { class: 'huruf' }, huruf(idx)), isiMat(h('span', { class: 'teks mat' }), teks),
        idx === pilih ? h('span', { class: 'tag-kamu' }, 'Jawabanmu') : null);
    }));
    return h('div', { class: 'kotak soal', style: 'margin-bottom:14px' },
      h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center' },
        h('span', { class: 'badge' }, 'Soal ' + no), h('span', { class: 'badge' }, s.topik), h('span', { class: 'badge' }, TINGKAT[s.kesulitan] || ''),
        h('span', { class: benar ? 'ok-teks' : 'salah-teks' }, benar ? '✓ Benar' : '✗ Salah')),
      isiMat(h('div', { class: 'tanya mat' }), s.pertanyaan), gambarSoal(s.gambar), opsi,
      h('div', { class: 'bahas ' + (benar ? 'ok' : 'no') },
        h('b', {}, 'Pembahasan'),
        isiMat(h('p', { class: 'mat' }), k.pembahasan || 'Pembahasan untuk soal ini belum tersedia.'), gambarSoal(k.gambar_bahas)));
  };
  ganti(h('div', { class: 'jejak' }, tombolKembali(opsi, kemFn, kemAtas), h('span', { class: 'redup' }, judul)),
    h('h1', { style: 'margin:14px 0 4px' }, 'Review jawaban'),
    h('p', { class: 'redup' }, benarN + ' dari ' + dijawab.length + ' soal yang sudah kamu jawab benar. Ini hasil terakhirmu.'),
    dijawab.length ? h('div', { class: 'alat' }, chips) : null,
    dijawab.length ? null : h('p', { class: 'redup' }, 'Belum ada soal yang dijawab.'),
    tampilkan.length || !dijawab.length ? null : h('p', { class: 'redup' }, 'Tidak ada jawaban yang salah. Bagus! 🎉'),
    h('div', {}, tampilkan.map((s, i) => kartuSoal(s, dijawab.indexOf(s) + 1))),
    h('div', { style: 'margin:10px 0 20px;display:flex;gap:10px;flex-wrap:wrap' },
      opsi.setelah ? h('button', { class: 'btn emas', onclick: opsi.setelah.fn }, opsi.setelah.label + ' →') : null,
      h('button', { class: 'btn garis', onclick: kemFn }, kemBawah),
      benarN < dijawab.length && !opsi.sekali ? h('button', { class: 'btn', onclick: () => jalankan(acak(dijawab.filter(x => !S.jawab.get(x.id))), judul + ' (ulang)', opsi) }, 'Ulangi yang salah') : null));
}

async function halAkun() {
  const m = S.member, nama = m.nama || S.user.email.split('@')[0], sampai = m.aktif_sampai;
  const inisial = nama.trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
  const sisa = S.aktif ? sisaHari(sampai) : 0, hampir = S.aktif && sisa <= 7;
  const profil = h('section', { class: 'br-kartu ak-profil' }, h('span', { class: 'ak-foto', 'aria-hidden': 'true' }, inisial),
    h('div', { class: 'br-isi' }, h('h2', {}, nama), h('p', { class: 'redup' }, S.user.email)));
  const akses = h('section', { class: 'br-kartu ak-akses' + (hampir ? ' hampir' : '') },
    h('div', { class: 'ak-atas' }, h('h3', {}, 'Masa akses'), h('span', { class: 'badge ' + (S.aktif ? 'ok' : '') }, S.aktif ? 'Aktif' : sampai ? 'Berakhir' : 'Belum aktif')),
    S.aktif ? h('p', { class: 'ak-sisa' }, h('b', {}, String(sisa)), ' hari lagi') : null,
    h('p', { class: 'redup' }, S.aktif ? 'Sampai ' + tanggal(sampai) : sampai ? 'Berakhir pada ' + tanggal(sampai) + '. Progres belajarmu tetap tersimpan.' : 'Pilih paket untuk membuka semua isi.'),
    h('a', { class: 'btn emas', href: '../join/' }, S.aktif || sampai ? 'Perpanjang akses' : 'Beli akses'));

  const daftar = h('div', {}, h('p', { class: 'redup' }, 'Memuat…'));
  const riwayat = h('section', { class: 'br-kartu' }, h('h3', {}, 'Riwayat pesanan'), daftar);

  const kata = h('input', { type: 'password', minlength: '6', required: true, autocomplete: 'new-password', id: 'sandi-baru' });
  const lihat = h('button', { type: 'button', class: 'ak-lihat', 'aria-pressed': 'false', onclick: () => { const b = kata.type === 'password'; kata.type = b ? 'text' : 'password'; lihat.textContent = b ? 'Sembunyikan' : 'Lihat'; lihat.setAttribute('aria-pressed', String(b)); } }, 'Lihat');
  const simpan = h('button', { class: 'btn' }, 'Simpan kata sandi');
  const sandi = h('form', { class: 'br-kartu ak-sandi', onsubmit: async (e) => {
    e.preventDefault(); simpan.disabled = true;
    try {
      const { error } = await db.auth.updateUser({ password: kata.value });
      if (error) pesan(pesanError(error)); else { pesan('Kata sandi diperbarui.', true); kata.value = ''; }
    } finally { simpan.disabled = false; }
  } }, h('h3', {}, 'Ganti kata sandi'), h('label', { class: 'redup', for: 'sandi-baru' }, 'Kata sandi baru, minimal 6 karakter'),
    h('div', { class: 'ak-kolom' }, kata, lihat), h('p', { id: 'pesan', role: 'status' }), simpan);

  ganti(h('h1', {}, 'Akun'), S.tunggu ? kartuBayar(S.tunggu) : null, h('div', { class: 'ak-grid' }, h('div', {}, profil, akses), h('div', {}, riwayat, sandi)));

  const { data, error } = await db.from('pesanan').select('kode,paket,harga,status,dibuat').order('dibuat', { ascending: false });
  const STATUS = { menunggu: ['Menunggu pembayaran', 'tunggu'], aktif: ['Berhasil', 'ok'], ditolak: ['Ditolak', 'tolak'] };
  daftar.replaceChildren(...(error ? [h('p', { class: 'redup' }, 'Riwayat tidak bisa dimuat. Coba muat ulang halaman.')]
    : data && data.length ? data.map(o => { const [teks, kelas] = STATUS[o.status] || [o.status, '']; return h('div', { class: 'ak-pesanan' },
      h('div', { class: 'br-isi' }, h('b', {}, 'Paket ' + String(o.paket).replace(/-/g, ' ')), h('small', {}, o.kode + ' · ' + tanggal(o.dibuat))),
      h('div', { class: 'ak-kanan' }, h('b', {}, rupiah(o.harga)), h('span', { class: 'badge ' + kelas }, teks))); })
    : [h('p', { class: 'redup' }, 'Belum ada pesanan.')]));
}

mulai();
