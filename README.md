# MintaqaNews tahririyat boti

Telegram’da ishlaydigan AI agent: muxbir, SMM menejer, grafik dizayner, storymaker, montajchi, bugalter va huquqshunos. Bot 24 soat bepul Render serverida turadi va Mac’ga bog‘liq emas.

## Bot nima qiladi
- Siz Telegram’da matn yoki ovozli xabar bilan topshiriq berasiz. Bot maqola, post, dizayn, story, hisob-faktura tayyorlaydi yoki matnni huquqiy tekshiradi.
- Har kuni 08:58, 13:58 va 18:58 da (Toshkent vaqti) o‘zi 3 ta maqola tayyorlab, sizga yuboradi. Har bir maqolada **"Saytga yuborish"** tugmasi bo‘ladi.
- Saytga maqola faqat **"Tekshiruvda"** holatida tushadi. Chop etishni siz admin panelda o‘zingiz bosasiz.

## Sozlamalar (Render → Environment)
| O‘zgaruvchi | Nima |
|---|---|
| `TELEGRAM_BOT_TOKEN` | @BotFather bergan yangi bot tokeni |
| `OWNER_ID` | Sizning Telegram ID’ingiz (5503159319). Bot faqat sizga javob beradi |
| `CLAUDE_CODE_OAUTH_TOKEN` | Mac terminalida `claude setup-token` buyrug‘i bergan token (Claude obunangiz) |
| `CLAUDE_MODEL` | `sonnet` (tejamkor) yoki `opus` (kuchli, lekin limitni tez tugatadi) |
| `GEMINI_API_KEY` | Ovozli xabarlar uchun: aistudio.google.com/apikey (bepul) |
| `WP_URL`, `WP_USER`, `WP_APP_PASSWORD` | Sayt ulanishi. Yangi sayt ishga tushgach, admin panel → Profil → "Ilova parollari" |
| `CYCLE_TIMES` | Avtomatik sikllar vaqti. Bo‘sh qoldirsangiz, sikllar o‘chadi |

## Buyruqlar
- `/sikl` — 3 ta maqolani hozir tayyorlash
- `/holat` — bot holatini ko‘rish
- `/yangi` — yangi suhbat boshlash (bot oldingi gaplarni unutadi)
- `/yordam` — bot imkoniyatlari

Bot faqat egasi uchun. Uni boshqa odamlarga ochmang: u sizning shaxsiy Claude obunangizda ishlaydi.
