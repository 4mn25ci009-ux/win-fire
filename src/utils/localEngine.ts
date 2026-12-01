import {
  LEVEL_CONFIGS,
  type EnemyKind,
  type GameEvent,
  type PlayerInputMessage,
  type RoomSnapshot,
  type SkinId,
} from '../shared/gameTypes';
import {
  ENEMY_SPAWN_POINTS,
  PLAYER_SPAWN_POINTS,
  clamp,
  createInitialCrates,
  pointHitsHouseOrTree,
  resolveEntityCollisions,
} from '../shared/mapData';

const PLAYER_RADIUS = 20;
const PLAYER_SPEED = 250;
const RELOAD_MS = 1100;
const FIRE_COOLDOWN_MS = 145;
const TOTAL_WAVES = 3;

export class LocalSoloEngine {
  public snapshot: RoomSnapshot;
  private nextId = 1;
  private wavePauseUntil = 0;

  constructor(playerName: string, skin: SkinId, level: number) {
    const safeLevel = clamp(Math.floor(level), 1, 10);
    const cfg = LEVEL_CONFIGS[safeLevel - 1];
    const sp = PLAYER_SPAWN_POINTS[0];

    this.snapshot = {
      roomCode: 'SOLO',
      status: 'playing',
      level: safeLevel,
      wave: 1,
      totalWaves: TOTAL_WAVES,
      timeRemaining: cfg.matchDurationSec,
      teamScore: 0,
      teamKills: 0,
      players: [
        {
          id: 'local-player',
          name: playerName || 'Hero',
          skin,
          x: sp.x,
          y: sp.y,
          aimAngle: 0,
          hp: 100,
          maxHp: 100,
          ammo: 30,
          maxAmmo: 30,
          reloadingUntil: 0,
          jumpHeight: 0,
          jumpVel: 0,
          isAlive: true,
          kills: 0,
          score: 0,
          level: safeLevel,
          lastShotAt: 0,
          walkPhase: 0,
          isHost: true,
        },
      ],
      enemies: [],
      bullets: [],
      pickups: [],
      crates: createInitialCrates(),
      serverTime: Date.now(),
    };

    this.spawnWave(1);
  }

  private spawnWave(waveNumber: number): void {
    const cfg = LEVEL_CONFIGS[clamp(this.snapshot.level - 1, 0, 9)];
    const count = cfg.enemiesPerWaveBase + (waveNumber - 1) * 3;
    const now = Date.now();

    for (let i = 0; i < count; i++) {
      const sp = ENEMY_SPAWN_POINTS[(i + waveNumber * 3) % ENEMY_SPAWN_POINTS.length];
      const jitterX = (Math.random() - 0.5) * 65;
      const jitterY = (Math.random() - 0.5) * 65;

      let kind: EnemyKind = 'scout';
      if (waveNumber === 2 && i % 3 === 0) kind = 'rifleman';
      if (waveNumber >= 3) {
        if (i % 5 === 0) kind = 'heavy';
        else if (i % 2 === 0) kind = 'rifleman';
      }

      const baseHp = kind === 'heavy' ? 140 : kind === 'rifleman' ? 75 : 50;
      const baseSpeed = kind === 'heavy' ? 88 : kind === 'rifleman' ? 115 : 142;
      const radius = kind === 'heavy' ? 24 : 19;
      const resolved = resolveEntityCollisions(
        sp.x + jitterX,
        sp.y + jitterY,
        radius,
        this.snapshot.crates,
        false
      );

      this.snapshot.enemies.push({
        id: `e-${++this.nextId}`,
        kind,
        x: resolved.x,
        y: resolved.y,
        aimAngle: 0,
        hp: Math.round(baseHp * cfg.enemyHpScale),
        maxHp: Math.round(baseHp * cfg.enemyHpScale),
        speed: Math.round(baseSpeed * cfg.enemySpeedScale),
        radius,
        color: kind === 'heavy' ? '#EAB308' : kind === 'rifleman' ? '#9333EA' : '#EF4444',
        lastShotAt: now + 700 + Math.random() * 900,
        hitFlashUntil: 0,
      });
    }
  }

  public step(dt: number, input: PlayerInputMessage): GameEvent[] {
    const events: GameEvent[] = [];
    if (this.snapshot.status !== 'playing') return events;

    const now = Date.now();
    this.snapshot.serverTime = now;
    const cfg = LEVEL_CONFIGS[clamp(this.snapshot.level - 1, 0, 9)];
    this.snapshot.timeRemaining = Math.max(0, this.snapshot.timeRemaining - dt);

    const p = this.snapshot.players[0];

    if (p.isAlive) {
      if (p.reloadingUntil > 0 && now >= p.reloadingUntil) {
        p.reloadingUntil = 0;
        p.ammo = p.maxAmmo;
      }

      if (input.reload && p.reloadingUntil === 0 && p.ammo < p.maxAmmo) {
        p.reloadingUntil = now + RELOAD_MS;
        events.push({ kind: 'reload', x: p.x, y: p.y, actorId: p.id });
      }

      if (input.jump && p.jumpHeight <= 0.1) {
        p.jumpVel = 360;
        p.jumpHeight = 1;
        events.push({ kind: 'jump', x: p.x, y: p.y, actorId: p.id });
      }

      if (p.jumpHeight > 0 || p.jumpVel !== 0) {
        p.jumpHeight += p.jumpVel * dt;
        p.jumpVel -= 1450 * dt;
        if (p.jumpHeight <= 0) {
          p.jumpHeight = 0;
          p.jumpVel = 0;
        }
      }

      let dx = clamp(input.dx, -1, 1);
      let dy = clamp(input.dy, -1, 1);
      const mag = Math.hypot(dx, dy);
      if (mag > 1) {
        dx /= mag;
        dy /= mag;
      }
      if (mag > 0.08) {
        p.walkPhase += dt * 11;
      }

      const nextPos = resolveEntityCollisions(
        p.x + dx * PLAYER_SPEED * dt,
        p.y + dy * PLAYER_SPEED * dt,
        PLAYER_RADIUS,
        this.snapshot.crates,
        p.jumpHeight > 10
      );
      p.x = nextPos.x;
      p.y = nextPos.y;

      let aim = input.aimAngle;
      if (input.autoAim && this.snapshot.enemies.length > 0) {
        let bestDist = 560 * 560;
        for (const e of this.snapshot.enemies) {
          const dSq = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
          if (dSq < bestDist) {
            bestDist = dSq;
            aim = Math.atan2(e.y - p.y, e.x - p.x);
          }
        }
      }
      p.aimAngle = aim;

      if (input.shooting && p.reloadingUntil === 0) {
        if (p.ammo <= 0) {
          p.reloadingUntil = now + RELOAD_MS;
          events.push({ kind: 'reload', x: p.x, y: p.y, actorId: p.id });
        } else if (now - p.lastShotAt >= FIRE_COOLDOWN_MS) {
          p.lastShotAt = now;
          p.ammo -= 1;
          const speed = 780;
          const mx = p.x + Math.cos(p.aimAngle) * 26;
          const my = p.y + Math.sin(p.aimAngle) * 26;
          const angle = p.aimAngle + (Math.random() - 0.5) * 0.05;

          this.snapshot.bullets.push({
            id: `b-${++this.nextId}`,
            ownerId: p.id,
            fromPlayer: true,
            x: mx,
            y: my,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            damage: 25,
            color: '#FACC15',
            ttl: 1.2,
          });
          events.push({ kind: 'shoot', x: mx, y: my, actorId: p.id });

          if (p.ammo === 0) {
            p.reloadingUntil = now + RELOAD_MS;
            events.push({ kind: 'reload', x: p.x, y: p.y, actorId: p.id });
          }
        }
      }

      for (let i = this.snapshot.pickups.length - 1; i >= 0; i--) {
        const pk = this.snapshot.pickups[i];
        if ((pk.x - p.x) ** 2 + (pk.y - p.y) ** 2 <= (PLAYER_RADIUS + 18) ** 2) {
          if (pk.kind === 'medkit') p.hp = Math.min(p.maxHp, p.hp + pk.value);
          else if (pk.kind === 'ammo') {
            p.ammo = p.maxAmmo;
            p.reloadingUntil = 0;
          } else {
            p.score += pk.value;
            this.snapshot.teamScore += pk.value;
          }
          events.push({ kind: 'pickup', x: pk.x, y: pk.y, value: pk.value, actorId: p.id });
          this.snapshot.pickups.splice(i, 1);
        }
      }
    }

    for (const e of this.snapshot.enemies) {
      if (!p.isAlive) break;
      const dist = Math.hypot(p.x - e.x, p.y - e.y);
      const angle = Math.atan2(p.y - e.y, p.x - e.x);
      e.aimAngle = angle;

      const preferredRange = e.kind === 'scout' ? 175 : e.kind === 'rifleman' ? 275 : 225;
      if (dist > preferredRange) {
        const next = resolveEntityCollisions(
          e.x + Math.cos(angle) * e.speed * dt,
          e.y + Math.sin(angle) * e.speed * dt,
          e.radius,
          this.snapshot.crates,
          false
        );
        e.x = next.x;
        e.y = next.y;
      }

      const fireInterval =
        (e.kind === 'heavy' ? 1050 : e.kind === 'rifleman' ? 1250 : 1550) / cfg.enemyFireRateScale;
      if (dist < 470 && now - e.lastShotAt >= fireInterval) {
        e.lastShotAt = now;
        const bSpeed = (e.kind === 'rifleman' ? 430 : 370) * (1 + (this.snapshot.level - 1) * 0.045);
        const dmg = e.kind === 'heavy' ? 14 : e.kind === 'rifleman' ? 10 : 8;
        const mx = e.x + Math.cos(angle) * (e.radius + 6);
        const my = e.y + Math.sin(angle) * (e.radius + 6);

        this.snapshot.bullets.push({
          id: `b-${++this.nextId}`,
          ownerId: e.id,
          fromPlayer: false,
          x: mx,
          y: my,
          vx: Math.cos(angle) * bSpeed,
          vy: Math.sin(angle) * bSpeed,
          damage: dmg,
          color: '#FB7185',
          ttl: 1.8,
        });
        events.push({ kind: 'enemy_shoot', x: mx, y: my, actorId: e.id });
      }
    }

    for (let i = this.snapshot.bullets.length - 1; i >= 0; i--) {
      const b = this.snapshot.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.ttl -= dt;

      if (b.ttl <= 0 || pointHitsHouseOrTree(b.x, b.y)) {
        this.snapshot.bullets.splice(i, 1);
        continue;
      }

      let consumed = false;
      for (const c of this.snapshot.crates) {
        if (c.hp <= 0) continue;
        if (b.x >= c.x && b.x <= c.x + c.w && b.y >= c.y && b.y <= c.y + c.h) {
          c.hp -= b.damage;
          if (c.hp <= 0) {
            events.push({ kind: 'crate_break', x: c.x + c.w / 2, y: c.y + c.h / 2 });
            if (c.hasLoot) {
              this.snapshot.pickups.push({
                id: `pk-${++this.nextId}`,
                kind: Math.random() < 0.65 ? 'medkit' : 'coin',
                x: c.x + c.w / 2,
                y: c.y + c.h / 2,
                value: 30,
              });
            }
          }
          consumed = true;
          break;
        }
      }
      if (consumed) {
        this.snapshot.bullets.splice(i, 1);
        continue;
      }

      if (b.fromPlayer) {
        for (let j = this.snapshot.enemies.length - 1; j >= 0; j--) {
          const e = this.snapshot.enemies[j];
          if ((b.x - e.x) ** 2 + (b.y - e.y) ** 2 <= (e.radius + 5) ** 2) {
            e.hp -= b.damage;
            e.hitFlashUntil = now + 90;
            events.push({ kind: 'hit', x: e.x, y: e.y, value: b.damage, actorId: b.ownerId });

            if (e.hp <= 0) {
              const pts = Math.round(
                (e.kind === 'heavy' ? 250 : e.kind === 'rifleman' ? 140 : 100) * cfg.scoreMultiplier
              );
              p.kills += 1;
              p.score += pts;
              this.snapshot.teamKills += 1;
              this.snapshot.teamScore += pts;
              events.push({ kind: 'kill', x: e.x, y: e.y, value: pts, actorId: b.ownerId });

              if (Math.random() < 0.28) {
                this.snapshot.pickups.push({
                  id: `pk-${++this.nextId}`,
                  kind: Math.random() < 0.6 ? 'medkit' : 'ammo',
                  x: e.x,
                  y: e.y,
                  value: 25,
                });
              }
              this.snapshot.enemies.splice(j, 1);
            }
            consumed = true;
            break;
          }
        }
      } else if (p.isAlive && p.jumpHeight <= 22) {
        if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 <= (PLAYER_RADIUS + 4) ** 2) {
          p.hp = Math.max(0, p.hp - b.damage);
          events.push({ kind: 'hit', x: p.x, y: p.y, value: b.damage, actorId: p.id });
          if (p.hp <= 0) {
            p.isAlive = false;
          }
          consumed = true;
        }
      }

      if (consumed) {
        this.snapshot.bullets.splice(i, 1);
      }
    }

    if (!p.isAlive || this.snapshot.timeRemaining <= 0) {
      this.snapshot.status = 'defeat';
      events.push({ kind: 'defeat', x: 0, y: 0 });
      return events;
    }

    if (this.snapshot.enemies.length === 0) {
      if (this.snapshot.wave < TOTAL_WAVES) {
        if (this.wavePauseUntil === 0) {
          this.wavePauseUntil = now + 1500;
          events.push({ kind: 'wave_clear', x: 0, y: 0, value: this.snapshot.wave });
          p.hp = Math.min(p.maxHp, p.hp + 20);
        } else if (now >= this.wavePauseUntil) {
          this.snapshot.wave += 1;
          this.wavePauseUntil = 0;
          this.spawnWave(this.snapshot.wave);
        }
      } else {
        this.snapshot.status = 'victory';
        events.push({ kind: 'victory', x: 0, y: 0 });
      }
    }

    return events;
  }
}
