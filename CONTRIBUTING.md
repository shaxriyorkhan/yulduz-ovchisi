# 🤝 Qanday qilib hissa qo'shish mumkin

Rahmat! Quyidagi qadamlar bilan o'z qismingizni yuborasiz, loyiha egasi esa uni tekshirib, qabul qiladi.

## 1. Loyihani o'zingizga nusxalash (Fork)

GitHub'da loyiha sahifasida o'ng yuqoridagi **Fork** tugmasini bosing.
Endi sizning akkauntingizda loyihaning nusxasi paydo bo'ladi.

## 2. Kompyuterga yuklab olish

```bash
git clone https://github.com/<SIZNING-AKKAUNTINGIZ>/yulduz-ovchisi.git
cd yulduz-ovchisi
```

## 3. Yangi tarmoq (branch) ochish

```bash
# Rekordlar qilayotgan bo'lsangiz:
git checkout -b rekordlar

# Do'kon qilayotgan bo'lsangiz:
git checkout -b dokon
```

## 4. Kod yozish

- **Rekordlar** → faqat `js/records.js`
- **Do'kon** → faqat `js/shop.js`
- Kerak bo'lsa `css/style.css` oxiriga o'z uslublaringizni qo'shishingiz mumkin.
- `js/game.js` ni o'zgartirmang. Agar o'zgartirish juda kerak bo'lsa — Pull Request'da sababini yozing.
- Fayl boshidagi funksiyalarning **nomi va parametrlari o'zgarmasin**, aks holda o'yin buziladi.
- Har doim `index.html` ni brauzerda ochib tekshiring: o'yin ishlayaptimi, konsolda (F12) xato yo'qmi.

## 5. Saqlash va yuborish

```bash
git add .
git commit -m "Rekordlar bo'limi qo'shildi"
git push origin rekordlar
```

## 6. Pull Request ochish

GitHub'da o'z nusxangizga kiring — **Compare & pull request** tugmasi chiqadi. Uni bosing,
nima qilganingizni qisqacha yozing va **Create pull request** ni bosing.

Loyiha egasi kodni ko'rib chiqadi, kerak bo'lsa izoh qoldiradi va keyin **Merge** qiladi (qabul qiladi). 🎉

## Ikki hamkor bir vaqtda ishlasa

Rekordlar va do'kon alohida fayllarda, shuning uchun bir-biriga xalaqit bermaydi.
Faqat ikkalangiz ham `css/style.css` ga yozsangiz, ziddiyat (conflict) chiqishi mumkin —
shuning uchun uslublarni fayl **oxiriga**, o'z izohingiz ostiga qo'shing:

```css
/* ===== Rekordlar ===== */
...
```
