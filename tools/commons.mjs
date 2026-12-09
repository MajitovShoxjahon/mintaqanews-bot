// Wikimedia Commons'dan erkin litsenziyali foto qidirish.
// Foydalanish: node tools/commons.mjs "Bishkek city"
const q = process.argv.slice(2).join(' ');
if (!q) { console.log('Foydalanish: node tools/commons.mjs "qidiruv so‘zi (inglizcha)"'); process.exit(0); }
const u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=12'
  + '&gsrsearch=' + encodeURIComponent(q + ' filetype:bitmap') + '&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=1400';
const ok = /^(CC0|Public domain|CC BY(-SA)? [0-9.]+)$/i;
const strip = s => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const r = await fetch(u, { headers: { 'User-Agent': 'MintaqaNewsBot/1.0 (https://mintaqanews.uz)' } });
const j = await r.json();
const out = Object.values((j.query || {}).pages || {}).map(p => {
  const i = p.imageinfo[0], m = i.extmetadata || {};
  const lic = strip((m.LicenseShortName || {}).value), artist = strip((m.Artist || {}).value).slice(0, 60);
  return { title: p.title, url: i.thumburl || i.url, w: i.width, h: i.height, lic, artist, desc: strip((m.ImageDescription || {}).value).slice(0, 140),
    credit: 'Foto: ' + (artist ? artist + ' / ' : '') + 'Wikimedia Commons, ' + lic };
}).filter(c => ok.test(c.lic) && c.w >= 900 && c.w >= c.h * 0.9);
console.log(out.length ? JSON.stringify(out, null, 1) : 'Mos erkin foto topilmadi — boshqa so‘z bilan urinib ko‘ring yoki brend muqova qiling.');
