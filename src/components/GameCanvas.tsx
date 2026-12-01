import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Copy,
  Check,
  Crosshair,
  Heart,
  LogOut,
  RotateCw,
  Skull,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  SKINS,
  type GameEvent,
  type PlayerInputMessage,
  type PlayerState,
  type RoomSnapshot,
} from '../shared/gameTypes';
import { HOUSES, MAP_HEIGHT, MAP_MARGIN, MAP_WIDTH, ROAD_STRIPS, TREES } from '../shared/mapData';
import { soundFx } from '../utils/soundFx';

interface VisualParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface GameCanvasProps {
  snapshot: RoomSnapshot;
  localPlayerId: string;
  events: GameEvent[];
  winPoints: number;
  currentLevel: number;
  isMultiplayer: boolean;
  onInputChange: (input: PlayerInputMessage) => void;
  onPlayAgain: () => void;
  onExitToLobby: () => void;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  snapshot,
  localPlayerId,
  events,
  winPoints,
  currentLevel,
  isMultiplayer,
  onInputChange,
  onPlayAgain,
  onExitToLobby,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const snapshotRef = useRef<RoomSnapshot>(snapshot);
  snapshotRef.current = snapshot;

  const particlesRef = useRef<VisualParticle[]>([]);
  const popupsRef = useRef<FloatingPopup[]>([]);
  const bannerRef = useRef<{ text: string; until: number } | null>(null);

  const [muted, setMuted] = useState(soundFx.isMuted());
  const [copiedCode, setCopiedCode] = useState(false);

  // Input state refs (so 60fps loop reads zero-lag state)
  const keysRef = useRef<Record<string, boolean>>({});
  const joyStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    originX: number;
    originY: number;
    dx: number;
    dy: number;
  }>({ active: false, pointerId: null, originX: 0, originY: 0, dx: 0, dy: 0 });

  const shootStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    manualAim: boolean;
    aimAngle: number;
  }>({ active: false, pointerId: null, startX: 0, startY: 0, manualAim: false, aimAngle: 0 });

  const mouseAimRef = useRef<{ x: number; y: number; down: boolean; hasMoved: boolean }>({
    x: 0,
    y: 0,
    down: false,
    hasMoved: false,
  });

  const pendingJumpRef = useRef(false);
  const pendingReloadRef = useRef(false);

  const [joyVisual, setJoyVisual] = useState<{ dx: number; dy: number; active: boolean }>({
    dx: 0,
    dy: 0,
    active: false,
  });

  // Process incoming game events for audio & visual FX
  useEffect(() => {
    if (!events || events.length === 0) return;
    const now = Date.now();

    for (const ev of events) {
      if (ev.kind === 'shoot') {
        if (ev.actorId === localPlayerId) {
          soundFx.playShoot();
        }
        for (let i = 0; i < 4; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 70 + Math.random() * 120;
          particlesRef.current.push({
            x: ev.x,
            y: ev.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            radius: 4,
            color: '#FDE047',
            life: 0.14,
            maxLife: 0.14,
          });
        }
      } else if (ev.kind === 'enemy_shoot') {
        soundFx.playEnemyShoot();
      } else if (ev.kind === 'hit') {
        soundFx.playHit();
        if (ev.value) {
          popupsRef.current.push({
            x: ev.x + (Math.random() - 0.5) * 14,
            y: ev.y - 24,
            text: `-${ev.value}`,
            color: ev.actorId === localPlayerId ? '#FEF08A' : '#FDA4AF',
            life: 0.55,
          });
        }
        for (let i = 0; i < 5; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 80 + Math.random() * 110;
          particlesRef.current.push({
            x: ev.x,
            y: ev.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            radius: 3.5,
            color: '#FB7185',
            life: 0.22,
            maxLife: 0.22,
          });
        }
      } else if (ev.kind === 'kill') {
        soundFx.playKill();
        if (ev.value) {
          popupsRef.current.push({
            x: ev.x,
            y: ev.y - 36,
            text: `+${ev.value}`,
            color: '#4ADE80',
            life: 0.85,
          });
        }
        for (let i = 0; i < 12; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 90 + Math.random() * 170;
          particlesRef.current.push({
            x: ev.x,
            y: ev.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            radius: 5,
            color: i % 2 === 0 ? '#F97316' : '#FACC15',
            life: 0.35,
            maxLife: 0.35,
          });
        }
      } else if (ev.kind === 'crate_break') {
        soundFx.playHit();
        for (let i = 0; i < 10; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 70 + Math.random() * 140;
          particlesRef.current.push({
            x: ev.x,
            y: ev.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            radius: 5,
            color: '#D97706',
            life: 0.35,
            maxLife: 0.35,
          });
        }
      } else if (ev.kind === 'jump' && ev.actorId === localPlayerId) {
        soundFx.playJump();
      } else if (ev.kind === 'reload' && ev.actorId === localPlayerId) {
        soundFx.playReload();
      } else if (ev.kind === 'pickup' && ev.actorId === localPlayerId) {
        soundFx.playPickup();
        popupsRef.current.push({
          x: ev.x,
          y: ev.y - 26,
          text: `+${ev.value ?? 25}`,
          color: '#34D399',
          life: 0.75,
        });
      } else if (ev.kind === 'wave_clear') {
        soundFx.playWaveClear();
        bannerRef.current = {
          text: `Wave ${ev.value ?? 1} Cleared! Next Wave Incoming!`,
          until: now + 2200,
        };
      } else if (ev.kind === 'victory') {
        soundFx.playVictory();
      } else if (ev.kind === 'defeat') {
        soundFx.playDefeat();
      }
    }
  }, [events, localPlayerId]);

  // Keyboard support for desktop testing & hybrid devices
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current[k] = true;
      if (k === ' ' || k === 'shift') {
        pendingJumpRef.current = true;
      }
      if (k === 'r') {
        pendingReloadRef.current = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Input emitter loop (~30Hz to server / local engine)
  useEffect(() => {
    const timer = window.setInterval(() => {
      const snap = snapshotRef.current;
      const me = snap.players.find((p) => p.id === localPlayerId) || snap.players[0];
      if (!me) return;

      let dx = joyStateRef.current.active ? joyStateRef.current.dx : 0;
      let dy = joyStateRef.current.active ? joyStateRef.current.dy : 0;

      if (keysRef.current['w'] || keysRef.current['arrowup']) dy -= 1;
      if (keysRef.current['s'] || keysRef.current['arrowdown']) dy += 1;
      if (keysRef.current['a'] || keysRef.current['arrowleft']) dx -= 1;
      if (keysRef.current['d'] || keysRef.current['arrowright']) dx += 1;

      const mag = Math.hypot(dx, dy);
      if (mag > 1) {
        dx /= mag;
        dy /= mag;
      }

      let aimAngle = me.aimAngle;
      let autoAim = false;

      if (shootStateRef.current.active) {
        if (shootStateRef.current.manualAim) {
          aimAngle = shootStateRef.current.aimAngle;
        } else {
          autoAim = true;
          if (Math.hypot(dx, dy) > 0.15) {
            aimAngle = Math.atan2(dy, dx);
          }
        }
      } else if (mouseAimRef.current.hasMoved && canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect();
        const cx = rect.width / 2;
        const cy = rect.height / 2;
        aimAngle = Math.atan2(mouseAimRef.current.y - cy, mouseAimRef.current.x - cx);
      } else if (Math.hypot(dx, dy) > 0.15) {
        aimAngle = Math.atan2(dy, dx);
      }

      const shooting = shootStateRef.current.active || mouseAimRef.current.down;
      const jump = pendingJumpRef.current;
      const reload = pendingReloadRef.current;
      pendingJumpRef.current = false;
      pendingReloadRef.current = false;

      onInputChange({
        type: 'input',
        dx,
        dy,
        aimAngle,
        shooting,
        jump,
        reload,
        autoAim: shootStateRef.current.active && !shootStateRef.current.manualAim,
      });
    }, 33);

    return () => window.clearInterval(timer);
  }, [localPlayerId, onInputChange]);

  // Main 60fps Canvas render loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const render = (nowPerf: number) => {
      const dt = Math.min(0.05, (nowPerf - lastTime) / 1000);
      lastTime = nowPerf;

      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const viewW = Math.max(320, Math.floor(rect.width));
      const viewH = Math.max(240, Math.floor(rect.height));

      if (canvas.width !== Math.floor(viewW * dpr) || canvas.height !== Math.floor(viewH * dpr)) {
        canvas.width = Math.floor(viewW * dpr);
        canvas.height = Math.floor(viewH * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const snap = snapshotRef.current;
      const me = snap.players.find((p) => p.id === localPlayerId) || snap.players[0];
      const camX = (me ? me.x : MAP_WIDTH / 2) - viewW / 2;
      const camY = (me ? me.y : MAP_HEIGHT / 2) - viewH / 2;

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Ocean Water background
      ctx.fillStyle = '#0EA5E9';
      ctx.fillRect(0, 0, viewW, viewH);

      ctx.save();
      ctx.translate(-camX, -camY);

      // Animated subtle ocean wave rings
      const waveOffset = Math.sin(nowPerf * 0.002) * 8;
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.roundRect(10 - waveOffset, 10 - waveOffset, MAP_WIDTH - 20 + waveOffset * 2, MAP_HEIGHT - 20 + waveOffset * 2, 48);
      ctx.fill();

      // 2. Sandy Beach border
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.roundRect(38, 38, MAP_WIDTH - 76, MAP_HEIGHT - 76, 36);
      ctx.fill();

      // 3. Bright Tropical Grass Field
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.roundRect(MAP_MARGIN, MAP_MARGIN, MAP_WIDTH - MAP_MARGIN * 2, MAP_HEIGHT - MAP_MARGIN * 2, 24);
      ctx.fill();

      // Grass checkerboard accents
      ctx.fillStyle = '#22C55E';
      ctx.globalAlpha = 0.25;
      for (let gx = MAP_MARGIN; gx < MAP_WIDTH - MAP_MARGIN; gx += 120) {
        for (let gy = MAP_MARGIN; gy < MAP_HEIGHT - MAP_MARGIN; gy += 120) {
          if (((gx + gy) / 120) % 2 === 0) {
            ctx.fillRect(gx, gy, 118, 118);
          }
        }
      }
      ctx.globalAlpha = 1;

      // 4. Sunny Dirt/Paved Roads
      for (const road of ROAD_STRIPS) {
        ctx.fillStyle = '#FCD34D';
        ctx.beginPath();
        ctx.roundRect(road.x - 6, road.y - 6, road.w + 12, road.h + 12, 18);
        ctx.fill();

        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.roundRect(road.x, road.y, road.w, road.h, 14);
        ctx.fill();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4;
        ctx.setLineDash([18, 16]);
        ctx.beginPath();
        if (road.w > road.h) {
          ctx.moveTo(road.x + 16, road.y + road.h / 2);
          ctx.lineTo(road.x + road.w - 16, road.y + road.h / 2);
        } else {
          ctx.moveTo(road.x + road.w / 2, road.y + 16);
          ctx.lineTo(road.x + road.w / 2, road.y + road.h - 16);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 5. Pickups (Medkits, Ammo, Coins)
      for (const pk of snap.pickups) {
        const bob = Math.sin(nowPerf * 0.006 + pk.x) * 3;
        ctx.save();
        ctx.translate(pk.x, pk.y + bob);

        ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.beginPath();
        ctx.ellipse(0, 14 - bob, 13, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        if (pk.kind === 'medkit') {
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(-13, -11, 26, 22, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#EF4444';
          ctx.fillRect(-3, -7, 6, 14);
          ctx.fillRect(-7, -3, 14, 6);
        } else if (pk.kind === 'ammo') {
          ctx.fillStyle = '#F59E0B';
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(-12, -10, 24, 20, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(-6, -5, 3, 10);
          ctx.fillRect(-1, -5, 3, 10);
          ctx.fillRect(4, -5, 3, 10);
        } else {
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#92400E';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FEF9C3';
          ctx.beginPath();
          ctx.arc(-3, -3, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 6. Wooden Boxes & Supply Crates
      for (const c of snap.crates) {
        if (c.hp <= 0) continue;
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.fillRect(c.x + 4, c.y + 6, c.w, c.h);

        ctx.fillStyle = c.hasLoot ? '#F59E0B' : '#D97706';
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(c.x, c.y, c.w, c.h, 6);
        ctx.fill();
        ctx.stroke();

        // Inner wood slats
        ctx.fillStyle = c.hasLoot ? '#FBBF24' : '#F59E0B';
        ctx.fillRect(c.x + 6, c.y + 6, c.w - 12, c.h - 12);
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(c.x + 6, c.y + 6);
        ctx.lineTo(c.x + c.w - 6, c.y + c.h - 6);
        ctx.moveTo(c.x + c.w - 6, c.y + 6);
        ctx.lineTo(c.x + 6, c.y + c.h - 6);
        ctx.stroke();

        if (c.hasLoot) {
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(c.x + c.w / 2, c.y + c.h / 2, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 7. Tree Trunks (ground layer)
      for (const t of TREES) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
        ctx.beginPath();
        ctx.ellipse(t.x + 8, t.y + 10, t.canopyRadius * 0.78, t.canopyRadius * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#92400E';
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.trunkRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // 8. Colourful Houses
      for (const h of HOUSES) {
        ctx.save();
        // Ground shadow
        ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
        ctx.beginPath();
        ctx.roundRect(h.x + 10, h.y + 12, h.w, h.h, 12);
        ctx.fill();

        // Walls
        ctx.fillStyle = h.wallColor;
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(h.x, h.y, h.w, h.h, 10);
        ctx.fill();
        ctx.stroke();

        // Roof body
        ctx.fillStyle = h.roofColor;
        ctx.beginPath();
        ctx.roundRect(h.x - 6, h.y - 6, h.w + 12, h.h - 14, 12);
        ctx.fill();
        ctx.stroke();

        // Roof ridge
        ctx.fillStyle = h.roofTrim;
        ctx.beginPath();
        ctx.roundRect(h.x + 14, h.y + h.h * 0.36, h.w - 28, 12, 6);
        ctx.fill();

        // Cute front doorway & windows
        ctx.fillStyle = '#78350F';
        ctx.beginPath();
        ctx.roundRect(h.x + h.w / 2 - 16, h.y + h.h - 18, 32, 18, 4);
        ctx.fill();
        ctx.fillStyle = '#7DD3FC';
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2;
        ctx.fillRect(h.x + 24, h.y + h.h - 16, 24, 12);
        ctx.strokeRect(h.x + 24, h.y + h.h - 16, 24, 12);
        ctx.fillRect(h.x + h.w - 48, h.y + h.h - 16, 24, 12);
        ctx.strokeRect(h.x + h.w - 48, h.y + h.h - 16, 24, 12);
        ctx.restore();
      }

      // 9. Bullets
      for (const b of snap.bullets) {
        ctx.save();
        const ang = Math.atan2(b.vy, b.vx);
        ctx.translate(b.x, b.y);
        ctx.rotate(ang);
        ctx.fillStyle = b.color;
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-9, -3.5, 18, 7, 3.5);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 10. Enemies
      for (const e of snap.enemies) {
        ctx.save();
        // Ground shadow
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + e.radius - 2, e.radius * 0.9, e.radius * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();

        const isFlashing = e.hitFlashUntil > Date.now();

        // Weapon barrel
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.aimAngle);
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(8, -4.5, e.radius + 8, 9, 3);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Body circle
        ctx.fillStyle = isFlashing ? '#FFFFFF' : e.color;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Headgear / bandana / visor
        ctx.fillStyle = e.kind === 'heavy' ? '#1E293B' : '#FEF2F2';
        ctx.beginPath();
        ctx.arc(e.x, e.y - 3, e.radius * 0.48, 0, Math.PI * 2);
        ctx.fill();

        // Angry eyes facing aim direction
        const ex = Math.cos(e.aimAngle) * 5;
        const ey = Math.sin(e.aimAngle) * 5;
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(e.x + ex - 3, e.y + ey - 3, 2.3, 0, Math.PI * 2);
        ctx.arc(e.x + ex + 3, e.y + ey - 3, 2.3, 0, Math.PI * 2);
        ctx.fill();

        // Enemy HP bar
        const barW = e.radius * 2.1;
        const pct = Math.max(0, Math.min(1, e.hp / e.maxHp));
        ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
        ctx.beginPath();
        ctx.roundRect(e.x - barW / 2, e.y - e.radius - 13, barW, 6, 3);
        ctx.fill();
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.roundRect(e.x - barW / 2 + 1, e.y - e.radius - 12, (barW - 2) * pct, 4, 2);
        ctx.fill();
        ctx.restore();
      }

      // 11. Players (including local & multiplayer squadmates)
      for (const p of snap.players) {
        drawCartoonPlayer(ctx, p, p.id === localPlayerId);
      }

      // 12. Tree Canopies (overhead layer for depth!)
      for (const t of TREES) {
        const nearLocal = me ? Math.hypot(me.x - t.x, me.y - t.y) < t.canopyRadius + 24 : false;
        ctx.save();
        ctx.globalAlpha = nearLocal ? 0.55 : 0.96;
        ctx.translate(t.x, t.y);
        const sway = Math.sin(nowPerf * 0.0025 + t.x) * 2.5;
        ctx.translate(sway, 0);

        if (t.variant === 'palm') {
          for (let f = 0; f < 6; f++) {
            const ang = (f * Math.PI) / 3 + 0.3;
            ctx.save();
            ctx.rotate(ang);
            ctx.fillStyle = f % 2 === 0 ? '#16A34A' : '#22C55E';
            ctx.strokeStyle = '#14532D';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.ellipse(t.canopyRadius * 0.48, 0, t.canopyRadius * 0.52, 13, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.arc(0, 0, 10, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = t.variant === 'berry' ? '#15803D' : '#16A34A';
          ctx.strokeStyle = '#14532D';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, t.canopyRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = t.variant === 'berry' ? '#4ADE80' : '#86EFAC';
          ctx.beginPath();
          ctx.arc(-10, -10, t.canopyRadius * 0.55, 0, Math.PI * 2);
          ctx.fill();

          if (t.variant === 'berry') {
            ctx.fillStyle = '#F43F5E';
            [
              [-18, 12],
              [16, -14],
              [12, 18],
            ].forEach(([bx, by]) => {
              ctx.beginPath();
              ctx.arc(bx, by, 5, 0, Math.PI * 2);
              ctx.fill();
            });
          }
        }
        ctx.restore();
      }

      // 13. Particles
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const pt = particlesRef.current[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) {
          particlesRef.current.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // 14. Floating damage / score popups
      for (let i = popupsRef.current.length - 1; i >= 0; i--) {
        const pop = popupsRef.current[i];
        pop.y -= 38 * dt;
        pop.life -= dt;
        if (pop.life <= 0) {
          popupsRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.min(1, pop.life * 2);
        ctx.font = '700 16px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 4;
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      ctx.restore(); // end world camera transform

      // 15. Mini Radar (Top-right below HUD)
      const radarW = 92;
      const radarH = 64;
      const radarX = viewW - radarW - 12;
      const radarY = 74;
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(radarX, radarY, radarW, radarH, 8);
      ctx.fill();
      ctx.stroke();

      const sx = radarW / MAP_WIDTH;
      const sy = radarH / MAP_HEIGHT;
      for (const h of HOUSES) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.fillRect(radarX + h.x * sx, radarY + h.y * sy, Math.max(3, h.w * sx), Math.max(3, h.h * sy));
      }
      for (const e of snap.enemies) {
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.arc(radarX + e.x * sx, radarY + e.y * sy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const p of snap.players) {
        if (!p.isAlive) continue;
        ctx.fillStyle = p.id === localPlayerId ? '#4ADE80' : '#38BDF8';
        ctx.beginPath();
        ctx.arc(radarX + p.x * sx, radarY + p.y * sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Wave banner overlay
      if (bannerRef.current && Date.now() < bannerRef.current.until) {
        ctx.save();
        ctx.font = '700 22px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 5;
        ctx.strokeText(bannerRef.current.text, viewW / 2, 118);
        ctx.fillStyle = '#FACC15';
        ctx.fillText(bannerRef.current.text, viewW / 2, 118);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [localPlayerId]);

  const me = snapshot.players.find((p) => p.id === localPlayerId) || snapshot.players[0];
  const hp = me ? me.hp : 0;
  const maxHp = me ? me.maxHp : 100;
  const hpPct = Math.max(0, Math.min(100, Math.round((hp / maxHp) * 100)));
  const isReloading = me ? me.reloadingUntil > Date.now() : false;
  const mins = Math.floor(snapshot.timeRemaining / 60);
  const secs = snapshot.timeRemaining % 60;
  const timerLabel = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  // Mobile Left Joystick Pointer Handlers
  const handleJoyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    soundFx.unlock();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    joyStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      originX: cx,
      originY: cy,
      dx: 0,
      dy: 0,
    };
    updateJoyPosition(e.clientX, e.clientY);
  };

  const updateJoyPosition = (clientX: number, clientY: number) => {
    const maxR = 44;
    const rawX = clientX - joyStateRef.current.originX;
    const rawY = clientY - joyStateRef.current.originY;
    const dist = Math.hypot(rawX, rawY);
    const clamped = Math.min(maxR, dist);
    const ang = Math.atan2(rawY, rawX);
    const dx = dist > 2 ? (Math.cos(ang) * clamped) / maxR : 0;
    const dy = dist > 2 ? (Math.sin(ang) * clamped) / maxR : 0;
    joyStateRef.current.dx = dx;
    joyStateRef.current.dy = dy;
    setJoyVisual({ dx, dy, active: true });
  };

  const handleJoyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyStateRef.current.active || joyStateRef.current.pointerId !== e.pointerId) return;
    updateJoyPosition(e.clientX, e.clientY);
  };

  const handleJoyPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyStateRef.current.pointerId !== e.pointerId) return;
    joyStateRef.current.active = false;
    joyStateRef.current.pointerId = null;
    joyStateRef.current.dx = 0;
    joyStateRef.current.dy = 0;
    setJoyVisual({ dx: 0, dy: 0, active: false });
  };

  // Mobile Right Shoot Button Pointer Handlers (supports tap/hold auto-aim + drag manual aim!)
  const handleShootDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    soundFx.unlock();
    e.currentTarget.setPointerCapture(e.pointerId);
    shootStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      manualAim: false,
      aimAngle: me?.aimAngle ?? 0,
    };
  };

  const handleShootMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!shootStateRef.current.active || shootStateRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - shootStateRef.current.startX;
    const dy = e.clientY - shootStateRef.current.startY;
    if (Math.hypot(dx, dy) > 14) {
      shootStateRef.current.manualAim = true;
      shootStateRef.current.aimAngle = Math.atan2(dy, dx);
    }
  };

  const handleShootUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (shootStateRef.current.pointerId !== e.pointerId) return;
    shootStateRef.current.active = false;
    shootStateRef.current.pointerId = null;
  };

  const copyRoomCode = () => {
    navigator.clipboard?.writeText(snapshot.roomCode).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const toggleMute = () => {
    const next = !muted;
    soundFx.setMuted(next);
    setMuted(next);
  };

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-sky-500 touch-game-zone">
      {/* Main Interactive Game Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          soundFx.unlock();
          if (e.pointerType === 'mouse') {
            const rect = e.currentTarget.getBoundingClientRect();
            mouseAimRef.current.x = e.clientX - rect.left;
            mouseAimRef.current.y = e.clientY - rect.top;
            mouseAimRef.current.hasMoved = true;
            mouseAimRef.current.down = true;
          }
        }}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse') {
            const rect = e.currentTarget.getBoundingClientRect();
            mouseAimRef.current.x = e.clientX - rect.left;
            mouseAimRef.current.y = e.clientY - rect.top;
            mouseAimRef.current.hasMoved = true;
          }
        }}
        onPointerUp={() => {
          mouseAimRef.current.down = false;
        }}
        className="block w-full h-full cursor-crosshair"
      />

      {/* Top Compact HUD (Health, Score, Kill Count, Timer, Wave, Controls) */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 z-20 flex items-center justify-between gap-2 px-3 pt-2.5 sm:px-5 sm:pt-3">
        {/* Left: Health Bar & Squad Info */}
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl bg-slate-900/80 px-3 py-1.5 text-white shadow-lg backdrop-blur-md">
          <div className="flex flex-col min-w-[116px] sm:min-w-[155px]">
            <div className="flex items-center justify-between text-[11px] font-bold tracking-tight">
              <span className="flex items-center gap-1 text-rose-300">
                <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                HP
              </span>
              <span className="font-mono-hud text-white">
                {hp}/{maxHp}
              </span>
            </div>
            <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-slate-700">
              <div
                className={`h-full transition-all duration-150 ${
                  hpPct > 55 ? 'bg-emerald-400' : hpPct > 25 ? 'bg-amber-400' : 'bg-rose-500'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>

          <div className="h-7 w-px bg-white/15" />

          <div className="flex flex-col text-xs leading-tight">
            <span className="text-[10px] font-semibold text-sky-300">
              Lv.{snapshot.level} · Wave {snapshot.wave}/{snapshot.totalWaves}
            </span>
            <span className="font-mono-hud font-bold text-amber-300">
              {snapshot.enemies.length} Left
            </span>
          </div>
        </div>

        {/* Center: Score, Kill Count, Timer */}
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-slate-900/80 px-3.5 py-1.5 text-white shadow-lg backdrop-blur-md">
          <div className="flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-amber-400" />
            <div className="flex flex-col leading-none">
              <span className="text-[10px] text-slate-300 font-semibold">Score</span>
              <span className="font-mono-hud text-sm font-bold text-white">{snapshot.teamScore}</span>
            </div>
          </div>

          <div className="h-6 w-px bg-white/15" />

          <div className="flex items-center gap-1.5">
            <Skull className="w-4 h-4 text-rose-400" />
            <div className="flex flex-col leading-none">
              <span className="text-[10px] text-slate-300 font-semibold">Kills</span>
              <span className="font-mono-hud text-sm font-bold text-white">{snapshot.teamKills}</span>
            </div>
          </div>

          <div className="h-6 w-px bg-white/15" />

          <div className="flex items-center gap-1.5">
            <Timer className="w-4 h-4 text-cyan-300" />
            <div className="flex flex-col leading-none">
              <span className="text-[10px] text-slate-300 font-semibold">Time</span>
              <span className="font-mono-hud text-sm font-bold text-cyan-200">{timerLabel}</span>
            </div>
          </div>
        </div>

        {/* Right: Room Code (if MP) + Sound + Exit */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {isMultiplayer && (
            <button
              type="button"
              onClick={copyRoomCode}
              className="hidden sm:flex items-center gap-1.5 rounded-xl bg-slate-900/80 px-3 py-2 text-xs font-bold text-amber-300 shadow-lg backdrop-blur-md hover:bg-slate-800 whitespace-nowrap"
              title="Copy Room Code"
            >
              <span>Room: {snapshot.roomCode}</span>
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          )}

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/80 text-white shadow-lg backdrop-blur-md hover:bg-slate-800"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4 text-emerald-300" />}
          </button>

          <button
            type="button"
            onClick={onExitToLobby}
            aria-label="Exit to Lobby"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/80 text-white shadow-lg backdrop-blur-md hover:bg-rose-600"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom Mobile Controls: Left Virtual Joystick + Right Shoot / Jump / Reload */}
      {snapshot.status === 'playing' && (
        <>
          {/* Left Side: Move Joystick */}
          <div className="pointer-events-none absolute bottom-5 left-5 sm:bottom-7 sm:left-8 z-20 flex flex-col items-center">
            <div
              onPointerDown={handleJoyPointerDown}
              onPointerMove={handleJoyPointerMove}
              onPointerUp={handleJoyPointerUp}
              onPointerCancel={handleJoyPointerUp}
              className="pointer-events-auto relative flex h-32 w-32 sm:h-36 sm:w-36 items-center justify-center rounded-full border-4 border-white/45 bg-slate-900/35 shadow-xl backdrop-blur-sm touch-game-zone"
            >
              <div className="h-14 w-14 rounded-full border-2 border-white/25" />
              <div
                className={`absolute h-14 w-14 rounded-full border-4 border-white shadow-lg transition-transform duration-75 ${
                  joyVisual.active ? 'bg-orange-500 scale-105' : 'bg-sky-400/90'
                }`}
                style={{
                  transform: `translate(${joyVisual.dx * 42}px, ${joyVisual.dy * 42}px)`,
                }}
              />
            </div>
            <span className="mt-1.5 text-[11px] font-bold text-white drop-shadow">MOVE</span>
          </div>

          {/* Right Side: Shoot, Jump, Reload Cluster */}
          <div className="pointer-events-none absolute bottom-5 right-5 sm:bottom-7 sm:right-8 z-20 flex items-end gap-3.5">
            {/* Jump & Reload Column */}
            <div className="pointer-events-auto flex flex-col items-center gap-3">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  soundFx.unlock();
                  pendingJumpRef.current = true;
                }}
                className="flex h-14 w-14 sm:h-16 sm:w-16 flex-col items-center justify-center rounded-full border-3 border-white bg-cyan-500 text-white shadow-lg active:scale-90 transition-transform"
              >
                <ArrowUp className="w-6 h-6 stroke-[3]" />
                <span className="text-[9px] font-extrabold leading-none">JUMP</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  soundFx.unlock();
                  pendingReloadRef.current = true;
                }}
                className={`flex h-14 w-14 sm:h-16 sm:w-16 flex-col items-center justify-center rounded-full border-3 border-white text-slate-950 shadow-lg active:scale-90 transition-transform ${
                  isReloading ? 'bg-amber-300 animate-pulse' : 'bg-amber-400'
                }`}
              >
                <RotateCw className={`w-5 h-5 stroke-[2.6] ${isReloading ? 'animate-spin' : ''}`} />
                <span className="font-mono-hud text-[10px] font-extrabold leading-none mt-0.5">
                  {isReloading ? '...' : `${me?.ammo ?? 30}`}
                </span>
              </button>
            </div>

            {/* Big Shoot Trigger */}
            <div className="pointer-events-auto flex flex-col items-center">
              <button
                type="button"
                onPointerDown={handleShootDown}
                onPointerMove={handleShootMove}
                onPointerUp={handleShootUp}
                onPointerCancel={handleShootUp}
                className="flex h-24 w-24 sm:h-28 sm:w-28 flex-col items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-orange-500 to-rose-600 text-white shadow-2xl active:scale-95 transition-transform touch-game-zone"
              >
                <Crosshair className="w-10 h-10 stroke-[2.6]" />
                <span className="mt-0.5 font-display text-xs font-bold tracking-wide">SHOOT</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* Victory / Defeat Match Summary Overlay */}
      {(snapshot.status === 'victory' || snapshot.status === 'defeat') && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border-4 border-white bg-white p-6 text-center shadow-2xl">
            <div
              className={`mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl ${
                snapshot.status === 'victory'
                  ? 'bg-amber-100 text-amber-600'
                  : 'bg-rose-100 text-rose-600'
              }`}
            >
              {snapshot.status === 'victory' ? (
                <Trophy className="w-9 h-9" />
              ) : (
                <Skull className="w-9 h-9" />
              )}
            </div>

            <h2 className="font-display text-3xl font-bold text-slate-900">
              {snapshot.status === 'victory' ? 'Booyah! Victory!' : 'Squad Eliminated'}
            </h2>
            <p className="mt-1 text-sm font-medium text-slate-600">
              {snapshot.status === 'victory'
                ? 'All 3 enemy waves cleared! You earned +1 Win Point.'
                : 'The enemy waves overwhelmed your squad. Try again!'}
            </p>

            {snapshot.status === 'victory' && (
              <div className="mt-4 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-emerald-900">
                <div className="text-xs font-bold text-emerald-700">Rank Progression</div>
                <div className="mt-0.5 font-display text-lg font-bold">
                  Level {currentLevel} / 10 · {winPoints} Win {winPoints === 1 ? 'Point' : 'Points'}
                </div>
              </div>
            )}

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-3 text-slate-800">
              <div>
                <div className="text-[11px] font-semibold text-slate-500">Score</div>
                <div className="font-mono-hud text-lg font-bold">{snapshot.teamScore}</div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-slate-500">Kills</div>
                <div className="font-mono-hud text-lg font-bold">{snapshot.teamKills}</div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-slate-500">Time Left</div>
                <div className="font-mono-hud text-lg font-bold">{timerLabel}</div>
              </div>
            </div>

            <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={onPlayAgain}
                className="flex-1 rounded-2xl bg-orange-500 px-5 py-3 font-display text-base font-bold text-white shadow-md hover:bg-orange-600 active:scale-[0.98] transition-all whitespace-nowrap"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={onExitToLobby}
                className="flex-1 rounded-2xl bg-slate-100 px-5 py-3 font-display text-base font-bold text-slate-800 hover:bg-slate-200 active:scale-[0.98] transition-all whitespace-nowrap"
              >
                Back to Lobby
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

function drawCartoonPlayer(
  ctx: CanvasRenderingContext2D,
  p: PlayerState,
  isLocal: boolean
): void {
  const palette = SKINS[p.skin] || SKINS.blaze;
  const radius = 20;

  ctx.save();
  // Ground shadow (stays on ground when jumping!)
  const shadowScale = Math.max(0.55, 1 - p.jumpHeight * 0.008);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 18, radius * 0.9 * shadowScale, radius * 0.44 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (!p.isAlive) {
    ctx.globalAlpha = 0.45;
  }

  // Lift character vertically during jump
  const liftY = p.y - p.jumpHeight * 0.55;
  const scale = 1 + p.jumpHeight * 0.0035;

  ctx.translate(p.x, liftY);
  ctx.scale(scale, scale);

  // Local player ring indicator
  if (isLocal) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Animated cartoon boots
  const stride = Math.sin(p.walkPhase) * 6;
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(-7, 13 + stride * 0.5, 5.5, 0, Math.PI * 2);
  ctx.arc(7, 13 - stride * 0.5, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Gun & aiming arm
  ctx.save();
  ctx.rotate(p.aimAngle);
  // Backpack behind opposite side of aim
  ctx.fillStyle = '#78350F';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-22, -10, 10, 20, 4);
  ctx.fill();
  ctx.stroke();

  // Cartoon rifle
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.roundRect(8, -5, 23, 10, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = palette.accent;
  ctx.fillRect(14, -3, 7, 6);
  ctx.restore();

  // Body vest
  ctx.fillStyle = palette.vest;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Helmet & visor goggles
  ctx.fillStyle = palette.helmet;
  ctx.beginPath();
  ctx.arc(0, -3, radius * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const gx = Math.cos(p.aimAngle) * 5;
  const gy = Math.sin(p.aimAngle) * 5;
  ctx.fillStyle = '#E0F2FE';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(gx - 8, gy - 7, 16, 8, 4);
  ctx.fill();
  ctx.stroke();

  // Player Name Tag above head
  ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 3.5;
  ctx.strokeText(p.name, 0, -radius - 11);
  ctx.fillStyle = isLocal ? '#FEF08A' : '#FFFFFF';
  ctx.fillText(p.name, 0, -radius - 11);

  ctx.restore();
}
