// MintaqaNews brend muqovasi (server versiyasi, brauzersiz).
// node tools/cover.mjs --title "Sarlavha" --rukn "Markaziy Osiyo" --slug markaziy-osiyo
//   [--photo URL --credit "Foto: ..."] [--size 1200x630|1080x1350|1080x1920] --out out/muqova.png
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import fs from 'node:fs/promises';
import fss from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// Shriftlar: fonts/ papkasi bo‘lsa undan, bo‘lmasa npm paketidan (@expo-google-fonts/inter)
function findFont(re) {
  const dirs = [path.join(root, 'fonts'), path.join(root, 'node_modules', '@expo-google-fonts', 'inter')];
  for (const d of dirs) {
    const stack = [d];
    while (stack.length) {
      const cur = stack.pop(); let items = [];
      try { items = fss.readdirSync(cur, { withFileTypes: true }); } catch { continue; }
      for (const it of items) {
        const f = path.join(cur, it.name);
        if (it.isDirectory()) stack.push(f); else if (re.test(it.name)) return f;
      }
    }
  }
  return null;
}
for (const [re, alias] of [[/Inter[-_](800)?ExtraBold\.(otf|ttf)$/, 'InterXB'], [/Inter[-_](600)?SemiBold\.(otf|ttf)$/, 'InterSB'], [/Inter[-_](400)?Regular\.(otf|ttf)$/, 'InterR']]) {
  const f = findFont(re); if (f) GlobalFonts.registerFromPath(f, alias); else console.warn('Shrift topilmadi:', alias);
}

const HUE = { biznes: [200, 30, 20], iqtisod: [120, 90, 20], siyosat: [30, 34, 38], sport: [20, 130, 70], 'markaziy-osiyo': [46, 111, 142],
  rossiya: [153, 15, 61], xitoy: [190, 40, 30], 'janubi-sharqiy-osiyo': [13, 118, 128], dunyo: [30, 70, 140], madaniyat: [110, 60, 120], turizm: [20, 120, 90], tahlil: [60, 50, 110] };

function rr(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }

export async function cover({ title, rukn = '', slug = '', photo = null, size = '1200x630', out }) {
  const [W, H] = size.split('x').map(Number);
  const s = W / 1200 * (H > W ? 1.25 : 1);
  const P = Math.round(84 * W / 1200);
  const cv = createCanvas(W, H), x = cv.getContext('2d');
  const c = HUE[slug] || [46, 111, 142], d = c.map(v => Math.round(v * .35));
  const gr = x.createLinearGradient(0, 0, W, H); gr.addColorStop(0, `rgb(${c})`); gr.addColorStop(1, `rgb(${d})`); x.fillStyle = gr; x.fillRect(0, 0, W, H);
  let img = null;
  if (photo) {
    try {
      const r = await fetch(photo, { headers: { 'User-Agent': 'MintaqaNewsBot/1.0 (https://mintaqanews.uz)' } });
      if (r.ok) img = await loadImage(Buffer.from(await r.arrayBuffer()));
    } catch (e) { console.warn('Foto yuklanmadi, brend fon ishlatiladi:', e.message); }
  }
  if (img) {
    const k = Math.max(W / img.width, H / img.height), bw = img.width * k, bh = img.height * k;
    x.drawImage(img, (W - bw) / 2, (H - bh) / 2, bw, bh);
    x.fillStyle = `rgba(${d},0.28)`; x.fillRect(0, 0, W, H);
  } else {
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 10; i++) {
      const y = H * (0.08 + i * 0.09); x.beginPath(); x.moveTo(-20, y);
      for (let X = 100; X <= W + 120; X += 120) x.lineTo(X, y + (rnd() - .5) * 60);
      x.strokeStyle = `rgba(255,255,255,${0.06 + i * 0.018})`; x.lineWidth = 1 + i % 3; x.stroke();
    }
  }
  const sh = x.createLinearGradient(0, H * .2, 0, H); sh.addColorStop(0, 'rgba(11,18,32,0)'); sh.addColorStop(1, img ? 'rgba(11,18,32,.95)' : 'rgba(11,18,32,.88)'); x.fillStyle = sh; x.fillRect(0, 0, W, H);
  // Rukn belgisi
  if (rukn) {
    x.font = `${Math.round(29 * s)}px InterSB`; const tw = x.measureText(rukn).width, bh = Math.round(50 * s);
    x.fillStyle = '#e3120b'; rr(x, P, P, tw + 44 * s, bh, 6); x.fill();
    x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(rukn, P + 22 * s, P + bh / 2 + 1);
  }
  // Sarlavha
  let fs0 = title.length > 90 ? 52 : title.length > 65 ? 60 : 68; const fsz = Math.round(fs0 * s);
  x.font = `${fsz}px InterXB`; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff';
  const lines = []; let ln = '';
  for (const w of title.split(/\s+/)) { const t = ln ? ln + ' ' + w : w; if (x.measureText(t).width > W - 2 * P && ln) { lines.push(ln); ln = w; } else ln = t; }
  lines.push(ln);
  const L = Math.round(46 * s), ly = H - Math.round(70 * s) - L / 2;
  let y = ly - Math.round(44 * s) - (lines.length - 1) * fsz * 1.12;
  for (const l of lines) { x.fillText(l, P, y); y += fsz * 1.12; }
  // Logotip
  x.fillStyle = '#e3120b'; rr(x, P, ly, L, L, 9 * s); x.fill();
  x.strokeStyle = '#fff'; x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = 4.3 * s; const k = L / 48;
  x.beginPath(); [[10, 33], [18, 15], [24, 26], [30, 15], [38, 33]].forEach((p, i) => i ? x.lineTo(P + p[0] * k, ly + p[1] * k) : x.moveTo(P + p[0] * k, ly + p[1] * k)); x.stroke();
  x.lineWidth = 2.4 * s; x.beginPath(); x.moveTo(P + 10 * k, ly + 39 * k); x.lineTo(P + 38 * k, ly + 39 * k); x.stroke();
  x.font = `${Math.round(34 * s)}px InterXB`; x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText('MintaqaNews', P + L + 16 * s, ly + L / 2);
  const mw = x.measureText('MintaqaNews').width; x.fillStyle = '#ff4a3d'; x.fillText('.uz', P + L + 16 * s + mw, ly + L / 2);
  if (W >= 1000 && H <= W) { x.font = `${Math.round(24 * s)}px InterSB`; x.fillStyle = '#c8d0dc'; x.textAlign = 'right'; x.fillText('mintaqanews.uz', W - P, ly + L / 2); x.textAlign = 'left'; }
  await fs.mkdir(path.dirname(out), { recursive: true });
  await fs.writeFile(out, await cv.encode('png'));
  return { out, photo: !!img };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = {}; const v = process.argv.slice(2);
  for (let i = 0; i < v.length; i++) if (v[i].startsWith('--')) a[v[i].slice(2)] = v[i + 1] && !v[i + 1].startsWith('--') ? v[++i] : true;
  if (!a.title || !a.out) { console.log('Foydalanish: node tools/cover.mjs --title "..." --rukn "..." --slug ... [--photo URL] [--size 1200x630] --out out/x.png'); process.exit(0); }
  cover(a).then(r => console.log(`Tayyor: ${r.out}${a.photo ? (r.photo ? ' (foto bilan)' : ' (foto yuklanmadi, brend fon)') : ''}`)).catch(e => { console.error('Xato:', e.message); process.exit(1); });
}
