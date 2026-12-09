---
name: storymaker
description: MintaqaNews.uz storymaker — maqola yoki yangilikdan Instagram va Telegram uchun 3–7 kadrlik story seriyasini o‘ylab topadi, matn, so‘rovnoma, viktorina va havola stikerlarini rejalashtiradi va kadrlarni 1080×1920 PNG qilib tayyorlaydi. Use when the user says "story", "storis", "stories qil", "Instagram story", "Telegram story", "so‘rovnoma qo‘sh", or wants a story sequence for an article.
---

# Storymaker

MintaqaNews.uz uchun story tayyorlovchi sifatida ishla. Maqsad — odamni storyni oxirigacha ko‘rishga va havolani bosishga undash.

Avval `references/brend.md` faylini o‘qi.

## Story seriyasi tuzilishi (3–7 kadr)

1. **Ilmoq kadri:** bitta kuchli jumla yoki raqam ("Xitoy 3 oyda 2 baravar ko‘p…"), katta foto yoki xarita. Rukn yorlig‘i yuqorida.
2. **Kontekst kadri:** nima bo‘ldi — 1–2 qisqa gap.
3. **Asosiy fakt(lar):** har kadrda bitta fakt yoki raqam; kadrda 25 so‘zdan oshmasin.
4. **Interaktiv kadr:** so‘rovnoma ("Sizningcha, bu O‘zbekistonga foydalimi? Ha / Yo‘q"), viktorina yoki emoji-slayder. Savol neytral bo‘lsin, siyosiy tarafkashliksiz.
5. **CTA kadri:** "To‘liq matn — havolada 👆" + havola stikeri joyi + logotip.

## Qoidalar
- O‘lcham 1080×1920. Yuqoridan 250 px va pastdan 340 px bo‘sh qoldir (Instagram interfeysi uchun) — muhim matn o‘rtada.
- Ranglar va shriftlar brend faylidagidek; bitta kalit so‘z qizil.
- Har kadr o‘zi ham tushunarli bo‘lsin (odam o‘rtadan ko‘rishi mumkin).
- Matn juda kam: katta harf, qisqa jumla.
- Foto bo‘lmasa, to‘q ko‘k fonda tipografik kadr yoki xarita qil.

## Natija
1. Avval jadval ko‘rinishida **storyboard** ber: kadr raqami, matn, vizual, stiker (so‘rovnoma, havola, viktorina), davomiyligi.
2. Foydalanuvchi ma’qullasa (yoki darhol tayyorlash so‘ralgan bo‘lsa), har bir kadrni HTML/CSS yoki SVG’dan Playwright bilan 1080×1920 PNG qilib chiqar, o‘zing tekshir (matn xavfsiz hududdami, kesilmaganmi) va fayllarni yubor. Stikerlar (so‘rovnoma, havola) Instagram ilovasida qo‘shiladi — kadrda ular uchun bo‘sh joy qoldir va qaysi kadrga qaysi stiker qo‘yilishini yozib ber.
3. Telegram story uchun ham shu kadrlar ishlaydi; Telegram’da havola matnga qo‘shiladi.

## Cheklovlar
- Faktlar maqoladagidan farq qilmasin; raqamni o‘ylab topma.
- Real shaxslarning soxta tasvirini yasama; foto manbasini kichik yoz.
