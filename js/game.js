/*
 * Yulduz Ovchisi — asosiy o'yin logikasi va do'kon tizimi.
 */
(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  const $ = (id) => document.getElementById(id);
  const hud = {
    score: $('score'),
    coins: $('coins'),
    shield: $('shield'),
    lives: $('lives'),
  };
  const screens = {
    menu: $('menu'),
    shop: $('shop'),
    gameover: $('gameover'),
  };

  const STORAGE_KEY = 'yulduz_ovchisi_save_v1';

  const SKINS = [
    { id: 'classic', name: 'Moviy Kema', desc: 'Standart kosmik qiruvchi', price: 0, color: '#4fc3f7', cockpit: '#e1f5fe', flame: '#ff9800' },
    { id: 'fire', name: 'Olovli Qanot', desc: 'Issiq plazma qoplamali kema', price: 10, color: '#ff5722', cockpit: '#fff3e0', flame: '#ffeb3b' },
    { id: 'emerald', name: 'Zumrad', desc: 'Tezkor yashil razvedkachi', price: 20, color: '#26de81', cockpit: '#e8fff3', flame: '#00e5ff' },
    { id: 'neon', name: 'Neon Lazer', desc: 'Kechki osmon uchun binafsha uslub', price: 35, color: '#b388ff', cockpit: '#f3e5f5', flame: '#ff4081' },
    { id: 'gold', name: 'Oltin Imperator', desc: 'Yaltiroq oltin korpus va nur', price: 60, color: '#ffd54f', cockpit: '#ffffff', flame: '#ff6d00', glow: '#ffb300' },
  ];

  const UPGRADES = [
    { id: 'speed', icon: '⚡', name: 'Tezlik', desc: 'Kema boshqaruvini +15% tezlashtiradi', prices: [10, 25, 50] },
    { id: 'magnet', icon: '🧲', name: 'Yulduz magniti', desc: 'Yaqin yulduzlarni o\'ziga tortadi', prices: [15, 35, 70] },
    { id: 'lives', icon: '❤️', name: 'Qo\'shimcha jon', desc: 'O\'yinni +1 jon bilan boshlaysiz', prices: [20, 45, 80] },
    { id: 'shield', icon: '🛡️', name: 'Energiya qalqoni', desc: 'O\'yin boshida zarbani yutuvchi qalqon', prices: [25, 55, 95] },
  ];

  // ---------- Saqlangan holat ----------
  function defaultSave() {
    return {
      coins: 0,
      bestScore: 0,
      skin: 'classic',
      ownedSkins: ['classic'],
      upgrades: { speed: 0, magnet: 0, lives: 0, shield: 0 },
    };
  }

  function loadSave() {
    const base = defaultSave();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      return {
        coins: Number.isFinite(parsed.coins) && parsed.coins >= 0 ? Math.floor(parsed.coins) : 0,
        bestScore: Number.isFinite(parsed.bestScore) && parsed.bestScore >= 0 ? Math.floor(parsed.bestScore) : 0,
        skin: SKINS.some((s) => s.id === parsed.skin) ? parsed.skin : 'classic',
        ownedSkins: Array.isArray(parsed.ownedSkins) && parsed.ownedSkins.length
          ? Array.from(new Set(['classic', ...parsed.ownedSkins]))
          : ['classic'],
        upgrades: {
          speed: clampLevel(parsed.upgrades?.speed, UPGRADES[0].prices.length),
          magnet: clampLevel(parsed.upgrades?.magnet, UPGRADES[1].prices.length),
          lives: clampLevel(parsed.upgrades?.lives, UPGRADES[2].prices.length),
          shield: clampLevel(parsed.upgrades?.shield, UPGRADES[3].prices.length),
        },
      };
    } catch {
      return base;
    }
  }

  function clampLevel(val, max) {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.min(max, Math.floor(n));
  }

  function persistSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {
      // localStorage yopiq bo'lsa ham o'yin ishlashda davom etadi
    }
  }

  const save = loadSave();

  function getSkin() {
    return SKINS.find((s) => s.id === save.skin) || SKINS[0];
  }

  // ---------- Holat ----------
  let state = 'menu';            // 'menu' | 'play' | 'over' | 'shop'
  let returnScreen = 'menu';     // 'menu' | 'gameover'
  let activeTab = 'upgrades';    // 'upgrades' | 'skins'
  let player, rocks, stars, sparks, score, coins, lives, shield, time;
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
    const skin = getSkin();
    player = {
      x: W / 2,
      y: H - 60,
      r: 16,
      speed: 300 * (1 + 0.15 * save.upgrades.speed),
      skin,
    };
    rocks = [];
    stars = [];
    sparks = [];
    score = 0;
    coins = 0;
    lives = 3 + save.upgrades.lives;
    shield = save.upgrades.shield;
    time = 0;
    rockTimer = 0.5;
    starTimer = 1;
    invuln = 0;
  }

  // ---------- Ekranlar va Do'kon ----------
  function show(name) {
    for (const key in screens) screens[key].classList.toggle('hidden', key !== name);
  }

  function updateStatsUi() {
    $('menu-coins').textContent = save.coins;
    $('best-score').textContent = save.bestScore;
    $('shop-coins').textContent = save.coins;
    $('total-coins').textContent = save.coins;
  }

  function startGame() {
    reset();
    state = 'play';
    show(null);
    updateHud();
  }

  function gameOver() {
    state = 'over';
    if (score > save.bestScore) {
      save.bestScore = score;
      persistSave();
    }
    $('final-score').textContent = score;
    $('final-coins').textContent = coins;
    updateStatsUi();
    show('gameover');
  }

  function openShop() {
    returnScreen = state === 'over' ? 'gameover' : 'menu';
    state = 'shop';
    renderShop();
    show('shop');
  }

  function closeShop() {
    state = returnScreen === 'gameover' ? 'over' : 'menu';
    updateStatsUi();
    show(returnScreen);
  }

  function renderShop() {
    updateStatsUi();
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === activeTab);
    });

    const list = $('shop-list');
    list.innerHTML = '';

    if (activeTab === 'upgrades') {
      for (const upg of UPGRADES) {
        const level = save.upgrades[upg.id] || 0;
        const max = upg.prices.length;
        const isMax = level >= max;
        const price = isMax ? 0 : upg.prices[level];

        const row = document.createElement('div');
        row.className = 'shop-item';

        const left = document.createElement('div');
        left.className = 'shop-item-left';

        const icon = document.createElement('div');
        icon.className = 'item-icon';
        icon.textContent = upg.icon;

        const info = document.createElement('div');
        info.className = 'item-info';

        const title = document.createElement('div');
        title.className = 'item-title';
        title.textContent = upg.name;

        const desc = document.createElement('div');
        desc.className = 'item-desc';
        desc.textContent = upg.desc;

        const dots = document.createElement('div');
        dots.className = 'level-dots';
        for (let i = 0; i < max; i++) {
          const dot = document.createElement('span');
          dot.className = 'level-dot' + (i < level ? ' filled' : '');
          dots.appendChild(dot);
        }

        info.append(title, desc, dots);
        left.append(icon, info);

        const btn = document.createElement('button');
        btn.className = 'buy-btn' + (isMax ? ' maxed' : '');
        if (isMax) {
          btn.textContent = 'Maksimal';
          btn.disabled = true;
        } else {
          btn.textContent = `🪙 ${price}`;
          btn.disabled = save.coins < price;
          btn.dataset.buyUpgrade = upg.id;
        }

        row.append(left, btn);
        list.appendChild(row);
      }
      return;
    }

    for (const skin of SKINS) {
      const owned = save.ownedSkins.includes(skin.id);
      const equipped = save.skin === skin.id;

      const row = document.createElement('div');
      row.className = 'shop-item' + (equipped ? ' equipped' : '');

      const left = document.createElement('div');
      left.className = 'shop-item-left';

      const icon = document.createElement('div');
      icon.className = 'item-icon';
      const preview = document.createElement('div');
      preview.className = 'skin-preview';
      preview.style.background = skin.color;
      if (skin.glow) preview.style.boxShadow = `0 0 10px ${skin.glow}`;
      icon.appendChild(preview);

      const info = document.createElement('div');
      info.className = 'item-info';

      const title = document.createElement('div');
      title.className = 'item-title';
      title.textContent = skin.name;

      const desc = document.createElement('div');
      desc.className = 'item-desc';
      desc.textContent = skin.desc;

      info.append(title, desc);
      left.append(icon, info);

      const btn = document.createElement('button');
      if (equipped) {
        btn.className = 'buy-btn active';
        btn.textContent = '✓ Tanlangan';
        btn.disabled = true;
      } else if (owned) {
        btn.className = 'buy-btn owned';
        btn.textContent = 'Tanlash';
        btn.dataset.selectSkin = skin.id;
      } else {
        btn.className = 'buy-btn';
        btn.textContent = `🪙 ${skin.price}`;
        btn.disabled = save.coins < skin.price;
        btn.dataset.buySkin = skin.id;
      }

      row.append(left, btn);
      list.appendChild(row);
    }
  }

  function buyUpgrade(id) {
    const upg = UPGRADES.find((u) => u.id === id);
    if (!upg) return;
    const level = save.upgrades[id] || 0;
    if (level >= upg.prices.length) return;
    const price = upg.prices[level];
    if (save.coins < price) return;

    save.coins -= price;
    save.upgrades[id] = level + 1;
    persistSave();
    renderShop();
  }

  function buyOrSelectSkin(id, selectOnly) {
    const skin = SKINS.find((s) => s.id === id);
    if (!skin) return;
    const owned = save.ownedSkins.includes(id);

    if (!owned) {
      if (selectOnly || save.coins < skin.price) return;
      save.coins -= skin.price;
      save.ownedSkins.push(id);
    }
    save.skin = id;
    persistSave();
    renderShop();
  }

  document.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) {
      activeTab = tabBtn.dataset.tab;
      renderShop();
      return;
    }

    const buyUpgBtn = e.target.closest('[data-buy-upgrade]');
    if (buyUpgBtn) {
      buyUpgrade(buyUpgBtn.dataset.buyUpgrade);
      return;
    }

    const buySkinBtn = e.target.closest('[data-buy-skin]');
    if (buySkinBtn) {
      buyOrSelectSkin(buySkinBtn.dataset.buySkin, false);
      return;
    }

    const selectSkinBtn = e.target.closest('[data-select-skin]');
    if (selectSkinBtn) {
      buyOrSelectSkin(selectSkinBtn.dataset.selectSkin, true);
      return;
    }

    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === 'start') startGame();
    else if (action === 'shop') openShop();
    else if (action === 'back') closeShop();
    else if (action === 'menu') { state = 'menu'; updateStatsUi(); show('menu'); }
  });

  // ---------- Boshqaruv ----------
  window.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    if ((e.key === ' ' || e.key === 'Enter') && (state === 'menu' || state === 'over')) {
      e.preventDefault();
      startGame();
    } else if (e.key === 'Escape' && state === 'shop') {
      closeShop();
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
      stars.push({ x: rand(14, W - 14), y: -14, r: 11, vy: rand(110, 160), t: 0, pulled: false });
    }

    const magnetLv = save.upgrades.magnet;
    const magnetRadius = magnetLv > 0 ? 55 + magnetLv * 35 : 0;
    const pullSpeed = 220 + magnetLv * 60;

    for (const r of rocks) { r.y += r.vy * dt; r.rot += r.vr * dt; }
    for (const s of stars) {
      s.y += s.vy * dt;
      s.t += dt;
      s.pulled = false;
      if (magnetRadius > 0) {
        const dx = player.x - s.x;
        const dy = player.y - s.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < magnetRadius) {
          s.pulled = true;
          s.x += (dx / dist) * pullSpeed * dt;
          s.y += (dy / dist) * pullSpeed * dt;
        }
      }
    }
    for (const p of sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    for (const b of bg) { b.y += b.v * dt; if (b.y > H) { b.y = 0; b.x = Math.random() * W; } }

    // To'qnashuvlar
    if (invuln > 0) invuln -= dt;
    for (let i = rocks.length - 1; i >= 0; i--) {
      if (invuln <= 0 && hit(player, rocks[i])) {
        if (shield > 0) {
          burst(rocks[i].x, rocks[i].y, '#00e5ff');
          rocks.splice(i, 1);
          shield -= 1;
          invuln = 1.2;
        } else {
          burst(rocks[i].x, rocks[i].y, '#ff7043');
          rocks.splice(i, 1);
          lives -= 1;
          invuln = 1.5;
          if (lives <= 0) { updateHud(); gameOver(); return; }
        }
      }
    }
    for (let i = stars.length - 1; i >= 0; i--) {
      if (hit(player, stars[i])) {
        burst(stars[i].x, stars[i].y, '#ffd54f');
        stars.splice(i, 1);
        coins += 1;
        save.coins += 1;
        persistSave();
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
    hud.shield.textContent = Math.max(0, shield);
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

    if (state === 'menu' || (state === 'shop' && returnScreen === 'menu')) return;

    for (const s of stars) {
      if (s.pulled) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 213, 79, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(player.x, player.y);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
        ctx.restore();
      }
      drawStar(s);
    }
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
    const skin = p.skin;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (skin.glow) {
      ctx.shadowColor = skin.glow;
      ctx.shadowBlur = 12;
    }
    ctx.fillStyle = skin.flame;
    ctx.beginPath();
    ctx.moveTo(-6, 14);
    ctx.lineTo(0, 22 + Math.random() * 6);
    ctx.lineTo(6, 14);
    ctx.fill();
    ctx.fillStyle = skin.color;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(16, 16);
    ctx.lineTo(0, 9);
    ctx.lineTo(-16, 16);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = skin.cockpit;
    ctx.beginPath();
    ctx.arc(0, -3, 4, 0, Math.PI * 2);
    ctx.fill();

    if (shield > 0) {
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.78)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 23, 0, Math.PI * 2);
      ctx.stroke();
    }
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
  updateStatsUi();
  updateHud();
  requestAnimationFrame(loop);
})();
