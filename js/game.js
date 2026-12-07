/*
 * Yulduz Ovchisi — asosiy o'yin logikasi, bonuslar, kombo, darajalar va do'kon tizimi.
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
    level: $('level'),
    shield: $('shield'),
    lives: $('lives'),
  };
  const screens = {
    menu: $('menu'),
    shop: $('shop'),
    gameover: $('gameover'),
  };

  const STORAGE_KEY = 'yulduz_ovchisi_save_v1';
  const COMBO_WINDOW = 3.2;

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

  const POWERUP_TYPES = {
    double: { label: '2x', name: '2x TANGA!', color: '#ffb300', glow: '#ffd54f', duration: 8 },
    shield: { label: '🛡️', name: 'QALQON +1', color: '#00e5ff', glow: '#84ffff', duration: 0 },
    slow:   { label: '⏳', name: 'SEKIN VAQT!', color: '#b388ff', glow: '#e040fb', duration: 6 },
  };
  const POWERUP_KEYS = Object.keys(POWERUP_TYPES);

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

  function clampLevel(val, max) {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.min(max, Math.floor(n));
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
  let player, rocks, warnings, stars, powerups, sparks, popups;
  let score, bonusScore, coins, lives, shield, time, level;
  let comboCount, comboTimer, maxComboMult;
  let doubleTimer, slowTimer, shakeTimer, exhaustTimer;
  let levelBanner;
  let rockTimer, starTimer, powerupTimer, meteorTimer, invuln, lastTs = 0;
  let targetPos = null;
  const keys = {};
  const codes = {};

  // Fon yulduzlari (bezak uchun)
  const bg = Array.from({ length: 65 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    s: Math.random() * 1.8 + 0.4,
    v: Math.random() * 40 + 20,
  }));

  const rand = (a, b) => a + Math.random() * (b - a);
  const hit = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r;
  const getComboMult = (count) => (count >= 6 ? 3 : count >= 3 ? 2 : 1);

  function reset() {
    const skin = getSkin();
    player = {
      x: W / 2,
      y: H - 60,
      r: 16,
      speed: 300 * (1 + 0.15 * save.upgrades.speed),
      tilt: 0,
      skin,
    };
    targetPos = null;
    rocks = [];
    warnings = [];
    stars = [];
    powerups = [];
    sparks = [];
    popups = [];
    score = 0;
    bonusScore = 0;
    coins = 0;
    lives = 3 + save.upgrades.lives;
    shield = save.upgrades.shield;
    time = 0;
    level = 1;
    comboCount = 0;
    comboTimer = 0;
    maxComboMult = 1;
    doubleTimer = 0;
    slowTimer = 0;
    shakeTimer = 0;
    exhaustTimer = 0;
    levelBanner = { text: '', timer: 0 };
    rockTimer = 0.5;
    starTimer = 0.9;
    powerupTimer = rand(7, 12);
    meteorTimer = 3.5;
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
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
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
    $('final-level').textContent = level;
    $('final-combo').textContent = `x${maxComboMult}`;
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
        const levelVal = save.upgrades[upg.id] || 0;
        const max = upg.prices.length;
        const isMax = levelVal >= max;
        const price = isMax ? 0 : upg.prices[levelVal];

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
          dot.className = 'level-dot' + (i < levelVal ? ' filled' : '');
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
    const curLevel = save.upgrades[id] || 0;
    if (curLevel >= upg.prices.length) return;
    const price = upg.prices[curLevel];
    if (save.coins < price) return;

    save.coins -= price;
    save.upgrades[id] = curLevel + 1;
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
    codes[e.code] = true;
    if (state === 'play' && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if ((e.key === ' ' || e.key === 'Enter' || e.code === 'Space') && (state === 'menu' || state === 'over')) {
      e.preventDefault();
      startGame();
    } else if (e.key === 'Escape' && state === 'shop') {
      closeShop();
    }
  });
  window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
    codes[e.code] = false;
  });
  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
    for (const c in codes) codes[c] = false;
    targetPos = null;
  });

  function pointerToPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (state === 'play') targetPos = pointerToPos(e);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (state === 'play') targetPos = pointerToPos(e);
  });
  canvas.addEventListener('pointerleave', () => {
    targetPos = null;
  });
  canvas.addEventListener('pointercancel', () => {
    targetPos = null;
  });

  // ---------- Yordamchi funksiyalar ----------
  function burst(x, y, color, count = 12, speedMin = 60, speedMax = 180) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = rand(speedMin, speedMax);
      const life = rand(0.3, 0.6);
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, maxLife: life, size: rand(2.5, 4.5), color });
    }
  }

  function addPopup(x, y, text, color = '#ffd54f') {
    const clampedX = Math.max(46, Math.min(W - 46, x));
    popups.push({ x: clampedX, y, text, color, life: 0.95, maxLife: 0.95 });
  }

  function spawnRock() {
    const isHeavy = level >= 3 && Math.random() < 0.22;
    const r = isHeavy ? rand(24, 33) : rand(12, 26);
    rocks.push({
      kind: isHeavy ? 'heavy' : 'normal',
      x: rand(r, W - r),
      y: -r,
      r,
      vx: isHeavy ? rand(-55, 55) : 0,
      vy: (isHeavy ? rand(105, 160) : rand(135, 215)) + time * 3.6,
      rot: 0,
      vr: rand(-2, 2),
    });
  }

  function spawnMeteorWarning() {
    const r = rand(10, 14);
    warnings.push({
      x: rand(r + 12, W - r - 12),
      r,
      timer: 0.6,
      maxTimer: 0.6,
    });
  }

  function spawnStar() {
    const isBig = Math.random() < (level >= 2 ? 0.16 : 0.1);
    const r = isBig ? 17 : 11;
    stars.push({
      x: rand(r + 4, W - r - 4),
      y: -r,
      r,
      vy: isBig ? rand(100, 145) : rand(115, 165),
      t: 0,
      pulled: false,
      big: isBig,
      value: isBig ? 5 : 1,
    });
  }

  function spawnPowerup() {
    const type = POWERUP_KEYS[Math.floor(Math.random() * POWERUP_KEYS.length)];
    powerups.push({
      x: rand(20, W - 20),
      y: -16,
      r: 14,
      vy: 120,
      type,
      t: 0,
    });
  }

  function collectStar(s) {
    comboCount += 1;
    comboTimer = COMBO_WINDOW;
    const mult = getComboMult(comboCount);
    if (mult > maxComboMult) maxComboMult = mult;

    const coinMult = doubleTimer > 0 ? 2 : 1;
    const gainedCoins = s.value * coinMult;
    const gainedScore = s.value * 10 * mult;

    coins += gainedCoins;
    save.coins += gainedCoins;
    bonusScore += gainedScore;
    persistSave();

    burst(s.x, s.y, s.big ? '#ffea00' : '#ffd54f', s.big ? 20 : 12);

    if (s.big) {
      addPopup(s.x, s.y - 8, `+${gainedCoins}🪙 KATTA!`, '#ffea00');
    } else if (mult > 1) {
      addPopup(s.x, s.y - 8, `+${gainedCoins}🪙 · x${mult}`, mult === 3 ? '#ff80ab' : '#80d8ff');
    } else {
      addPopup(s.x, s.y - 8, `+${gainedCoins}🪙`, '#ffd54f');
    }
  }

  function collectPowerup(p) {
    const cfg = POWERUP_TYPES[p.type];
    if (p.type === 'double') doubleTimer = cfg.duration;
    else if (p.type === 'shield') shield += 1;
    else if (p.type === 'slow') slowTimer = cfg.duration;

    burst(p.x, p.y, cfg.glow, 16);
    addPopup(p.x, p.y - 10, cfg.name, cfg.glow);
  }

  // ---------- Yangilash ----------
  function update(dt) {
    time += dt;
    score = Math.floor(time * 10) + bonusScore;

    const nextLevel = 1 + Math.floor(time / 20);
    if (nextLevel > level) {
      level = nextLevel;
      levelBanner = { text: `${level}-DARAJA!`, timer: 2.2 };
      burst(W / 2, H * 0.28, '#4fc3f7', 22, 90, 230);
    }

    if (doubleTimer > 0) doubleTimer = Math.max(0, doubleTimer - dt);
    if (slowTimer > 0) slowTimer = Math.max(0, slowTimer - dt);
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (levelBanner.timer > 0) levelBanner.timer = Math.max(0, levelBanner.timer - dt);
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) {
        comboTimer = 0;
        comboCount = 0;
      }
    }

    // O'yinchi harakati
    let dx = 0;
    let dy = 0;
    if (codes.ArrowLeft || codes.KeyA || keys['arrowleft'] || keys['a']) dx -= 1;
    if (codes.ArrowRight || codes.KeyD || keys['arrowright'] || keys['d']) dx += 1;
    if (codes.ArrowUp || codes.KeyW || keys['arrowup'] || keys['w']) dy -= 1;
    if (codes.ArrowDown || codes.KeyS || keys['arrowdown'] || keys['s']) dy += 1;

    let moveX = 0;
    if (dx || dy) {
      targetPos = null;
      const len = Math.hypot(dx, dy);
      moveX = (dx / len) * player.speed;
      player.x += moveX * dt;
      player.y += (dy / len) * player.speed * dt;
    } else if (targetPos !== null) {
      const diffX = targetPos.x - player.x;
      const diffY = targetPos.y - player.y;
      const dist = Math.hypot(diffX, diffY);
      if (dist < 2) {
        targetPos = null;
      } else {
        const step = Math.min(dist, player.speed * 1.6 * dt);
        moveX = (diffX / dist) * (step / Math.max(dt, 0.001));
        player.x += (diffX / dist) * step;
        player.y += (diffY / dist) * step;
      }
    }
    player.x = Math.max(player.r, Math.min(W - player.r, player.x));
    player.y = Math.max(H * 0.35, Math.min(H - 28, player.y));
    const targetTilt = Math.max(-0.22, Math.min(0.22, (moveX / player.speed) * 0.22));
    player.tilt += (targetTilt - player.tilt) * Math.min(1, dt * 14);

    // Dvigatel izlari
    exhaustTimer -= dt;
    if (exhaustTimer <= 0) {
      exhaustTimer = 0.045;
      sparks.push({
        x: player.x + rand(-4, 4),
        y: player.y + 18,
        vx: rand(-15, 15),
        vy: rand(60, 100),
        life: 0.24,
        maxLife: 0.24,
        size: 2.5,
        color: player.skin.flame,
      });
    }

    const hazardScale = slowTimer > 0 ? 0.45 : 1;

    // Asteroid va meteoritlar paydo bo'lishi
    rockTimer -= dt * hazardScale;
    if (rockTimer <= 0) {
      rockTimer = Math.max(0.22, 0.9 - time * 0.011);
      spawnRock();
    }

    if (level >= 2) {
      meteorTimer -= dt * hazardScale;
      if (meteorTimer <= 0) {
        meteorTimer = Math.max(1.8, rand(3.2, 5.2) - level * 0.25);
        spawnMeteorWarning();
      }
    }

    for (let i = warnings.length - 1; i >= 0; i--) {
      const w = warnings[i];
      w.timer -= dt * hazardScale;
      if (w.timer <= 0) {
        rocks.push({
          kind: 'meteor',
          x: w.x,
          y: -w.r,
          r: w.r,
          vx: 0,
          vy: rand(315, 385) + level * 20,
          rot: 0,
          vr: 0,
        });
        warnings.splice(i, 1);
      }
    }

    // Yulduzlar va bonus kapsulalar paydo bo'lishi
    starTimer -= dt;
    if (starTimer <= 0) {
      starTimer = rand(0.75, 1.5);
      spawnStar();
    }

    powerupTimer -= dt;
    if (powerupTimer <= 0) {
      powerupTimer = rand(9, 14);
      spawnPowerup();
    }

    const magnetLv = save.upgrades.magnet;
    const magnetRadius = magnetLv > 0 ? 55 + magnetLv * 35 : 0;
    const pullSpeed = 220 + magnetLv * 60;

    for (const r of rocks) {
      r.x += r.vx * dt * hazardScale;
      r.y += r.vy * dt * hazardScale;
      r.rot += r.vr * dt * hazardScale;
      if (r.vx !== 0 && (r.x < r.r || r.x > W - r.r)) {
        r.vx *= -1;
        r.x = Math.max(r.r, Math.min(W - r.r, r.x));
      }
      if (r.kind === 'meteor' && Math.random() < 0.45) {
        sparks.push({
          x: r.x + rand(-4, 4),
          y: r.y - r.r,
          vx: rand(-20, 20),
          vy: rand(-80, -30),
          life: 0.22,
          maxLife: 0.22,
          size: 3,
          color: '#ff9100',
        });
      }
    }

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

    for (const p of powerups) {
      p.y += p.vy * dt;
      p.t += dt;
    }
    for (const sp of sparks) {
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt;
    }
    for (const pop of popups) {
      pop.y -= 36 * dt;
      pop.life -= dt;
    }

    const bgSpeedBoost = (1 + (level - 1) * 0.14) * (slowTimer > 0 ? 0.5 : 1);
    for (const b of bg) {
      b.y += b.v * bgSpeedBoost * dt;
      if (b.y > H) { b.y = 0; b.x = Math.random() * W; }
    }

    // To'qnashuvlar
    if (invuln > 0) invuln -= dt;
    for (let i = rocks.length - 1; i >= 0; i--) {
      if (invuln <= 0 && hit(player, rocks[i])) {
        const rock = rocks[i];
        rocks.splice(i, 1);
        shakeTimer = 0.22;
        if (shield > 0) {
          burst(rock.x, rock.y, '#00e5ff', 16);
          addPopup(player.x, player.y - 24, 'QALQON HIMOYALADI!', '#84ffff');
          shield -= 1;
          invuln = 1.2;
        } else {
          burst(rock.x, rock.y, '#ff7043', 18);
          lives -= 1;
          comboCount = 0;
          comboTimer = 0;
          invuln = 1.5;
          if (lives <= 0) { updateHud(); gameOver(); return; }
        }
      }
    }

    for (let i = stars.length - 1; i >= 0; i--) {
      if (hit(player, stars[i])) {
        collectStar(stars[i]);
        stars.splice(i, 1);
      }
    }

    for (let i = powerups.length - 1; i >= 0; i--) {
      if (hit(player, powerups[i])) {
        collectPowerup(powerups[i]);
        powerups.splice(i, 1);
      }
    }

    rocks = rocks.filter((r) => r.y - r.r < H + 20);
    stars = stars.filter((s) => s.y - s.r < H + 20);
    powerups = powerups.filter((p) => p.y - p.r < H + 20);
    sparks = sparks.filter((sp) => sp.life > 0);
    popups = popups.filter((pop) => pop.life > 0);
    updateHud();
  }

  function updateHud() {
    hud.score.textContent = score;
    hud.coins.textContent = coins;
    hud.level.textContent = level;
    hud.shield.textContent = Math.max(0, shield);
    hud.lives.textContent = Math.max(0, lives);
  }

  // ---------- Chizish ----------
  function draw() {
    ctx.save();
    if (shakeTimer > 0 && state === 'play') {
      const mag = (shakeTimer / 0.22) * 5;
      ctx.translate(rand(-mag, mag), rand(-mag, mag));
    }

    ctx.fillStyle = '#0b1230';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#ffffff';
    for (const b of bg) {
      ctx.globalAlpha = b.s / 2.2;
      ctx.fillRect(b.x, b.y, b.s, level >= 3 ? b.s * 1.8 : b.s);
    }
    ctx.globalAlpha = 1;

    if (slowTimer > 0 && state === 'play') {
      ctx.fillStyle = 'rgba(124, 77, 255, 0.12)';
      ctx.fillRect(0, 0, W, H);
    }

    if (state === 'menu' || (state === 'shop' && returnScreen === 'menu')) {
      ctx.restore();
      return;
    }

    for (const s of stars) {
      if (s.pulled) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 213, 79, 0.4)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(player.x, player.y);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
        ctx.restore();
      }
      drawStar(s);
    }

    for (const p of powerups) drawPowerup(p);
    for (const w of warnings) drawWarning(w);
    for (const r of rocks) drawRock(r);

    for (const sp of sparks) {
      ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.fillRect(sp.x - sp.size / 2, sp.y - sp.size / 2, sp.size, sp.size);
    }
    ctx.globalAlpha = 1;

    // Zarba olgandan keyin kema miltillaydi
    if (!(invuln > 0 && Math.floor(invuln * 10) % 2 === 0)) drawShip(player);

    for (const pop of popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = pop.color;
      ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
      ctx.shadowBlur = 4;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    if (state === 'play') drawCanvasStatus();
    ctx.restore();
  }

  function drawStatusBadge(x, y, w, h, color, ratio) {
    ctx.fillStyle = 'rgba(12, 18, 44, 0.8)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, 6);
    else ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.fillRect(x + 2, y + h - 4, (w - 4) * Math.max(0, Math.min(1, ratio)), 2.5);
  }

  function drawCanvasStatus() {
    // Faol bonuslar (chap yuqori burchak)
    let badgeY = 12;
    const activeEffects = [];
    if (doubleTimer > 0) activeEffects.push({ text: `2x Tanga ${doubleTimer.toFixed(1)}s`, color: '#ffd54f', ratio: doubleTimer / POWERUP_TYPES.double.duration });
    if (slowTimer > 0) activeEffects.push({ text: `⏳ Sekin ${slowTimer.toFixed(1)}s`, color: '#b388ff', ratio: slowTimer / POWERUP_TYPES.slow.duration });

    for (const eff of activeEffects) {
      ctx.save();
      drawStatusBadge(10, badgeY, 114, 22, eff.color, eff.ratio);
      ctx.fillStyle = eff.color;
      ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(eff.text, 16, badgeY + 14);
      ctx.restore();
      badgeY += 27;
    }

    // Kombo ko'rsatkichi (o'ng yuqori burchak)
    if (comboCount >= 2 && comboTimer > 0) {
      const mult = getComboMult(comboCount);
      const color = mult === 3 ? '#ff80ab' : mult === 2 ? '#4fc3f7' : '#ffd54f';
      ctx.save();
      drawStatusBadge(W - 116, 12, 106, 26, color, comboTimer / COMBO_WINDOW);
      ctx.fillStyle = color;
      ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🔥 x${mult} (${comboCount})`, W - 63, 29);
      ctx.restore();
    }

    // Daraja oshganida xabar
    if (levelBanner.timer > 0) {
      const alpha = Math.min(1, levelBanner.timer / 0.4, (2.2 - levelBanner.timer + 0.25) / 0.35);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = '#4fc3f7';
      ctx.shadowColor = '#00b0ff';
      ctx.shadowBlur = 16;
      ctx.font = 'bold 28px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(levelBanner.text, W / 2, H * 0.28);
      ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#e1f5fe';
      ctx.shadowBlur = 0;
      ctx.fillText(level === 2 ? 'Diqqat: Tez meteoritlar!' : 'Xavflar kuchaymoqda!', W / 2, H * 0.28 + 22);
      ctx.restore();
    }
  }

  function drawShip(p) {
    const skin = p.skin;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.tilt);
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

  function drawWarning(w) {
    const pulse = 0.55 + 0.45 * Math.sin(w.timer * 24);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = 'rgba(255, 87, 34, 0.35)';
    ctx.setLineDash([5, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w.x, 28);
    ctx.lineTo(w.x, H * 0.45);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = '#ff5722';
    ctx.beginPath();
    ctx.moveTo(w.x, 8);
    ctx.lineTo(w.x + 11, 26);
    ctx.lineTo(w.x - 11, 26);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', w.x, 24);
    ctx.restore();
  }

  function drawRock(r) {
    ctx.save();
    ctx.translate(r.x, r.y);
    if (r.kind === 'meteor') {
      ctx.shadowColor = '#ff6d00';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#ff5722';
      ctx.beginPath();
      ctx.moveTo(0, -r.r * 1.45);
      ctx.lineTo(r.r * 0.9, 0);
      ctx.arc(0, 0, r.r * 0.9, 0, Math.PI);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffd180';
      ctx.beginPath();
      ctx.arc(0, 1, r.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.rotate(r.rot);
    ctx.fillStyle = r.kind === 'heavy' ? '#4a3f5c' : '#6d5d55';
    ctx.strokeStyle = r.kind === 'heavy' ? '#b39ddb' : '#a1887f';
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
    ctx.rotate(s.t * (s.big ? 2.6 : 2));
    ctx.fillStyle = s.big ? '#ffea00' : '#ffd54f';
    ctx.shadowColor = s.big ? '#ff9100' : '#ffb300';
    ctx.shadowBlur = s.big ? 16 : 10;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 ? s.r * 0.45 : s.r;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    if (s.big) {
      ctx.rotate(-s.t * 2.6);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#3e2723';
      ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('5', 0, 1);
    }
    ctx.restore();
  }

  function drawPowerup(p) {
    const cfg = POWERUP_TYPES[p.type];
    const pulse = 1 + 0.08 * Math.sin(p.t * 6);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = cfg.glow;
    ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(13, 21, 52, 0.9)';
    ctx.strokeStyle = cfg.color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cfg.label, 0, 1);
    ctx.restore();
  }

  // ---------- Asosiy sikl ----------
  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
    lastTs = ts;
    if (state === 'play') update(dt);
    else for (const b of bg) { b.y += b.v * dt; if (b.y > H) { b.y = 0; b.x = Math.random() * W; } }
    draw();
    requestAnimationFrame(loop);
  }

  reset();
  updateStatsUi();
  updateHud();
  requestAnimationFrame(loop);
})();
