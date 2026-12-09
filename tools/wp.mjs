// MintaqaNews saytiga WordPress REST orqali ulanish (Application Password bilan).
// Agent faqat "list" buyrug'idan foydalanadi. Joylash faqat muallif Telegram tugmasini bosganda bot orqali bo'ladi.
import fs from 'node:fs/promises';

const base = () => (process.env.WP_URL || 'https://mintaqanews.uz').replace(/\/$/, '');
const auth = () => {
  const u = process.env.WP_USER, p = (process.env.WP_APP_PASSWORD || '').replace(/\s+/g, '');
  if (!u || !p) throw new Error('WP_USER yoki WP_APP_PASSWORD sozlanmagan (Render → Environment).');
  return 'Basic ' + Buffer.from(`${u}:${p}`).toString('base64');
};

export async function wp(path, { method = 'GET', body, headers = {}, json } = {}) {
  const h = { Authorization: auth(), 'User-Agent': 'MintaqaNewsBot/1.0', ...headers };
  if (json !== undefined) { h['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
  const r = await fetch(base() + '/wp-json' + path, { method, headers: h, body });
  const ct = r.headers.get('content-type') || '';
  if (!ct.includes('json')) throw new Error(`Sayt serverdan ochilmadi (${r.status}). Hozirgi bepul hosting botlarni kiritmaydi — mintaqanews.uz yangi serverda ishga tushgach ishlaydi.`);
  const j = await r.json();
  if (!r.ok) throw new Error(`WordPress xatosi ${r.status}: ${j.message || JSON.stringify(j).slice(0, 200)}`);
  return j;
}

export async function wpReachable() {
  try {
    const r = await fetch(base() + '/wp-json/', { headers: { 'User-Agent': 'MintaqaNewsBot/1.0' }, signal: AbortSignal.timeout(10000) });
    return (r.headers.get('content-type') || '').includes('json');
  } catch { return false; }
}

export async function lastTitles(n = 40) {
  const list = await wp(`/wp/v2/posts?status=publish,pending,draft&per_page=${n}&_fields=id,date,status,title&context=edit`);
  return list.map(p => `${p.date.slice(0, 10)} [${p.status}] ${p.title.raw || p.title.rendered}`);
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Maqolani FAQAT "pending" (Tekshiruvda) holatida yaratadi.
export async function postPending(a, coverPath) {
  const cats = await wp('/wp/v2/categories?per_page=100&_fields=id,slug,name');
  const cat = cats.find(c => c.slug === a.rukn_slug) || cats.find(c => c.name === a.rukn);
  let turiId = null;
  try { const t = await wp('/wp/v2/turi?per_page=50&_fields=id,slug'); turiId = (t.find(x => x.slug === a.turi_slug) || {}).id || null; } catch {}
  let mediaId = 0;
  if (coverPath) {
    try {
      const buf = await fs.readFile(coverPath);
      const m = await wp('/wp/v2/media', { method: 'POST', body: buf, headers: { 'Content-Type': coverPath.endsWith('.jpg') ? 'image/jpeg' : 'image/png', 'Content-Disposition': 'attachment; filename="mintaqanews-muqova.png"' } });
      mediaId = m.id;
      await wp('/wp/v2/media/' + m.id, { method: 'POST', json: { alt_text: a.title, caption: a.photo_credit || '' } });
    } catch (e) { console.warn('muqova yuklanmadi:', e.message); }
  }
  const tagIds = [];
  for (const t of (a.tags || []).slice(0, 8)) {
    try {
      const f = await wp('/wp/v2/tags?search=' + encodeURIComponent(t) + '&_fields=id,name');
      let m = f.find(z => z.name.toLowerCase() === t.toLowerCase());
      if (!m) m = await wp('/wp/v2/tags', { method: 'POST', json: { name: t } });
      if (m && m.id) tagIds.push(m.id);
    } catch {}
  }
  const paras = [...(a.paras || [])];
  if (a.sources && a.sources.length) paras.push('Manbalar: ' + a.sources.join(', ') + '.');
  if (a.photo_credit) paras.push(a.photo_credit);
  const content = paras.map(p => `<!-- wp:paragraph -->\n<p>${esc(p)}</p>\n<!-- /wp:paragraph -->`).join('\n\n');
  const body = { title: a.title, excerpt: a.lid, content, status: 'pending', tags: tagIds };
  if (cat) body.categories = [cat.id];
  if (turiId) body.turi = [turiId];
  if (mediaId) body.featured_media = mediaId;
  const p = await wp('/wp/v2/posts', { method: 'POST', json: body });
  return { id: p.id, edit: base() + '/wp-admin/post.php?post=' + p.id + '&action=edit' };
}

// CLI: node tools/wp.mjs list
if (import.meta.url === `file://${process.argv[1]}`) {
  const cmd = process.argv[2];
  if (cmd === 'list') {
    lastTitles(40).then(t => console.log(t.join('\n'))).catch(e => { console.log('Saytga ulanib bo‘lmadi: ' + e.message); });
  } else if (cmd === 'check') {
    wpReachable().then(ok => console.log(ok ? 'Sayt ochiq' : 'Sayt serverdan ochilmayapti'));
  } else {
    console.log('Foydalanish: node tools/wp.mjs list | check');
  }
}
