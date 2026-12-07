/*
 * ============================================================
 *  🏆 REKORDLAR BO'LIMI — HAMKOR UCHUN BO'SH JOY
 * ============================================================
 *
 *  Bu fayl hozircha "qolip" (stub): o'yin ishlashi uchun minimal
 *  narsa bor, xolos. Sizning vazifangiz — shu faylni to'liq qilish.
 *
 *  O'yin (js/game.js) quyidagi 3 ta funksiyani chaqiradi.
 *  Ularning NOMI va PARAMETRLARINI o'zgartirmang, ichini yozing:
 *
 *   Records.saveScore(score)
 *       O'yin tugaganda chaqiriladi. score — butun son (ochko).
 *
 *   Records.getBest()
 *       Eng yaxshi natijani qaytaradi (son). Menyuda ko'rsatiladi.
 *
 *   Records.render(container)
 *       "🏆 Rekordlar" tugmasi bosilganda chaqiriladi.
 *       container — bo'sh <div>. Unga rekordlar ro'yxatini chizing.
 *
 *  Nima qilish kerak (vazifa):
 *   [ ] Natijalarni localStorage'da saqlash (sahifa yangilansa ham qolsin)
 *   [ ] Eng yaxshi 10 ta natijani saqlash (kattadan kichikka)
 *   [ ] O'yinchi ismini so'rash (masalan, prompt() yoki input orqali)
 *   [ ] render() da chiroyli jadval: o'rin, ism, ochko, sana
 *   [ ] "Rekordlarni tozalash" tugmasi
 *   [ ] (ixtiyoriy) Yangi rekord bo'lsa tabriklash
 *
 *  Batafsil: README.md va CONTRIBUTING.md
 * ============================================================
 */
const Records = {
  _best: 0, // TODO: localStorage bilan almashtiring

  saveScore(score) {
    // TODO: natijani saqlash
    if (score > this._best) this._best = score;
  },

  getBest() {
    // TODO: saqlangan eng yaxshi natijani qaytarish
    return this._best;
  },

  render(container) {
    // TODO: rekordlar jadvalini chizish
    container.innerHTML = `
      <div class="placeholder">
        Rekordlar bo'limi hali tayyor emas.<br>
        Bu joyni hamkorimiz yozadi 🙂<br><br>
        Hozirgi eng yaxshi natija: <b>${this.getBest()}</b>
      </div>`;
  },
};
