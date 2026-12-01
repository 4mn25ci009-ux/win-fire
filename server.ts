import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  LEVEL_CONFIGS,
  type BulletState,
  type ClientToServerMessage,
  type CrateState,
  type EnemyKind,
  type EnemyState,
  type GameEvent,
  type MatchStatus,
  type PickupState,
  type PlayerInputMessage,
  type PlayerState,
  type RoomSnapshot,
  type ServerToClientMessage,
  type SkinId,
} from './src/shared/gameTypes.ts';
import {
  ENEMY_SPAWN_POINTS,
  PLAYER_SPAWN_POINTS,
  clamp,
  createInitialCrates,
  pointHitsHouseOrTree,
  resolveEntityCollisions,
} from './src/shared/mapData.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const TICK_MS = 33; // ~30Hz server simulation
const PLAYER_RADIUS = 20;
const PLAYER_SPEED = 245;
const RELOAD_MS = 1100;
const FIRE_COOLDOWN_MS = 150;
const TOTAL_WAVES = 3;

interface RoomPlayer extends PlayerState {
  ws: WebSocket;
  input: PlayerInputMessage;
}

interface RoomState {
  code: string;
  status: MatchStatus;
  level: number;
  wave: number;
  timeRemaining: number;
  teamScore: number;
  teamKills: number;
  players: Map<string, RoomPlayer>;
  enemies: EnemyState[];
  bullets: BulletState[];
  pickups: PickupState[];
  crates: CrateState[];
  events: GameEvent[];
  nextEntityId: number;
  lastTickAt: number;
  wavePauseUntil: number;
  interval: NodeJS.Timeout | null;
}

const rooms = new Map<string, RoomState>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function send(ws: WebSocket, msg: ServerToClientMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function makeSnapshot(room: RoomState): RoomSnapshot {
  const players: PlayerState[] = Array.from(room.players.values()).map((p) => ({
    id: p.id,
    name: p.name,
    skin: p.skin,
    x: Math.round(p.x * 10) / 10,
    y: Math.round(p.y * 10) / 10,
    aimAngle: Number(p.aimAngle.toFixed(3)),
    hp: Math.round(p.hp),
    maxHp: p.maxHp,
    ammo: p.ammo,
    maxAmmo: p.maxAmmo,
    reloadingUntil: p.reloadingUntil,
    jumpHeight: Math.round(p.jumpHeight * 10) / 10,
    jumpVel: p.jumpVel,
    isAlive: p.isAlive,
    kills: p.kills,
    score: p.score,
    level: p.level,
    lastShotAt: p.lastShotAt,
    walkPhase: Number(p.walkPhase.toFixed(2)),
    isHost: p.isHost,
  }));

  return {
    roomCode: room.code,
    status: room.status,
    level: room.level,
    wave: room.wave,
    totalWaves: TOTAL_WAVES,
    timeRemaining: Math.max(0, Math.ceil(room.timeRemaining)),
    teamScore: room.teamScore,
    teamKills: room.teamKills,
    players,
    enemies: room.enemies,
    bullets: room.bullets,
    pickups: room.pickups,
    crates: room.crates,
    serverTime: Date.now(),
  };
}

function broadcastRoom(room: RoomState): void {
  const snapshot = makeSnapshot(room);
  const events = room.events.splice(0, room.events.length);
  const msg: ServerToClientMessage = {
    type: 'state',
    snapshot,
    events,
  };
  const encoded = JSON.stringify(msg);
  for (const player of room.players.values()) {
    if (player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(encoded);
    }
  }
}

function spawnWave(room: RoomState, waveNumber: number): void {
  const cfg = LEVEL_CONFIGS[clamp(room.level - 1, 0, 9)];
  const playerFactor = Math.max(1, 1 + (room.players.size - 1) * 0.45);
  const count = Math.round((cfg.enemiesPerWaveBase + (waveNumber - 1) * 3) * playerFactor);

  for (let i = 0; i < count; i++) {
    const sp = ENEMY_SPAWN_POINTS[(i + waveNumber * 3) % ENEMY_SPAWN_POINTS.length];
    const jitterX = (Math.random() - 0.5) * 70;
    const jitterY = (Math.random() - 0.5) * 70;

    let kind: EnemyKind = 'scout';
    if (waveNumber === 2 && i % 3 === 0) kind = 'rifleman';
    if (waveNumber >= 3) {
      if (i % 5 === 0) kind = 'heavy';
      else if (i % 2 === 0) kind = 'rifleman';
    }

    const baseHp = kind === 'heavy' ? 140 : kind === 'rifleman' ? 75 : 50;
    const baseSpeed = kind === 'heavy' ? 88 : kind === 'rifleman' ? 115 : 142;
    const maxHp = Math.round(baseHp * cfg.enemyHpScale);
    const speed = Math.round(baseSpeed * cfg.enemySpeedScale);
    const radius = kind === 'heavy' ? 24 : 19;
    const color = kind === 'heavy' ? '#EAB308' : kind === 'rifleman' ? '#9333EA' : '#EF4444';

    const resolved = resolveEntityCollisions(sp.x + jitterX, sp.y + jitterY, radius, room.crates, false);

    room.enemies.push({
      id: `e-${++room.nextEntityId}`,
      kind,
      x: resolved.x,
      y: resolved.y,
      aimAngle: 0,
      hp: maxHp,
      maxHp,
      speed,
      radius,
      color,
      lastShotAt: Date.now() + 800 + Math.random() * 1000,
      hitFlashUntil: 0,
    });
  }
}

function startRoomMatch(room: RoomState): void {
  const cfg = LEVEL_CONFIGS[clamp(room.level - 1, 0, 9)];
  room.status = 'playing';
  room.wave = 1;
  room.timeRemaining = cfg.matchDurationSec;
  room.teamScore = 0;
  room.teamKills = 0;
  room.enemies = [];
  room.bullets = [];
  room.pickups = [];
  room.crates = createInitialCrates();
  room.events = [];
  room.wavePauseUntil = 0;

  let idx = 0;
  for (const player of room.players.values()) {
    const sp = PLAYER_SPAWN_POINTS[idx % PLAYER_SPAWN_POINTS.length];
    player.x = sp.x;
    player.y = sp.y;
    player.hp = 100;
    player.maxHp = 100;
    player.ammo = 30;
    player.maxAmmo = 30;
    player.reloadingUntil = 0;
    player.jumpHeight = 0;
    player.jumpVel = 0;
    player.isAlive = true;
    player.kills = 0;
    player.score = 0;
    idx++;
  }

  spawnWave(room, 1);
  broadcastRoom(room);
}

function tickRoom(room: RoomState): void {
  const now = Date.now();
  const dt = Math.min(0.08, (now - room.lastTickAt) / 1000);
  room.lastTickAt = now;

  if (room.players.size === 0) {
    if (room.interval) clearInterval(room.interval);
    rooms.delete(room.code);
    return;
  }

  if (room.status !== 'playing') {
    return;
  }

  const cfg = LEVEL_CONFIGS[clamp(room.level - 1, 0, 9)];
  room.timeRemaining = Math.max(0, room.timeRemaining - dt);

  // Update players
  for (const p of room.players.values()) {
    if (!p.isAlive) continue;

    // Reload completion
    if (p.reloadingUntil > 0 && now >= p.reloadingUntil) {
      p.reloadingUntil = 0;
      p.ammo = p.maxAmmo;
    }

    // Manual reload request
    if (p.input.reload && p.reloadingUntil === 0 && p.ammo < p.maxAmmo) {
      p.reloadingUntil = now + RELOAD_MS;
      p.input.reload = false;
      room.events.push({ kind: 'reload', x: p.x, y: p.y, actorId: p.id });
    } else {
      p.input.reload = false;
    }

    // Jump physics
    if (p.input.jump && p.jumpHeight <= 0.1) {
      p.jumpVel = 360;
      p.jumpHeight = 1;
      p.input.jump = false;
      room.events.push({ kind: 'jump', x: p.x, y: p.y, actorId: p.id });
    } else {
      p.input.jump = false;
    }

    if (p.jumpHeight > 0 || p.jumpVel !== 0) {
      p.jumpHeight += p.jumpVel * dt;
      p.jumpVel -= 1450 * dt;
      if (p.jumpHeight <= 0) {
        p.jumpHeight = 0;
        p.jumpVel = 0;
      }
    }

    // Movement
    let dx = clamp(p.input.dx || 0, -1, 1);
    let dy = clamp(p.input.dy || 0, -1, 1);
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
      room.crates,
      p.jumpHeight > 10
    );
    p.x = nextPos.x;
    p.y = nextPos.y;

    // Aiming (with optional autoAim assist when mobile tap-shooting)
    let aim = p.input.aimAngle;
    if (p.input.autoAim && room.enemies.length > 0) {
      let bestDist = 560 * 560;
      let bestAngle = aim;
      for (const e of room.enemies) {
        const dSq = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
        if (dSq < bestDist) {
          bestDist = dSq;
          bestAngle = Math.atan2(e.y - p.y, e.x - p.x);
        }
      }
      aim = bestAngle;
    }
    p.aimAngle = aim;

    // Shooting
    if (p.input.shooting && p.reloadingUntil === 0) {
      if (p.ammo <= 0) {
        p.reloadingUntil = now + RELOAD_MS;
        room.events.push({ kind: 'reload', x: p.x, y: p.y, actorId: p.id });
      } else if (now - p.lastShotAt >= FIRE_COOLDOWN_MS) {
        p.lastShotAt = now;
        p.ammo -= 1;
        const speed = 780;
        const muzzleX = p.x + Math.cos(p.aimAngle) * 26;
        const muzzleY = p.y + Math.sin(p.aimAngle) * 26;
        const spread = (Math.random() - 0.5) * 0.05;
        const angle = p.aimAngle + spread;

        room.bullets.push({
          id: `b-${++room.nextEntityId}`,
          ownerId: p.id,
          fromPlayer: true,
          x: muzzleX,
          y: muzzleY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          damage: 25,
          color: '#FACC15',
          ttl: 1.2,
        });
        room.events.push({ kind: 'shoot', x: muzzleX, y: muzzleY, actorId: p.id });

        if (p.ammo === 0) {
          p.reloadingUntil = now + RELOAD_MS;
          room.events.push({ kind: 'reload', x: p.x, y: p.y, actorId: p.id });
        }
      }
    }

    // Pickups collection
    for (let i = room.pickups.length - 1; i >= 0; i--) {
      const pk = room.pickups[i];
      if ((pk.x - p.x) ** 2 + (pk.y - p.y) ** 2 <= (PLAYER_RADIUS + 18) ** 2) {
        if (pk.kind === 'medkit') {
          p.hp = Math.min(p.maxHp, p.hp + pk.value);
        } else if (pk.kind === 'ammo') {
          p.ammo = p.maxAmmo;
          p.reloadingUntil = 0;
        } else {
          p.score += pk.value;
          room.teamScore += pk.value;
        }
        room.events.push({ kind: 'pickup', x: pk.x, y: pk.y, value: pk.value, actorId: p.id });
        room.pickups.splice(i, 1);
      }
    }
  }

  // Update enemies
  const alivePlayers = Array.from(room.players.values()).filter((p) => p.isAlive);
  for (const e of room.enemies) {
    if (alivePlayers.length === 0) break;

    let target = alivePlayers[0];
    let bestD = Infinity;
    for (const p of alivePlayers) {
      const d = (p.x - e.x) ** 2 + (p.y - e.y) ** 2;
      if (d < bestD) {
        bestD = d;
        target = p;
      }
    }

    const dist = Math.sqrt(bestD);
    const angle = Math.atan2(target.y - e.y, target.x - e.x);
    e.aimAngle = angle;

    const preferredRange = e.kind === 'scout' ? 175 : e.kind === 'rifleman' ? 275 : 225;
    if (dist > preferredRange) {
      const next = resolveEntityCollisions(
        e.x + Math.cos(angle) * e.speed * dt,
        e.y + Math.sin(angle) * e.speed * dt,
        e.radius,
        room.crates,
        false
      );
      e.x = next.x;
      e.y = next.y;
    }

    const fireInterval =
      (e.kind === 'heavy' ? 1050 : e.kind === 'rifleman' ? 1250 : 1550) / cfg.enemyFireRateScale;
    if (dist < 470 && now - e.lastShotAt >= fireInterval) {
      e.lastShotAt = now;
      const bSpeed = (e.kind === 'rifleman' ? 430 : 370) * (1 + (room.level - 1) * 0.045);
      const dmg = e.kind === 'heavy' ? 14 : e.kind === 'rifleman' ? 10 : 8;
      const mx = e.x + Math.cos(angle) * (e.radius + 6);
      const my = e.y + Math.sin(angle) * (e.radius + 6);

      room.bullets.push({
        id: `b-${++room.nextEntityId}`,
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
      room.events.push({ kind: 'enemy_shoot', x: mx, y: my, actorId: e.id });
    }
  }

  // Update bullets
  for (let i = room.bullets.length - 1; i >= 0; i--) {
    const b = room.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.ttl -= dt;

    if (b.ttl <= 0 || pointHitsHouseOrTree(b.x, b.y)) {
      room.bullets.splice(i, 1);
      continue;
    }

    let consumed = false;

    // Hit crates
    for (const c of room.crates) {
      if (c.hp <= 0) continue;
      if (b.x >= c.x && b.x <= c.x + c.w && b.y >= c.y && b.y <= c.y + c.h) {
        c.hp -= b.damage;
        if (c.hp <= 0) {
          room.events.push({ kind: 'crate_break', x: c.x + c.w / 2, y: c.y + c.h / 2 });
          if (c.hasLoot) {
            room.pickups.push({
              id: `pk-${++room.nextEntityId}`,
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
      room.bullets.splice(i, 1);
      continue;
    }

    if (b.fromPlayer) {
      for (let j = room.enemies.length - 1; j >= 0; j--) {
        const e = room.enemies[j];
        if ((b.x - e.x) ** 2 + (b.y - e.y) ** 2 <= (e.radius + 5) ** 2) {
          e.hp -= b.damage;
          e.hitFlashUntil = now + 90;
          room.events.push({ kind: 'hit', x: e.x, y: e.y, value: b.damage, actorId: b.ownerId });

          if (e.hp <= 0) {
            const shooter = room.players.get(b.ownerId);
            const pts = Math.round((e.kind === 'heavy' ? 250 : e.kind === 'rifleman' ? 140 : 100) * cfg.scoreMultiplier);
            if (shooter) {
              shooter.kills += 1;
              shooter.score += pts;
            }
            room.teamKills += 1;
            room.teamScore += pts;
            room.events.push({ kind: 'kill', x: e.x, y: e.y, value: pts, actorId: b.ownerId });

            if (Math.random() < 0.28) {
              room.pickups.push({
                id: `pk-${++room.nextEntityId}`,
                kind: Math.random() < 0.6 ? 'medkit' : 'ammo',
                x: e.x,
                y: e.y,
                value: 25,
              });
            }
            room.enemies.splice(j, 1);
          }

          consumed = true;
          break;
        }
      }
    } else {
      for (const p of room.players.values()) {
        if (!p.isAlive || p.jumpHeight > 22) continue; // Jumping dodges low enemy shots!
        if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 <= (PLAYER_RADIUS + 4) ** 2) {
          p.hp = Math.max(0, p.hp - b.damage);
          room.events.push({ kind: 'hit', x: p.x, y: p.y, value: b.damage, actorId: p.id });
          if (p.hp <= 0) {
            p.isAlive = false;
          }
          consumed = true;
          break;
        }
      }
    }

    if (consumed) {
      room.bullets.splice(i, 1);
    }
  }

  // Check wave completion / victory / defeat
  const anyAlive = Array.from(room.players.values()).some((p) => p.isAlive);
  if (!anyAlive || room.timeRemaining <= 0) {
    room.status = 'defeat';
    room.events.push({ kind: 'defeat', x: 0, y: 0 });
    broadcastRoom(room);
    return;
  }

  if (room.enemies.length === 0) {
    if (room.wave < TOTAL_WAVES) {
      if (room.wavePauseUntil === 0) {
        room.wavePauseUntil = now + 1800;
        room.events.push({ kind: 'wave_clear', x: 0, y: 0, value: room.wave });
        // Heal alive players a bit between waves
        for (const p of room.players.values()) {
          if (p.isAlive) p.hp = Math.min(p.maxHp, p.hp + 20);
        }
      } else if (now >= room.wavePauseUntil) {
        room.wave += 1;
        room.wavePauseUntil = 0;
        spawnWave(room, room.wave);
      }
    } else {
      room.status = 'victory';
      room.events.push({ kind: 'victory', x: 0, y: 0 });
      broadcastRoom(room);
      return;
    }
  }

  broadcastRoom(room);
}

async function bootstrap() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ exists: false });
      return;
    }
    res.json({
      exists: true,
      code: room.code,
      playerCount: room.players.size,
      level: room.level,
      status: room.status,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let joinedRoom: RoomState | null = null;
    let playerId = `p-${Math.random().toString(36).slice(2, 9)}`;

    const detachFromRoom = () => {
      if (!joinedRoom) return;
      joinedRoom.players.delete(playerId);
      if (joinedRoom.players.size === 0) {
        if (joinedRoom.interval) clearInterval(joinedRoom.interval);
        rooms.delete(joinedRoom.code);
      } else {
        const remaining = Array.from(joinedRoom.players.values());
        if (!remaining.some((p) => p.isHost)) {
          remaining[0].isHost = true;
        }
        broadcastRoom(joinedRoom);
      }
      joinedRoom = null;
    };

    ws.on('message', (raw) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientToServerMessage;
      } catch {
        return;
      }

      if (msg.type === 'create_room') {
        detachFromRoom();
        const code = generateRoomCode();
        const roomLevel = clamp(Math.floor(msg.level || 1), 1, 10);
        const room: RoomState = {
          code,
          status: 'lobby',
          level: roomLevel,
          wave: 1,
          timeRemaining: LEVEL_CONFIGS[roomLevel - 1].matchDurationSec,
          teamScore: 0,
          teamKills: 0,
          players: new Map(),
          enemies: [],
          bullets: [],
          pickups: [],
          crates: createInitialCrates(),
          events: [],
          nextEntityId: 1,
          lastTickAt: Date.now(),
          wavePauseUntil: 0,
          interval: null,
        };

        const sp = PLAYER_SPAWN_POINTS[0];
        const player: RoomPlayer = {
          id: playerId,
          name: (msg.name || 'Hero').slice(0, 14),
          skin: (msg.skin || 'blaze') as SkinId,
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
          level: roomLevel,
          lastShotAt: 0,
          walkPhase: 0,
          isHost: true,
          ws,
          input: { type: 'input', dx: 0, dy: 0, aimAngle: 0, shooting: false },
        };

        room.players.set(playerId, player);
        room.interval = setInterval(() => tickRoom(room), TICK_MS);
        rooms.set(code, room);
        joinedRoom = room;

        send(ws, {
          type: 'joined',
          playerId,
          roomCode: code,
          snapshot: makeSnapshot(room),
        });
        return;
      }

      if (msg.type === 'join_room') {
        const code = (msg.roomCode || '').toUpperCase().trim();
        const room = rooms.get(code);
        if (!room) {
          send(ws, { type: 'error', message: `Room "${code}" not found. Check the code or create a new room.` });
          return;
        }
        if (room.players.size >= 4) {
          send(ws, { type: 'error', message: `Room "${code}" is full (max 4 squad players).` });
          return;
        }

        detachFromRoom();
        const sp = PLAYER_SPAWN_POINTS[room.players.size % PLAYER_SPAWN_POINTS.length];
        const player: RoomPlayer = {
          id: playerId,
          name: (msg.name || 'Friend').slice(0, 14),
          skin: (msg.skin || 'aqua') as SkinId,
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
          level: clamp(Math.floor(msg.level || 1), 1, 10),
          lastShotAt: 0,
          walkPhase: 0,
          isHost: false,
          ws,
          input: { type: 'input', dx: 0, dy: 0, aimAngle: 0, shooting: false },
        };

        room.players.set(playerId, player);
        joinedRoom = room;

        send(ws, {
          type: 'joined',
          playerId,
          roomCode: code,
          snapshot: makeSnapshot(room),
        });
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'start_match') {
        if (!joinedRoom) return;
        const player = joinedRoom.players.get(playerId);
        if (!player?.isHost && joinedRoom.status === 'lobby') return;
        startRoomMatch(joinedRoom);
        return;
      }

      if (msg.type === 'restart_match') {
        if (!joinedRoom) return;
        joinedRoom.level = clamp(Math.floor(msg.level || joinedRoom.level), 1, 10);
        startRoomMatch(joinedRoom);
        return;
      }

      if (msg.type === 'leave_room') {
        detachFromRoom();
        return;
      }

      if (msg.type === 'input' && joinedRoom) {
        const player = joinedRoom.players.get(playerId);
        if (player) {
          player.input.dx = msg.dx;
          player.input.dy = msg.dy;
          player.input.aimAngle = msg.aimAngle;
          player.input.shooting = msg.shooting;
          player.input.autoAim = msg.autoAim;
          if (msg.jump) player.input.jump = true;
          if (msg.reload) player.input.reload = true;
        }
      }
    });

    ws.on('close', detachFromRoom);
    ws.on('error', detachFromRoom);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Win Fire server running on http://0.0.0.0:${PORT}`);
  });
}

bootstrap();
