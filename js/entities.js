function drawSprite(ctx, frames, frameIndex, x, y, scale) {
  const frame = frames[Math.floor(frameIndex) % frames.length];
  const rows = frame.length;
  const cols = frame[0].length;
  const ps = PIXEL_SCALE * (scale || 1);
  const offX = -Math.floor(cols / 2) * ps;
  const offY = -Math.floor(rows / 2) * ps;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = frame[r][c];
      if (!idx) continue;
      ctx.fillStyle = PALETTE[idx];
      ctx.fillRect(x + offX + c * ps, y + offY + r * ps, ps, ps);
    }
  }
}

// ─── Player ──────────────────────────────────────────────────────────────────

class Player {
  constructor() {
    this.x = CANVAS_W / 2;
    this.y = CANVAS_H / 2;
    this.radius = 14;
    this.speed = 200;
    this.angle = 0;
    this.health = 100;
    this.maxHealth = 100;
    this.lives = 3;
    this.fireRate = 0.18;
    this.fireCooldown = 0;
    this.walkFrame = 0;
    this.walkTimer = 0;
    this.isMoving = false;
    this.shootFlash = 0;
    this.invincible = 0;
    this.score = 0;
    this.dead = false;
  }

  reset() {
    this.x = CANVAS_W / 2;
    this.y = CANVAS_H / 2;
    this.health = this.maxHealth;
    this.invincible = 2.0;
    this.dead = false;
  }

  fullReset() {
    this.health = 100;
    this.maxHealth = 100;
    this.lives = 3;
    this.score = 0;
    this.speed = 200;
    this.fireRate = 0.18;
    this.invincible = 0;
    this.dead = false;
    this.reset();
  }

  update(dt, keys, mouse, bullets) {
    // Movement
    let dx = 0, dy = 0;
    if (keys['ArrowLeft']  || keys['KeyA']) dx -= 1;
    if (keys['ArrowRight'] || keys['KeyD']) dx += 1;
    if (keys['ArrowUp']    || keys['KeyW']) dy -= 1;
    if (keys['ArrowDown']  || keys['KeyS']) dy += 1;

    const len = Math.sqrt(dx * dx + dy * dy);
    this.isMoving = len > 0;
    if (this.isMoving) {
      this.x += (dx / len) * this.speed * dt;
      this.y += (dy / len) * this.speed * dt;
    }

    this.x = Math.max(this.radius, Math.min(CANVAS_W - this.radius, this.x));
    this.y = Math.max(this.radius, Math.min(CANVAS_H - this.radius, this.y));

    // Walk animation
    if (this.isMoving) {
      this.walkTimer += dt;
      if (this.walkTimer >= 0.15) {
        this.walkFrame = this.walkFrame === 0 ? 1 : 0;
        this.walkTimer = 0;
      }
    } else {
      this.walkFrame = 0;
      this.walkTimer = 0;
    }

    // Aim
    this.angle = Math.atan2(mouse.y - this.y, mouse.x - this.x);

    // Fire
    this.fireCooldown -= dt;
    this.shootFlash = Math.max(0, this.shootFlash - dt);
    if (mouse.down && this.fireCooldown <= 0) {
      const GUN_LEN = 18;
      const bx = this.x + Math.cos(this.angle) * GUN_LEN;
      const by = this.y + Math.sin(this.angle) * GUN_LEN;
      bullets.push(new Bullet(bx, by, this.angle, true));
      this.fireCooldown = this.fireRate;
      this.shootFlash = 0.08;
    }

    // Invincibility
    this.invincible = Math.max(0, this.invincible - dt);
  }

  takeDamage(amount, onDead) {
    if (this.invincible > 0) return;
    this.health -= amount;
    this.invincible = 1.5;
    if (this.health <= 0) {
      this.lives--;
      if (this.lives <= 0) {
        this.dead = true;
        if (onDead) onDead();
      } else {
        this.reset();
      }
    }
  }

  draw(ctx) {
    if (this.invincible > 0 && Math.floor(this.invincible / 0.07) % 2 === 0) return;

    ctx.save();
    ctx.translate(this.x, this.y);

    // Body sprite (not rotated — top-down movement)
    drawSprite(ctx, PLAYER_FRAMES, this.walkFrame, 0, 0, 1);

    // Gun overlay — rotated to aim angle
    ctx.save();
    ctx.rotate(this.angle);
    const ps = PIXEL_SCALE;
    const rows = GUN_SPRITE.length;
    const cols = GUN_SPRITE[0].length;
    const offY = -Math.floor(rows / 2) * ps;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = GUN_SPRITE[r][c];
        if (!idx) continue;
        ctx.fillStyle = PALETTE[idx];
        ctx.fillRect(c * ps, offY + r * ps, ps, ps);
      }
    }
    // Muzzle flash
    if (this.shootFlash > 0) {
      const mx = cols * ps + 4;
      ctx.fillStyle = '#ffff88';
      ctx.fillRect(mx, offY + ps, 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(mx + 2, offY + 2 + ps, 2, 2);
    }
    ctx.restore();

    ctx.restore();
  }
}

// ─── Enemy ───────────────────────────────────────────────────────────────────

class Enemy {
  constructor(x, y, type, speedMod) {
    const s = ENEMY_STATS[type];
    this.x = x;
    this.y = y;
    this.type = type;
    this.speed = s.speed * (speedMod || 1);
    this.hp = s.hp;
    this.maxHp = s.hp;
    this.radius = s.radius;
    this.damage = s.damage;
    this.scoreValue = s.score;
    this.color = s.color;
    this.shootInterval = s.shootInterval;
    this.shootTimer = (s.shootInterval || 0) * Math.random();
    this.zigzagTimer = 0;
    this.zigzagOffset = 0;
    this.bobTimer = Math.random() * Math.PI * 2;
    this.walkFrame = 0;
    this.walkTimer = 0;
    this.phase = 1;
    this.chargeTimer = 0;
    this.charging = false;
    this.chargeVx = 0;
    this.chargeVy = 0;
    this.flashTimer = 0;
    this.dead = false;
    this.angle = 0;
  }

  update(dt, player, bullets) {
    this.bobTimer += dt * 3;
    this.flashTimer = Math.max(0, this.flashTimer - dt);

    // Walk animation
    this.walkTimer += dt;
    if (this.walkTimer >= 0.2) {
      this.walkFrame = this.walkFrame === 0 ? 1 : 0;
      this.walkTimer = 0;
    }

    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    this.angle = Math.atan2(dy, dx);

    if (this.type === 'walker') {
      this.x += (dx / dist) * this.speed * dt;
      this.y += (dy / dist) * this.speed * dt;

    } else if (this.type === 'chaser') {
      this.zigzagTimer += dt;
      if (this.zigzagTimer > 0.4) {
        this.zigzagOffset = (Math.random() - 0.5) * 80;
        this.zigzagTimer = 0;
      }
      const perpX = -dy / dist;
      const perpY =  dx / dist;
      this.x += ((dx / dist) * this.speed + perpX * this.zigzagOffset) * dt;
      this.y += ((dy / dist) * this.speed + perpY * this.zigzagOffset) * dt;

    } else if (this.type === 'tank') {
      this.x += (dx / dist) * this.speed * dt;
      this.y += (dy / dist) * this.speed * dt;
      if (this.shootInterval) {
        this.shootTimer -= dt;
        if (this.shootTimer <= 0) {
          bullets.push(new Bullet(this.x, this.y, this.angle, false, 250));
          this.shootTimer = this.shootInterval;
        }
      }

    } else if (this.type === 'boss') {
      // Phase thresholds
      const hpPct = this.hp / this.maxHp;
      const newPhase = hpPct > 0.66 ? 1 : hpPct > 0.33 ? 2 : 3;
      if (newPhase !== this.phase) {
        this.phase = newPhase;
        this.flashTimer = 0.5;
        return; // skip movement this frame during flash
      }

      const baseSpeed = ENEMY_STATS.boss.speed;
      this.speed = (baseSpeed + (3 - this.phase) * -10 + this.phase * 20);

      if (this.charging) {
        this.x += this.chargeVx * dt;
        this.y += this.chargeVy * dt;
        this.chargeTimer -= dt;
        if (this.chargeTimer <= 0) this.charging = false;
      } else {
        this.x += (dx / dist) * this.speed * dt;
        this.y += (dy / dist) * this.speed * dt;
      }

      if (this.shootInterval) {
        this.shootTimer -= dt;
        if (this.shootTimer <= 0) {
          const spreadCount = this.phase === 1 ? 5 : this.phase === 2 ? 8 : 12;
          const spreadAngle = Math.PI * 2 / spreadCount;
          for (let i = 0; i < spreadCount; i++) {
            const a = this.angle + spreadAngle * i;
            bullets.push(new Bullet(this.x, this.y, a, false, 200));
          }
          this.shootTimer = this.shootInterval / this.phase;

          // Trigger charge in phase 3
          if (this.phase === 3 && !this.charging && Math.random() < 0.4) {
            this.charging = true;
            this.chargeTimer = 0.4;
            const chargeSpeed = 350;
            this.chargeVx = (dx / dist) * chargeSpeed;
            this.chargeVy = (dy / dist) * chargeSpeed;
          }
        }
      }
    }

    // Keep in bounds (softer for boss)
    const pad = this.type === 'boss' ? 50 : 5;
    this.x = Math.max(-pad, Math.min(CANVAS_W + pad, this.x));
    this.y = Math.max(-pad, Math.min(CANVAS_H + pad, this.y));
  }

  takeDamage(amount) {
    this.hp -= amount;
    this.flashTimer = 0.08;
    if (this.hp <= 0) {
      this.dead = true;
    }
  }

  draw(ctx) {
    const bob = Math.sin(this.bobTimer) * 1.5;

    if (this.flashTimer > 0) {
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(this.x, this.y + bob, this.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(this.x, this.y + bob);

    if (this.type === 'walker') {
      drawSprite(ctx, WALKER_FRAMES, this.walkFrame, 0, 0, 1);
    } else if (this.type === 'chaser') {
      drawSprite(ctx, CHASER_FRAMES, this.walkFrame, 0, 0, 1);
    } else if (this.type === 'tank') {
      drawSprite(ctx, TANK_FRAMES, this.walkFrame, 0, 0, 1);
    } else if (this.type === 'boss') {
      drawSprite(ctx, BOSS_FRAMES, this.walkFrame, 0, 0, 2);
      // Boss phase indicator (glowing eyes)
      if (this.phase >= 2) {
        ctx.fillStyle = this.phase === 3 ? '#ff0000' : '#ff8800';
        ctx.fillRect(-12, -18, 6, 6);
        ctx.fillRect(6,  -18, 6, 6);
      }
    }

    // HP bar above enemy (not for boss — boss has its own bar)
    if (this.type !== 'boss' && this.hp < this.maxHp) {
      const bw = this.radius * 2;
      const bh = 3;
      const bx = -this.radius;
      const by = -this.radius - 7;
      ctx.fillStyle = '#333';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#e53935';
      ctx.fillRect(bx, by, bw * (this.hp / this.maxHp), bh);
    }

    ctx.restore();
  }
}

// ─── Bullet ──────────────────────────────────────────────────────────────────

class Bullet {
  constructor(x, y, angle, fromPlayer, speed) {
    this.x = x;
    this.y = y;
    speed = speed || (fromPlayer ? 520 : 240);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.fromPlayer = fromPlayer;
    this.radius = fromPlayer ? 4 : 5;
    this.life = 2.0;
    this.dead = false;
    this.color = fromPlayer ? PALETTE[14] : PALETTE[15];
    this.trailX = [x];
    this.trailY = [y];
  }

  update(dt) {
    this.trailX.unshift(this.x);
    this.trailY.unshift(this.y);
    if (this.trailX.length > 4) { this.trailX.pop(); this.trailY.pop(); }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;

    if (this.life <= 0 ||
        this.x < -20 || this.x > CANVAS_W + 20 ||
        this.y < -20 || this.y > CANVAS_H + 20) {
      this.dead = true;
    }
  }

  draw(ctx) {
    // Trail
    for (let i = this.trailX.length - 1; i >= 0; i--) {
      const alpha = (1 - i / this.trailX.length) * 0.4;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = this.color;
      const r = this.radius * (1 - i / this.trailX.length);
      ctx.beginPath();
      ctx.arc(this.trailX[i], this.trailY[i], Math.max(1, r), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Core
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();

    // Inner bright
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ─── Particle ─────────────────────────────────────────────────────────────────

class Particle {
  constructor(x, y, color, vx, vy, size) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.vx = vx;
    this.vy = vy;
    this.size = size || (2 + Math.random() * 4);
    this.life = 1.0;
    this.decay = 1.0 + Math.random() * 1.5;
    this.dead = false;
    this.gravity = 30;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vy += this.gravity * dt;
    this.life -= this.decay * dt;
    if (this.life <= 0) this.dead = true;
  }

  draw(ctx) {
    ctx.globalAlpha = Math.max(0, this.life);
    ctx.fillStyle = this.color;
    ctx.fillRect(
      Math.round(this.x - this.size / 2),
      Math.round(this.y - this.size / 2),
      Math.round(this.size),
      Math.round(this.size)
    );
    ctx.globalAlpha = 1;
  }
}

function spawnExplosion(particles, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 160;
    particles.push(new Particle(
      x, y, color,
      Math.cos(angle) * speed,
      Math.sin(angle) * speed,
      2 + Math.random() * 5
    ));
  }
  // A few white sparks
  for (let i = 0; i < 4; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 100 + Math.random() * 200;
    particles.push(new Particle(x, y, '#ffffff', Math.cos(angle) * speed, Math.sin(angle) * speed, 2));
  }
}
