import { NextResponse } from 'next/server';
import { isAuthed } from '@/lib/session';
import { verifyObject } from '@/lib/sign';
import { PART_SIZE, channels, copyMessages } from '@/lib/tg';
import { putRecord } from '@/lib/store';

export const maxDuration = 60;

export async function POST(request) {
  if (!(await isAuthed(request))) return NextResponse.json({ error: 'Belum login' }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const up = verifyObject(body.token);
  if (!up || up.exp < Date.now()) {
    return NextResponse.json({ error: 'Sesi unggahan tidak valid atau kedaluwarsa.' }, { status: 400 });
  }
  const receipts = Array.isArray(body.parts) ? body.parts.map(verifyObject) : [];
  if (receipts.length !== up.n || receipts.some((r, i) => !r || r.id !== up.id || r.i !== i)) {
    return NextResponse.json({ error: 'Ada bagian yang belum terkirim.' }, { status: 400 });
  }
  const total = receipts.reduce((s, r) => s + r.size, 0);
  if (total !== up.size) return NextResponse.json({ error: 'Total ukuran tidak cocok.' }, { status: 400 });

  let thumb = null;
  if (body.thumb) {
    const t = verifyObject(body.thumb);
    if (!t || t.id !== up.id || t.i !== 'thumb') {
      return NextResponse.json({ error: 'Thumbnail tidak valid.' }, { status: 400 });
    }
    thumb = { mid: t.mid, fid: t.fid };
  }

  const rec = {
    id: up.id, name: up.name, size: up.size, mime: up.mime, kind: up.kind, caption: up.caption,
    createdAt: up.createdAt, partSize: PART_SIZE,
    parts: receipts.map((r) => ({ mid: r.mid, fid: r.fid, size: r.size })),
    thumb, backupOk: false,
  };

  // Backup: Telegram menyalin pesan ke channel cadangan, tanpa unggah ulang.
  let warning = null;
  try {
    const { main, backup } = channels(up.kind);
    const ids = rec.parts.map((p) => p.mid).concat(thumb ? [thumb.mid] : []);
    await copyMessages(main, backup, ids);
    rec.backupOk = true;
  } catch (e) {
    warning = 'File tersimpan, tetapi salinan backup gagal: ' + (e.message || 'tidak diketahui');
  }
  await putRecord(rec);
  return NextResponse.json({ ok: true, id: rec.id, warning });
}
