import { NextResponse } from 'next/server';
import { isAuthed } from '@/lib/session';
import { listRecords } from '@/lib/store';
import { missingConfig } from '@/lib/tg';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (!(await isAuthed(request))) return NextResponse.json({ error: 'Belum login' }, { status: 401 });
  const miss = missingConfig();
  if (miss.length) return NextResponse.json({ error: 'Variabel belum diisi: ' + miss.join(', ') }, { status: 500 });
  const all = await listRecords();
  const files = all.map((r) => ({
    id: r.id, name: r.name, size: r.size, mime: r.mime, kind: r.kind,
    caption: r.caption || '', createdAt: r.createdAt, hasThumb: Boolean(r.thumb), backupOk: r.backupOk !== false,
  }));
  return NextResponse.json({ files, usedBytes: all.reduce((s, r) => s + r.size, 0) });
}
