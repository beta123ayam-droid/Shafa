import crypto from 'crypto';
import { startMock } from './mock-telegram.mjs';
const B = 'http://localhost:3010', PART = 4 * 1024 * 1024;
const { messages, stats, server } = await startMock(9911);
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log('GAGAL:', m)); if (c) console.log('ok  ', m); };
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

const lr = await fetch(B + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'rahasia' }) });
const cookie = lr.headers.get('set-cookie').split(';')[0];
const H = { Cookie: cookie };
const post = (u, body, h = {}) => fetch(B + u, { method: 'POST', headers: { 'Content-Type': 'application/json', ...H, ...h }, body: JSON.stringify(body) });

async function upload(name, mime, bytes, { thumb = true, caption = '' } = {}) {
  const s = await (await post('/api/upload/start', { name, size: bytes.length, mime, caption })).json();
  if (!s.token) return { start: s };
  const parts = [];
  for (let i = 0; i < s.parts; i++) {
    const r = await fetch(`${B}/api/upload/part?t=${encodeURIComponent(s.token)}&i=${i}`, { method: 'POST', headers: H, body: bytes.subarray(i * PART, (i + 1) * PART) });
    const d = await r.json(); if (!r.ok) return { part: d, status: r.status }; parts.push(d.receipt);
  }
  let th = null;
  if (thumb) { const r = await fetch(`${B}/api/upload/part?t=${encodeURIComponent(s.token)}&i=thumb`, { method: 'POST', headers: H, body: Buffer.from('JPEGTHUMB' + name) }); th = (await r.json()).receipt; }
  const f = await (await post('/api/upload/finish', { token: s.token, parts, thumb: th })).json();
  return { s, parts, th, finish: f };
}
const rnd = (n) => crypto.randomBytes(n);

// 0. tanpa login
ok((await fetch(B + '/api/files')).status === 401 || (await fetch(B + '/api/files', { redirect: 'manual' })).status !== 200, 'daftar file butuh login');
ok((await fetch(B + '/api/file/1_aaaaaaaaaaaa', { redirect: 'manual' })).status !== 200, 'unduh butuh login');

// 1. foto kecil + thumbnail
const photo = rnd(10_000);
const u1 = await upload('foto sore.png', 'image/png', photo, { caption: 'Sore' });
ok(u1.finish?.ok && !u1.finish.warning, 'foto kecil terunggah, backup ok');
// 2. dokumen 10 MB (3 bagian) pdf
const pdf = rnd(10 * 1024 * 1024 + 123);
const u2 = await upload('laporan.pdf', 'application/pdf', pdf);
ok(u2.s?.parts === 3 && u2.finish?.ok, 'pdf 10 MB = 3 bagian');
// 3. file 100 MB tepat
const big = rnd(100 * 1024 * 1024);
const u3 = await upload('besar.zip', 'application/zip', big, { thumb: false });
ok(u3.s?.parts === 25 && u3.finish?.ok, '100 MB = 25 bagian terunggah');
// 4. >100 MB ditolak
ok((await post('/api/upload/start', { name: 'x.zip', size: 100 * 1024 * 1024 + 1, mime: 'application/zip' })).status === 400, '>100 MB ditolak');
// 5. jenis terlarang
ok((await post('/api/upload/start', { name: 'x.html', size: 10, mime: 'text/html' })).status === 400, '.html ditolak');
ok((await post('/api/upload/start', { name: 'x.SVG', size: 10, mime: 'image/svg+xml' })).status === 400, '.svg ditolak');
// 6. ukuran bagian salah
const s6 = await (await post('/api/upload/start', { name: 'a.bin', size: PART + 5, mime: 'application/octet-stream' })).json();
const r6 = await fetch(`${B}/api/upload/part?t=${encodeURIComponent(s6.token)}&i=0`, { method: 'POST', headers: H, body: rnd(100) });
ok(r6.status === 400, 'bagian berukuran salah ditolak');
// 7. tanda terima dipalsukan
const s7 = await (await post('/api/upload/start', { name: 'b.bin', size: 50, mime: 'application/octet-stream' })).json();
const f7 = await post('/api/upload/finish', { token: s7.token, parts: ['eyJpZCI6IngifQ.palsu'] });
ok(f7.status === 400, 'tanda terima palsu ditolak');
// token palsu
ok((await fetch(`${B}/api/upload/part?t=abc.def&i=0`, { method: 'POST', headers: H, body: rnd(5) })).status === 400, 'token upload palsu ditolak');

// 8. Telegram error sementara: 500 lalu 429 dicoba ulang otomatis
stats.failNextSend = 1; stats.rate429 = 1;
const t0 = Date.now();
const u8 = await upload('retry.txt', 'text/plain', rnd(1000), { thumb: false });
ok(u8.finish?.ok && Date.now() - t0 >= 1000, 'retry otomatis untuk 500 dan 429');

// 9. backup gagal -> peringatan, file tetap tersimpan
const u9 = await upload('klip.mp4', 'video/mp4', rnd(5 * 1024 * 1024), { thumb: true });
ok(u9.finish?.ok && /backup gagal/.test(u9.finish.warning || ''), 'backup gagal memberi peringatan');

// 10. daftar
const list = await (await fetch(B + '/api/files', { headers: H })).json();
ok(list.files.length === 5, 'daftar berisi 5 file (' + list.files.length + ')');
const exp = photo.length + pdf.length + big.length + 1000 + 5 * 1024 * 1024;
ok(list.usedBytes === exp, 'total terpakai benar');
ok(list.files.find((f) => f.id === u9.s.id)?.backupOk === false, 'file tanpa backup ditandai');
ok(!list.files.some((f) => 'parts' in f || 'fid' in f), 'daftar tidak membocorkan file_id Telegram');

// 11. unduh penuh dan cocok
const get = async (id, q = '', h = {}) => fetch(`${B}/api/file/${id}${q}`, { headers: { ...H, ...h } });
let r = await get(u3.s.id, '?dl=1');
let buf = Buffer.from(await r.arrayBuffer());
ok(r.status === 200 && sha(buf) === sha(big), '100 MB utuh dan identik');
r = await get(u2.s.id);
ok(r.headers.get('content-type') === 'application/pdf' && /^inline/.test(r.headers.get('content-disposition')) && sha(Buffer.from(await r.arrayBuffer())) === sha(pdf), 'pdf tampil inline & identik');
// zip tidak boleh inline
r = await get(u3.s.id);
ok(/^attachment/.test(r.headers.get('content-disposition')) && r.headers.get('content-type') === 'application/octet-stream', 'zip selalu attachment');
await r.arrayBuffer();
ok(r.headers.get('x-content-type-options') === 'nosniff', 'nosniff aktif');
// 12. range lintas bagian
const rng = async (a, b) => { const x = await get(u2.s.id, '', { Range: `bytes=${a}-${b}` }); return [x, Buffer.from(await x.arrayBuffer())]; };
let [x, y] = await rng(PART - 10, PART + 20);
ok(x.status === 206 && y.equals(pdf.subarray(PART - 10, PART + 21)) && x.headers.get('content-range') === `bytes ${PART - 10}-${PART + 20}/${pdf.length}`, 'range lintas dua bagian');
[x, y] = await rng(0, 0); ok(x.status === 206 && y.length === 1 && y[0] === pdf[0], 'range 1 byte');
x = await get(u2.s.id, '', { Range: 'bytes=-100' }); y = Buffer.from(await x.arrayBuffer()); ok(y.equals(pdf.subarray(pdf.length - 100)), 'range akhir (-100)');
x = await get(u2.s.id, '', { Range: `bytes=${pdf.length - 5}-` }); y = Buffer.from(await x.arrayBuffer()); ok(y.equals(pdf.subarray(pdf.length - 5)), 'range terbuka');
x = await get(u2.s.id, '', { Range: `bytes=${pdf.length + 5}-` }); ok(x.status === 416, 'range di luar file = 416');
// thumbnail dan foto
r = await get(u1.s.id, '?thumb=1'); ok(r.status === 200 && r.headers.get('content-type') === 'image/jpeg', 'thumbnail tersedia');
r = await get(u3.s.id, '?thumb=1'); ok(r.status === 404, 'tanpa thumbnail = 404');
r = await get(u1.s.id); ok(sha(Buffer.from(await r.arrayBuffer())) === sha(photo), 'foto utuh identik');
ok((await get('bukan-id')).status === 400, 'id ngawur ditolak');

// 13. backup benar-benar tersalin di channel cadangan
const inBackup = [...messages.keys()].filter((k) => k.startsWith('-100BF:')).length; // file backup (pdf/zip/foto/txt)
ok(inBackup === 30, 'ada salinan di channel backup: ' + inBackup);

// 14. hapus
const before = stats.deleted;
r = await post('/api/delete', { id: u2.s.id }); const dj = await r.json();
ok(dj.ok && stats.deleted - before === 4, 'hapus: 3 bagian + 1 thumbnail dihapus di Telegram');
ok((await get(u2.s.id)).status === 404, 'setelah dihapus = 404');
ok((await post('/api/delete', { id: '../etc' })).status === 400, 'hapus dengan id ngawur ditolak');

server.close();
console.log(`\n${pass} lulus, ${fail} gagal`);
process.exit(fail ? 1 : 0);
