import { useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Crown,
  Flame,
  Plus,
  RefreshCw,
  Trash2,
  Users,
  Zap,
} from 'lucide-react';
import { CLASS_ACCENT } from '../client/assets';
import { useLayoutMode } from '../client/layoutMode';
import { soundFx } from '../client/sound';
import { BUILD_PATH_META, HERO_CLASSES, HERO_CLASS_LIST } from '../shared/gameData';
import { HeroClassId, RoomState, RoomSummaryInfo, SkillTree } from '../shared/gameTypes';
import { TreeGlyph } from './AffinityIcons';
import { HeroAvatar } from './HeroAvatar';
import { HeroShowcaseCanvas } from './HeroShowcaseCanvas';

interface TitleAndLobbyProps {
  connected: boolean;
  room: RoomState | null;
  playerId: string | null;
  openRooms: RoomSummaryInfo[];
  initialJoinCode?: string;
  onCreateRoom: (
    playerName: string,
    classId: HeroClassId,
    maxPlayers: number,
    quickSoloBots: boolean
  ) => void;
  onJoinRoom: (code: string, playerName: string, classId: HeroClassId) => void;
  onRefreshRooms: () => void;
  onSelectClass: (classId: HeroClassId) => void;
  onAddBot: () => void;
  onRemoveBot: (botId?: string) => void;
  onSetMaxPlayers: (maxPlayers: number) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
}

const RECOMMENDED_TREES: Record<HeroClassId, SkillTree[]> = {
  vanguard: ['Juggernaut', 'Artificer', 'Executioner'],
  shadowblade: ['Flurry', 'Executioner', 'Occultist'],
  pyromancer: ['Executioner', 'Artificer', 'Occultist'],
  warden: ['Beastmaster', 'Flurry', 'Juggernaut'],
  necromancer: ['Occultist', 'Beastmaster', 'Juggernaut'],
};

const CLASS_CARD_STYLE: Record<
  HeroClassId,
  { activeBorder: string; activeBg: string; range: string; specialty: string }
> = {
  vanguard: {
    activeBorder: 'border-amber-400/90 ring-1 ring-amber-400/35 shadow-lg shadow-amber-500/15',
    activeBg: 'bg-gradient-to-b from-[#251E12] to-[#151A25]',
    range: 'Melee Frontline',
    specialty: 'Shields & Retaliation',
  },
  shadowblade: {
    activeBorder: 'border-rose-400/90 ring-1 ring-rose-400/35 shadow-lg shadow-rose-500/15',
    activeBg: 'bg-gradient-to-b from-[#25141C] to-[#151A25]',
    range: 'Melee Blink',
    specialty: 'Speed & Crit Burst',
  },
  pyromancer: {
    activeBorder: 'border-orange-400/90 ring-1 ring-orange-400/35 shadow-lg shadow-orange-500/15',
    activeBg: 'bg-gradient-to-b from-[#281811] to-[#151A25]',
    range: 'Ranged Caster',
    specialty: 'Fireballs & Burn',
  },
  warden: {
    activeBorder: 'border-emerald-400/90 ring-1 ring-emerald-400/35 shadow-lg shadow-emerald-500/15',
    activeBg: 'bg-gradient-to-b from-[#12241D] to-[#151A25]',
    range: 'Ranged Hunter',
    specialty: 'Familiars & Sustain',
  },
  necromancer: {
    activeBorder: 'border-purple-400/90 ring-1 ring-purple-400/35 shadow-lg shadow-purple-500/15',
    activeBg: 'bg-gradient-to-b from-[#20142A] to-[#151A25]',
    range: 'Ranged Occult',
    specialty: 'Curse & Soul Drain',
  },
};

// Reference ceilings across all 5 hero classes for crisp visual stat bar comparison
const STAT_MAX = {
  maxHp: 185,
  atk: 26,
  def: 12,
  spd: 1.25,
};

function StatMeterRow({
  label,
  valueText,
  pct,
  barColor,
}: {
  label: string;
  valueText: string;
  pct: number;
  barColor: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
        <span className="text-slate-400">{label}</span>
        <span className="text-slate-100 font-semibold">{valueText}</span>
      </div>
      <div className="h-1.5 rounded-full bg-[#090D13] border border-white/6 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${Math.max(12, Math.min(100, pct))}%` }}
        />
      </div>
    </div>
  );
}

export function TitleAndLobby({
  connected,
  room,
  playerId,
  openRooms,
  initialJoinCode = '',
  onCreateRoom,
  onJoinRoom,
  onRefreshRooms,
  onSelectClass,
  onAddBot,
  onRemoveBot,
  onSetMaxPlayers,
  onStartMatch,
  onLeaveRoom,
}: TitleAndLobbyProps) {
  const { isPhone } = useLayoutMode();
  const [playerName, setPlayerName] = useState(
    () => sessionStorage.getItem('crownfall_player_name') || 'Commander'
  );
  const [selectedClass, setSelectedClass] = useState<HeroClassId>(
    () => (sessionStorage.getItem('crownfall_player_class') as HeroClassId) || 'vanguard'
  );
  const [matchSize, setMatchSize] = useState<number>(6);
  const [joinCode, setJoinCode] = useState(initialJoinCode);
  const [copied, setCopied] = useState(false);
  const [ultPreviewCount, setUltPreviewCount] = useState(0);

  const handleCopyCode = (code: string) => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?room=${code}`;
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  function handleSelectHero(classId: HeroClassId, notifyRoom = false) {
    soundFx.heroSelect(classId);
    if (notifyRoom) {
      onSelectClass(classId);
    } else {
      setSelectedClass(classId);
    }
  }

  function renderChampionStageAndPicker(activeClassId: HeroClassId, notifyRoom = false) {
    const activeCls = HERO_CLASSES[activeClassId];
    const recTrees = RECOMMENDED_TREES[activeClassId];
    const activeStyle = CLASS_CARD_STYLE[activeClassId];

    return (
      <div className="space-y-3">
        {/* TOP: Live Animated Dark-Fantasy Pixel-Art Hero Stage with Interactive Combat Dummy */}
        <HeroShowcaseCanvas
          classId={activeClassId}
          heroName={activeCls.name}
          role={activeCls.role}
          ultimateName={activeCls.ultimateName}
          compact={isPhone}
          externalUltTrigger={ultPreviewCount}
        />

        {/* BELOW STAGE: 5-Champion Roster Selector */}
        <div
          className={`grid gap-2 ${
            isPhone ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
          }`}
        >
          {HERO_CLASS_LIST.map((cls) => {
            const active = activeClassId === cls.id;
            const cStyle = CLASS_CARD_STYLE[cls.id];
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => handleSelectHero(cls.id, notifyRoom)}
                className={`group text-left p-2.5 min-h-[68px] rounded-xl border transition-all duration-150 sm:hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 flex items-center gap-2.5 ${
                  active
                    ? `${cStyle.activeBg} ${cStyle.activeBorder}`
                    : 'bg-[#141923] border-white/10 hover:border-white/25 hover:bg-[#192030]'
                }`}
              >
                <HeroAvatar classId={cls.id} name={cls.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="font-display text-xs sm:text-sm font-bold text-slate-50 truncate leading-tight">
                    {cls.name}
                  </div>
                  <div className={`text-[10px] font-semibold truncate mt-0.5 ${CLASS_ACCENT[cls.id]}`}>
                    {cls.role}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {cStyle.specialty}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Champion Dossier: Stat Comparison Bars + Signature Ultimate + Build Path Affinities */}
        <div className="bg-[#141923] border border-white/10 rounded-xl p-3.5 sm:p-4 space-y-3.5">
          <div className="flex items-start gap-3">
            <HeroAvatar
              classId={activeCls.id}
              name={activeCls.name}
              size={isPhone ? 'md' : 'lg'}
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-base sm:text-lg font-bold text-slate-50">
                  {activeCls.name}
                </h2>
                <span className="text-xs text-slate-400">
                  <span className={`font-semibold ${CLASS_ACCENT[activeCls.id]}`}>
                    {activeCls.role}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span>{activeStyle.range}</span>
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{activeCls.tagline}</p>

              {/* Recommended Build Paths */}
              <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                <span>Best Build Paths:</span>
                <div className="inline-flex flex-wrap items-center gap-2">
                  {recTrees.map((tree) => (
                    <span
                      key={tree}
                      title={`${tree}: ${BUILD_PATH_META[tree].shortRole} — Beats ${BUILD_PATH_META[tree].counters.join(' & ')}`}
                      className="inline-flex items-center gap-1 text-slate-200 font-medium"
                    >
                      <TreeGlyph tree={tree} size="xs" />
                      <span>{tree}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Comparative Base Stat Bars */}
          <div
            className={`grid gap-x-4 gap-y-2 pt-2.5 border-t border-white/8 ${
              isPhone ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
            }`}
          >
            <StatMeterRow
              label="HP"
              valueText={`${activeCls.baseStats.maxHp}`}
              pct={(activeCls.baseStats.maxHp / STAT_MAX.maxHp) * 100}
              barColor="bg-emerald-400"
            />
            <StatMeterRow
              label="ATK"
              valueText={`${activeCls.baseStats.atk}`}
              pct={(activeCls.baseStats.atk / STAT_MAX.atk) * 100}
              barColor="bg-amber-400"
            />
            <StatMeterRow
              label="DEF"
              valueText={`${activeCls.baseStats.def}`}
              pct={(activeCls.baseStats.def / STAT_MAX.def) * 100}
              barColor="bg-sky-400"
            />
            <StatMeterRow
              label="SPD"
              valueText={`${activeCls.baseStats.spd.toFixed(2)}`}
              pct={(activeCls.baseStats.spd / STAT_MAX.spd) * 100}
              barColor="bg-violet-400"
            />
          </div>

          {/* Secondary Combat Stats + Signature Ultimate with Direct Preview Button */}
          <div className="pt-2.5 border-t border-white/8 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-400">
              <span>
                Crit <strong className="text-amber-300">{activeCls.baseStats.crit}%</strong>
                {activeCls.baseStats.lifesteal > 0 && (
                  <>
                    {' '}· Lifesteal{' '}
                    <strong className="text-emerald-300">{activeCls.baseStats.lifesteal}%</strong>
                  </>
                )}
              </span>
              <span>
                Per Lv: +{activeCls.growthPerLevel.maxHp} HP · +{activeCls.growthPerLevel.atk} ATK · +
                {activeCls.growthPerLevel.def} DEF
              </span>
            </div>

            <div className="p-2.5 rounded-lg bg-[#0D1119] border border-amber-400/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-md bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0 mt-0.5">
                  <Zap className="w-3.5 h-3.5 text-amber-300" />
                </div>
                <div className="min-w-0 text-xs leading-snug">
                  <div className="font-semibold text-amber-300">
                    Ultimate · {activeCls.ultimateName}
                  </div>
                  <p className="text-slate-300 mt-0.5">{activeCls.ultimateDescription}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUltPreviewCount((c) => c + 1)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg bg-amber-500/15 hover:bg-amber-500 hover:text-slate-950 border border-amber-400/40 text-[11px] font-semibold text-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Flame className="w-3.5 h-3.5 shrink-0" />
                Watch Ultimate
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- ROOM LOBBY VIEW ---
  if (room && room.phase === 'LOBBY') {
    const me = room.players.find((p) => p.id === playerId);
    const isHost = room.hostId === playerId;
    const myClass = me?.classId ?? selectedClass;
    const botsCount = room.players.filter((p) => p.isBot).length;
    const emptySlots = Math.max(0, room.maxPlayers - room.players.length);

    return (
      <div
        className={`mx-auto space-y-4 ${
          isPhone ? 'px-2.5 py-3 pb-8' : 'max-w-[1360px] px-4 sm:px-6 py-5 sm:py-6 space-y-5'
        }`}
      >
        {/* Compact Lobby Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-amber-400">
              Multiplayer Lobby · {room.players.length}/{room.maxPlayers} Fighters
            </p>
            <h1 className="font-display text-lg sm:text-2xl font-bold text-slate-50 leading-tight">
              Choose Your Champion
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleCopyCode(room.code)}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-[#1A202C] hover:bg-[#232B3A] border border-white/10 text-xs font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-amber-400" />
              )}
              {copied ? 'Copied' : `Code: ${room.code}`}
            </button>

            <button
              type="button"
              onClick={onLeaveRoom}
              className="px-3 py-2 min-h-[40px] rounded-lg bg-transparent hover:bg-white/5 border border-white/10 text-xs font-medium text-slate-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Leave
            </button>
          </div>
        </div>

        <div className={`grid gap-4 items-start ${isPhone ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}>
          {/* Hero Showcase + 4-Hero Picker */}
          <section className={isPhone ? '' : 'lg:col-span-8'}>
            {renderChampionStageAndPicker(myClass, true)}
          </section>

          {/* Roster & Host Controls */}
          <section
            className={`bg-[#141923] border border-white/10 rounded-xl p-4 space-y-4 ${
              isPhone ? '' : 'lg:col-span-4'
            }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-100">Contenders</h2>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {room.players.length - botsCount} Human · {botsCount} Bots
              </span>
            </div>

            {isHost && (
              <div className="space-y-2.5 pb-3.5 border-b border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-400">Match Size</span>
                  <div className="flex items-center gap-1 p-1 bg-[#0D1117] rounded-lg border border-white/8">
                    {[4, 6, 8].map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onSetMaxPlayers(sz)}
                        className={`px-2.5 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          room.maxPlayers === sz
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        {sz}P
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onAddBot}
                    disabled={room.players.length >= room.maxPlayers}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[42px] rounded-lg bg-[#1F2735] hover:bg-[#283244] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-slate-100 border border-white/10 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4 text-amber-400" />
                    Add Bot
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveBot()}
                    disabled={botsCount === 0}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[42px] rounded-lg bg-[#1F2735] hover:bg-[#283244] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-slate-300 border border-white/10 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-4 h-4 text-slate-400" />
                    Remove Bot
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              {room.players.map((p) => {
                const isMe = p.id === playerId;
                const isRoomHost = p.id === room.hostId;
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2.5 py-2 px-2.5 rounded-lg bg-[#0E131B] border border-white/6"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <HeroAvatar classId={p.classId} name={p.name} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs sm:text-sm font-semibold text-slate-100 truncate">
                            {p.name}
                          </span>
                          {isMe && <span className="text-[11px] text-amber-400">(You)</span>}
                          {isRoomHost && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                          <span>{HERO_CLASSES[p.classId].name}</span>
                          <span aria-hidden="true">·</span>
                          <span>{p.isBot ? 'AI Bot' : 'Human'}</span>
                        </div>
                      </div>
                    </div>

                    {isHost && p.isBot && (
                      <button
                        type="button"
                        onClick={() => onRemoveBot(p.id)}
                        aria-label={`Remove ${p.name}`}
                        className="p-2 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}

              {emptySlots > 0 && (
                <p className="text-[11px] text-slate-400 pt-1">
                  {emptySlots} open {emptySlots === 1 ? 'seat' : 'seats'} will fill with AI bots when the match begins.
                </p>
              )}
            </div>

            {isHost ? (
              <button
                type="button"
                onClick={onStartMatch}
                className="w-full py-3 px-5 min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.985] text-slate-950 font-semibold text-sm transition-all cursor-pointer whitespace-nowrap shadow-lg shadow-amber-500/15"
              >
                Start Battle Royale
              </button>
            ) : (
              <div className="text-center py-3 px-4 rounded-lg bg-[#0E131B] border border-white/8 text-xs sm:text-sm text-slate-300">
                Waiting for host to start the match...
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // --- IMPROVED TITLE & CHAMPION CHOOSING SCREEN ---
  return (
    <div
      className={`mx-auto ${
        isPhone ? 'px-2.5 py-3 pb-8 space-y-3.5' : 'max-w-[1360px] px-4 sm:px-6 py-4 sm:py-6 space-y-4'
      }`}
    >
      {/* Compact Header Strip */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1
            className={`font-display font-bold text-slate-50 leading-tight [text-wrap:balance] ${
              isPhone ? 'text-xl' : 'text-2xl sm:text-3xl'
            }`}
          >
            Choose Your Champion
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            6 Rock-Paper-Scissors Build Paths · Relics &amp; Battle Familiars · 1v1 Royale Duels
          </p>
        </div>
        {!isPhone && (
          <div className="hidden md:flex items-center gap-3 text-xs text-amber-300/90 font-medium">
            <span>Test Strike or Preview Ultimate directly on the arena dummy</span>
          </div>
        )}
      </div>

      {/* Main Split: Animated Champion Stage + Picker | Launch & Multiplayer Controls */}
      <div className={`grid gap-4 items-start ${isPhone ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}>
        {/* Champion Preview Stage (TOP) & 4-Hero Picker (BELOW) */}
        <section className={isPhone ? '' : 'lg:col-span-8'}>
          {renderChampionStageAndPicker(selectedClass, false)}
        </section>

        {/* Enter Arena + Join Multiplayer Panel */}
        <section className={`space-y-3.5 ${isPhone ? '' : 'lg:col-span-4'}`}>
          {/* Quick Play / Create Room Card */}
          <div className="bg-[#141923] border border-white/10 rounded-xl p-4 space-y-3.5">
            <div>
              <label
                htmlFor="hero-name-input"
                className="block text-xs font-medium text-slate-400 mb-1.5"
              >
                Hero Display Name
              </label>
              <input
                id="hero-name-input"
                type="text"
                maxLength={18}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Enter your name"
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#0B0F15] border border-white/12 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-400">Arena Size</span>
              <div className="flex items-center gap-1 p-1 bg-[#0B0F15] rounded-lg border border-white/8">
                {[4, 6, 8].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setMatchSize(sz)}
                    className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      matchSize === sz
                        ? 'bg-amber-500/20 text-amber-300 font-semibold border border-amber-400/40'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sz} Fighters
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-0.5">
              <button
                type="button"
                disabled={!connected}
                onClick={() => onCreateRoom(playerName, selectedClass, matchSize, true)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.985] disabled:opacity-50 text-slate-950 font-bold text-sm transition-all cursor-pointer whitespace-nowrap shadow-lg shadow-amber-500/15"
              >
                <Bot className="w-4 h-4 shrink-0" />
                Play as {HERO_CLASSES[selectedClass].name} vs Bots
              </button>

              <button
                type="button"
                disabled={!connected}
                onClick={() => onCreateRoom(playerName, selectedClass, matchSize, false)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#1F2735] hover:bg-[#293345] active:scale-[0.985] disabled:opacity-50 text-slate-100 font-semibold text-xs sm:text-sm border border-white/12 transition-all cursor-pointer whitespace-nowrap"
              >
                <Users className="w-4 h-4 shrink-0 text-amber-400" />
                Create Multiplayer Room
              </button>
            </div>
          </div>

          {/* Join Multiplayer Room + Open Lobbies */}
          <div className="bg-[#141923] border border-white/10 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm sm:text-base font-bold text-slate-100">
                Join Room
              </h2>
              <button
                type="button"
                onClick={onRefreshRooms}
                className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (joinCode.trim()) {
                  onJoinRoom(joinCode, playerName, selectedClass);
                }
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                maxLength={6}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Room Code (e.g. K7M4)"
                className="flex-1 min-w-0 px-3 py-2 min-h-[44px] rounded-lg bg-[#0B0F15] border border-white/12 font-mono text-sm uppercase tracking-wider text-slate-100 placeholder:text-slate-500 placeholder:normal-case placeholder:tracking-normal focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                disabled={!connected || !joinCode.trim()}
                className="px-4 py-2 min-h-[44px] rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Join
              </button>
            </form>

            {openRooms.length > 0 ? (
              <div className="pt-2 border-t border-white/8 space-y-2">
                {openRooms.map((r) => (
                  <div
                    key={r.code}
                    className="flex items-center justify-between gap-2.5 py-2 px-3 rounded-lg bg-[#0D1117] border border-white/6"
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-medium text-slate-100 truncate">
                        {r.hostName}&apos;s Arena
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                        {r.code} · {r.playerCount}/{r.maxPlayers} players
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onJoinRoom(r.code, playerName, selectedClass)}
                      className="px-3 py-1.5 min-h-[38px] rounded-md bg-[#1F2735] hover:bg-amber-500 hover:text-slate-950 text-xs font-semibold text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Join
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500">
                No public lobbies open. Launch Play vs Bots or create a room to invite friends.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
