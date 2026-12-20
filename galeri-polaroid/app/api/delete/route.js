import { NextResponse } from 'next/server';
import { isAuthed } from '@/lib/session';
import { getRecord, deleteRecord, validId } from '@/lib/store';
import { channels, deleteMessages } from '@/lib/tg';

export async function POST(request) {
  if (!(await isAuthed(request))) return NextResponse.json({ error: 'Belum login' }, { status: 401 });
  const { id } = await request.json().catch(() => ({}));
  if (!validId(id)) return NextResponse.json({ error: 'ID tidak valid.' }, { status: 400 });
  const rec = await getRecord(id);
  if (!rec) return NextResponse.json({ ok: true });

  // Hapus dari indeks dulu (file hilang dari galeri), lalu coba hapus pesan di Telegram.
  await deleteRecord(id);
  const ids = rec.parts.map((p) => p.mid).concat(rec.thumb ? [rec.thumb.mid] : []);
  const { main } = channels(rec.kind);
  let telegram = true;
  try {
    await deleteMessages(main, ids);
  } catch {
    telegram = false;
  }
  // Salinan backup sengaja dibiarkan: bot tidak tahu id pesan salinannya, dan itulah gunanya backup.
  return NextResponse.json({ ok: true, telegram });
}
