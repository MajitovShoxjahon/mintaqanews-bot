// MintaqaNews tahririyati — Telegram AI agenti.
// Miya: Claude Code (sizning Claude obunangiz yoki API kaliti). Server: Render (bepul).
import http from 'node:http';
import fs from 'node:fs/promises';
import fss from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { postPending, wpReachable } from './tools/wp.mjs';

const E = process.env;
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, 'out'), IN = path.join(ROOT, 'in'), ARX = path.join(ROOT, 'out', 'arxiv');
const TOKEN = (E.TELEGRAM_BOT_TOKEN || '').trim();
const OWNER = String(E.OWNER_ID || '').trim();
const API = `https://api.telegram.org/bot${TOKEN}/`;
const PORT = Number(E.PORT || 10000);
const BASE = (E.RENDER_EXTERNAL_URL || E.PUBLIC_URL || '').replace(/\/$/, '');
const HOOK = crypto.createHash('sha256').update('mq' + TOKEN).digest('hex').slice(0, 32);
const MODEL = E.CLAUDE_MODEL || 'sonnet';
const CYCLES = (E.CYCLE_TIMES ?? '08:58,13:58,18:58').split(',').map(s => s.trim()).filter(Boolean);
const TZ_OFFSET = 5; // Toshkent, UTC+5
const TOOLS = 'Read Write Edit Glob Grep Bash WebSearch WebFetch Skill TodoWrite Task';

for (const d of [OUT, IN, ARX]) fss.mkdirSync(d, { recursive: true });
// Agent rollari (skills/) Claude Code o‘qiydigan .claude/skills/ ga ko‘chiriladi
// (GitHub'ga yuklashda nuqtali papkalar tushib qolmasligi uchun ular skills/ da saqlanadi).
try { fss.cpSync(path.join(ROOT, 'skills'), path.join(ROOT, '.claude', 'skills'), { recursive: true, force: true }); } catch (e) { console.warn('skills ko‘chirilmadi:', e.message); }
if (!TOKEN) console.error('TELEGRAM_BOT_TOKEN sozlanmagan!');
if (!OWNER) console.error('OWNER_ID sozlanmagan — bot hech kimga javob bermaydi.');

// ---------- Telegram ----------
async function tg(method, params = {}) {
  const r = await fetch(API + method, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) console.warn('TG', method, j.description);
  return j;
}
async function tgFile(method, field, file, params = {}) {
  const f = new FormData();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) f.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
  f.append(field, new Blob([await fs.readFile(file)]), path.basename(file));
  const r = await fetch(API + method, { method: 'POST', body: f });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) console.warn('TG', method, j.description);
  return j;
}
function chunks(s, n = 3900) {
  const o = []; s = String(s || '');
  while (s.length > n) { let c = s.lastIndexOf('\n', n); if (c < n / 2) c = n; o.push(s.slice(0, c)); s = s.slice(c).replace(/^\s+/, ''); }
  if (s.trim()) o.push(s); return o;
}
async function say(text, extra = {}) { for (const c of chunks(text)) await tg('sendMessage', { chat_id: OWNER, text: c, disable_web_page_preview: true, ...extra }); }

// ---------- Ovoz → matn (Gemini, bepul kalit) ----------
async function transcribe(fileId) {
  if (!E.GEMINI_API_KEY) throw new Error('Ovozli xabar uchun GEMINI_API_KEY sozlanmagan. Hozircha matn bilan yozing.');
  const f = await tg('getFile', { file_id: fileId });
  const buf = Buffer.from(await (await fetch(`https://api.telegram.org/file/bot${TOKEN}/${f.result.file_path}`)).arrayBuffer());
  const model = E.GEMINI_MODEL || 'gemini-flash-latest';
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': E.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ parts: [
      { text: 'Bu ovozli xabarni so‘zma-so‘z matnga aylantir. Asosiy til o‘zbek (lotin yozuvi, o‘ va g‘ harflari bilan); ruscha yoki inglizcha so‘zlarni o‘z holicha qoldir. Faqat matnni qaytar, izohsiz.' },
      { inline_data: { mime_type: 'audio/ogg', data: buf.toString('base64') } }] }] }),
  });
  const j = await r.json();
  const t = j?.candidates?.[0]?.content?.parts?.map(p => p.text).join('').trim();
  if (!t) throw new Error('Ovozni matnga aylantirib bo‘lmadi: ' + (j.error?.message || 'bo‘sh javob'));
  return t;
}

// ---------- Claude (agent) ----------
const SYS = `Sen MintaqaNews.uz tahririyatining Telegram'dagi AI agentisan (bosh muharrir va 7 xodim: muxbir, SMM menejer, grafik dizayner, storymaker, montajchi, bugalter, huquqshunos). Muallif: Shoxjahon. Har doim o‘zbek tilida (lotin, o‘/g‘ to‘g‘ri shaklda) qisqa va aniq javob ber; javob Telegram'da oddiy matn bo‘lib chiqadi, shuning uchun markdown jadval va ### sarlavha ishlatma. CLAUDE.md dagi SERVER QOIDALARIGA qat’iy amal qil. Hozirgi Toshkent vaqti: `;
let sessionId = null;

function runClaude(prompt, { fresh = false } = {}) {
  return new Promise((resolve) => {
    const args = ['-p', '--output-format', 'json', '--model', MODEL, '--permission-mode', 'acceptEdits',
      '--allowedTools', ...TOOLS.split(' '), '--max-turns', '80', '--append-system-prompt', SYS + tashkentNow()];
    if (sessionId && !fresh) args.push('--resume', sessionId);
    const bin = path.join(ROOT, 'node_modules', '.bin', 'claude');
    const env = { ...E };
    delete env.TELEGRAM_BOT_TOKEN; delete env.WP_APP_PASSWORD; delete env.GEMINI_API_KEY; // agentga kerak emas
    const p = spawn(bin, args, { cwd: ROOT, env, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '', err = '';
    const killer = setTimeout(() => p.kill('SIGTERM'), 20 * 60 * 1000);
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d);
    p.on('error', e => { clearTimeout(killer); resolve({ ok: false, text: 'Claude ishga tushmadi: ' + e.message }); });
    p.on('close', code => {
      clearTimeout(killer);
      try {
        const j = JSON.parse(out.trim().split('\n').pop());
        if (j.session_id && !fresh) sessionId = j.session_id;
        resolve({ ok: !j.is_error, text: j.result || (j.is_error ? 'Xato: ' + (j.subtype || '') : ''), sid: j.session_id });
      } catch {
        const msg = (err || out).slice(-800);
        resolve({ ok: false, text: /limit|usage/i.test(msg) ? 'Claude limiti tugadi. Birozdan keyin qayta urinib ko‘ring.' : /auth|login|token|401/i.test(msg) ? 'Claude’ga ulanib bo‘lmadi: CLAUDE_CODE_OAUTH_TOKEN ni tekshiring.' : 'Claude xatosi (kod ' + code + '): ' + msg });
      }
    });
    p.stdin.end(prompt);
  });
}
function tashkentNow() { const d = new Date(Date.now() + TZ_OFFSET * 3600e3); return d.toISOString().slice(0, 16).replace('T', ' '); }

// ---------- Fayllarni yuborish ----------
async function listOut() {
  const names = await fs.readdir(OUT).catch(() => []);
  const o = [];
  for (const n of names) { const f = path.join(OUT, n); const st = await fs.stat(f).catch(() => null); if (st && st.isFile()) o.push(f); }
  return o.sort();
}
const drafts = new Map();
async function flushOut() {
  const files = await listOut();
  const json = files.filter(f => /\/maqola-[^/]*\.json$/.test(f));
  const used = new Set();
  for (const f of json) {
    try {
      const a = JSON.parse(await fs.readFile(f, 'utf8'));
      const cover = a.cover ? path.resolve(ROOT, a.cover) : null;
      if (cover) used.add(cover);
      await sendDraft(a, cover && fss.existsSync(cover) ? cover : null);
    } catch (e) { await say('Qoralamani o‘qib bo‘lmadi (' + path.basename(f) + '): ' + e.message); }
    used.add(f);
  }
  for (const f of files) {
    if (used.has(f)) { await move(f); continue; }
    const ext = path.extname(f).toLowerCase();
    if (['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) await tgFile('sendPhoto', 'photo', f, { chat_id: OWNER, caption: path.basename(f) });
    else if (['.mp4', '.mov'].includes(ext)) await tgFile('sendVideo', 'video', f, { chat_id: OWNER, caption: path.basename(f) });
    else await tgFile('sendDocument', 'document', f, { chat_id: OWNER });
    await move(f);
  }
}
async function move(f) { await fs.rename(f, path.join(ARX, Date.now() + '-' + path.basename(f))).catch(() => {}); }

function hashtags(tags = []) {
  return tags.slice(0, 5).map(t => '#' + String(t).replace(/[‘’ʻʼ'`]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join('')).join(' ');
}
async function sendDraft(a, cover) {
  const id = crypto.randomBytes(5).toString('hex');
  drafts.set(id, { a, cover });
  const head = `📝 Qoralama${a.rukn ? ' · ' + a.rukn : ''}${a.turi_slug ? ' · ' + a.turi_slug : ''}\n\n${a.title}\n\n`;
  const tail = `\n\n${hashtags(a.tags)}`;
  const cap = head + String(a.lid || '').slice(0, 1000 - head.length - tail.length) + tail;
  const kb = { inline_keyboard: [[{ text: '✅ Saytga yuborish (Tekshiruvda)', callback_data: 'wp:' + id }], [{ text: '🗑 Kerak emas', callback_data: 'no:' + id }]] };
  if (cover) await tgFile('sendPhoto', 'photo', cover, { chat_id: OWNER, caption: cap, reply_markup: kb });
  else await tg('sendMessage', { chat_id: OWNER, text: cap, reply_markup: kb });
  const body = (a.paras || []).join('\n\n') + (a.sources?.length ? '\n\nManbalar: ' + a.sources.join(', ') : '') + (a.photo_credit ? '\n' + a.photo_credit : '') + (a.legal_note ? '\n\n⚖️ Huquqiy belgi: ' + a.legal_note : '');
  await say(body);
}

// ---------- Navbat ----------
const queue = []; let busy = false; let current = '';
function enqueue(label, fn) { queue.push({ label, fn }); pump(); }
async function pump() {
  if (busy) return; const job = queue.shift(); if (!job) return;
  busy = true; current = job.label;
  const typing = setInterval(() => tg('sendChatAction', { chat_id: OWNER, action: 'typing' }), 5000);
  tg('sendChatAction', { chat_id: OWNER, action: 'typing' });
  try { await job.fn(); } catch (e) { await say('Xato: ' + e.message); }
  clearInterval(typing); busy = false; current = ''; pump();
}
async function ask(prompt, opts) {
  const r = await runClaude(prompt, opts);
  if (r.text) await say(r.text);
  await flushOut();
}

async function recentTitles() {
  const out = [];
  try { const { lastTitles } = await import('./tools/wp.mjs'); out.push(...await lastTitles(40)); } catch {}
  for (const f of (await fs.readdir(ARX).catch(() => [])).filter(n => /maqola-.*\.json$/.test(n)).slice(-30)) {
    try { out.push('[qoralama] ' + JSON.parse(await fs.readFile(path.join(ARX, f), 'utf8')).title); } catch {}
  }
  return out;
}
const CYCLE_PROMPT = async () => {
  const t = await recentTitles();
  return `Tahririyat sikli (avtomatik, ${tashkentNow()}). bosh-muharrir skill qoidalari bo‘yicha 3 ta material tayyorla, lekin SERVER rejimida: CLAUDE.md dagi "Maqola qoralamasi" bo‘limiga amal qil — har bir maqolani out/maqola-<qisqa-nom>.json qilib saqla, muqovani tools/cover.mjs bilan chiz (avval tools/commons.mjs bilan erkin foto qidir). Saytga o‘zing joylama.
Takrorlanmasin — oxirgi maqolalar va qoralamalar sarlavhalari:
${t.length ? t.join('\n') : '(ro‘yxat olinmadi — saytdagi mavzularni takrorlamaslikka harakat qil)'}
Oxirida 3–5 qatorlik qisqa hisobot yoz.`;
};

// ---------- Xabarlarni qabul qilish ----------
const seen = new Set();
async function handle(u) {
  if (seen.has(u.update_id)) return; seen.add(u.update_id); if (seen.size > 500) seen.clear();
  if (u.callback_query) return onButton(u.callback_query);
  const m = u.message; if (!m) return;
  if (String(m.from?.id) !== OWNER) { if (m.chat.type === 'private') await tg('sendMessage', { chat_id: m.chat.id, text: 'Bu MintaqaNews tahririyatining shaxsiy boti.' }); return; }
  const text = (m.text || m.caption || '').trim();
  if (text === '/start' || text === '/yordam') return say(HELP);
  if (text === '/yangi') { sessionId = null; return say('Yangi suhbat boshlandi. Oldingi gaplar unutildi.'); }
  if (text === '/holat') return say(await status());
  if (text === '/sikl') { await say('Tahririyat siklini boshladim: 3 ta maqola tayyorlanadi, 10–20 daqiqa oladi.'); return enqueue('sikl', async () => ask(await CYCLE_PROMPT(), { fresh: true })); }
  let prompt = text;
  try {
    if (m.voice || m.audio) {
      const t = await transcribe((m.voice || m.audio).file_id);
      await say('🎙 Eshitdim: ' + t);
      prompt = t + (text ? '\n' + text : '');
    }
    const att = m.photo ? m.photo[m.photo.length - 1] : (m.document || m.video || null);
    if (att) {
      const f = await tg('getFile', { file_id: att.file_id });
      if (!f.ok) throw new Error('Faylni yuklab bo‘lmadi (Telegram bot 20 MB dan katta faylni ololmaydi).');
      const name = (m.document?.file_name || path.basename(f.result.file_path)).replace(/[^\w.\-]+/g, '_');
      const dest = path.join(IN, Date.now() + '-' + name);
      await fs.writeFile(dest, Buffer.from(await (await fetch(`https://api.telegram.org/file/bot${TOKEN}/${f.result.file_path}`)).arrayBuffer()));
      prompt = (prompt || 'Shu faylni ko‘rib chiq va nima qilish mumkinligini ayt.') + `\n\n[Muallif fayl yubordi: ${path.relative(ROOT, dest)}]`;
    }
  } catch (e) { return say(e.message); }
  if (!prompt) return;
  if (busy) await say(`Hozir boshqa ish bajarilyapti (${current}). Navbatga qo‘ydim.`);
  enqueue('topshiriq', () => ask(prompt));
}

async function onButton(q) {
  if (String(q.from?.id) !== OWNER) return tg('answerCallbackQuery', { callback_query_id: q.id });
  const [act, id] = String(q.data || '').split(':');
  const d = drafts.get(id);
  const clear = () => tg('editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [] } });
  if (!d) return tg('answerCallbackQuery', { callback_query_id: q.id, text: 'Bu qoralama eskirgan (server qayta ishga tushgan).', show_alert: true });
  if (act === 'no') { drafts.delete(id); await clear(); return tg('answerCallbackQuery', { callback_query_id: q.id, text: 'Bekor qilindi' }); }
  if (act === 'wp') {
    await tg('answerCallbackQuery', { callback_query_id: q.id, text: 'Saytga yuborilyapti…' });
    try {
      const r = await postPending(d.a, d.cover);
      drafts.delete(id); await clear();
      await say(`✅ Saytga "Tekshiruvda" holatida joylandi.\nKo‘rib chiqib chop eting: ${r.edit}`);
    } catch (e) { await say('Saytga joylab bo‘lmadi: ' + e.message + '\nQoralama saqlanib turibdi — keyinroq tugmani qayta bosing.'); }
  }
}

async function status() {
  const ok = await wpReachable();
  return `Holat:\n• Claude modeli: ${MODEL}\n• Hozirgi ish: ${current || 'yo‘q'}; navbatda: ${queue.length}\n• Sayt (${E.WP_URL || 'https://mintaqanews.uz'}): ${ok ? 'ulanadi' : 'serverdan ochilmayapti'}\n• Avtomatik sikllar: ${CYCLES.join(', ') || 'o‘chirilgan'} (Toshkent)\n• Ovozli xabar: ${E.GEMINI_API_KEY ? 'yoqilgan' : 'GEMINI_API_KEY yo‘q'}\n• Suhbat: ${sessionId ? 'davom etyapti' : 'yangi'}`;
}

const HELP = `Assalomu alaykum! Men MintaqaNews tahririyatining AI agentiman.

Menga oddiy so‘z bilan yoki ovozli xabar bilan topshiriq bering:
• "Qozog‘iston va Xitoy savdosi haqida tahlil yoz"
• "Shu havoladagi xabarni o‘zbekchaga qayta yoz: …"
• "Oxirgi maqoladan Instagram karusel qil"
• "Bugungi xabar uchun story tayyorla"
• "Reklama uchun hisob-faktura tuz"
• "Shu matnni huquqiy tekshir"
Rasm, PDF yoki hujjat yuborsangiz, u bilan ishlayman.

Buyruqlar:
/sikl — hozir 3 ta maqola tayyorlash
/holat — bot holati
/yangi — yangi suhbat (oldingisini unutish)

Har kuni ${CYCLES.join(', ') || '—'} da o‘zim 3 ta maqola tayyorlab, sizga "Saytga yuborish" tugmasi bilan yuboraman. Saytda o‘zim hech narsani chop etmayman.`;

// ---------- Jadval ----------
const doneSlots = new Set();
setInterval(() => {
  if (!CYCLES.length || !OWNER) return;
  const now = tashkentNow(); const hm = now.slice(11, 16), key = now.slice(0, 10) + ' ' + hm;
  if (CYCLES.includes(hm) && !doneSlots.has(key)) { doneSlots.add(key); enqueue('avtomatik sikl', async () => ask(await CYCLE_PROMPT(), { fresh: true })); }
}, 20000);

// ---------- Server (Render) ----------
http.createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/tg/' + HOOK) {
    if (req.headers['x-telegram-bot-api-secret-token'] !== HOOK) { res.writeHead(403); return res.end(); }
    let b = ''; req.on('data', d => b += d);
    req.on('end', () => { res.end('ok'); try { handle(JSON.parse(b)).catch(e => console.error(e)); } catch {} });
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('MintaqaNews bot ishlayapti');
}).listen(PORT, async () => {
  console.log('Port', PORT);
  if (BASE && TOKEN) {
    const r = await tg('setWebhook', { url: `${BASE}/tg/${HOOK}`, secret_token: HOOK, allowed_updates: ['message', 'callback_query'] });
    console.log('Webhook:', r.ok ? 'o‘rnatildi' : r.description);
    // Render bepul serveri 15 daqiqa jim tursa uxlaydi — o‘zini har 10 daqiqada uyg‘otib turadi.
    setInterval(() => fetch(BASE + '/ping').catch(() => {}), 10 * 60 * 1000);
    if (OWNER) tg('sendMessage', { chat_id: OWNER, text: '🤖 Bot ishga tushdi. /yordam — imkoniyatlar.' });
  } else if (TOKEN) {
    // Lokal sinov: long polling
    await tg('deleteWebhook', {});
    let off = 0;
    for (;;) {
      try {
        const r = await (await fetch(API + `getUpdates?timeout=50&offset=${off}`)).json();
        for (const u of r.result || []) { off = u.update_id + 1; handle(u).catch(e => console.error(e)); }
      } catch (e) { await new Promise(r => setTimeout(r, 3000)); }
    }
  }
});
