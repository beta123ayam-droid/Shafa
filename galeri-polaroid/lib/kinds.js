// Jenis file yang boleh diunggah dan cara menyajikannya.
const PHOTO = { 'image/jpeg': 1, 'image/png': 1, 'image/webp': 1, 'image/gif': 1 };
const VIDEO = { 'video/mp4': 1, 'video/webm': 1, 'video/quicktime': 1 };
const BLOCKED = new Set(['exe','msi','bat','cmd','com','scr','sh','ps1','vbs','jar','apk','dll','js','mjs','html','htm','svg','php','xhtml']);

export const extOf = (name) => (String(name).toLowerCase().match(/\.([a-z0-9]{1,8})$/) || [])[1] || '';

export function classify(name, mime) {
  const ext = extOf(name);
  if (BLOCKED.has(ext)) return null;
  if (PHOTO[mime]) return 'photo';
  if (VIDEO[mime]) return 'video';
  return 'file';
}

// Hanya jenis ini yang boleh dibuka langsung di browser; sisanya selalu diunduh (mencegah XSS dari file unggahan).
const INLINE = { ...PHOTO, ...VIDEO, 'application/pdf': 1 };
export const canInline = (mime) => Boolean(INLINE[mime]);

export function cleanName(name) {
  const n = String(name).replace(/[\\/\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);
  return n || 'file';
}
