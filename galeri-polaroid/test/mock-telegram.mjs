// Telegram Bot API palsu untuk uji lokal: sendDocument, copyMessages, deleteMessages, getFile, unduh file.
import http from 'http';

export function startMock(port, { token = 'TESTTOKEN', limits = {} } = {}) {
  const messages = new Map(); // `${chat}:${mid}` -> { bytes, name, fid }
  const byFid = new Map();
  let nextMid = 100, nextFid = 1;
  const stats = { sent: 0, copied: 0, deleted: 0, getFile: 0, failNextSend: 0, rate429: 0 };
  const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };

  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/file/bot' + token + '/')) {
      const fid = url.pathname.split('/').pop();
      const m = byFid.get(fid);
      if (!m) return json(res, 404, { ok: false });
      res.writeHead(200, { 'Content-Length': m.bytes.length });
      return res.end(m.bytes);
    }
    const mm = url.pathname.match(/^\/bot([^/]+)\/(\w+)$/);
    if (!mm || mm[1] !== token) return json(res, 401, { ok: false, description: 'Unauthorized' });
    const method = mm[2];
    if (method === 'sendDocument') {
      if (stats.rate429 > 0) { stats.rate429--; return json(res, 429, { ok: false, description: 'Too Many Requests', parameters: { retry_after: 1 } }); }
      if (stats.failNextSend > 0) { stats.failNextSend--; return json(res, 500, { ok: false, description: 'boom' }); }
      const r = await new Response(body, { headers: { 'content-type': req.headers['content-type'] } }).formData();
      const chat = r.get('chat_id'); const doc = r.get('document');
      const bytes = Buffer.from(await doc.arrayBuffer());
      if (bytes.length > (limits.upload ?? 50 * 1024 * 1024)) return json(res, 413, { ok: false, description: 'Request Entity Too Large' });
      const mid = nextMid++, fid = 'FID' + nextFid++;
      const rec = { bytes, name: doc.name, fid, chat };
      messages.set(`${chat}:${mid}`, rec); byFid.set(fid, rec); stats.sent++;
      return json(res, 200, { ok: true, result: { message_id: mid, document: { file_id: fid, file_size: bytes.length } } });
    }
    const p = JSON.parse(body.toString() || '{}');
    if (method === 'copyMessages') {
      if (p.chat_id === 'BAD') return json(res, 400, { ok: false, description: 'chat not found' });
      const out = [];
      for (const id of p.message_ids) {
        const src = messages.get(`${p.from_chat_id}:${id}`);
        if (!src) return json(res, 400, { ok: false, description: 'message not found' });
        const mid = nextMid++; messages.set(`${p.chat_id}:${mid}`, { ...src, chat: p.chat_id }); out.push({ message_id: mid }); stats.copied++;
      }
      return json(res, 200, { ok: true, result: out });
    }
    if (method === 'deleteMessages') {
      for (const id of p.message_ids) if (messages.delete(`${p.chat_id}:${id}`)) stats.deleted++;
      return json(res, 200, { ok: true, result: true });
    }
    if (method === 'getFile') {
      stats.getFile++;
      const m = byFid.get(p.file_id);
      if (!m) return json(res, 400, { ok: false, description: 'wrong file_id' });
      if (m.bytes.length > 20 * 1024 * 1024) return json(res, 400, { ok: false, description: 'file is too big' });
      return json(res, 200, { ok: true, result: { file_id: p.file_id, file_path: p.file_id } });
    }
    json(res, 404, { ok: false, description: 'unknown method' });
  });
  return new Promise((r) => server.listen(port, () => r({ server, messages, stats })));
}
