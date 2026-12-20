import { NextResponse } from 'next/server';
import { isAuthed } from '@/lib/session';
import { getRecord, validId } from '@/lib/store';
import { fetchPart } from '@/lib/tg';
import { canInline } from '@/lib/kinds';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header || '');
  if (!m || (m[1] === '' && m[2] === '')) return null;
  let start, end;
  if (m[1] === '') {
    start = Math.max(size - Number(m[2]), 0);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  return start <= end && start < size ? { start, end } : 'bad';
}

function partStream(rec, start, end) {
  const ps = rec.partSize;
  let i = Math.floor(start / ps);
  const last = Math.floor(end / ps);
  return new ReadableStream({
    async pull(ctrl) {
      if (i > last) return ctrl.close();
      try {
        const part = rec.parts[i];
        const buf = await fetchPart(part.fid);
        if (buf.length !== part.size) throw new Error('Ukuran bagian tidak cocok');
        const off = i * ps;
        ctrl.enqueue(buf.subarray(Math.max(start - off, 0), Math.min(end - off + 1, buf.length)));
        i++;
      } catch (e) {
        ctrl.error(e);
      }
    },
  });
}

export async function GET(request, { params }) {
  if (!(await isAuthed(request))) return NextResponse.json({ error: 'Belum login' }, { status: 401 });
  const { id } = await params;
  if (!validId(id)) return NextResponse.json({ error: 'ID tidak valid.' }, { status: 400 });
  const rec = await getRecord(id);
  if (!rec) return NextResponse.json({ error: 'File tidak ditemukan.' }, { status: 404 });
  const url = new URL(request.url);
  const common = { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=31536000, immutable' };

  if (url.searchParams.get('thumb') === '1') {
    if (!rec.thumb) return NextResponse.json({ error: 'Tidak ada thumbnail.' }, { status: 404 });
    try {
      const buf = await fetchPart(rec.thumb.fid);
      return new Response(buf, { headers: { ...common, 'Content-Type': 'image/jpeg', 'Content-Length': String(buf.length) } });
    } catch (e) {
      return NextResponse.json({ error: e.message }, { status: 502 });
    }
  }

  const inline = canInline(rec.mime) && url.searchParams.get('dl') !== '1';
  const dispo = `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(rec.name)}`;
  const headers = {
    ...common,
    'Content-Type': inline ? rec.mime : 'application/octet-stream',
    'Content-Disposition': dispo,
    'Accept-Ranges': 'bytes',
  };
  const range = parseRange(request.headers.get('range'), rec.size);
  if (range === 'bad') {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${rec.size}` } });
  }
  const start = range ? range.start : 0;
  const end = range ? range.end : rec.size - 1;
  headers['Content-Length'] = String(end - start + 1);
  if (range) headers['Content-Range'] = `bytes ${start}-${end}/${rec.size}`;
  return new Response(partStream(rec, start, end), { status: range ? 206 : 200, headers });
}
