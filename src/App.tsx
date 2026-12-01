/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { LobbyView } from './components/LobbyView';
import {
  getLevelFromWinPoints,
  type ClientToServerMessage,
  type GameEvent,
  type PlayerInputMessage,
  type RoomSnapshot,
  type ServerToClientMessage,
  type SkinId,
} from './shared/gameTypes';
import { buildSingleHtmlGame } from './utils/exportSingleHtml';
import { LocalSoloEngine } from './utils/localEngine';
import { soundFx } from './utils/soundFx';

const WIN_POINTS_KEY = 'island_royale_win_points';
const PLAYER_NAME_KEY = 'island_royale_player_name';
const PLAYER_SKIN_KEY = 'island_royale_player_skin';

function getInitialWinPoints(): number {
  try {
    const raw = localStorage.getItem(WIN_POINTS_KEY);
    return Math.max(0, Number.parseInt(raw || '0', 10) || 0);
  } catch {
    return 0;
  }
}

export default function App() {
  const [winPoints, setWinPoints] = useState<number>(getInitialWinPoints);
  const currentLevel = getLevelFromWinPoints(winPoints);
  const [selectedPlayLevel, setSelectedPlayLevel] = useState<number>(currentLevel);

  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return localStorage.getItem(PLAYER_NAME_KEY) || 'BlazeHero';
    } catch {
      return 'BlazeHero';
    }
  });

  const [skin, setSkin] = useState<SkinId>(() => {
    try {
      const s = localStorage.getItem(PLAYER_SKIN_KEY) as SkinId | null;
      return s || 'blaze';
    } catch {
      return 'blaze';
    }
  });

  const [joinCodeInput, setJoinCodeInput] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase().slice(0, 5);
  });

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  // Active game state (either Solo LocalEngine or Multiplayer WebSocket snapshot)
  const [mode, setMode] = useState<'lobby' | 'solo' | 'multiplayer'>('lobby');
  const [roomSnapshot, setRoomSnapshot] = useState<RoomSnapshot | null>(null);
  const [localPlayerId, setLocalPlayerId] = useState<string>('local-player');
  const [latestEvents, setLatestEvents] = useState<GameEvent[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const soloEngineRef = useRef<LocalSoloEngine | null>(null);
  const soloInputRef = useRef<PlayerInputMessage>({
    type: 'input',
    dx: 0,
    dy: 0,
    aimAngle: 0,
    shooting: false,
  });
  const victoryAwardedRef = useRef<boolean>(false);

  // Sync winPoints to localStorage & unlock higher level automatically
  const awardWinPoint = useCallback(() => {
    setWinPoints((prev) => {
      const next = prev + 1;
      try {
        localStorage.setItem(WIN_POINTS_KEY, String(next));
      } catch {
        // ignore storage restrictions
      }
      const nextLvl = getLevelFromWinPoints(next);
      setSelectedPlayLevel(nextLvl);
      return next;
    });
  }, []);

  const handleChangeName = (name: string) => {
    setPlayerName(name);
    try {
      localStorage.setItem(PLAYER_NAME_KEY, name);
    } catch {
      // ignore
    }
  };

  const handleChangeSkin = (newSkin: SkinId) => {
    setSkin(newSkin);
    try {
      localStorage.setItem(PLAYER_SKIN_KEY, newSkin);
    } catch {
      // ignore
    }
  };

  // Check if match just transitioned to victory to award +1 Win Point
  useEffect(() => {
    if (!roomSnapshot) return;
    if (roomSnapshot.status === 'playing') {
      victoryAwardedRef.current = false;
    } else if (roomSnapshot.status === 'victory' && !victoryAwardedRef.current) {
      victoryAwardedRef.current = true;
      awardWinPoint();
    }
  }, [roomSnapshot, awardWinPoint]);

  // Solo 60fps simulation loop
  useEffect(() => {
    if (mode !== 'solo') return;
    let rafId = 0;
    let lastTime = performance.now();

    const stepLoop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const engine = soloEngineRef.current;
      if (engine) {
        const events = engine.step(dt, soloInputRef.current);
        // Clear one-shot triggers after consuming
        soloInputRef.current.jump = false;
        soloInputRef.current.reload = false;

        setRoomSnapshot({
          ...engine.snapshot,
          players: engine.snapshot.players.map((p) => ({ ...p })),
          enemies: engine.snapshot.enemies.map((e) => ({ ...e })),
          bullets: engine.snapshot.bullets.map((b) => ({ ...b })),
          pickups: engine.snapshot.pickups.map((pk) => ({ ...pk })),
          crates: engine.snapshot.crates.map((c) => ({ ...c })),
        });
        if (events.length > 0) {
          setLatestEvents(events);
        }
      }
      rafId = requestAnimationFrame(stepLoop);
    };

    rafId = requestAnimationFrame(stepLoop);
    return () => cancelAnimationFrame(rafId);
  }, [mode]);

  const closeSocket = useCallback(() => {
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => closeSocket();
  }, [closeSocket]);

  const sendWs = useCallback((msg: ClientToServerMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const connectAndSend = useCallback(
    (initialMsg: ClientToServerMessage) => {
      setErrorMessage(null);
      setConnecting(true);
      closeSocket();

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnecting(false);
        ws.send(JSON.stringify(initialMsg));
      };

      ws.onmessage = (ev) => {
        let data: ServerToClientMessage;
        try {
          data = JSON.parse(ev.data) as ServerToClientMessage;
        } catch {
          return;
        }

        if (data.type === 'error') {
          setErrorMessage(data.message);
          setConnecting(false);
          return;
        }

        if (data.type === 'joined') {
          setLocalPlayerId(data.playerId);
          setRoomSnapshot(data.snapshot);
          if (data.snapshot.status === 'playing') {
            setMode('multiplayer');
          }
          return;
        }

        if (data.type === 'state') {
          setRoomSnapshot(data.snapshot);
          if (data.events.length > 0) {
            setLatestEvents(data.events);
          }
          if (data.snapshot.status === 'playing') {
            setMode('multiplayer');
          }
        }
      };

      ws.onerror = () => {
        setConnecting(false);
        setErrorMessage('Could not connect to multiplayer server. Try Solo mode or refresh.');
      };

      ws.onclose = () => {
        setConnecting(false);
      };
    },
    [closeSocket]
  );

  const handlePlaySolo = () => {
    closeSocket();
    setErrorMessage(null);
    victoryAwardedRef.current = false;
    const engine = new LocalSoloEngine(playerName.trim() || 'BlazeHero', skin, selectedPlayLevel);
    soloEngineRef.current = engine;
    setLocalPlayerId('local-player');
    setRoomSnapshot({ ...engine.snapshot });
    setLatestEvents([]);
    setMode('solo');
  };

  const handleCreateRoom = () => {
    connectAndSend({
      type: 'create_room',
      name: playerName.trim() || 'Hero',
      skin,
      level: selectedPlayLevel,
    });
  };

  const handleJoinRoom = (code: string) => {
    const clean = code.trim().toUpperCase();
    if (clean.length < 3) {
      setErrorMessage('Enter a valid Room Code from your friend.');
      return;
    }
    connectAndSend({
      type: 'join_room',
      roomCode: clean,
      name: playerName.trim() || 'Friend',
      skin,
      level: selectedPlayLevel,
    });
  };

  const handleStartRoomMatch = () => {
    victoryAwardedRef.current = false;
    sendWs({ type: 'start_match' });
  };

  const handleLeaveRoom = () => {
    sendWs({ type: 'leave_room' });
    closeSocket();
    setRoomSnapshot(null);
    setMode('lobby');
  };

  const handleInputChange = useCallback(
    (input: PlayerInputMessage) => {
      if (mode === 'solo') {
        soloInputRef.current = {
          ...input,
          jump: soloInputRef.current.jump || input.jump,
          reload: soloInputRef.current.reload || input.reload,
        };
      } else if (mode === 'multiplayer') {
        sendWs(input);
      }
    },
    [mode, sendWs]
  );

  const handlePlayAgain = () => {
    soundFx.unlock();
    soundFx.playClick();
    victoryAwardedRef.current = false;
    if (mode === 'solo') {
      const engine = new LocalSoloEngine(playerName.trim() || 'BlazeHero', skin, selectedPlayLevel);
      soloEngineRef.current = engine;
      setRoomSnapshot({ ...engine.snapshot });
      setLatestEvents([]);
    } else if (mode === 'multiplayer') {
      sendWs({ type: 'restart_match', level: selectedPlayLevel });
    }
  };

  const handleExitToLobby = () => {
    soundFx.playClick();
    if (mode === 'multiplayer') {
      sendWs({ type: 'leave_room' });
      closeSocket();
    }
    soloEngineRef.current = null;
    setRoomSnapshot(null);
    setMode('lobby');
  };

  const handleExportSingleHtml = () => {
    soundFx.playClick();
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const html = buildSingleHtmlGame(wsUrl);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'win-fire-mobile.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (mode !== 'lobby' && roomSnapshot) {
    return (
      <GameCanvas
        snapshot={roomSnapshot}
        localPlayerId={localPlayerId}
        events={latestEvents}
        winPoints={winPoints}
        currentLevel={currentLevel}
        isMultiplayer={mode === 'multiplayer'}
        onInputChange={handleInputChange}
        onPlayAgain={handlePlayAgain}
        onExitToLobby={handleExitToLobby}
      />
    );
  }

  return (
    <LobbyView
      playerName={playerName}
      onChangeName={handleChangeName}
      skin={skin}
      onChangeSkin={handleChangeSkin}
      winPoints={winPoints}
      currentLevel={currentLevel}
      selectedPlayLevel={selectedPlayLevel}
      onChangePlayLevel={setSelectedPlayLevel}
      roomSnapshot={roomSnapshot}
      localPlayerId={localPlayerId}
      joinCodeInput={joinCodeInput}
      onChangeJoinCodeInput={setJoinCodeInput}
      errorMessage={errorMessage}
      connecting={connecting}
      onPlaySolo={handlePlaySolo}
      onCreateRoom={handleCreateRoom}
      onJoinRoom={handleJoinRoom}
      onStartRoomMatch={handleStartRoomMatch}
      onLeaveRoom={handleLeaveRoom}
      onExportSingleHtml={handleExportSingleHtml}
    />
  );
}
