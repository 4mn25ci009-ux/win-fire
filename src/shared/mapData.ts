import type { CrateState } from './gameTypes.ts';

export const MAP_WIDTH = 2000;
export const MAP_HEIGHT = 1400;
export const MAP_MARGIN = 70;

export interface HouseRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  roofColor: string;
  roofTrim: string;
  wallColor: string;
  label: string;
}

export interface TreeObstacle {
  id: string;
  x: number;
  y: number;
  trunkRadius: number;
  canopyRadius: number;
  variant: 'palm' | 'lush' | 'berry';
}

export interface RoadStrip {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const ROAD_STRIPS: RoadStrip[] = [
  { x: 120, y: 660, w: 1760, h: 88 },
  { x: 956, y: 120, w: 88, h: 1160 },
  { x: 420, y: 280, w: 72, h: 420 },
  { x: 1490, y: 700, w: 72, h: 440 },
];

export const HOUSES: HouseRect[] = [
  {
    id: 'house-red',
    x: 210,
    y: 210,
    w: 220,
    h: 160,
    roofColor: '#EF4444',
    roofTrim: '#B91C1C',
    wallColor: '#FEF3C7',
    label: 'Red Villa',
  },
  {
    id: 'house-blue',
    x: 1520,
    y: 220,
    w: 230,
    h: 165,
    roofColor: '#2563EB',
    roofTrim: '#1D4ED8',
    wallColor: '#E0F2FE',
    label: 'Blue Shack',
  },
  {
    id: 'house-yellow',
    x: 240,
    y: 960,
    w: 240,
    h: 170,
    roofColor: '#F59E0B',
    roofTrim: '#D97706',
    wallColor: '#FFFBEB',
    label: 'Sunny Mart',
  },
  {
    id: 'house-teal',
    x: 1520,
    y: 970,
    w: 220,
    h: 170,
    roofColor: '#0D9488',
    roofTrim: '#0F766E',
    wallColor: '#CCFBF1',
    label: 'Harbor Post',
  },
  {
    id: 'house-purple',
    x: 720,
    y: 370,
    w: 170,
    h: 125,
    roofColor: '#9333EA',
    roofTrim: '#7E22CE',
    wallColor: '#F3E8FF',
    label: 'Outpost A',
  },
  {
    id: 'house-coral',
    x: 1120,
    y: 880,
    w: 170,
    h: 125,
    roofColor: '#F97316',
    roofTrim: '#C2410C',
    wallColor: '#FFEDD5',
    label: 'Outpost B',
  },
];

export const TREES: TreeObstacle[] = [
  { id: 't1', x: 155, y: 150, trunkRadius: 16, canopyRadius: 52, variant: 'palm' },
  { id: 't2', x: 540, y: 185, trunkRadius: 18, canopyRadius: 56, variant: 'lush' },
  { id: 't3', x: 830, y: 180, trunkRadius: 16, canopyRadius: 50, variant: 'berry' },
  { id: 't4', x: 1210, y: 195, trunkRadius: 18, canopyRadius: 58, variant: 'lush' },
  { id: 't5', x: 1835, y: 185, trunkRadius: 16, canopyRadius: 54, variant: 'palm' },
  { id: 't6', x: 170, y: 540, trunkRadius: 17, canopyRadius: 52, variant: 'lush' },
  { id: 't7', x: 580, y: 550, trunkRadius: 16, canopyRadius: 48, variant: 'palm' },
  { id: 't8', x: 1360, y: 450, trunkRadius: 18, canopyRadius: 56, variant: 'berry' },
  { id: 't9', x: 1830, y: 520, trunkRadius: 18, canopyRadius: 58, variant: 'palm' },
  { id: 't10', x: 150, y: 835, trunkRadius: 16, canopyRadius: 52, variant: 'palm' },
  { id: 't11', x: 640, y: 840, trunkRadius: 18, canopyRadius: 54, variant: 'lush' },
  { id: 't12', x: 1350, y: 820, trunkRadius: 16, canopyRadius: 50, variant: 'palm' },
  { id: 't13', x: 1835, y: 845, trunkRadius: 17, canopyRadius: 54, variant: 'lush' },
  { id: 't14', x: 165, y: 1220, trunkRadius: 18, canopyRadius: 56, variant: 'palm' },
  { id: 't15', x: 610, y: 1215, trunkRadius: 16, canopyRadius: 52, variant: 'berry' },
  { id: 't16', x: 860, y: 1225, trunkRadius: 18, canopyRadius: 56, variant: 'lush' },
  { id: 't17', x: 1180, y: 1215, trunkRadius: 16, canopyRadius: 52, variant: 'palm' },
  { id: 't18', x: 1835, y: 1225, trunkRadius: 18, canopyRadius: 58, variant: 'palm' },
];

export function createInitialCrates(): CrateState[] {
  const coords: Array<{ x: number; y: number; loot: boolean }> = [
    { x: 470, y: 290, loot: true },
    { x: 525, y: 290, loot: false },
    { x: 670, y: 585, loot: true },
    { x: 730, y: 585, loot: false },
    { x: 1240, y: 585, loot: true },
    { x: 1295, y: 585, loot: false },
    { x: 1410, y: 295, loot: true },
    { x: 1410, y: 350, loot: false },
    { x: 530, y: 970, loot: true },
    { x: 530, y: 1025, loot: false },
    { x: 880, y: 790, loot: true },
    { x: 1070, y: 550, loot: true },
    { x: 1070, y: 810, loot: false },
    { x: 1420, y: 1030, loot: true },
    { x: 820, y: 600, loot: false },
    { x: 1140, y: 600, loot: true },
  ];

  return coords.map((c, i) => ({
    id: `crate-${i}`,
    x: c.x,
    y: c.y,
    w: 48,
    h: 48,
    hp: 60,
    maxHp: 60,
    hasLoot: c.loot,
  }));
}

export const PLAYER_SPAWN_POINTS = [
  { x: 960, y: 700 },
  { x: 1040, y: 700 },
  { x: 1000, y: 645 },
  { x: 1000, y: 755 },
];

export const ENEMY_SPAWN_POINTS = [
  { x: 130, y: 380 },
  { x: 680, y: 140 },
  { x: 1320, y: 140 },
  { x: 1870, y: 380 },
  { x: 1870, y: 1040 },
  { x: 1320, y: 1260 },
  { x: 680, y: 1260 },
  { x: 130, y: 1040 },
  { x: 500, y: 700 },
  { x: 1500, y: 700 },
];

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function resolveCircleRect(
  cx: number,
  cy: number,
  r: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): { x: number; y: number } {
  const closestX = clamp(cx, rx, rx + rw);
  const closestY = clamp(cy, ry, ry + rh);
  const dx = cx - closestX;
  const dy = cy - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= r * r) {
    return { x: cx, y: cy };
  }

  if (distSq === 0) {
    const left = cx - rx;
    const right = rx + rw - cx;
    const top = cy - ry;
    const bottom = ry + rh - cy;
    const minEdge = Math.min(left, right, top, bottom);
    if (minEdge === left) return { x: rx - r, y: cy };
    if (minEdge === right) return { x: rx + rw + r, y: cy };
    if (minEdge === top) return { x: cx, y: ry - r };
    return { x: cx, y: ry + rh + r };
  }

  const dist = Math.sqrt(distSq);
  const overlap = r - dist;
  return {
    x: cx + (dx / dist) * overlap,
    y: cy + (dy / dist) * overlap,
  };
}

export function resolveEntityCollisions(
  x: number,
  y: number,
  radius: number,
  crates: CrateState[],
  isJumping = false
): { x: number; y: number } {
  let nx = clamp(x, MAP_MARGIN + radius, MAP_WIDTH - MAP_MARGIN - radius);
  let ny = clamp(y, MAP_MARGIN + radius, MAP_HEIGHT - MAP_MARGIN - radius);

  for (const h of HOUSES) {
    const res = resolveCircleRect(nx, ny, radius, h.x, h.y, h.w, h.h);
    nx = res.x;
    ny = res.y;
  }

  if (!isJumping) {
    for (const c of crates) {
      if (c.hp <= 0) continue;
      const res = resolveCircleRect(nx, ny, radius, c.x, c.y, c.w, c.h);
      nx = res.x;
      ny = res.y;
    }
  }

  for (const t of TREES) {
    const dx = nx - t.x;
    const dy = ny - t.y;
    const minDist = radius + t.trunkRadius;
    const dSq = dx * dx + dy * dy;
    if (dSq < minDist * minDist && dSq > 0.0001) {
      const d = Math.sqrt(dSq);
      nx = t.x + (dx / d) * minDist;
      ny = t.y + (dy / d) * minDist;
    }
  }

  return { x: nx, y: ny };
}

export function pointHitsHouseOrTree(x: number, y: number): boolean {
  if (x < MAP_MARGIN || x > MAP_WIDTH - MAP_MARGIN || y < MAP_MARGIN || y > MAP_HEIGHT - MAP_MARGIN) {
    return true;
  }
  for (const h of HOUSES) {
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
      return true;
    }
  }
  for (const t of TREES) {
    const dx = x - t.x;
    const dy = y - t.y;
    if (dx * dx + dy * dy <= t.trunkRadius * t.trunkRadius) {
      return true;
    }
  }
  return false;
}
