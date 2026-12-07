/*
 * ============================================================
 *  🛒 DO'KON (SOTIB OLISH) BO'LIMI — HAMKOR UCHUN BO'SH JOY
 * ============================================================
 *
 *  Bu fayl hozircha "qolip" (stub): o'yin ishlashi uchun minimal
 *  narsa bor, xolos. Sizning vazifangiz — shu faylni to'liq qilish.
 *
 *  O'yin (js/game.js) quyidagi funksiyalarni chaqiradi.
 *  Ularning NOMI va PARAMETRLARINI o'zgartirmang, ichini yozing:
 *
 *   Shop.getCoins()
 *       Hamyondagi tangalar soni (son). Menyuda ko'rsatiladi.
 *
 *   Shop.addCoins(amount)
 *       O'yin tugaganda chaqiriladi: o'yinda yig'ilgan tangalar
 *       hamyonga qo'shiladi.
 *
 *   Shop.getShipColor()
 *       Har o'yin boshida chaqiriladi. Kema rangini qaytaradi
 *       (CSS rang, masalan '#4fc3f7'). Sotib olingan va tanlangan
 *       kema rangi shu yerdan qaytsin.
 *
 *   Shop.getExtraLives()
 *       Har o'yin boshida chaqiriladi. Qo'shimcha jonlar soni
 *       (son, 0 dan boshlab). O'yinchida 3 + shu son jon bo'ladi.
 *
 *   Shop.render(container)
 *       "🛒 Do'kon" tugmasi bosilganda chaqiriladi.
 *       container — bo'sh <div>. Unga mahsulotlar ro'yxatini chizing.
 *
 *  Nima qilish kerak (vazifa):
 *   [ ] Tangalar va sotib olinganlarni localStorage'da saqlash
 *   [ ] Kema ranglari (skin) sotish: masalan, qizil 20 🪙, yashil 50 🪙...
 *   [ ] Sotib olingan rangni tanlash (faol qilish)
 *   [ ] "+1 jon" kuchaytirgichi (masalan, 100 🪙, eng ko'pi 2 ta)
 *   [ ] Tanga yetmasa — xabar chiqarish, tugmani o'chirib qo'yish
 *   [ ] render() da chiroyli kartochkalar: nomi, narxi, "Sotib olish" tugmasi
 *
 *  Batafsil: README.md va CONTRIBUTING.md
 * ============================================================
 */
const Shop = {
  _coins: 0, // TODO: localStorage bilan almashtiring

  getCoins() {
    return this._coins;
  },

  addCoins(amount) {
    // TODO: saqlash
    this._coins += amount;
  },

  getShipColor() {
    // TODO: tanlangan skin rangini qaytarish
    return '#4fc3f7';
  },

  getExtraLives() {
    // TODO: sotib olingan qo'shimcha jonlar
    return 0;
  },

  render(container) {
    // TODO: mahsulotlar ro'yxatini chizish
    container.innerHTML = `
      <div class="placeholder">
        Do'kon hali tayyor emas.<br>
        Bu joyni hamkorimiz yozadi 🙂<br><br>
        Hamyoningizda: <b>${this.getCoins()}</b> 🪙
      </div>`;
  },
};
