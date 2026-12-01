import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Gamepad2,
  Play,
  Share2,
  Shield,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  LEVEL_CONFIGS,
  SKINS,
  type RoomSnapshot,
  type SkinId,
} from '../shared/gameTypes';
import { soundFx } from '../utils/soundFx';

interface LobbyViewProps {
  playerName: string;
  onChangeName: (name: string) => void;
  skin: SkinId;
  onChangeSkin: (skin: SkinId) => void;
  winPoints: number;
  currentLevel: number;
  selectedPlayLevel: number;
  onChangePlayLevel: (lvl: number) => void;
  roomSnapshot: RoomSnapshot | null;
  localPlayerId: string;
  joinCodeInput: string;
  onChangeJoinCodeInput: (code: string) => void;
  errorMessage: string | null;
  connecting: boolean;
  onPlaySolo: () => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onStartRoomMatch: () => void;
  onLeaveRoom: () => void;
  onExportSingleHtml: () => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  playerName,
  onChangeName,
  skin,
  onChangeSkin,
  winPoints,
  currentLevel,
  selectedPlayLevel,
  onChangePlayLevel,
  roomSnapshot,
  localPlayerId,
  joinCodeInput,
  onChangeJoinCodeInput,
  errorMessage,
  connecting,
  onPlaySolo,
  onCreateRoom,
  onJoinRoom,
  onStartRoomMatch,
  onLeaveRoom,
  onExportSingleHtml,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [muted, setMuted] = useState(soundFx.isMuted());

  const lvlCfg = LEVEL_CONFIGS[Math.max(0, Math.min(9, selectedPlayLevel - 1))];
  const progressPct = Math.min(100, Math.round((Math.min(9, winPoints) / 9) * 100));

  const copyCode = () => {
    if (!roomSnapshot) return;
    navigator.clipboard?.writeText(roomSnapshot.roomCode).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const copyInviteLink = () => {
    if (!roomSnapshot) return;
    const url = `${window.location.origin}?room=${roomSnapshot.roomCode}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const toggleSound = () => {
    const next = !muted;
    soundFx.setMuted(next);
    setMuted(next);
    if (!next) soundFx.playClick();
  };

  const isHost = roomSnapshot
    ? roomSnapshot.players.some((p) => p.id === localPlayerId && p.isHost)
    : false;

  return (
    <div className="min-h-[100dvh] bg-gradient-to-br from-sky-400 via-cyan-300 to-emerald-300 px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto max-w-6xl">
        {/* Compact Top Header */}
        <header className="mb-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-500 text-white shadow-md">
              <Gamepad2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Win Fire
              </h1>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                <span>Battle Arena</span>
                <span aria-hidden="true">·</span>
                <span>Levels 1–10</span>
                <span aria-hidden="true">·</span>
                <span>Mobile &amp; Squad Co-Op</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExportSingleHtml}
              className="flex items-center gap-2 rounded-xl bg-white/90 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-slate-900 shadow-sm hover:bg-white transition-colors whitespace-nowrap"
              title="Download standalone single HTML file for Android phone"
            >
              <Download className="h-4 w-4 text-orange-600" />
              <span className="hidden sm:inline">Download Single HTML</span>
              <span className="sm:hidden">HTML</span>
            </button>
            <button
              type="button"
              onClick={toggleSound}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/90 text-slate-900 shadow-sm hover:bg-white transition-colors"
            >
              {muted ? (
                <VolumeX className="h-5 w-5 text-rose-600" />
              ) : (
                <Volume2 className="h-5 w-5 text-emerald-700" />
              )}
            </button>
          </div>
        </header>

        {/* Main 2-Column Desktop / Stacked Mobile Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Column: Hero Art + Rank & Controls Overview */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            <div className="relative overflow-hidden rounded-3xl border-4 border-white bg-sky-600 shadow-xl min-h-[220px] sm:min-h-[300px] flex-1">
              {!imgFailed ? (
                <img
                  src="/src/assets/images/win_fire_hero_1796130018301.jpg"
                  alt="Win Fire colourful tropical battleground squad hero"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[260px] flex-col items-center justify-center bg-gradient-to-br from-orange-400 via-amber-300 to-sky-500 p-8 text-center text-white">
                  <Gamepad2 className="h-16 w-16 mb-3" />
                  <p className="font-display text-2xl font-bold">Win Fire Battleground</p>
                </div>
              )}

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-5 text-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-amber-300">
                      Squad Wave Survival · Houses, Trees &amp; Loot Crates
                    </p>
                    <h2 className="font-display text-xl sm:text-2xl font-bold">
                      Drop in, clear 3 enemy waves, and earn Win Points
                    </h2>
                  </div>
                </div>
              </div>
            </div>

            {/* Level 1-10 & Win Points Progression Card */}
            <div className="rounded-3xl border-4 border-white bg-white p-5 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-orange-600">
                    <Shield className="h-4 w-4" />
                    <span>Win Points Progression (1 Win = +1 Point)</span>
                  </div>
                  <h3 className="mt-0.5 font-display text-2xl font-bold text-slate-900">
                    Level {currentLevel} <span className="text-slate-400 text-lg">/ 10</span>
                  </h3>
                </div>
                <div className="text-right">
                  <div className="font-mono-hud text-xl font-bold text-slate-900">
                    {winPoints} {winPoints === 1 ? 'Point' : 'Points'}
                  </div>
                  <div className="text-xs font-semibold text-slate-500">
                    {currentLevel >= 10 ? 'Max Level Reached' : `${Math.max(0, 9 - winPoints)} wins to Level 10`}
                  </div>
                </div>
              </div>

              <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {/* Level Selector (Play at any unlocked level 1..currentLevel) */}
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs font-bold text-slate-600 mb-2">
                  <span>Active Match Difficulty (Unlocked: Lv.1 – Lv.{currentLevel})</span>
                  <span className="font-mono-hud text-orange-600">
                    Enemy HP {lvlCfg.enemyHpScale}x · Speed {lvlCfg.enemySpeedScale}x
                  </span>
                </div>
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                  {LEVEL_CONFIGS.map((cfg) => {
                    const unlocked = cfg.level <= currentLevel;
                    const active = selectedPlayLevel === cfg.level;
                    return (
                      <button
                        key={cfg.level}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => {
                          soundFx.playClick();
                          onChangePlayLevel(cfg.level);
                        }}
                        className={`h-10 rounded-xl font-mono-hud text-xs font-bold transition-all ${
                          active
                            ? 'bg-orange-500 text-white shadow-md scale-105'
                            : unlocked
                              ? 'bg-slate-100 text-slate-800 hover:bg-orange-100'
                              : 'bg-slate-50 text-slate-300 cursor-not-allowed'
                        }`}
                      >
                        L{cfg.level}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Squad Setup, Solo Play & Multiplayer Room Code */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <div className="rounded-3xl border-4 border-white bg-white p-5 sm:p-6 shadow-xl flex-1 flex flex-col justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">Hero Setup</h2>

                <div className="mt-3">
                  <label htmlFor="player-name" className="block text-xs font-bold text-slate-600 mb-1.5">
                    Fighter Name
                  </label>
                  <input
                    id="player-name"
                    type="text"
                    maxLength={14}
                    value={playerName}
                    onChange={(e) => onChangeName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:border-orange-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="mt-4">
                  <span className="block text-xs font-bold text-slate-600 mb-2">Choose Outfit</span>
                  <div className="grid grid-cols-4 gap-2">
                    {Object.values(SKINS).map((s) => {
                      const active = skin === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            soundFx.playClick();
                            onChangeSkin(s.id);
                          }}
                          className={`flex flex-col items-center rounded-2xl border-2 p-2.5 text-center transition-all ${
                            active
                              ? 'border-slate-900 bg-orange-50 shadow-sm'
                              : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                          }`}
                        >
                          <span
                            className="h-7 w-7 rounded-full border-2 border-slate-900 mb-1"
                            style={{ backgroundColor: s.vest }}
                          />
                          <span className="text-[11px] font-bold text-slate-800 whitespace-nowrap">
                            {s.label.split(' ')[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Active Multiplayer Lobby Room View OR Create/Join Controls */}
                {roomSnapshot ? (
                  <div className="mt-5 rounded-2xl border-2 border-sky-200 bg-sky-50 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-sky-700">Multiplayer Room Code</div>
                        <div className="font-mono-hud text-3xl font-extrabold tracking-widest text-slate-900">
                          {roomSnapshot.roomCode}
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={copyCode}
                          className="flex h-11 items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-slate-800 shadow-sm hover:bg-slate-50"
                        >
                          {copiedCode ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                          <span>Code</span>
                        </button>
                        <button
                          type="button"
                          onClick={copyInviteLink}
                          className="flex h-11 items-center gap-1.5 rounded-xl bg-sky-600 px-3 text-xs font-bold text-white shadow-sm hover:bg-sky-700"
                        >
                          {copiedLink ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
                          <span>Link</span>
                        </button>
                      </div>
                    </div>

                    <div className="mt-3">
                      <div className="text-xs font-bold text-slate-600 mb-1.5">
                        Squad Players ({roomSnapshot.players.length}/4) · Match Lv.{roomSnapshot.level}
                      </div>
                      <div className="space-y-1.5">
                        {roomSnapshot.players.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-800"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className="h-3.5 w-3.5 rounded-full border border-slate-900"
                                style={{ backgroundColor: SKINS[p.skin]?.vest || '#F97316' }}
                              />
                              <span>{p.name}</span>
                              {p.id === localPlayerId && (
                                <span className="text-sky-600">(You)</span>
                              )}
                            </div>
                            <span className="text-slate-500">
                              {p.isHost ? 'Host' : `Lv.${p.level}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 flex gap-2">
                      {isHost ? (
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.unlock();
                            soundFx.playClick();
                            onStartRoomMatch();
                          }}
                          className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 py-3.5 font-display text-base font-bold text-white shadow-md hover:bg-orange-600 active:scale-[0.98] transition-all whitespace-nowrap"
                        >
                          <Play className="h-5 w-5 fill-white" />
                          <span>Start Squad Match</span>
                        </button>
                      ) : (
                        <div className="flex-1 rounded-2xl bg-white px-4 py-3 text-center text-xs font-bold text-slate-600">
                          Waiting for Host to start match...
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={onLeaveRoom}
                        className="rounded-2xl bg-slate-200 px-4 py-3 text-xs font-bold text-slate-800 hover:bg-slate-300"
                      >
                        Leave
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 space-y-3">
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.unlock();
                        soundFx.playClick();
                        onPlaySolo();
                      }}
                      className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-500 px-5 py-4 font-display text-lg font-bold text-white shadow-lg hover:brightness-105 active:scale-[0.98] transition-all whitespace-nowrap"
                    >
                      <Play className="h-5 w-5 fill-white" />
                      <span>Play Solo Match (Lv.{selectedPlayLevel})</span>
                    </button>

                    <div className="relative flex items-center py-1">
                      <div className="flex-grow border-t border-slate-200" />
                      <span className="mx-3 flex-shrink text-xs font-bold text-slate-400">
                        Play Multiplayer with Friends
                      </span>
                      <div className="flex-grow border-t border-slate-200" />
                    </div>

                    <button
                      type="button"
                      disabled={connecting}
                      onClick={() => {
                        soundFx.unlock();
                        soundFx.playClick();
                        onCreateRoom();
                      }}
                      className="w-full flex items-center justify-center gap-2 rounded-2xl bg-sky-600 px-5 py-3.5 font-display text-base font-bold text-white shadow-md hover:bg-sky-700 active:scale-[0.98] transition-all disabled:opacity-60 whitespace-nowrap"
                    >
                      <Users className="h-5 w-5" />
                      <span>{connecting ? 'Connecting...' : 'Create Room Code'}</span>
                    </button>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        soundFx.unlock();
                        soundFx.playClick();
                        onJoinRoom(joinCodeInput);
                      }}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        maxLength={5}
                        value={joinCodeInput}
                        onChange={(e) => onChangeJoinCodeInput(e.target.value.toUpperCase())}
                        placeholder="ROOM CODE"
                        className="flex-1 rounded-2xl border-2 border-slate-200 bg-slate-50 px-3.5 py-3 text-center font-mono-hud text-base font-bold uppercase tracking-widest text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={connecting || joinCodeInput.trim().length < 3}
                        className="rounded-2xl bg-emerald-500 px-5 py-3 font-display text-base font-bold text-white shadow-md hover:bg-emerald-600 active:scale-[0.98] transition-all disabled:opacity-50 whitespace-nowrap"
                      >
                        Join
                      </button>
                    </form>
                  </div>
                )}

                {errorMessage && (
                  <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-600">
                    {errorMessage}
                  </p>
                )}
              </div>

              {/* Compact Controls Guide */}
              <div className="mt-5 border-t border-slate-100 pt-3.5 text-xs font-medium text-slate-500 flex flex-wrap items-center justify-between gap-2">
                <span>Mobile: Left Joystick · Right Shoot / Jump / Reload</span>
                <span>PC: WASD + Mouse + Space + R</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
