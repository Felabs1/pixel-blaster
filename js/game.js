(function() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  // ─── State ──────────────────────────────────────────────────────────────────
  let state = 'MENU'; // MENU | PLAYING | LEVEL_COMPLETE | GAME_OVER | VICTORY

  let player;
  let enemies, bullets, particles;
  let currentLevel, currentWave;
  let spawnQueue, spawnTimer;
  let bossActive = false;

  // Overlays / timers
  let waveClearTimer = 0;
  let levelCompleteTimer = 0;
  let phaseAnnouncement = null; // { text, timer }
  let waveAnnouncement = null;  // { text, timer }
  let menuBlink = 0;
  let bgColor = LEVELS[0].background;

  // Screen shake
  let shake = { intensity: 0, duration: 0 };

  // ─── Input ──────────────────────────────────────────────────────────────────
  const keys = {};
  const mouse = { x: CANVAS_W / 2, y: CANVAS_H / 2, down: false };

  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === 'Enter' || e.code === 'Space') {
      handleEnter();
    }
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });

  canvas.addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) * (CANVAS_W / rect.width);
    mouse.y = (e.clientY - rect.top)  * (CANVAS_H / rect.height);
  });

  canvas.addEventListener('mousedown', e => {
    if (e.button === 0) {
      mouse.down = true;
      handleEnter();
    }
  });
  canvas.addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  // ─── Helpers ────────────────────────────────────────────────────────────────
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }

  function circleCollide(ax, ay, ar, bx, by, br) {
    const dx = ax - bx, dy = ay - by;
    return dx * dx + dy * dy < (ar + br) * (ar + br);
  }

  function triggerShake(intensity, duration) {
    shake.intensity = Math.max(shake.intensity, intensity);
    shake.duration = Math.max(shake.duration, duration);
  }

  function randomEdge() {
    const side = Math.floor(Math.random() * 4);
    switch (side) {
      case 0: return { x: Math.random() * CANVAS_W, y: -30 };
      case 1: return { x: Math.random() * CANVAS_W, y: CANVAS_H + 30 };
      case 2: return { x: -30,          y: Math.random() * CANVAS_H };
      default: return { x: CANVAS_W + 30, y: Math.random() * CANVAS_H };
    }
  }

  function pixelText(ctx, text, x, y, size, color, align) {
    ctx.fillStyle = color || '#ffffff';
    ctx.font = `bold ${size}px monospace`;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(text, x, y);
  }

  // ─── Game Init ──────────────────────────────────────────────────────────────
  function initGame() {
    player = new Player();
    enemies = [];
    bullets = [];
    particles = [];
    currentLevel = 0;
    currentWave = 0;
    bossActive = false;
    bgColor = LEVELS[0].background;
    startWave();
    state = 'PLAYING';
  }

  function startWave() {
    const lvl = LEVELS[currentLevel];
    const waveDef = lvl.waves[currentWave];
    spawnQueue = [];
    waveDef.enemies.forEach(e => {
      for (let i = 0; i < e.count; i++) spawnQueue.push(e.type);
    });
    if (!waveDef.isBossWave) shuffle(spawnQueue);
    spawnTimer = waveDef.isBossWave ? 0.5 : 1.5;

    const waveNum = currentWave + 1;
    waveAnnouncement = {
      text: waveDef.isBossWave ? '!! BOSS !!' : `WAVE ${waveNum}`,
      timer: 1.8
    };
  }

  function spawnEnemy(type) {
    const pos = randomEdge();
    const mod = LEVELS[currentLevel].enemySpeedMod;
    const e = new Enemy(pos.x, pos.y, type, mod);
    if (type === 'boss') bossActive = true;
    enemies.push(e);
  }

  function nextWave() {
    currentWave++;
    const lvl = LEVELS[currentLevel];
    if (currentWave >= lvl.waves.length) {
      // Level complete
      if (currentLevel >= LEVELS.length - 1) {
        state = 'VICTORY';
      } else {
        state = 'LEVEL_COMPLETE';
        levelCompleteTimer = 3.5;
      }
    } else {
      startWave();
    }
  }

  function nextLevel() {
    currentLevel++;
    currentWave = 0;
    bossActive = false;
    enemies = [];
    bullets = [];
    bgColor = LEVELS[currentLevel].background;
    player.speed = 200 + currentLevel * 5;
    startWave();
    state = 'PLAYING';
  }

  function handleEnter() {
    if (state === 'MENU') {
      initGame();
    } else if (state === 'GAME_OVER') {
      state = 'MENU';
    } else if (state === 'VICTORY') {
      state = 'MENU';
    } else if (state === 'LEVEL_COMPLETE') {
      nextLevel();
    }
  }

  // ─── Update ─────────────────────────────────────────────────────────────────
  function update(dt) {
    menuBlink += dt;

    if (state === 'MENU' || state === 'GAME_OVER' || state === 'VICTORY') return;

    if (state === 'LEVEL_COMPLETE') {
      levelCompleteTimer -= dt;
      if (levelCompleteTimer <= 0) nextLevel();
      return;
    }

    // PLAYING
    shake.duration -= dt;
    if (shake.duration <= 0) shake.intensity = 0;

    // Phase / wave announcements
    if (phaseAnnouncement) {
      phaseAnnouncement.timer -= dt;
      if (phaseAnnouncement.timer <= 0) phaseAnnouncement = null;
    }
    if (waveAnnouncement) {
      waveAnnouncement.timer -= dt;
      if (waveAnnouncement.timer <= 0) waveAnnouncement = null;
    }

    // Wave clear delay
    if (waveClearTimer > 0) {
      waveClearTimer -= dt;
      if (waveClearTimer <= 0) nextWave();
      return;
    }

    // Spawn
    if (spawnQueue.length > 0) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnEnemy(spawnQueue.shift());
        const waveDef = LEVELS[currentLevel].waves[currentWave];
        spawnTimer = waveDef.spawnDelay;
      }
    }

    // Wave completion check
    if (spawnQueue.length === 0 && enemies.length === 0 && waveClearTimer === 0) {
      waveClearTimer = 1.8;
      bossActive = false;
    }

    // Update entities
    player.update(dt, keys, mouse, bullets);

    for (const e of enemies) {
      const prevPhase = e.phase;
      e.update(dt, player, bullets);
      // Detect boss phase change
      if (e.type === 'boss' && e.phase !== prevPhase) {
        triggerShake(15, 0.5);
        spawnExplosion(particles, e.x, e.y, PALETTE[12], 20);
        phaseAnnouncement = { text: `PHASE ${e.phase}`, timer: 2.5 };
      }
    }

    for (const b of bullets) b.update(dt);
    for (const p of particles) p.update(dt);

    // Collisions: player bullets → enemies
    for (const b of bullets) {
      if (!b.fromPlayer || b.dead) continue;
      for (const e of enemies) {
        if (e.dead) continue;
        if (circleCollide(b.x, b.y, b.radius, e.x, e.y, e.radius)) {
          b.dead = true;
          e.takeDamage(10);
          if (e.dead) {
            player.score += e.scoreValue;
            spawnExplosion(particles, e.x, e.y, PALETTE[e.color], e.type === 'boss' ? 40 : 12);
            if (e.type === 'boss') triggerShake(20, 0.8);
          }
          break;
        }
      }
    }

    // Collisions: enemy bullets / bodies → player
    for (const b of bullets) {
      if (b.fromPlayer || b.dead) continue;
      if (circleCollide(b.x, b.y, b.radius, player.x, player.y, player.radius)) {
        b.dead = true;
        player.takeDamage(12, () => { state = 'GAME_OVER'; });
        triggerShake(8, 0.25);
        spawnExplosion(particles, player.x, player.y, '#ff4444', 8);
      }
    }

    for (const e of enemies) {
      if (e.dead) continue;
      if (circleCollide(e.x, e.y, e.radius, player.x, player.y, player.radius)) {
        player.takeDamage(e.damage, () => { state = 'GAME_OVER'; });
        triggerShake(10, 0.3);
      }
    }

    // Clean up dead entities
    enemies   = enemies.filter(e => !e.dead);
    bullets   = bullets.filter(b => !b.dead);
    particles = particles.filter(p => !p.dead);
  }

  // ─── Render ─────────────────────────────────────────────────────────────────
  function render() {
    // Background
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    if (state === 'MENU') {
      renderMenu();
      return;
    }
    if (state === 'GAME_OVER') {
      renderGameOver();
      return;
    }
    if (state === 'VICTORY') {
      renderVictory();
      return;
    }

    // Apply shake
    ctx.save();
    if (shake.duration > 0) {
      ctx.translate(
        (Math.random() - 0.5) * shake.intensity * 2,
        (Math.random() - 0.5) * shake.intensity * 2
      );
    }

    // Arena border
    ctx.strokeStyle = '#1a1a3e';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, CANVAS_W - 4, CANVAS_H - 4);

    // Grid lines (subtle)
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (let x = 40; x < CANVAS_W; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CANVAS_H); ctx.stroke();
    }
    for (let y = 40; y < CANVAS_H; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CANVAS_W, y); ctx.stroke();
    }

    // Entities
    enemies.sort((a, b) => a.y - b.y);
    for (const e of enemies) e.draw(ctx);
    player.draw(ctx);
    for (const b of bullets) b.draw(ctx);
    for (const p of particles) p.draw(ctx);

    // Scanlines
    ctx.fillStyle = 'rgba(0,0,0,0.1)';
    for (let y = 0; y < CANVAS_H; y += 2) {
      ctx.fillRect(0, y, CANVAS_W, 1);
    }

    // Wave clear overlay
    if (waveClearTimer > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      pixelText(ctx, 'WAVE CLEAR', CANVAS_W / 2, CANVAS_H / 2 - 20, 40, '#00e676', 'center');
    }

    // Phase / wave announcement
    if (phaseAnnouncement) {
      const alpha = Math.min(1, phaseAnnouncement.timer / 0.5);
      ctx.globalAlpha = alpha;
      pixelText(ctx, phaseAnnouncement.text, CANVAS_W / 2, CANVAS_H / 2 - 60, 52, '#ff4444', 'center');
      ctx.globalAlpha = 1;
    }
    if (waveAnnouncement && waveClearTimer === 0) {
      const alpha = Math.min(1, waveAnnouncement.timer / 0.5);
      ctx.globalAlpha = alpha;
      const col = waveAnnouncement.text.includes('BOSS') ? '#ff4444' : '#ffd600';
      pixelText(ctx, waveAnnouncement.text, CANVAS_W / 2, 60, 36, col, 'center');
      ctx.globalAlpha = 1;
    }

    ctx.restore(); // end shake

    // HUD — drawn after restore so it never shakes
    renderHUD();

    if (state === 'LEVEL_COMPLETE') {
      renderLevelComplete();
    }
  }

  function renderHUD() {
    const pad = 12;

    // Score
    ctx.fillStyle = '#ffd600';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(String(player.score).padStart(6, '0'), pad, pad);

    // Level / wave
    ctx.fillStyle = '#90a4ae';
    ctx.font = '14px monospace';
    ctx.fillText(`${LEVELS[currentLevel].name}  WAVE ${currentWave + 1}/${LEVELS[currentLevel].waves.length}`, pad, pad + 24);

    // Health bar
    const hbW = 160, hbH = 14;
    const hbX = pad, hbY = CANVAS_H - pad - hbH;
    const hpPct = player.health / player.maxHealth;
    const hpColor = hpPct > 0.6 ? '#00e676' : hpPct > 0.3 ? '#ffd600' : '#ff1744';

    ctx.fillStyle = '#111';
    ctx.fillRect(hbX - 1, hbY - 1, hbW + 2, hbH + 2);
    ctx.fillStyle = '#333';
    ctx.fillRect(hbX, hbY, hbW, hbH);
    ctx.fillStyle = hpColor;
    ctx.fillRect(hbX, hbY, Math.max(0, hbW * hpPct), hbH);
    ctx.strokeStyle = '#555';
    ctx.lineWidth = 1;
    ctx.strokeRect(hbX, hbY, hbW, hbH);

    ctx.fillStyle = '#aaa';
    ctx.font = '11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('HP', hbX + hbW + 6, hbY + 2);

    // Lives (pixel hearts)
    for (let i = 0; i < player.lives; i++) {
      drawPixelHeart(ctx, CANVAS_W - pad - (player.lives - i) * 22, CANVAS_H - pad - 14);
    }

    // Boss HP bar
    const boss = enemies.find(e => e.type === 'boss');
    if (boss) {
      const bbW = 400, bbH = 18;
      const bbX = (CANVAS_W - bbW) / 2;
      const bbY = CANVAS_H - pad - bbH;
      ctx.fillStyle = '#111';
      ctx.fillRect(bbX - 2, bbY - 2, bbW + 4, bbH + 4);
      ctx.fillStyle = '#333';
      ctx.fillRect(bbX, bbY, bbW, bbH);
      const bPct = boss.hp / boss.maxHp;
      const bColor = boss.phase === 3 ? '#ff1744' : boss.phase === 2 ? '#ff6f00' : '#d50000';
      ctx.fillStyle = bColor;
      ctx.fillRect(bbX, bbY, Math.max(0, bbW * bPct), bbH);
      ctx.strokeStyle = '#666';
      ctx.lineWidth = 1;
      ctx.strokeRect(bbX, bbY, bbW, bbH);

      // Phase markers
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bbX + bbW * 0.33, bbY); ctx.lineTo(bbX + bbW * 0.33, bbY + bbH); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bbX + bbW * 0.66, bbY); ctx.lineTo(bbX + bbW * 0.66, bbY + bbH); ctx.stroke();

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`BOSS  P${boss.phase}`, CANVAS_W / 2, bbY - 6);
    }
  }

  function drawPixelHeart(ctx, x, y) {
    for (let r = 0; r < HEART_SPRITE.length; r++) {
      for (let c = 0; c < HEART_SPRITE[r].length; c++) {
        const idx = HEART_SPRITE[r][c];
        if (!idx) continue;
        ctx.fillStyle = PALETTE[idx];
        ctx.fillRect(x + c * 3, y + r * 3, 3, 3);
      }
    }
  }

  function renderMenu() {
    // Title
    ctx.fillStyle = '#e53935';
    ctx.font = 'bold 64px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PIXEL', CANVAS_W / 2, CANVAS_H / 2 - 80);
    ctx.fillStyle = '#4fc3f7';
    ctx.fillText('BLASTER', CANVAS_W / 2, CANVAS_H / 2 - 16);

    // Subtitle
    ctx.fillStyle = '#546e7a';
    ctx.font = '16px monospace';
    ctx.fillText('TOP-DOWN SHOOTER', CANVAS_W / 2, CANVAS_H / 2 + 30);

    // Blink
    if (Math.floor(menuBlink * 2) % 2 === 0) {
      ctx.fillStyle = '#ffd600';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('CLICK OR PRESS ENTER TO PLAY', CANVAS_W / 2, CANVAS_H / 2 + 80);
    }

    // Controls
    ctx.fillStyle = '#37474f';
    ctx.font = '13px monospace';
    ctx.fillText('MOVE: ARROW KEYS / WASD    AIM & SHOOT: MOUSE', CANVAS_W / 2, CANVAS_H / 2 + 130);

    // Palette preview (decorative)
    const colors = [PALETTE[6], PALETTE[8], PALETTE[10], PALETTE[12], PALETTE[14], PALETTE[1]];
    colors.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(CANVAS_W / 2 - 90 + i * 32, CANVAS_H - 50, 20, 20);
    });

    // Scanlines
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    for (let y = 0; y < CANVAS_H; y += 2) ctx.fillRect(0, y, CANVAS_W, 1);
  }

  function renderGameOver() {
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.fillStyle = '#ff1744';
    ctx.font = 'bold 72px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GAME OVER', CANVAS_W / 2, CANVAS_H / 2 - 60);

    ctx.fillStyle = '#ffd600';
    ctx.font = '28px monospace';
    ctx.fillText(`SCORE: ${String(player.score).padStart(6, '0')}`, CANVAS_W / 2, CANVAS_H / 2 + 10);

    if (Math.floor(menuBlink * 2) % 2 === 0) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('CLICK OR PRESS ENTER TO CONTINUE', CANVAS_W / 2, CANVAS_H / 2 + 70);
    }
  }

  function renderVictory() {
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.fillStyle = '#ffd600';
    ctx.font = 'bold 60px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VICTORY!', CANVAS_W / 2, CANVAS_H / 2 - 70);

    ctx.fillStyle = '#00e676';
    ctx.font = '24px monospace';
    ctx.fillText('ALL SECTORS CLEARED', CANVAS_W / 2, CANVAS_H / 2 - 20);

    ctx.fillStyle = '#ffd600';
    ctx.font = '28px monospace';
    ctx.fillText(`FINAL SCORE: ${String(player.score).padStart(6, '0')}`, CANVAS_W / 2, CANVAS_H / 2 + 30);

    if (Math.floor(menuBlink * 2) % 2 === 0) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('CLICK OR PRESS ENTER TO CONTINUE', CANVAS_W / 2, CANVAS_H / 2 + 90);
    }
  }

  function renderLevelComplete() {
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.fillStyle = '#00e676';
    ctx.font = 'bold 48px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${LEVELS[currentLevel - 1] ? LEVELS[currentLevel - 1].name : ''} CLEAR!`, CANVAS_W / 2, CANVAS_H / 2 - 50);

    ctx.fillStyle = '#ffd600';
    ctx.font = '24px monospace';
    ctx.fillText(`SCORE: ${String(player.score).padStart(6, '0')}`, CANVAS_W / 2, CANVAS_H / 2 + 10);

    if (Math.floor(menuBlink * 2) % 2 === 0) {
      ctx.fillStyle = '#4fc3f7';
      ctx.font = 'bold 18px monospace';
      ctx.fillText('CLICK OR PRESS ENTER — NEXT SECTOR', CANVAS_W / 2, CANVAS_H / 2 + 60);
    }
  }

  // ─── Loop ────────────────────────────────────────────────────────────────────
  let lastTime = 0;
  function loop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Init player ref for screens before game starts
  player = new Player();
  requestAnimationFrame(loop);
})();
