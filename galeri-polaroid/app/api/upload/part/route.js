import { NextResponse } from 'next/server';
import { isAuthed } from '@/lib/session';
import { signObject, verifyObject } from '@/lib/sign';
import { PART_SIZE, THUMB_MAX, channels, sendPart, TgError } from '@/lib/tg';

export const maxDuration = 60;

// Satu bagian (maks. 4 MB) atau thumbnail (i=thumb). Isi request = byte mentah.
export async function POST(request) {
  if (!(await isAuthed(request))) return NextResponse.json({ error: 'Belum login' }, { status: 401 });
  const url = new URL(request.url);
  const up = verifyObject(url.searchParams.get('t'));
  if (!up || up.exp < Date.now()) {
    return NextResponse.json({ error: 'Sesi unggahan tidak valid atau kedaluwarsa.' }, { status: 400 });
  }
  const which = url.searchParams.get('i');
  const isThumb = which === 'thumb';
  const idx = Number(which);
  if (!isThumb && !(Number.isInteger(idx) && idx >= 0 && idx < up.n)) {
    return NextResponse.json({ error: 'Nomor bagian tidak valid.' }, { status: 400 });
  }
  const bytes = new Uint8Array(await request.arrayBuffer());
  const expected = isThumb ? null : idx === up.n - 1 ? up.size - (up.n - 1) * PART_SIZE : PART_SIZE;
  if (isThumb ? bytes.length === 0 || bytes.length > THUMB_MAX : bytes.length !== expected) {
    return NextResponse.json({ error: 'Ukuran bagian tidak sesuai.' }, { status: 400 });
  }
  try {
    const { main } = channels(up.kind);
    const r = await sendPart(main, bytes, isThumb ? `${up.id}.thumb.jpg` : `${up.id}.part${String(idx).padStart(3, '0')}`);
    if (!r.fid) throw new TgError('Telegram tidak mengembalikan file.');
    const receipt = signObject({ id: up.id, i: isThumb ? 'thumb' : idx, mid: r.mid, fid: r.fid, size: bytes.length });
    return NextResponse.json({ receipt });
  } catch (e) {
    return NextResponse.json({ error: e.message || 'Gagal mengirim ke Telegram.' }, { status: e.status || 502 });
  }
}
