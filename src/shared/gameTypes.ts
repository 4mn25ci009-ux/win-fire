export type SkinId = 'blaze' | 'aqua' | 'lime' | 'berry';

export interface SkinPalette {
  id: SkinId;
  label: string;
  body: string;
  vest: string;
  helmet: string;
  accent: string;
}

export const SKINS: Record<SkinId, SkinPalette> = {
  blaze: {
    id: 'blaze',
    label: 'Blaze Orange',
    body: '#06B6D4',
    vest: '#F97316',
    helmet: '#EA580C',
    accent: '#FACC15',
  },
  aqua: {
    id: 'aqua',
    label: 'Aqua Strike',
    body: '#1D4ED8',
    vest: '#22D3EE',
    helmet: '#0284C7',
    accent: '#A7F3D0',
  },
  lime: {
    id: 'lime',
    label: 'Jungle Dash',
    body: '#3F6212',
    vest: '#84CC16',
    helmet: '#65A30D',
    accent: '#FDE047',
  },
  berry: {
    id: 'berry',
    label: 'Berry Pop',
    body: '#4C1D95',
    vest: '#EC4899',
    helmet: '#DB2777',
    accent: '#F9A8D4',
  },
};

export type MatchStatus = 'lobby' | 'playing' | 'victory' | 'defeat';

export type EnemyKind = 'scout' | 'rifleman' | 'heavy';

export interface PlayerState {
  id: string;
  name: string;
  skin: SkinId;
  x: number;
  y: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  ammo: number;
  maxAmmo: number;
  reloadingUntil: number;
  jumpHeight: number;
  jumpVel: number;
  isAlive: boolean;
  kills: number;
  score: number;
  level: number;
  lastShotAt: number;
  walkPhase: number;
  isHost: boolean;
}

export interface EnemyState {
  id: string;
  kind: EnemyKind;
  x: number;
  y: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  color: string;
  lastShotAt: number;
  hitFlashUntil: number;
}

export interface BulletState {
  id: string;
  ownerId: string;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  color: string;
  ttl: number;
}

export type PickupKind = 'medkit' | 'ammo' | 'coin';

export interface PickupState {
  id: string;
  kind: PickupKind;
  x: number;
  y: number;
  value: number;
}

export interface CrateState {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  hasLoot: boolean;
}

export interface RoomSnapshot {
  roomCode: string;
  status: MatchStatus;
  level: number;
  wave: number;
  totalWaves: number;
  timeRemaining: number;
  teamScore: number;
  teamKills: number;
  players: PlayerState[];
  enemies: EnemyState[];
  bullets: BulletState[];
  pickups: PickupState[];
  crates: CrateState[];
  serverTime: number;
  winnerBonusAwarded?: boolean;
}

export type GameEventKind =
  | 'shoot'
  | 'enemy_shoot'
  | 'hit'
  | 'kill'
  | 'jump'
  | 'reload'
  | 'pickup'
  | 'wave_clear'
  | 'victory'
  | 'defeat'
  | 'crate_break';

export interface GameEvent {
  kind: GameEventKind;
  x: number;
  y: number;
  value?: number;
  actorId?: string;
}

export interface PlayerInputMessage {
  type: 'input';
  dx: number;
  dy: number;
  aimAngle: number;
  shooting: boolean;
  jump?: boolean;
  reload?: boolean;
  autoAim?: boolean;
}

export type ClientToServerMessage =
  | {
      type: 'create_room';
      name: string;
      skin: SkinId;
      level: number;
    }
  | {
      type: 'join_room';
      roomCode: string;
      name: string;
      skin: SkinId;
      level: number;
    }
  | {
      type: 'start_match';
    }
  | {
      type: 'restart_match';
      level: number;
    }
  | {
      type: 'leave_room';
    }
  | PlayerInputMessage;

export type ServerToClientMessage =
  | {
      type: 'joined';
      playerId: string;
      roomCode: string;
      snapshot: RoomSnapshot;
    }
  | {
      type: 'state';
      snapshot: RoomSnapshot;
      events: GameEvent[];
    }
  | {
      type: 'error';
      message: string;
    };

export const LEVEL_CONFIGS = Array.from({ length: 10 }, (_, idx) => {
  const level = idx + 1;
  return {
    level,
    enemyHpScale: Number((1 + idx * 0.24).toFixed(2)),
    enemySpeedScale: Number((1 + idx * 0.085).toFixed(2)),
    enemyFireRateScale: Number((1 + idx * 0.1).toFixed(2)),
    enemiesPerWaveBase: 5 + Math.floor(idx * 1.3),
    matchDurationSec: 150,
    scoreMultiplier: Number((1 + idx * 0.2).toFixed(1)),
  };
});

export function getLevelFromWinPoints(winPoints: number): number {
  return Math.min(10, Math.max(1, 1 + Math.floor(winPoints)));
}
