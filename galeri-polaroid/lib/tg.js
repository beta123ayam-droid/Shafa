// Penghubung ke Telegram Bot API. Token tidak pernah masuk ke pesan error.
export const PART_SIZE = 4 * 1024 * 1024; // 4 MB: di bawah batas ±4,5 MB per request di Vercel
export const THUMB_MAX = 512 * 1024;
export const MAX_FILE = 100 * 1024 * 1024;

export const CHANNEL_ENV = {
  photo: ['TG_MAIN_PHOTO', 'TG_BACKUP_PHOTO'],
  video: ['TG_MAIN_VIDEO', 'TG_BACKUP_VIDEO'],
  file: ['TG_MAIN_FILES', 'TG_BACKUP_FILES'],
};

export function channels(kind) {
  const [m, b] = CHANNEL_ENV[kind];
  return { main: process.env[m], backup: process.env[b] };
}

export function missingConfig() {
  const need = ['TG_BOT_TOKEN', ...Object.values(CHANNEL_ENV).flat()];
  const store = process.env.SHAFA_STORE_DIR || process.env.BLOB_READ_WRITE_TOKEN;
  const miss = need.filter((k) => !process.env[k]);
  if (!store) miss.push('BLOB_READ_WRITE_TOKEN');
  return miss;
}

export class TgError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

const base = () => process.env.TG_API_BASE || 'https://api.telegram.org';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(method, makeBody, isJson) {
  let last = 'Telegram tidak menjawab.';
  for (let attempt = 0; attempt < 5; attempt++) {
    let res;
    try {
      res = await fetch(`${base()}/bot${process.env.TG_BOT_TOKEN}/${method}`, {
        method: 'POST',
        headers: isJson ? { 'Content-Type': 'application/json' } : undefined,
        body: makeBody(),
      });
    } catch {
      last = 'Tidak bisa menghubungi Telegram.';
      await sleep(600 * (attempt + 1));
      continue;
    }
    const data = await res.json().catch(() => null);
    if (data?.ok) return data.result;
    last = data?.description || `Telegram menolak (HTTP ${res.status}).`;
    if (res.status === 429) {
      await sleep(Math.min((data?.parameters?.retry_after || 1) * 1000, 20000));
      continue;
    }
    if (res.status >= 500) {
      await sleep(600 * (attempt + 1));
      continue;
    }
    break; // kesalahan permanen (token salah, bot bukan admin, dsb.)
  }
  throw new TgError(last);
}

// Kirim satu bagian sebagai dokumen. Mengembalikan { mid, fid, size }.
export async function sendPart(chatId, bytes, filename) {
  const r = await call('sendDocument', () => {
    const f = new FormData();
    f.append('chat_id', chatId);
    f.append('disable_notification', 'true');
    f.append('document', new Blob([bytes]), filename);
    return f;
  });
  return { mid: r.message_id, fid: r.document?.file_id, size: r.document?.file_size ?? bytes.byteLength };
}

// Salin pesan ke channel lain di sisi Telegram (tanpa unggah ulang).
export async function copyMessages(fromChat, toChat, ids) {
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    await call(
      'copyMessages',
      () => JSON.stringify({ chat_id: toChat, from_chat_id: fromChat, message_ids: chunk, disable_notification: true }),
      true
    );
  }
}

export async function deleteMessages(chatId, ids) {
  for (let i = 0; i < ids.length; i += 100) {
    await call('deleteMessages', () => JSON.stringify({ chat_id: chatId, message_ids: ids.slice(i, i + 100) }), true);
  }
}

// Ambil isi satu bagian dari Telegram (maks. 20 MB per file untuk bot, bagian kita 4 MB).
export async function fetchPart(fid) {
  const info = await call('getFile', () => JSON.stringify({ file_id: fid }), true);
  let res;
  try {
    res = await fetch(`${base()}/file/bot${process.env.TG_BOT_TOKEN}/${info.file_path}`);
  } catch {
    throw new TgError('Tidak bisa mengunduh dari Telegram.');
  }
  if (!res.ok) throw new TgError(`Unduhan Telegram gagal (HTTP ${res.status}).`);
  return new Uint8Array(await res.arrayBuffer());
}
