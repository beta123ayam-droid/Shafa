'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

const MAX_BYTES = 100 * 1024 * 1024;
const KINDS = [
  ['all', 'Semua'],
  ['photo', 'Foto'],
  ['video', 'Video'],
  ['file', 'File'],
];

function formatBytes(n) {
  if (n >= 1024 ** 3) return (n / 1024 ** 3).toFixed(2) + ' GB';
  if (n >= 1024 ** 2) return (n / 1024 ** 2).toFixed(1) + ' MB';
  return Math.max(Math.round(n / 1024), 1) + ' KB';
}

function decorate(f) {
  return {
    ...f,
    tilt: ((f.createdAt % 9) - 4) * 0.9, // kemiringan tetap per file
    date: new Date(f.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
    label: f.caption || f.name,
  };
}

async function postJson(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (r.status === 401) {
    window.location.href = '/login';
    throw new Error('Sesi habis.');
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Permintaan gagal.');
  return data;
}

function canvasToJpeg(canvas) {
  return new Promise((resolve) => {
    const tryQ = (q) =>
      canvas.toBlob((b) => (b && b.size > 480 * 1024 && q > 0.4 ? tryQ(q - 0.2) : resolve(b)), 'image/jpeg', q);
    tryQ(0.8);
  });
}

// Thumbnail dibuat di browser: foto diperkecil, video diambil bingkai pertamanya.
async function makeThumb(file, kind) {
  try {
    const W = 600;
    if (kind === 'photo') {
      const bmp = await createImageBitmap(file);
      const s = Math.min(1, W / bmp.width);
      const c = document.createElement('canvas');
      c.width = Math.max(Math.round(bmp.width * s), 1);
      c.height = Math.max(Math.round(bmp.height * s), 1);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      return await canvasToJpeg(c);
    }
    if (kind === 'video') {
      const url = URL.createObjectURL(file);
      try {
        const v = document.createElement('video');
        v.muted = true;
        v.playsInline = true;
        v.preload = 'auto';
        v.src = url;
        await new Promise((res, rej) => {
          v.onloadeddata = res;
          v.onerror = () => rej(new Error('video'));
          setTimeout(() => rej(new Error('waktu habis')), 8000);
        });
        await new Promise((res) => {
          v.onseeked = res;
          v.currentTime = Math.min(1, (v.duration || 2) / 10);
          setTimeout(res, 3000);
        });
        const s = Math.min(1, W / (v.videoWidth || W));
        const c = document.createElement('canvas');
        c.width = Math.max(Math.round((v.videoWidth || W) * s), 1);
        c.height = Math.max(Math.round((v.videoHeight || W * 0.56) * s), 1);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        return await canvasToJpeg(c);
      } finally {
        URL.revokeObjectURL(url);
      }
    }
  } catch {}
  return null; // tanpa thumbnail: galeri memakai ikon
}

async function sendPart(token, i, body) {
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(`/api/upload/part?t=${encodeURIComponent(token)}&i=${i}`, { method: 'POST', body });
      const data = await r.json().catch(() => ({}));
      if (r.status === 401) {
        window.location.href = '/login';
        throw new Error('Sesi habis.');
      }
      if (r.ok) return data.receipt;
      lastErr = new Error(data.error || 'Gagal mengirim bagian.');
      if (r.status >= 400 && r.status < 500 && r.status !== 429) break; // kesalahan permanen, jangan diulang
    } catch (e) {
      lastErr = e;
    }
    await new Promise((res) => setTimeout(res, 1200 * (attempt + 1)));
  }
  throw lastErr;
}

async function uploadOne(file, caption, onProgress) {
  const s = await postJson('/api/upload/start', { name: file.name, size: file.size, mime: file.type, caption });
  const parts = [];
  for (let i = 0; i < s.parts; i++) {
    onProgress(i, s.parts);
    parts.push(await sendPart(s.token, i, file.slice(i * s.partSize, (i + 1) * s.partSize)));
  }
  onProgress(s.parts, s.parts);
  let thumb = null;
  const tb = await makeThumb(file, s.kind);
  if (tb) {
    try {
      thumb = await sendPart(s.token, 'thumb', tb);
    } catch {}
  }
  return postJson('/api/upload/finish', { token: s.token, parts, thumb });
}

function Icon({ kind }) {
  return <span className="ficon" aria-hidden="true">{kind === 'video' ? '🎬' : kind === 'photo' ? '🖼️' : '📄'}</span>;
}

export default function Home() {
  const [files, setFiles] = useState([]);
  const [used, setUsed] = useState(0);
  const [loading, setLoading] = useState(true);
  const [picked, setPicked] = useState([]);
  const [fileKey, setFileKey] = useState(0);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [selected, setSelected] = useState(null);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('all');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/files', { cache: 'no-store' });
      if (res.status === 401) {
        window.location.href = '/login';
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat.');
      setFiles((data.files || []).map(decorate));
      setUsed(data.usedBytes || 0);
    } catch (e) {
      setMsg(e.message || 'Gagal memuat file. Coba muat ulang halaman.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && setSelected(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return files.filter(
      (f) => (kind === 'all' || f.kind === kind) && (!t || f.name.toLowerCase().includes(t) || f.caption.toLowerCase().includes(t))
    );
  }, [files, q, kind]);

  async function onUpload(e) {
    e.preventDefault();
    if (!picked.length) return setMsg('Pilih file dulu.');
    const tooBig = picked.find((f) => f.size > MAX_BYTES);
    if (tooBig) return setMsg(`${tooBig.name}: ukuran melebihi 100 MB.`);
    setBusy(true);
    setMsg('');
    const warns = [];
    try {
      for (let n = 0; n < picked.length; n++) {
        const f = picked[n];
        const r = await uploadOne(f, caption, (i, total) =>
          setMsg(`Mengunggah ${f.name} (${n + 1}/${picked.length}), bagian ${Math.min(i + 1, total)}/${total}…`)
        );
        if (r.warning) warns.push(`${f.name}: ${r.warning}`);
      }
      setPicked([]);
      setFileKey((k) => k + 1);
      setCaption('');
      setMsg(warns.length ? warns.join(' ') : 'Tersimpan.');
      await load();
    } catch (err) {
      setMsg(err.message || 'Unggah gagal.');
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(f) {
    if (!confirm('Hapus file ini?')) return;
    try {
      await postJson('/api/delete', { id: f.id });
    } catch (err) {
      return setMsg(err.message || 'Gagal menghapus.');
    }
    setSelected(null);
    setMsg('File dihapus.');
    await load();
  }

  async function onLogout() {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/login';
  }

  const src = (f) => `/api/file/${f.id}`;

  return (
    <main className="page">
      <header className="top">
        <div>
          <h1>Galeri Foto</h1>
          <p>{loading ? 'Memuat…' : `${files.length} file · terpakai ${formatBytes(used)}`}</p>
        </div>
        <button className="logout" onClick={onLogout}>
          Keluar
        </button>
      </header>

      <details className="panel">
        <summary>Tambah file</summary>
        <form onSubmit={onUpload}>
          <label>
            Foto, video, atau dokumen (maks. 100 MB per file)
            <input key={fileKey} type="file" multiple onChange={(e) => setPicked(Array.from(e.target.files || []))} />
          </label>
          <label>
            Keterangan (opsional)
            <input type="text" maxLength={60} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Contoh: Sore di bendungan" />
          </label>
          <button type="submit" disabled={busy}>
            {busy ? 'Mengunggah…' : 'Unggah'}
          </button>
        </form>
      </details>

      {msg && <p className="msg" role="status">{msg}</p>}

      <div className="tools">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau keterangan" aria-label="Cari" />
        <div className="chips" role="group" aria-label="Jenis">
          {KINDS.map(([k, label]) => (
            <button key={k} className={kind === k ? 'chip on' : 'chip'} onClick={() => setKind(k)} aria-pressed={kind === k}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {!loading && files.length === 0 && <p className="empty">Belum ada file. Buka "Tambah file" untuk mengunggah yang pertama.</p>}
      {!loading && files.length > 0 && shown.length === 0 && <p className="empty">Tidak ada yang cocok.</p>}

      <section className="wall">
        {shown.map((f) => (
          <button key={f.id} className="polaroid" style={{ '--tilt': `${f.tilt}deg` }} onClick={() => setSelected(f)} aria-label={`Buka ${f.label}`}>
            {f.hasThumb ? (
              <span className="thumbwrap">
                <img src={`${src(f)}?thumb=1`} alt={f.label} loading="lazy" />
                {f.kind === 'video' && <span className="play" aria-hidden="true">▶</span>}
              </span>
            ) : (
              <span className="thumbwrap nothumb">
                <Icon kind={f.kind} />
                <span className="fext">{f.name.split('.').pop().slice(0, 5).toUpperCase()}</span>
              </span>
            )}
            <span className="cap">{f.label}</span>
            <span className="date">{f.kind === 'file' ? `${formatBytes(f.size)} · ${f.date}` : f.date}</span>
          </button>
        ))}
      </section>

      {selected && (
        <div className="lightbox" onClick={() => setSelected(null)}>
          <div className="big" onClick={(e) => e.stopPropagation()}>
            {selected.kind === 'photo' && <img src={src(selected)} alt={selected.label} />}
            {selected.kind === 'video' && <video src={src(selected)} controls playsInline preload="metadata" />}
            {selected.kind === 'file' && (
              <div className="filebox">
                <Icon kind="file" />
                <p>{selected.name}</p>
                <p className="date">{formatBytes(selected.size)}</p>
              </div>
            )}
            <p className="cap">{selected.label}</p>
            <p className="date">
              {selected.date} · {formatBytes(selected.size)}
              {!selected.backupOk && ' · backup belum ada'}
            </p>
            <div className="actions">
              <a className="btn" href={`${src(selected)}?dl=1`}>Unduh</a>
              {selected.mime === 'application/pdf' && (
                <a className="btn" href={src(selected)} target="_blank" rel="noreferrer">Buka</a>
              )}
              <button onClick={() => setSelected(null)}>Tutup</button>
              <button className="danger" onClick={() => onDelete(selected)}>Hapus</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
