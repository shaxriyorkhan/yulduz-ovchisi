/*
 * Yulduz Ovchisi — asosiy o'yin logikasi.
 *
 * Bu fayl Records (js/records.js) va Shop (js/shop.js) obyektlaridan
 * foydalanadi. Ularning qaysi funksiyalari chaqirilishi o'sha fayllarning
 * boshida yozilgan. Rekordlar va do'konni qilayotganda bu faylni
 * o'zgartirish shart emas.
 */
(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  const $ = (id) => document.getElementById(id);
  const hud = { score: $('score'), coins: $('coins'), lives: $('lives') };
  const screens = { menu: $('menu'), gameover: $('gameover'), panel: $('panel') };

  // ---------- Holat ----------
  let state = 'menu';            // 'menu' | 'play' | 'over'
  let returnScreen = 'menu';     // panel yopilganda qaytiladigan oyna
  let player, rocks, stars, sparks, score, coins, lives, time;
  let rockTimer, starTimer, invuln, lastTs = 0;
  let targetX = null;
  const keys = {};

  // Fon yulduzlari (bezak uchun)
  const bg = Array.from({ length: 60 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    s: Math.random() * 1.8 + 0.4,
    v: Math.random() * 40 + 20,
  }));

  const rand = (a, b) => a + Math.random() * (b - a);
  const hit = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r;

  function reset() {
    player = { x: W / 2, y: H - 60, r: 16, speed: 300, color: Shop.getShipColor() };
    rocks = [];
    stars = [];
    sparks = [];
    score = 0;
    coins = 0;
    lives = 3 + Shop.getExtraLives();
    time = 0;
    rockTimer = 0.5;
    starTimer = 1;
    invuln = 0;
  }

  // ---------- Ekranlar ----------
  function show(name) {
    for (const key in screens) screens[key].classList.toggle('hidden', key !== name);
  }

  function refreshWallet() {
    document.querySelectorAll('.wallet-coins').forEach((el) => (el.textContent = Shop.getCoins()));
    document.querySelectorAll('.best-score').forEach((el) => (el.textContent = Records.getBest()));
  }

  function startGame() {
    reset();
    state = 'play';
    show(null);
    updateHud();
  }

  function gameOver() {
    state = 'over';
    Records.saveScore(score);
    Shop.addCoins(coins);
    $('final-score').textContent = score;
    $('final-coins').textContent = coins;
    refreshWallet();
    show('gameover');
  }

  function openPanel(kind) {
    returnScreen = state === 'over' ? 'gameover' : 'menu';
    const body = $('panel-body');
    body.innerHTML = '';
    if (kind === 'records') {
      $('panel-title').textContent = '🏆 Rekordlar';
      Records.render(body);
    } else {
      $('panel-title').textContent = "🛒 Do'kon";
      Shop.render(body);
    }
    show('panel');
  }

  function closePanel() {
    refreshWallet();
    show(returnScreen);
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === 'start') startGame();
    else if (action === 'records' || action === 'shop') openPanel(action);
    else if (action === 'back') closePanel();
    else if (action === 'menu') { state = 'menu'; refreshWallet(); show('menu'); }
  });

  // ---------- Boshqaruv ----------
  window.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    if ((e.key === ' ' || e.key === 'Enter') && state !== 'play' && screens.panel.classList.contains('hidden')) {
      e.preventDefault();
      startGame();
    }
  });
  window.addEventListener('keyup', (e) => (keys[e.key.toLowerCase()] = false));

  function pointerToX(e) {
    const rect = canvas.getBoundingClientRect();
    return ((e.clientX - rect.left) / rect.width) * W;
  }
  canvas.addEventListener('pointerdown', (e) => (targetX = pointerToX(e)));
  canvas.addEventListener('pointermove', (e) => {
    if (e.buttons || e.pointerType === 'touch') targetX = pointerToX(e);
  });
  window.addEventListener('pointerup', () => (targetX = null));

  // ---------- Yangilash ----------
  function update(dt) {
    time += dt;
    score = Math.floor(time * 10) + coins * 10;

    // O'yinchi harakati
    let dir = 0;
    if (keys['arrowleft'] || keys['a']) dir -= 1;
    if (keys['arrowright'] || keys['d']) dir += 1;
    if (dir) {
      player.x += dir * player.speed * dt;
    } else if (targetX !== null) {
      const diff = targetX - player.x;
      player.x += Math.sign(diff) * Math.min(Math.abs(diff), player.speed * 1.5 * dt);
    }
    player.x = Math.max(player.r, Math.min(W - player.r, player.x));

    // Asteroidlar paydo bo'lishi (vaqt o'tgan sari tezlashadi)
    rockTimer -= dt;
    if (rockTimer <= 0) {
      rockTimer = Math.max(0.22, 0.9 - time * 0.012);
      const r = rand(12, 28);
      rocks.push({ x: rand(r, W - r), y: -r, r, vy: rand(130, 210) + time * 4, rot: 0, vr: rand(-2, 2) });
    }

    // Yulduzlar (tanga) paydo bo'lishi
    starTimer -= dt;
    if (starTimer <= 0) {
      starTimer = rand(0.8, 1.6);
      stars.push({ x: rand(14, W - 14), y: -14, r: 11, vy: rand(110, 160), t: 0 });
    }

    for (const r of rocks) { r.y += r.vy * dt; r.rot += r.vr * dt; }
    for (const s of stars) { s.y += s.vy * dt; s.t += dt; }
    for (const p of sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    for (const b of bg) { b.y += b.v * dt; if (b.y > H) { b.y = 0; b.x = Math.random() * W; } }

    // To'qnashuvlar
    if (invuln > 0) invuln -= dt;
    for (let i = rocks.length - 1; i >= 0; i--) {
      if (invuln <= 0 && hit(player, rocks[i])) {
        burst(rocks[i].x, rocks[i].y, '#ff7043');
        rocks.splice(i, 1);
        lives -= 1;
        invuln = 1.5;
        if (lives <= 0) { updateHud(); gameOver(); return; }
      }
    }
    for (let i = stars.length - 1; i >= 0; i--) {
      if (hit(player, stars[i])) {
        burst(stars[i].x, stars[i].y, '#ffd54f');
        stars.splice(i, 1);
        coins += 1;
      }
    }

    rocks = rocks.filter((r) => r.y - r.r < H);
    stars = stars.filter((s) => s.y - s.r < H);
    sparks = sparks.filter((p) => p.life > 0);
    updateHud();
  }

  function burst(x, y, color) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = rand(60, 180);
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.3, 0.6), color });
    }
  }

  function updateHud() {
    hud.score.textContent = score;
    hud.coins.textContent = coins;
    hud.lives.textContent = Math.max(0, lives);
  }

  // ---------- Chizish ----------
  function draw() {
    ctx.fillStyle = '#0b1230';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#ffffff';
    for (const b of bg) {
      ctx.globalAlpha = b.s / 2.2;
      ctx.fillRect(b.x, b.y, b.s, b.s);
    }
    ctx.globalAlpha = 1;

    if (state === 'menu') return;

    for (const s of stars) drawStar(s);
    for (const r of rocks) drawRock(r);
    for (const p of sparks) {
      ctx.globalAlpha = Math.max(0, p.life / 0.6);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    // Zarba olgandan keyin kema miltillaydi
    if (!(invuln > 0 && Math.floor(invuln * 10) % 2 === 0)) drawShip(player);
  }

  function drawShip(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = '#ff9800';
    ctx.beginPath();
    ctx.moveTo(-6, 14);
    ctx.lineTo(0, 22 + Math.random() * 6);
    ctx.lineTo(6, 14);
    ctx.fill();
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(16, 16);
    ctx.lineTo(0, 9);
    ctx.lineTo(-16, 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e1f5fe';
    ctx.beginPath();
    ctx.arc(0, -3, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawRock(r) {
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.rot);
    ctx.fillStyle = '#6d5d55';
    ctx.strokeStyle = '#a1887f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const k = i % 2 ? 0.8 : 1;
      ctx.lineTo(Math.cos(a) * r.r * k, Math.sin(a) * r.r * k);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawStar(s) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.t * 2);
    ctx.fillStyle = '#ffd54f';
    ctx.shadowColor = '#ffb300';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 ? s.r * 0.45 : s.r;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ---------- Asosiy sikl ----------
  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
    lastTs = ts;
    if (state === 'play') update(dt);
    else for (const b of bg) { b.y += b.v * dt; if (b.y > H) b.y = 0; }
    draw();
    requestAnimationFrame(loop);
  }

  reset();
  refreshWallet();
  requestAnimationFrame(loop);
})();
