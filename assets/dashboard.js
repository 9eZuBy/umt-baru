// Dashboard anggota. Semua data dibatasi oleh aturan keamanan (RLS) di database.
const MENU = [['beranda','🏠','Beranda'],['materi','📘','Materi'],['video','🎬','Video'],['latihan','✍️','Latihan'],['ebook','📚','E-book'],['akun','👤','Akun']];
const IKON = { materi: '📘', video: '🎬', ebook: '📚' };
const S = { user: null, member: null, konten: [], progres: new Map(), aktif: false };
const isi = () => $('#isi');
const ganti = (...anak) => isi().replaceChildren(...anak.flat().filter(Boolean));

async function mulai() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) { location.replace('../login/?next=dashboard'); return; }
  S.user = user;
  document.body.prepend(h('header', { class: 'atas' }, h('div', { class: 'wrap' },
    h('a', { class: 'logo', href: '../' }, h('img', { src: '../assets/logo-192.png', alt: 'Logo UMT Academy', width: '40', height: '40' }), h('span', {}, 'UMT', h('b', {}, 'academy'))),
    h('nav', { class: 'menu' }, h('a', { class: 'tautan', href: '../' }, 'Beranda situs'), h('button', { class: 'btn kecil garis', onclick: keluar }, 'Keluar')))));
  $('#samping').append(...MENU.map(([k, i, t]) => h('a', { href: '#' + k, 'data-k': k }, h('span', { class: 'ik' }, i), t)));
  const { data: m } = await db.from('members').select('nama,paket,aktif_sampai').maybeSingle();
  S.member = m || {};
  S.aktif = !!(m && m.aktif_sampai && new Date(m.aktif_sampai) > new Date());
  if (S.aktif) {
    const [k, p] = await Promise.all([
      db.from('konten').select('id,jenis,judul,deskripsi,kategori,urutan,tipe,sumber').order('urutan'),
      db.from('progres').select('konten_id,selesai,terakhir_dibuka')
    ]);
    S.konten = k.data || [];
    (p.data || []).forEach(r => S.progres.set(r.konten_id, r));
  }
  addEventListener('hashchange', arah);
  arah();
}

function arah() {
  const [k, id] = (location.hash.slice(1) || 'beranda').split('/');
  document.querySelectorAll('.samping a').forEach(a => a.classList.toggle('on', a.dataset.k === (k === 'lihat' ? (S.konten.find(x => x.id === id) || {}).jenis : k)));
  scrollTo(0, 0);
  if (k === 'akun') return halAkun();
  if (k === 'beranda' || !MENU.some(m => m[0] === k) && k !== 'lihat') return halBeranda();
  if (!S.aktif) return halKunci();
  if (k === 'lihat') return halLihat(id);
  if (k === 'latihan') return halLatihan();
  return halDaftar(k);
}

function halKunci() {
  const exp = S.member.aktif_sampai;
  ganti(h('div', { class: 'kotak kunci' }, h('div', { class: 'ik' }, '🔒'),
    h('h2', {}, exp ? 'Masa aksesmu sudah berakhir' : 'Akses belum aktif'),
    h('p', { class: 'redup', style: 'margin:8px 0 18px' }, exp ? 'Berakhir pada ' + tanggal(exp) + '. Progres belajarmu tetap tersimpan.' : 'Pilih paket untuk membuka materi, video, dan latihan soal.'),
    h('a', { class: 'btn emas', href: '../join/' }, exp ? 'Perpanjang akses' : 'Beli akses')));
}

async function hitung(tabel, saring) {
  let q = db.from(tabel).select('*', { count: 'exact', head: true });
  if (saring) q = saring(q);
  const { count } = await q;
  return count || 0;
}

async function halBeranda() {
  const nama = (S.member.nama || S.user.email.split('@')[0]).split(' ')[0];
  const sisa = S.aktif ? sisaHari(S.member.aktif_sampai) : 0;
  const kotakStatus = S.aktif
    ? h('div', { class: 'stat' }, h('b', {}, sisa + ' hari'), h('span', {}, 'sisa akses · sampai ' + tanggal(S.member.aktif_sampai)))
    : h('div', { class: 'stat' }, h('b', {}, 'Belum aktif'), h('span', {}, 'Beli paket untuk mulai'));
  ganti(h('h1', {}, 'Halo, ' + nama + ' 👋'), h('p', { class: 'redup' }, 'Selamat datang di UMT Academy.'));
  if (!S.aktif) { isi().append(kotakStatus, h('div', { style: 'height:16px' }), h('div', { class: 'kotak kunci' }, h('p', { class: 'redup', style: 'margin-bottom:14px' }, 'Kamu belum punya paket aktif. Jika sudah membayar, tunggu verifikasi lalu muat ulang halaman ini.'), h('a', { class: 'btn emas', href: '../join/' }, 'Beli akses'))); return; }
  const total = S.konten.length, selesai = [...S.progres.values()].filter(p => p.selesai).length;
  const persen = total ? Math.round(selesai / total * 100) : 0;
  const bar = h('i'); const stat = h('div', { class: 'statistik' }, kotakStatus,
    h('div', { class: 'stat' }, h('b', {}, selesai + '/' + total), h('span', {}, 'materi & video selesai'), h('div', { class: 'bar' }, bar)));
  isi().append(stat);
  setTimeout(() => bar.style.width = persen + '%', 50);
  const [dijawab, benar] = await Promise.all([hitung('jawaban'), hitung('jawaban', q => q.eq('benar', true))]);
  stat.append(h('div', { class: 'stat' }, h('b', {}, dijawab), h('span', {}, 'soal dijawab')),
    h('div', { class: 'stat' }, h('b', {}, dijawab ? Math.round(benar / dijawab * 100) + '%' : '-'), h('span', {}, 'jawaban benar')));
  const terakhir = [...S.progres.values()].filter(p => p.terakhir_dibuka).sort((a, b) => b.terakhir_dibuka.localeCompare(a.terakhir_dibuka))[0];
  const k = terakhir && S.konten.find(x => x.id === terakhir.konten_id);
  const lanjut = k || S.konten.find(x => !(S.progres.get(x.id) || {}).selesai);
  if (lanjut) isi().append(h('h3', { style: 'margin:8px 0 10px' }, k ? 'Lanjutkan belajar' : 'Mulai belajar'), barisItem(lanjut));
  isi().append(h('h3', { style: 'margin:24px 0 10px' }, 'Pintasan'),
    h('div', { class: 'grid g3' }, ...MENU.slice(1, 5).map(([a, i, t]) => h('a', { class: 'kartu', href: '#' + a, style: 'color:var(--teks)' }, h('div', { class: 'ikon' }, i), h('h3', {}, t)))));
}

function barisItem(k) {
  const p = S.progres.get(k.id);
  return h('button', { class: 'item', onclick: () => location.hash = 'lihat/' + k.id },
    h('span', { class: 'ik' }, IKON[k.jenis] || '📄'),
    h('span', { class: 'isi' }, h('b', {}, k.judul), k.deskripsi ? h('small', {}, k.deskripsi) : null),
    p && p.selesai ? h('span', { class: 'badge ok' }, 'Selesai') : p ? h('span', { class: 'badge buka' }, 'Dibuka') : null);
}

function halDaftar(jenis) {
  const judul = { materi: 'Materi', video: 'Video pembelajaran', ebook: 'E-book' }[jenis];
  const daftar = S.konten.filter(k => k.jenis === jenis);
  const kotak = h('div', {});
  const cari = h('input', { type: 'search', placeholder: 'Cari…', 'aria-label': 'Cari' });
  const gambar = () => {
    const q = cari.value.toLowerCase();
    const hasil = daftar.filter(k => (k.judul + ' ' + (k.deskripsi || '')).toLowerCase().includes(q));
    kotak.replaceChildren();
    if (!hasil.length) { kotak.append(h('p', { class: 'redup' }, daftar.length ? 'Tidak ada yang cocok.' : 'Belum ada konten di bagian ini.')); return; }
    const grup = {};
    hasil.forEach(k => (grup[k.kategori || 'Umum'] ||= []).push(k));
    Object.entries(grup).forEach(([nama, arr]) => kotak.append(h('div', { class: 'kat' }, nama), h('div', { class: 'daftar' }, arr.map(barisItem))));
  };
  cari.addEventListener('input', gambar);
  ganti(h('h1', {}, judul), h('div', { class: 'alat' }, cari), kotak); gambar();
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
  const area = h('div', { class: 'penampil' }, h('p', { class: 'redup' }, 'Memuat…'));
  const tombol = h('button', { class: 'btn kecil' }, '');
  const status = () => { const s = (S.progres.get(id) || {}).selesai; tombol.textContent = s ? '✓ Sudah selesai' : 'Tandai selesai'; tombol.disabled = !!s; };
  status();
  tombol.onclick = async () => { tombol.disabled = true; await simpanProgres(id, true); status(); };
  ganti(h('a', { href: '#' + k.jenis, class: 'redup' }, '← Kembali'), h('h1', { style: 'margin:6px 0' }, k.judul),
    k.deskripsi ? h('p', { class: 'redup' }, k.deskripsi) : null, h('div', { class: 'alat' }, tombol), area);
  simpanProgres(id, false);
  try {
    if (k.tipe === 'youtube') {
      const v = idYoutube(k.sumber); if (!v) throw new Error('ID video tidak valid');
      area.replaceChildren(h('div', { class: 'video' }, h('iframe', { src: 'https://www.youtube-nocookie.com/embed/' + v, title: k.judul, allowfullscreen: true, allow: 'encrypted-media;picture-in-picture' })));
    } else if (k.tipe === 'drive') {
      const d = idDrive(k.sumber); if (!d) throw new Error('ID file tidak valid');
      area.replaceChildren(h('iframe', { class: 'materi', src: 'https://drive.google.com/file/d/' + d + '/preview', title: k.judul }));
    } else {
      const { data, error } = await db.storage.from('materi-pro').download(k.sumber);
      if (error) throw error;
      area.replaceChildren(h('iframe', { class: 'materi', sandbox: 'allow-scripts', title: k.judul, srcdoc: await data.text() }));
    }
  } catch (e) { area.replaceChildren(h('p', { class: 'err' }, 'Konten tidak bisa dimuat: ' + (e.message || 'coba lagi nanti.'))); }
}

async function halLatihan() {
  ganti(h('h1', {}, 'Latihan soal'), h('p', { class: 'redup' }, 'Memuat soal…'));
  const { data, error } = await db.from('soal').select('id,topik,kesulitan,pertanyaan,pilihan');
  if (error) { ganti(h('h1', {}, 'Latihan soal'), h('p', { class: 'err' }, 'Soal tidak bisa dimuat.')); return; }
  const semua = data || [];
  const topik = [...new Set(semua.map(s => s.topik))];
  const pilih = h('select', { 'aria-label': 'Topik' }, h('option', { value: '' }, 'Semua topik'), topik.map(t => h('option', { value: t }, t)));
  const mulaiBtn = h('button', { class: 'btn' }, 'Mulai latihan');
  ganti(h('h1', {}, 'Latihan soal'), h('p', { class: 'redup' }, semua.length + ' soal tersedia. Jawaban diperiksa otomatis dan disertai pembahasan.'),
    h('div', { class: 'alat' }, pilih, mulaiBtn));
  mulaiBtn.onclick = () => {
    const set = semua.filter(s => !pilih.value || s.topik === pilih.value).sort(() => Math.random() - .5);
    if (!set.length) return;
    jalankan(set);
  };
}

function jalankan(set) {
  let i = 0, benar = 0;
  const tampil = () => {
    if (i >= set.length) {
      ganti(h('h1', {}, 'Latihan selesai 🎉'), h('div', { class: 'kotak kunci' }, h('div', { class: 'ik' }, benar === set.length ? '🏆' : '💪'),
        h('h2', {}, benar + ' dari ' + set.length + ' benar'), h('div', { style: 'margin-top:16px' }, h('button', { class: 'btn', onclick: halLatihan }, 'Latihan lagi'))));
      return;
    }
    const s = set[i];
    const bahas = h('div'); const lanjut = h('button', { class: 'btn', hidden: true }, i + 1 === set.length ? 'Lihat hasil' : 'Soal berikutnya');
    lanjut.onclick = () => { i++; tampil(); };
    const opsi = h('div', { class: 'opsi' }, s.pilihan.map((t, idx) => h('button', { onclick: async (e) => {
      const semua = [...opsi.children]; semua.forEach(b => b.disabled = true);
      const { data, error } = await db.rpc('periksa_jawaban', { p_soal: s.id, p_indeks: idx });
      if (error) { bahas.replaceChildren(h('p', { class: 'err' }, pesanError(error))); semua.forEach(b => b.disabled = false); return; }
      if (data.benar) benar++;
      semua[data.kunci].classList.add('benar');
      if (!data.benar) e.currentTarget.classList.add('salah');
      bahas.replaceChildren(h('div', { class: 'bahas' }, h('b', {}, data.benar ? '✓ Benar!' : '✗ Kurang tepat.'), data.pembahasan ? h('p', {}, data.pembahasan) : null));
      lanjut.hidden = false;
    } }, t)));
    ganti(h('div', { class: 'redup' }, 'Soal ' + (i + 1) + ' dari ' + set.length + ' · ' + s.topik),
      h('div', { class: 'kotak soal' }, h('div', { class: 'tanya' }, s.pertanyaan), opsi, bahas, h('div', { style: 'margin-top:14px' }, lanjut)));
  };
  tampil();
}

async function halAkun() {
  ganti(h('h1', {}, 'Akun'));
  const m = S.member;
  isi().append(h('div', { class: 'kotak', style: 'margin:16px 0' },
    h('div', { class: 'baris' }, h('span', { class: 'redup' }, 'Nama'), h('b', {}, m.nama || '-')),
    h('div', { class: 'baris' }, h('span', { class: 'redup' }, 'Email'), h('b', {}, S.user.email)),
    h('div', { class: 'baris' }, h('span', { class: 'redup' }, 'Status'), h('b', {}, S.aktif ? 'Aktif sampai ' + tanggal(m.aktif_sampai) : 'Belum aktif')),
    h('div', { style: 'margin-top:12px' }, h('a', { class: 'btn kecil emas', href: '../join/' }, S.aktif ? 'Perpanjang akses' : 'Beli akses'))));
  const riwayat = h('div', { class: 'kotak', style: 'margin-bottom:16px' }, h('h3', {}, 'Riwayat pesanan'), h('p', { class: 'redup' }, 'Memuat…'));
  isi().append(riwayat);
  const { data } = await db.from('pesanan').select('kode,paket,harga,status,dibuat').order('dibuat', { ascending: false });
  riwayat.replaceChildren(h('h3', { style: 'margin-bottom:8px' }, 'Riwayat pesanan'),
    ...(data && data.length ? data.map(o => h('div', { class: 'baris' },
      h('span', {}, h('b', {}, o.kode), h('small', { class: 'redup', style: 'display:block' }, o.paket + ' · ' + rupiah(o.harga) + ' · ' + tanggal(o.dibuat))),
      h('span', { class: 'badge ' + (o.status === 'aktif' ? 'ok' : '') }, { menunggu: 'Menunggu pembayaran', aktif: 'Aktif', ditolak: 'Ditolak' }[o.status] || o.status))) : [h('p', { class: 'redup' }, 'Belum ada pesanan.')]));
  const kata = h('input', { type: 'password', minlength: '6', required: true, autocomplete: 'new-password', placeholder: 'Kata sandi baru' });
  const ps = h('p', { id: 'pesan', role: 'status' });
  const f = h('form', { class: 'form kotak', onsubmit: async (e) => {
    e.preventDefault(); const { error } = await db.auth.updateUser({ password: kata.value });
    if (error) pesan(pesanError(error)); else { pesan('Kata sandi diperbarui.', true); kata.value = ''; }
  } }, h('h3', {}, 'Ganti kata sandi'), kata, ps, h('button', { class: 'btn kecil' }, 'Simpan'));
  isi().append(f);
}

mulai();
