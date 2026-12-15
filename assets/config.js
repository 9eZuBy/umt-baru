// Ganti dua nilai ini dengan milik proyek Supabase Anda.
// Keduanya aman ada di website. JANGAN pernah menaruh secret / service_role key di sini.
const SUPABASE_URL = 'https://fpvcumtirefjsybhdbej.supabase.co';
const SUPABASE_KEY = 'sb_publishable_gcAiceuhldxvjZeqyKMibA_VUKVbGdJ';

const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = (s) => document.querySelector(s);
const pesan = (teks, ok) => { const p = $('#pesan'); p.textContent = teks; p.className = ok ? 'ok' : 'err'; };
