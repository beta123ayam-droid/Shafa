// Indeks file: satu berkas JSON kecil per file (metadata saja, isi file ada di Telegram).
// Produksi: Vercel Blob. Uji lokal: set SHAFA_STORE_DIR ke sebuah folder.
import fs from 'fs/promises';
import path from 'path';

const PREFIX = 'shafa/idx/';
const ID_RE = /^\d+_[a-f0-9]{12}$/;
export const validId = (id) => typeof id === 'string' && ID_RE.test(id);

const dir = () => process.env.SHAFA_STORE_DIR;

async function blob() {
  return import('@vercel/blob');
}

export async function putRecord(rec) {
  if (dir()) {
    await fs.mkdir(dir(), { recursive: true });
    await fs.writeFile(path.join(dir(), rec.id + '.json'), JSON.stringify(rec));
    return;
  }
  const { put } = await blob();
  await put(`${PREFIX}${rec.id}.json`, JSON.stringify(rec), {
    access: 'public', // alamatnya berisi kode acak panjang; isinya hanya metadata
    contentType: 'application/json',
    addRandomSuffix: true,
    cacheControlMaxAge: 60,
  });
}

async function listBlobs(prefix) {
  const { list } = await blob();
  const out = [];
  let cursor;
  do {
    const r = await list({ prefix, cursor, limit: 1000 });
    out.push(...r.blobs);
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return out;
}

async function readUrl(url) {
  const r = await fetch(url, { cache: 'no-store' });
  return r.ok ? r.json() : null;
}

export async function getRecord(id) {
  if (!validId(id)) return null;
  if (dir()) {
    try {
      return JSON.parse(await fs.readFile(path.join(dir(), id + '.json'), 'utf8'));
    } catch {
      return null;
    }
  }
  const found = await listBlobs(`${PREFIX}${id}`);
  return found.length ? readUrl(found[0].url) : null;
}

export async function listRecords() {
  let recs = [];
  if (dir()) {
    let names = [];
    try {
      names = (await fs.readdir(dir())).filter((n) => n.endsWith('.json'));
    } catch {}
    recs = await Promise.all(names.map((n) => fs.readFile(path.join(dir(), n), 'utf8').then(JSON.parse)));
  } else {
    const blobs = await listBlobs(PREFIX);
    for (let i = 0; i < blobs.length; i += 20) {
      recs.push(...(await Promise.all(blobs.slice(i, i + 20).map((b) => readUrl(b.url).catch(() => null)))));
    }
  }
  return recs.filter(Boolean).sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteRecord(id) {
  if (!validId(id)) return;
  if (dir()) {
    await fs.rm(path.join(dir(), id + '.json'), { force: true });
    return;
  }
  const { del } = await blob();
  const found = await listBlobs(`${PREFIX}${id}`);
  if (found.length) await del(found.map((b) => b.url));
}
