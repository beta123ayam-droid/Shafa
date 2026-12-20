import { randomBytes } from 'crypto';
import { NextResponse } from 'next/server';
import { isAuthed } from '@/lib/session';
import { signObject } from '@/lib/sign';
import { MAX_FILE, PART_SIZE, missingConfig } from '@/lib/tg';
import { classify, cleanName } from '@/lib/kinds';

export async function POST(request) {
  if (!(await isAuthed(request))) return NextResponse.json({ error: 'Belum login' }, { status: 401 });
  const miss = missingConfig();
  if (miss.length) {
    return NextResponse.json({ error: 'Variabel belum diisi: ' + miss.join(', ') }, { status: 500 });
  }
  const { name, size, mime = '', caption = '' } = await request.json().catch(() => ({}));
  if (!Number.isInteger(size) || size <= 0) {
    return NextResponse.json({ error: 'Ukuran file tidak valid.' }, { status: 400 });
  }
  if (size > MAX_FILE) {
    return NextResponse.json({ error: 'Ukuran melebihi 100 MB.' }, { status: 400 });
  }
  const clean = cleanName(name);
  const kind = classify(clean, String(mime));
  if (!kind) return NextResponse.json({ error: 'Jenis file ini tidak diizinkan.' }, { status: 400 });

  const id = `${Date.now()}_${randomBytes(6).toString('hex')}`;
  const n = Math.ceil(size / PART_SIZE);
  const token = signObject({
    id, name: clean, size, mime: String(mime).slice(0, 100), kind, n,
    caption: String(caption).trim().slice(0, 60),
    createdAt: Date.now(), exp: Date.now() + 6 * 60 * 60 * 1000,
  });
  return NextResponse.json({ token, id, kind, parts: n, partSize: PART_SIZE });
}
