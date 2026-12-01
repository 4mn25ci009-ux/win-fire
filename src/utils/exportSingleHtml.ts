import { LEVEL_CONFIGS, SKINS } from '../shared/gameTypes';
import {
  ENEMY_SPAWN_POINTS,
  HOUSES,
  MAP_HEIGHT,
  MAP_MARGIN,
  MAP_WIDTH,
  PLAYER_SPAWN_POINTS,
  ROAD_STRIPS,
  TREES,
} from '../shared/mapData';

export function buildSingleHtmlGame(wsOriginUrl: string): string {
  const mapJson = JSON.stringify({
    MAP_WIDTH,
    MAP_HEIGHT,
    MAP_MARGIN,
    HOUSES,
    TREES,
    ROAD_STRIPS,
    PLAYER_SPAWN_POINTS,
    ENEMY_SPAWN_POINTS,
    SKINS,
    LEVEL_CONFIGS,
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
<title>Win Fire — Mobile Shooter</title>
<style>
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; }
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; font-family: system-ui, -apple-system, sans-serif; background: #0ea5e9; color: #0f172a; }
  .hidden { display: none !important; }
  #lobby { position: fixed; inset: 0; overflow-y: auto; background: linear-gradient(160deg, #38bdf8 0%, #22d3ee 45%, #4ade80 100%); display: flex; align-items: center; justify-content: center; padding: 16px; }
  .card { width: 100%; max-width: 440px; background: #ffffff; border-radius: 24px; padding: 20px; box-shadow: 0 20px 50px rgba(15, 23, 42, 0.25); border: 4px solid #ffffff; }
  h1 { margin: 0; font-size: 28px; font-weight: 900; color: #0f172a; letter-spacing: -0.5px; }
  .sub { margin: 4px 0 14px; font-size: 13px; color: #475569; font-weight: 600; }
  .rank-box { background: #fef3c7; border: 2px solid #f59e0b; border-radius: 16px; padding: 12px 14px; margin-bottom: 14px; }
  .rank-top { display: flex; justify-content: space-between; font-weight: 800; font-size: 14px; color: #92400e; }
  .bar-bg { height: 10px; background: #fde68a; border-radius: 99px; overflow: hidden; margin-top: 8px; }
  .bar-fill { height: 100%; background: #f97316; transition: width 0.3s; }
  label { display: block; font-size: 12px; font-weight: 700; color: #334155; margin: 10px 0 6px; }
  input { width: 100%; padding: 11px 14px; border-radius: 12px; border: 2px solid #cbd5e1; font-size: 15px; font-weight: 700; outline: none; }
  input:focus { border-color: #f97316; }
  .skins { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
  .skin-btn { border: 2px solid #e2e8f0; border-radius: 12px; padding: 8px 4px; background: #f8fafc; font-size: 11px; font-weight: 800; cursor: pointer; text-align: center; }
  .skin-btn.active { border-color: #0f172a; background: #ffedd5; }
  .swatch { width: 22px; height: 22px; border-radius: 50%; margin: 0 auto 4px; border: 2px solid #0f172a; }
  .btn { width: 100%; border: none; border-radius: 14px; padding: 13px; font-size: 15px; font-weight: 800; cursor: pointer; margin-top: 8px; }
  .btn-play { background: #f97316; color: #fff; box-shadow: 0 5px 0 #c2410c; }
  .btn-mp { background: #0284c7; color: #fff; box-shadow: 0 5px 0 #0369a1; }
  .btn-join { background: #10b981; color: #fff; }
  .row { display: flex; gap: 8px; margin-top: 8px; }
  .row input { flex: 1; text-transform: uppercase; letter-spacing: 2px; text-align: center; }
  #err { color: #dc2626; font-size: 12px; font-weight: 700; margin-top: 6px; }
  #wait-room { margin-top: 12px; background: #f1f5f9; border-radius: 14px; padding: 12px; }
  #game-wrap { position: fixed; inset: 0; touch-action: none; }
  canvas { display: block; width: 100%; height: 100%; }
  .hud { position: fixed; top: 8px; left: 8px; right: 8px; display: flex; justify-content: space-between; align-items: center; gap: 6px; pointer-events: none; z-index: 10; }
  .hud-pill { pointer-events: auto; background: rgba(15, 23, 42, 0.82); color: #fff; border-radius: 14px; padding: 6px 10px; display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 700; }
  .hp-wrap { width: 92px; }
  .hp-bg { height: 8px; background: #334155; border-radius: 99px; overflow: hidden; margin-top: 3px; }
  .hp-fill { height: 100%; background: #4ade80; }
  .joy-zone { position: fixed; left: 18px; bottom: 20px; width: 126px; height: 126px; border-radius: 50%; border: 4px solid rgba(255,255,255,0.45); background: rgba(15,23,42,0.32); display: flex; align-items: center; justify-content: center; touch-action: none; z-index: 20; }
  .joy-knob { width: 54px; height: 54px; border-radius: 50%; background: #38bdf8; border: 4px solid #fff; pointer-events: none; }
  .ctrl-right { position: fixed; right: 18px; bottom: 20px; display: flex; align-items: flex-end; gap: 12px; z-index: 20; }
  .ctrl-col { display: flex; flex-direction: column; gap: 10px; }
  .act-btn { width: 56px; height: 56px; border-radius: 50%; border: 3px solid #fff; color: #fff; font-weight: 900; font-size: 10px; display: flex; flex-direction: column; align-items: center; justify-content: center; touch-action: none; }
  .btn-jump { background: #06b6d4; }
  .btn-reload { background: #f59e0b; color: #0f172a; }
  .btn-shoot { width: 96px; height: 96px; border-radius: 50%; border: 4px solid #fff; background: linear-gradient(135deg, #f97316, #e11d48); color: #fff; font-weight: 900; font-size: 13px; touch-action: none; }
  #modal { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.68); display: flex; align-items: center; justify-content: center; padding: 16px; z-index: 30; }
  .m-card { width: 100%; max-width: 360px; background: #fff; border-radius: 24px; padding: 22px; text-align: center; }
</style>
</head>
<body>
<div id="lobby">
  <div class="card">
    <h1>Win Fire</h1>
    <p class="sub">Colourful Battle Arena · Levels 1 to 10</p>
    <div class="rank-box">
      <div class="rank-top">
        <span id="rank-lvl">Level 1 / 10</span>
        <span id="rank-pts">0 Win Points</span>
      </div>
      <div class="bar-bg"><div id="rank-bar" class="bar-fill" style="width:0%"></div></div>
    </div>
    <label>Player Name</label>
    <input id="pname" maxlength="12" value="BlazeHero" />
    <label>Character Outfit</label>
    <div class="skins" id="skin-list"></div>
    <button class="btn btn-play" id="btn-solo">Play Solo Now</button>
    <button class="btn btn-mp" id="btn-create">Create Room Code (Friends)</button>
    <div class="row">
      <input id="code-in" maxlength="5" placeholder="CODE" />
      <button class="btn btn-join" id="btn-join" style="margin-top:0;width:auto;padding:0 18px;">Join</button>
    </div>
    <div id="err"></div>
    <div id="wait-room" class="hidden">
      <div style="font-weight:900;font-size:16px;">Room Code: <span id="room-code-txt"></span></div>
      <div id="room-players" style="font-size:13px;margin:6px 0;color:#334155;"></div>
      <button class="btn btn-play" id="btn-start-mp">Start Squad Match</button>
    </div>
  </div>
</div>

<div id="game-wrap" class="hidden">
  <canvas id="cv"></canvas>
  <div class="hud">
    <div class="hud-pill">
      <div class="hp-wrap">
        <div style="display:flex;justify-content:space-between;"><span>HP</span><span id="hud-hp">100/100</span></div>
        <div class="hp-bg"><div id="hud-hp-bar" class="hp-fill" style="width:100%"></div></div>
      </div>
      <span id="hud-wave">Lv.1 W1/3</span>
    </div>
    <div class="hud-pill">
      <span>Score: <b id="hud-score">0</b></span>
      <span>Kills: <b id="hud-kills">0</b></span>
      <span id="hud-time">02:30</span>
      <button id="btn-exit" style="border:none;background:#ef4444;color:#fff;border-radius:8px;padding:4px 8px;font-weight:800;">Exit</button>
    </div>
  </div>
  <div class="joy-zone" id="joy"><div class="joy-knob" id="joy-knob"></div></div>
  <div class="ctrl-right">
    <div class="ctrl-col">
      <button class="act-btn btn-jump" id="btn-jump">JUMP</button>
      <button class="act-btn btn-reload" id="btn-reload">RELOAD<br><span id="ammo-txt">30</span></button>
    </div>
    <button class="btn-shoot" id="btn-shoot">SHOOT</button>
  </div>
</div>

<div id="modal" class="hidden">
  <div class="m-card">
    <h2 id="m-title" style="margin:0 0 6px;font-size:26px;">Victory!</h2>
    <p id="m-desc" style="margin:0 0 14px;color:#475569;font-size:14px;"></p>
    <div id="m-stats" style="font-weight:800;margin-bottom:16px;"></div>
    <button class="btn btn-play" id="btn-again">Play Again</button>
    <button class="btn" id="btn-lobby" style="background:#e2e8f0;">Back to Lobby</button>
  </div>
</div>

<script>
const CFG = ${mapJson};
const WS_URL = ${JSON.stringify(wsOriginUrl)};

let winPoints = Number(localStorage.getItem('ir_win_points') || '0');
let selectedSkin = 'blaze';
let ws = null;
let myId = 'local';
let isMp = false;
let snap = null;
let localEngine = null;
let keys = {};
let joy = { active: false, pid: null, ox: 0, oy: 0, dx: 0, dy: 0 };
let shootTouch = { active: false, pid: null, sx: 0, sy: 0, manual: false, ang: 0 };
let reqJump = false;
let reqReload = false;
let victoryAwarded = false;

const audioCtx = () => {
  if (!window._actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) window._actx = new AC();
  }
  if (window._actx && window._actx.state === 'suspended') window._actx.resume().catch(()=>{});
  return window._actx;
};
function sfxShoot() {
  const c = audioCtx(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(500, c.currentTime);
  o.frequency.exponentialRampToValueAtTime(110, c.currentTime + 0.08);
  g.gain.setValueAtTime(0.2, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.09);
  o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 0.09);
}
function sfxWin() {
  const c = audioCtx(); if (!c) return;
  [523, 659, 784, 1046].forEach((f, i) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(f, c.currentTime + i * 0.11);
    g.gain.setValueAtTime(0.2, c.currentTime + i * 0.11);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + i * 0.11 + 0.3);
    o.connect(g); g.connect(c.destination); o.start(c.currentTime + i * 0.11); o.stop(c.currentTime + i * 0.11 + 0.32);
  });
}

function getLvl() { return Math.min(10, 1 + Math.floor(winPoints)); }
function refreshRankUI() {
  const lvl = getLvl();
  document.getElementById('rank-lvl').textContent = 'Level ' + lvl + ' / 10';
  document.getElementById('rank-pts').textContent = winPoints + ' Win Points';
  document.getElementById('rank-bar').style.width = ((Math.min(9, winPoints) / 9) * 100) + '%';
}
refreshRankUI();

const skinList = document.getElementById('skin-list');
Object.values(CFG.SKINS).forEach(s => {
  const b = document.createElement('button');
  b.className = 'skin-btn' + (s.id === selectedSkin ? ' active' : '');
  b.innerHTML = '<div class="swatch" style="background:' + s.vest + '"></div>' + s.label.split(' ')[0];
  b.onclick = () => {
    selectedSkin = s.id;
    document.querySelectorAll('.skin-btn').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
  };
  skinList.appendChild(b);
});

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function resolveCollisions(x, y, r, crates, jumping) {
  let nx = clamp(x, CFG.MAP_MARGIN + r, CFG.MAP_WIDTH - CFG.MAP_MARGIN - r);
  let ny = clamp(y, CFG.MAP_MARGIN + r, CFG.MAP_HEIGHT - CFG.MAP_MARGIN - r);
  const rects = jumping ? CFG.HOUSES : CFG.HOUSES.concat(crates.filter(c => c.hp > 0));
  for (const rc of rects) {
    const cx = clamp(nx, rc.x, rc.x + rc.w), cy = clamp(ny, rc.y, rc.y + rc.h);
    const dx = nx - cx, dy = ny - cy, d2 = dx*dx + dy*dy;
    if (d2 < r*r && d2 > 0.0001) { const d = Math.sqrt(d2); nx = cx + (dx/d)*r; ny = cy + (dy/d)*r; }
  }
  for (const t of CFG.TREES) {
    const dx = nx - t.x, dy = ny - t.y, m = r + t.trunkRadius, d2 = dx*dx + dy*dy;
    if (d2 < m*m && d2 > 0.0001) { const d = Math.sqrt(d2); nx = t.x + (dx/d)*m; ny = t.y + (dy/d)*m; }
  }
  return { x: nx, y: ny };
}

function createSoloEngine(lvl) {
  const lc = CFG.LEVEL_CONFIGS[lvl - 1];
  const crates = [
    {x:470,y:290,w:48,h:48,hp:60,loot:true},{x:670,y:585,w:48,h:48,hp:60,loot:true},
    {x:1240,y:585,w:48,h:48,hp:60,loot:true},{x:1410,y:295,w:48,h:48,hp:60,loot:false},
    {x:530,y:970,w:48,h:48,hp:60,loot:true},{x:1420,y:1030,w:48,h:48,hp:60,loot:true}
  ];
  const state = {
    roomCode: 'SOLO', status: 'playing', level: lvl, wave: 1, totalWaves: 3,
    timeRemaining: lc.matchDurationSec, teamScore: 0, teamKills: 0,
    players: [{ id:'local', name: document.getElementById('pname').value || 'Hero', skin: selectedSkin, x: 960, y: 700, aimAngle: 0, hp: 100, maxHp: 100, ammo: 30, maxAmmo: 30, reloadingUntil: 0, jumpHeight: 0, jumpVel: 0, isAlive: true, kills: 0, score: 0 }],
    enemies: [], bullets: [], pickups: [], crates
  };
  function spawnW(w) {
    const cnt = lc.enemiesPerWaveBase + (w - 1) * 3;
    for (let i = 0; i < cnt; i++) {
      const sp = CFG.ENEMY_SPAWN_POINTS[(i + w*3) % CFG.ENEMY_SPAWN_POINTS.length];
      const kind = w >= 3 && i % 5 === 0 ? 'heavy' : (w >= 2 && i % 3 === 0 ? 'rifleman' : 'scout');
      const hp = Math.round((kind==='heavy'?140:kind==='rifleman'?75:50) * lc.enemyHpScale);
      const spd = Math.round((kind==='heavy'?88:kind==='rifleman'?115:142) * lc.enemySpeedScale);
      state.enemies.push({ id:'e'+Math.random(), kind, x:sp.x, y:sp.y, aimAngle:0, hp, maxHp:hp, speed:spd, radius:kind==='heavy'?24:19, color:kind==='heavy'?'#EAB308':kind==='rifleman'?'#9333EA':'#EF4444', lastShotAt:Date.now()+800 });
    }
  }
  spawnW(1);
  let lastShot = 0;
  return {
    state,
    step(dt, inp) {
      if (state.status !== 'playing') return;
      const now = Date.now();
      state.timeRemaining = Math.max(0, state.timeRemaining - dt);
      const p = state.players[0];
      if (p.reloadingUntil > 0 && now >= p.reloadingUntil) { p.reloadingUntil = 0; p.ammo = 30; }
      if (inp.reload && !p.reloadingUntil && p.ammo < 30) p.reloadingUntil = now + 1000;
      if (inp.jump && p.jumpHeight <= 0.1) { p.jumpVel = 360; p.jumpHeight = 1; }
      if (p.jumpHeight > 0 || p.jumpVel !== 0) { p.jumpHeight += p.jumpVel*dt; p.jumpVel -= 1450*dt; if (p.jumpHeight<=0){p.jumpHeight=0;p.jumpVel=0;} }
      const pos = resolveCollisions(p.x + inp.dx*250*dt, p.y + inp.dy*250*dt, 20, state.crates, p.jumpHeight > 10);
      p.x = pos.x; p.y = pos.y;
      let aim = inp.aimAngle;
      if (inp.autoAim && state.enemies.length) {
        let bd = 1e9;
        for (const e of state.enemies) { const d = (e.x-p.x)**2+(e.y-p.y)**2; if (d < bd) { bd = d; aim = Math.atan2(e.y-p.y, e.x-p.x); } }
      }
      p.aimAngle = aim;
      if (inp.shooting && !p.reloadingUntil && p.ammo > 0 && now - lastShot > 150) {
        lastShot = now; p.ammo--; sfxShoot();
        state.bullets.push({ fromPlayer:true, x:p.x+Math.cos(aim)*24, y:p.y+Math.sin(aim)*24, vx:Math.cos(aim)*780, vy:Math.sin(aim)*780, damage:25, color:'#FACC15', ttl:1.2 });
        if (p.ammo === 0) p.reloadingUntil = now + 1000;
      }
      for (const e of state.enemies) {
        const d = Math.hypot(p.x-e.x, p.y-e.y), a = Math.atan2(p.y-e.y, p.x-e.x);
        e.aimAngle = a;
        if (d > 190) { const ep = resolveCollisions(e.x+Math.cos(a)*e.speed*dt, e.y+Math.sin(a)*e.speed*dt, e.radius, state.crates, false); e.x=ep.x; e.y=ep.y; }
        if (d < 460 && now - e.lastShotAt > 1400 / lc.enemyFireRateScale) {
          e.lastShotAt = now;
          state.bullets.push({ fromPlayer:false, x:e.x, y:e.y, vx:Math.cos(a)*380, vy:Math.sin(a)*380, damage:9, color:'#FB7185', ttl:1.7 });
        }
      }
      for (let i = state.bullets.length-1; i >= 0; i--) {
        const b = state.bullets[i]; b.x += b.vx*dt; b.y += b.vy*dt; b.ttl -= dt;
        let hit = b.ttl <= 0;
        if (!hit && b.fromPlayer) {
          for (let j = state.enemies.length-1; j >= 0; j--) {
            const e = state.enemies[j];
            if ((b.x-e.x)**2+(b.y-e.y)**2 <= (e.radius+5)**2) {
              e.hp -= b.damage; hit = true;
              if (e.hp <= 0) { state.enemies.splice(j,1); state.teamKills++; state.teamScore += 100; }
              break;
            }
          }
        } else if (!hit && p.jumpHeight <= 20 && (b.x-p.x)**2+(b.y-p.y)**2 <= 24*24) {
          p.hp = Math.max(0, p.hp - b.damage); hit = true;
          if (p.hp <= 0) { p.isAlive = false; state.status = 'defeat'; }
        }
        if (hit) state.bullets.splice(i, 1);
      }
      if (state.timeRemaining <= 0) state.status = 'defeat';
      if (state.enemies.length === 0 && state.status === 'playing') {
        if (state.wave < 3) { state.wave++; spawnW(state.wave); }
        else { state.status = 'victory'; sfxWin(); }
      }
    }
  };
}

function showGame() {
  victoryAwarded = false;
  document.getElementById('lobby').classList.add('hidden');
  document.getElementById('modal').classList.add('hidden');
  document.getElementById('game-wrap').classList.remove('hidden');
}

document.getElementById('btn-solo').onclick = () => {
  isMp = false; myId = 'local';
  localEngine = createSoloEngine(getLvl());
  snap = localEngine.state;
  showGame();
};

function connectWs(onOpen) {
  if (ws && ws.readyState === 1) { onOpen(); return; }
  ws = new WebSocket(WS_URL);
  ws.onopen = onOpen;
  ws.onerror = () => { document.getElementById('err').textContent = 'Server unreachable offline. Use Play Solo Now!'; };
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.type === 'error') document.getElementById('err').textContent = m.message;
    if (m.type === 'joined') {
      myId = m.playerId; snap = m.snapshot;
      document.getElementById('wait-room').classList.remove('hidden');
      document.getElementById('room-code-txt').textContent = m.roomCode;
      document.getElementById('room-players').textContent = m.snapshot.players.map(p => p.name).join(', ');
    }
    if (m.type === 'state') {
      snap = m.snapshot;
      if (snap.status === 'playing' && document.getElementById('game-wrap').classList.contains('hidden')) showGame();
      if (snap.status === 'lobby') document.getElementById('room-players').textContent = snap.players.map(p => p.name).join(', ');
      if (m.events) m.events.forEach(e => { if (e.kind==='shoot' && e.actorId===myId) sfxShoot(); if (e.kind==='victory') sfxWin(); });
    }
  };
}

document.getElementById('btn-create').onclick = () => {
  isMp = true; document.getElementById('err').textContent = '';
  connectWs(() => ws.send(JSON.stringify({ type:'create_room', name: document.getElementById('pname').value || 'Hero', skin: selectedSkin, level: getLvl() })));
};
document.getElementById('btn-join').onclick = () => {
  isMp = true; document.getElementById('err').textContent = '';
  const code = document.getElementById('code-in').value.trim().toUpperCase();
  connectWs(() => ws.send(JSON.stringify({ type:'join_room', roomCode: code, name: document.getElementById('pname').value || 'Friend', skin: selectedSkin, level: getLvl() })));
};
document.getElementById('btn-start-mp').onclick = () => { if (ws) ws.send(JSON.stringify({ type:'start_match' })); };
document.getElementById('btn-exit').onclick = () => {
  if (ws) { ws.close(); ws = null; }
  localEngine = null; snap = null;
  document.getElementById('game-wrap').classList.add('hidden');
  document.getElementById('modal').classList.add('hidden');
  document.getElementById('lobby').classList.remove('hidden');
};
document.getElementById('btn-lobby').onclick = document.getElementById('btn-exit').onclick;
document.getElementById('btn-again').onclick = () => {
  if (isMp && ws) { ws.send(JSON.stringify({ type:'restart_match', level: getLvl() })); document.getElementById('modal').classList.add('hidden'); }
  else { localEngine = createSoloEngine(getLvl()); snap = localEngine.state; showGame(); }
};

window.addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; if (e.key === ' ') reqJump = true; if (e.key.toLowerCase() === 'r') reqReload = true; });
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

const joyEl = document.getElementById('joy'), knobEl = document.getElementById('joy-knob');
joyEl.onpointerdown = e => { e.preventDefault(); joyEl.setPointerCapture(e.pointerId); const r = joyEl.getBoundingClientRect(); joy = { active:true, pid:e.pointerId, ox:r.left+r.width/2, oy:r.top+r.height/2, dx:0, dy:0 }; };
joyEl.onpointermove = e => {
  if (!joy.active || joy.pid !== e.pointerId) return;
  const rx = e.clientX - joy.ox, ry = e.clientY - joy.oy, d = Math.hypot(rx, ry), c = Math.min(42, d), a = Math.atan2(ry, rx);
  joy.dx = d > 2 ? Math.cos(a)*c/42 : 0; joy.dy = d > 2 ? Math.sin(a)*c/42 : 0;
  knobEl.style.transform = 'translate(' + (joy.dx*40) + 'px,' + (joy.dy*40) + 'px)';
};
joyEl.onpointerup = joyEl.onpointercancel = () => { joy.active = false; joy.dx = 0; joy.dy = 0; knobEl.style.transform = ''; };

const shootBtn = document.getElementById('btn-shoot');
shootBtn.onpointerdown = e => { e.preventDefault(); shootBtn.setPointerCapture(e.pointerId); shootTouch = { active:true, pid:e.pointerId, sx:e.clientX, sy:e.clientY, manual:false, ang:0 }; };
shootBtn.onpointermove = e => {
  if (!shootTouch.active || shootTouch.pid !== e.pointerId) return;
  const dx = e.clientX - shootTouch.sx, dy = e.clientY - shootTouch.sy;
  if (Math.hypot(dx, dy) > 14) { shootTouch.manual = true; shootTouch.ang = Math.atan2(dy, dx); }
};
shootBtn.onpointerup = shootBtn.onpointercancel = () => { shootTouch.active = false; };
document.getElementById('btn-jump').onpointerdown = e => { e.preventDefault(); reqJump = true; };
document.getElementById('btn-reload').onpointerdown = e => { e.preventDefault(); reqReload = true; };

const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  if (snap) {
    let dx = joy.active ? joy.dx : 0, dy = joy.active ? joy.dy : 0;
    if (keys.w || keys.arrowup) dy -= 1; if (keys.s || keys.arrowdown) dy += 1;
    if (keys.a || keys.arrowleft) dx -= 1; if (keys.d || keys.arrowright) dx += 1;
    const inp = { type:'input', dx, dy, aimAngle: shootTouch.manual ? shootTouch.ang : Math.atan2(dy||0.01, dx||1), shooting: shootTouch.active || keys.f, jump: reqJump, reload: reqReload, autoAim: shootTouch.active && !shootTouch.manual };
    reqJump = false; reqReload = false;
    if (localEngine) localEngine.step(dt, inp);
    else if (ws && ws.readyState === 1) ws.send(JSON.stringify(inp));

    const w = window.innerWidth, h = window.innerHeight;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const me = snap.players.find(p => p.id === myId) || snap.players[0];
    const cx = (me ? me.x : 1000) - w/2, cy = (me ? me.y : 700) - h/2;
    ctx.fillStyle = '#0ea5e9'; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.translate(-cx, -cy);
    ctx.fillStyle = '#fde68a'; ctx.fillRect(38, 38, CFG.MAP_WIDTH-76, CFG.MAP_HEIGHT-76);
    ctx.fillStyle = '#4ade80'; ctx.fillRect(CFG.MAP_MARGIN, CFG.MAP_MARGIN, CFG.MAP_WIDTH-140, CFG.MAP_HEIGHT-140);
    ctx.fillStyle = '#e2e8f0'; CFG.ROAD_STRIPS.forEach(r => ctx.fillRect(r.x, r.y, r.w, r.h));
    snap.crates.forEach(c => { if (c.hp > 0) { ctx.fillStyle='#d97706'; ctx.fillRect(c.x, c.y, c.w, c.h); ctx.strokeStyle='#451a03'; ctx.lineWidth=3; ctx.strokeRect(c.x, c.y, c.w, c.h); } });
    CFG.HOUSES.forEach(hs => { ctx.fillStyle=hs.wallColor; ctx.fillRect(hs.x, hs.y, hs.w, hs.h); ctx.fillStyle=hs.roofColor; ctx.fillRect(hs.x-4, hs.y-4, hs.w+8, hs.h-12); ctx.strokeStyle='#1e293b'; ctx.lineWidth=3; ctx.strokeRect(hs.x-4, hs.y-4, hs.w+8, hs.h-12); });
    snap.bullets.forEach(b => { ctx.fillStyle=b.color; ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, Math.PI*2); ctx.fill(); });
    snap.enemies.forEach(e => { ctx.fillStyle=e.color; ctx.beginPath(); ctx.arc(e.x, e.y, e.radius, 0, Math.PI*2); ctx.fill(); ctx.strokeStyle='#0f172a'; ctx.lineWidth=3; ctx.stroke(); });
    snap.players.forEach(p => {
      const sk = CFG.SKINS[p.skin] || CFG.SKINS.blaze;
      ctx.fillStyle = sk.vest; ctx.beginPath(); ctx.arc(p.x, p.y - p.jumpHeight*0.5, 20, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle='#0f172a'; ctx.lineWidth=3; ctx.stroke();
    });
    CFG.TREES.forEach(t => { ctx.fillStyle='#16a34a'; ctx.beginPath(); ctx.arc(t.x, t.y, t.canopyRadius, 0, Math.PI*2); ctx.fill(); });
    ctx.restore();

    if (me) {
      document.getElementById('hud-hp').textContent = Math.round(me.hp) + '/' + me.maxHp;
      document.getElementById('hud-hp-bar').style.width = Math.max(0, me.hp) + '%';
      document.getElementById('ammo-txt').textContent = me.ammo;
    }
    document.getElementById('hud-wave').textContent = 'Lv.' + snap.level + ' W' + snap.wave + '/3';
    document.getElementById('hud-score').textContent = snap.teamScore;
    document.getElementById('hud-kills').textContent = snap.teamKills;
    const sec = Math.ceil(snap.timeRemaining);
    document.getElementById('hud-time').textContent = String(Math.floor(sec/60)).padStart(2,'0') + ':' + String(sec%60).padStart(2,'0');

    if ((snap.status === 'victory' || snap.status === 'defeat') && document.getElementById('modal').classList.contains('hidden')) {
      if (snap.status === 'victory' && !victoryAwarded) {
        victoryAwarded = true; winPoints += 1;
        localStorage.setItem('ir_win_points', String(winPoints));
        refreshRankUI();
      }
      document.getElementById('m-title').textContent = snap.status === 'victory' ? 'Booyah! Victory!' : 'Squad Eliminated';
      document.getElementById('m-desc').textContent = snap.status === 'victory' ? '+1 Win Point earned! Level ' + getLvl() + ' / 10' : 'Try again!';
      document.getElementById('m-stats').textContent = 'Score: ' + snap.teamScore + ' · Kills: ' + snap.teamKills;
      document.getElementById('modal').classList.remove('hidden');
    }
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
</script>
</body>
</html>`;
}
