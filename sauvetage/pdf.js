/* =====================================================================
   NPDF — petit générateur de PDF sans dépendance (Sauvetage CA2, v1.13.0)
   A4 portrait, coordonnées en points depuis le HAUT de la page.
   Texte Helvetica / Helvetica-Bold (WinAnsi : accents français), traits,
   rectangles, cercles, images JPEG (canvas), liens cliquables, QR codes
   (lib/qrcode.js) et données cachées (NEPSDATA) pour réimporter le fichier
   dans l'appli. Pas d'emoji : ils sont retirés du texte.
   ===================================================================== */
'use strict';
const NPDF = (function(){
const W = 595.28, H = 841.89;
/* largeurs Helvetica (AFM) des caractères 32 à 126 */
const WR = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const WB = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
/* caractères hors Latin-1 présents dans WinAnsi */
const WIN = { '€':0x80, '‚':0x82, '„':0x84, '…':0x85, 'Œ':0x8C, '‘':0x91, '’':0x92, '“':0x93, '”':0x94, '•':0x95, '–':0x96, '—':0x97, '™':0x99, 'œ':0x9C, 'Ÿ':0x9F };
const SPECW = { 0x80:556, 0x82:222, 0x84:333, 0x85:1000, 0x8C:1000, 0x91:222, 0x92:222, 0x93:333, 0x94:333, 0x95:350, 0x96:556, 0x97:1000, 0x99:1000, 0x9C:944, 0x9F:667,
  0xA0:278, 0xAB:556, 0xBB:556, 0xB0:400, 0xB7:278, 0xD7:584, 0xB2:333, 0xB3:333, 0xBD:834, 0xBC:834, 0xE6:889, 0xC6:1000, 0xDF:611 };
const REPL = { '→':'->', '←':'<-', '≈':'~', '≤':'<=', '≥':'>=', '−':'-', '✓':'v', '✔':'v', '✗':'x', '✘':'x', '\u202F':' ', '\u2009':' ', '\u2002':' ', '\u2003':' ', '′':"'", '″':'"', '⇄':'<->' };
/* texte → codes WinAnsi (chaîne d'octets) */
function enc(s){
  s = String(s == null ? '' : s).replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\uFE0F\u200D\u20E3]/gu, '').replace(/[→←≈≤≥−✓✔✗✘\u202F\u2009\u2002\u2003′″⇄]/g, c => REPL[c]);
  let o = '';
  for (const ch of s) { const c = ch.codePointAt(0);
    if (WIN[ch]) o += String.fromCharCode(WIN[ch]);
    else if (c < 256) o += c === 10 || c === 9 ? ' ' : ch;
    else { const b = ch.normalize('NFD')[0]; o += b.charCodeAt(0) < 128 ? b : '?'; } }
  return o.replace(/ {2,}/g, ' ');
}
function cw(c, bold){
  if (c >= 32 && c <= 126) return (bold ? WB : WR)[c - 32];
  if (SPECW[c]) return SPECW[c] * (bold && c >= 0xA0 ? 1.05 : 1);
  if (c >= 0xC0) { const b = String.fromCharCode(c).normalize('NFD')[0].charCodeAt(0); if (b < 127) return (bold ? WB : WR)[b - 32]; }
  return 556;
}
const widthEnc = (e, size, bold) => { let w = 0; for (let i = 0; i < e.length; i++) w += cw(e.charCodeAt(i), bold); return w * size / 1000; };
const width = (s, size, bold) => widthEnc(enc(s), size, bold);
const pstr = e => '(' + e.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)') + ')';
const n2 = v => (Math.round(v * 100) / 100).toString();
function rgb(c){ if (!c) return [0, 0, 0]; if (Array.isArray(c)) return c; const h = c.replace('#', ''), f = h.length === 3 ? h.split('').map(x => x + x).join('') : h;
  return [0, 2, 4].map(i => parseInt(f.substr(i, 2), 16) / 255); }
const col = (c, fill) => rgb(c).map(n2).join(' ') + (fill ? ' rg' : ' RG');
/* coupe un texte en lignes de largeur maxW */
function lines(s, size, bold, maxW){
  const out = [];
  String(s == null ? '' : s).split('\n').forEach(par => {
    const words = par.split(/ +/); let cur = '';
    words.forEach(w => { const t = cur ? cur + ' ' + w : w;
      if (!cur || width(t, size, bold) <= maxW) { cur = t; return; }
      out.push(cur); cur = w;
      while (width(cur, size, bold) > maxW && cur.length > 1) { let k = cur.length; while (k > 1 && width(cur.slice(0, k), size, bold) > maxW) k--; out.push(cur.slice(0, k)); cur = cur.slice(k); } });
    out.push(cur); });
  return out;
}

function Page(doc){ this.doc = doc; this.ops = []; this.links = []; this.imgs = []; }
Page.prototype = {
  text(x, y, s, o = {}){   // y = ligne de base
    const size = o.size || 10, e = enc(s), w = widthEnc(e, size, o.bold);
    if (o.align === 'center') x -= w / 2; else if (o.align === 'right') x -= w;
    this.ops.push(`BT /${o.bold ? 'F2' : 'F1'} ${n2(size)} Tf ${col(o.color || '#1d2430', true)} ${n2(x)} ${n2(H - y)} Td ${pstr(e)} Tj ET`);
    return w;
  },
  /* paragraphe : renvoie le y sous le dernier texte */
  para(x, y, w, s, o = {}){
    const size = o.size || 10, lh = o.lh || size * 1.32, L = lines(s, size, o.bold, w);
    L.forEach((l, i) => this.text(o.align === 'center' ? x + w / 2 : o.align === 'right' ? x + w : x, y + size + i * lh, l, o));
    return y + size * 0.3 + L.length * lh;
  },
  rect(x, y, w, h, o = {}){
    const lw = o.lw != null ? o.lw : 0.8, r = o.r || 0;
    let p = '';
    if (r) { const k = 0.5523 * r, X = x, Y = H - y - h;
      p = `${n2(X + r)} ${n2(Y)} m ${n2(X + w - r)} ${n2(Y)} l ${n2(X + w - r + k)} ${n2(Y)} ${n2(X + w)} ${n2(Y + r - k)} ${n2(X + w)} ${n2(Y + r)} c ${n2(X + w)} ${n2(Y + h - r)} l ${n2(X + w)} ${n2(Y + h - r + k)} ${n2(X + w - r + k)} ${n2(Y + h)} ${n2(X + w - r)} ${n2(Y + h)} c ${n2(X + r)} ${n2(Y + h)} l ${n2(X + r - k)} ${n2(Y + h)} ${n2(X)} ${n2(Y + h - r + k)} ${n2(X)} ${n2(Y + h - r)} c ${n2(X)} ${n2(Y + r)} l ${n2(X)} ${n2(Y + r - k)} ${n2(X + r - k)} ${n2(Y)} ${n2(X + r)} ${n2(Y)} c h`; }
    else p = `${n2(x)} ${n2(H - y - h)} ${n2(w)} ${n2(h)} re`;
    const f = o.fill, s = o.stroke;
    this.ops.push(`q ${n2(lw)} w ${f ? col(f, true) : ''} ${s ? col(s) : ''} ${p} ${f && s ? 'B' : f ? 'f' : 'S'} Q`);
  },
  line(x1, y1, x2, y2, o = {}){
    this.ops.push(`q ${n2(o.lw || 0.8)} w ${col(o.color || '#1d2430')} ${o.dash ? `[${o.dash.join(' ')}] 0 d` : ''} 1 J ${n2(x1)} ${n2(H - y1)} m ${n2(x2)} ${n2(H - y2)} l S Q`);
  },
  poly(pts, o = {}){
    if (pts.length < 2) return;
    this.ops.push(`q ${n2(o.lw || 1.2)} w ${col(o.color || '#1d2430')} 1 J 1 j ${o.dash ? `[${o.dash.join(' ')}] 0 d` : ''} ${pts.map((p, i) => `${n2(p[0])} ${n2(H - p[1])} ${i ? 'l' : 'm'}`).join(' ')} S Q`);
  },
  circle(x, y, r, o = {}){
    const k = 0.5523 * r, Y = H - y;
    const p = `${n2(x + r)} ${n2(Y)} m ${n2(x + r)} ${n2(Y + k)} ${n2(x + k)} ${n2(Y + r)} ${n2(x)} ${n2(Y + r)} c ${n2(x - k)} ${n2(Y + r)} ${n2(x - r)} ${n2(Y + k)} ${n2(x - r)} ${n2(Y)} c ${n2(x - r)} ${n2(Y - k)} ${n2(x - k)} ${n2(Y - r)} ${n2(x)} ${n2(Y - r)} c ${n2(x + k)} ${n2(Y - r)} ${n2(x + r)} ${n2(Y - k)} ${n2(x + r)} ${n2(Y)} c h`;
    this.ops.push(`q ${n2(o.lw || 0.8)} w ${o.fill ? col(o.fill, true) : ''} ${o.stroke ? col(o.stroke) : ''} ${p} ${o.fill && o.stroke ? 'B' : o.fill ? 'f' : 'S'} Q`);
  },
  /* img = { bytes (JPEG), w, h } (voir NPDF.canvasJPEG) */
  image(img, x, y, w, h){ if (!img) return; const name = this.doc.addImage(img); this.ops.push(`q ${n2(w)} 0 0 ${n2(h)} ${n2(x)} ${n2(H - y - h)} cm /${name} Do Q`); },
  link(x, y, w, h, url){ this.links.push([x, H - y - h, x + w, H - y, url]); },
  /* QR code : renvoie false si le texte est trop long */
  qr(x, y, size, txt, level){
    if (!window.qrcode) return false;
    let q; try { q = qrcode(0, level || 'M'); q.addData(txt); q.make(); } catch(e){ return false; }
    const n = q.getModuleCount(), m = size / (n + 2); let p = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { if (!q.isDark(r, c)) continue; let e = c; while (e + 1 < n && q.isDark(r, e + 1)) e++;
      p += `${n2(x + (c + 1) * m)} ${n2(H - y - (r + 2) * m)} ${n2((e - c + 1) * m + 0.02)} ${n2(m + 0.02)} re `; c = e; }
    this.ops.push(`q 1 1 1 rg ${n2(x)} ${n2(H - y - size)} ${n2(size)} ${n2(size)} re f 0 0 0 rg ${p}f Q`);
    return n;
  }
};

function Doc(meta = {}){ this.meta = meta; this.pages = []; this.images = []; this.hidden = null; }
Doc.prototype = {
  page(){ const p = new Page(this); this.pages.push(p); return p; },
  addImage(img){ const i = this.images.indexOf(img); if (i >= 0) return 'Im' + (i + 1); this.images.push(img); return 'Im' + this.images.length; },
  data(s){ this.hidden = String(s); },
  bytes(){
    const chunks = [], offs = []; let len = 0;
    const put = x => { const b = typeof x === 'string' ? latin1(x) : x; chunks.push(b); len += b.length; };
    const objs = [];   // [num, header string, streamBytes|null]
    const reserve = () => objs.push(null) && objs.length;
    const set = (n, s, st) => { objs[n - 1] = [n, s, st || null]; };
    const cat = reserve(), pages = reserve(), f1 = reserve(), f2 = reserve(), info = reserve();
    set(f1, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    set(f2, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const imNums = this.images.map(img => { const n = reserve(); set(n, `<< /Type /XObject /Subtype /Image /Width ${img.w} /Height ${img.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>`, img.bytes); return n; });
    const xo = imNums.length ? `/XObject << ${imNums.map((n, i) => `/Im${i + 1} ${n} 0 R`).join(' ')} >>` : '';
    const kids = this.pages.map(pg => {
      const c = latin1(pg.ops.join('\n')), cn = reserve(), pn = reserve();
      set(cn, `<< /Length ${c.length} >>`, c);
      const annots = pg.links.map(l => { const an = reserve(); set(an, `<< /Type /Annot /Subtype /Link /Rect [${l.slice(0, 4).map(n2).join(' ')}] /Border [0 0 0] /A << /S /URI /URI ${pstr(enc(l[4]))} >> >>`); return an; });
      set(pn, `<< /Type /Page /Parent ${pages} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> ${xo} >> /Contents ${cn} 0 R${annots.length ? ` /Annots [${annots.map(a => a + ' 0 R').join(' ')}]` : ''} >>`);
      return pn; });
    set(pages, `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`);
    let dn = 0;
    if (this.hidden) { dn = reserve(); const d = latin1('NEPSDATA:' + this.hidden + '#END-NEPS'); set(dn, `<< /Length ${d.length} >>`, d); }
    set(cat, `<< /Type /Catalog /Pages ${pages} 0 R${dn ? ` /NEPSData ${dn} 0 R` : ''} >>`);
    const m = this.meta, dt = new Date(), z = v => String(v).padStart(2, '0');
    set(info, `<< /Title ${pstr(enc(m.title || 'Document'))} /Author ${pstr(enc(m.author || ''))} /Creator ${pstr(enc(m.creator || "N'EPS"))} /CreationDate (D:${dt.getFullYear()}${z(dt.getMonth() + 1)}${z(dt.getDate())}${z(dt.getHours())}${z(dt.getMinutes())}${z(dt.getSeconds())}) >>`);
    put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    objs.forEach(([n, s, st]) => { offs[n] = len; put(`${n} 0 obj\n${s}\n`); if (st) { put('stream\n'); put(st); put('\nendstream\n'); } put('endobj\n'); });
    const xref = len;
    put(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + objs.map(([n]) => String(offs[n]).padStart(10, '0') + ' 00000 n \n').join(''));
    put(`trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    const out = new Uint8Array(len); let o = 0; chunks.forEach(b => { out.set(b, o); o += b.length; }); return out;
  },
  blob(){ return new Blob([this.bytes()], { type:'application/pdf' }); }
};
function latin1(s){ const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; return b; }

/* canvas → image JPEG pour le PDF */
function canvasJPEG(cv, q){
  const url = cv.toDataURL('image/jpeg', q || 0.9), bin = atob(url.split(',')[1]), b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return { bytes:b, w:cv.width, h:cv.height };
}
/* données cachées d'un PDF (fichier ou octets) */
async function extract(src){
  const buf = src instanceof Uint8Array ? src : new Uint8Array(await src.arrayBuffer());
  let s = ''; const step = 1 << 15; for (let i = 0; i < buf.length; i += step) s += String.fromCharCode.apply(null, buf.subarray(i, i + step));
  const a = s.lastIndexOf('NEPSDATA:'); if (a < 0) return null;
  const b = s.indexOf('#END-NEPS', a); return b < 0 ? null : s.slice(a + 9, b);
}
const isPDF = async f => { const h = new Uint8Array(await f.slice(0, 5).arrayBuffer()); return String.fromCharCode(...h) === '%PDF-'; };

/* objet → texte compact sans caractère spécial (deflate + base64url), pour un lien ou le PDF */
async function pack(obj){
  let raw = new TextEncoder().encode(JSON.stringify(obj)), flag = 'J';
  if (window.CompressionStream) { try { raw = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); flag = 'Z'; } catch(e){} }
  let bin = ''; for (let i = 0; i < raw.length; i += 0x8000) bin += String.fromCharCode.apply(null, raw.subarray(i, i + 0x8000));
  return flag + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function unpack(str){
  str = String(str || '').trim(); const flag = str[0], b64 = str.slice(1).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '==='.slice((b64.length + 3) % 4)); let b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  if (flag === 'Z') { if (!window.DecompressionStream) throw new Error('Appareil trop ancien pour ouvrir ce fichier'); b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }
  else if (flag !== 'J') throw new Error('Données non reconnues');
  return JSON.parse(new TextDecoder().decode(b));
}
/* enregistrer ou partager un fichier (PDF, ZIP) */
async function saveFile(blob, name){
  try { const f = new File([blob], name, { type:blob.type });
    if (navigator.canShare && navigator.canShare({ files:[f] }) && /Android|iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document) { await navigator.share({ files:[f], title:name }); return; }
  } catch(e){ if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
/* nom de fichier sans caractère gênant */
const fileName = s => String(s).normalize('NFC').replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu, '').replace(/[\\/:*?"<>|#&%'’]+/g, '').replace(/\s+/g, ' ').trim();

/* ZIP sans compression (les PDF sont déjà compacts) : files = [{ name, bytes }] */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zip(files){
  const parts = [], cent = []; let off = 0; const d = new Date();
  const dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF, dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
  files.forEach(f => {
    const nm = new TextEncoder().encode(f.name), b = f.bytes, c = crc32(b);
    const h = new DataView(new ArrayBuffer(30));
    [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, dt, 2], [12, dd, 2], [14, c, 4], [18, b.length, 4], [22, b.length, 4], [26, nm.length, 2], [28, 0, 2]].forEach(([o, v, s]) => s === 4 ? h.setUint32(o, v, true) : h.setUint16(o, v, true));
    const ch = new DataView(new ArrayBuffer(46));
    [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, dt, 2], [14, dd, 2], [16, c, 4], [20, b.length, 4], [24, b.length, 4], [28, nm.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, off, 4]].forEach(([o, v, s]) => s === 4 ? ch.setUint32(o, v, true) : ch.setUint16(o, v, true));
    parts.push(new Uint8Array(h.buffer), nm, b); cent.push(new Uint8Array(ch.buffer), nm); off += 30 + nm.length + b.length; });
  const cs = cent.reduce((a, x) => a + x.length, 0), e = new DataView(new ArrayBuffer(22));
  [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, files.length, 2], [10, files.length, 2], [12, cs, 4], [16, off, 4], [20, 0, 2]].forEach(([o, v, s]) => s === 4 ? e.setUint32(o, v, true) : e.setUint16(o, v, true));
  return new Blob([...parts, ...cent, new Uint8Array(e.buffer)], { type:'application/zip' });
}

return { zip, W, H, doc:m => new Doc(m), width, lines, canvasJPEG, extract, isPDF, pack, unpack, saveFile, fileName };
})();
