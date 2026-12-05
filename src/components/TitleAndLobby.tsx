import { useEffect, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Crown,
  DoorOpen,
  Gem,
  Layers,
  Palette,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  Swords,
  Trash2,
  Trophy,
  Unlock,
  Users,
} from 'lucide-react';
import { CLASS_ACCENT, getHeroPortrait, getHeroPortraitImgStyle } from '../client/assets';
import { useHeroArtStyle } from '../client/heroArtStyle';
import { useLayoutMode } from '../client/layoutMode';
import {
  getExcludedDeckKeysForHero,
  getHeroLevelProgress,
  useMetaProfile,
} from '../client/metaProfile';
import { soundFx } from '../client/sound';
import {
  BUILD_PATH_META,
  CLASS_STARTING_PATH,
  getCritEveryN,
  HERO_CLASSES,
  HERO_CLASS_LIST,
} from '../shared/gameData';
import {
  HeroClassId,
  PrepSkillId,
  RoomState,
  RoomSummaryInfo,
  SkillTree,
  TurnCardId,
  UltimateChoiceId,
} from '../shared/gameTypes';
import { TreeGlyph } from './AffinityIcons';
import { PathTopBadge } from './CardArtwork';
import { DeckBasePanel } from './DeckBasePanel';
import { HeroAvatar } from './HeroAvatar';
import { HeroShowcaseCanvas } from './HeroShowcaseCanvas';
import { MetaHubMockup } from './MetaHubMockup';
import { SkinStorePanel } from './SkinStorePanel';

export interface StarterLoadoutSelection {
  prepSkillId: PrepSkillId;
  ultimateId: UltimateChoiceId;
  starterCardId: TurnCardId;
  deckBaseExcludedKeys?: string[];
}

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
    quickSoloBots: boolean,
    loadout?: Partial<StarterLoadoutSelection>
  ) => void;
  onQuickmatch: (
    playerName: string,
    classId: HeroClassId,
    maxPlayers: number,
    loadout?: Partial<StarterLoadoutSelection>
  ) => void;
  onJoinRoom: (
    code: string,
    playerName: string,
    classId: HeroClassId,
    loadout?: Partial<StarterLoadoutSelection>
  ) => void;
  onRefreshRooms: () => void;
  onSelectClass: (classId: HeroClassId, loadout?: Partial<StarterLoadoutSelection>) => void;
  onAddBot: () => void;
  onRemoveBot: (botId?: string) => void;
  onSetMaxPlayers: (maxPlayers: number) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
}

const RECOMMENDED_TREES: Record<HeroClassId, SkillTree[]> = {
  vanguard: ['Warrior', 'Wizard', 'Thief'],
  shadowblade: ['Thief', 'Necromancer', 'Ranger'],
  pyromancer: ['Wizard', 'Thief', 'Necromancer'],
  warden: ['Ranger', 'Warrior', 'Wizard'],
  necromancer: ['Necromancer', 'Ranger', 'Warrior'],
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

const STAT_MAX = {
  maxHp: 190,
  atk: 26,
  def: 12,
  spd: 2,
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
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
        <span className="text-slate-400">{label}</span>
        <span className="text-slate-100 font-semibold">{valueText}</span>
      </div>
      <div className="h-1 rounded-full bg-[#090D13] border border-white/6 overflow-hidden">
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
  onQuickmatch,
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
  const meta = useMetaProfile();
  const {
    heroArtStyle,
    skinIndex,
    skinCount,
    ownedSkinCount,
    skinLabel,
    skinAccentClass,
    toggleHeroArtStyle,
  } = useHeroArtStyle();
  const [playerName, setPlayerName] = useState(
    () => sessionStorage.getItem('crownfall_player_name') || 'Commander'
  );
  const [selectedClass, setSelectedClass] = useState<HeroClassId>(
    () => (sessionStorage.getItem('crownfall_player_class') as HeroClassId) || 'vanguard'
  );
  const [matchSize, setMatchSize] = useState<number>(6);
  const [joinCode, setJoinCode] = useState(initialJoinCode);
  const [showRoomPanel, setShowRoomPanel] = useState(Boolean(initialJoinCode));
  const [copied, setCopied] = useState(false);
  const [flippedClassId, setFlippedClassId] = useState<HeroClassId | null>(null);
  const [titleHubTab, setTitleHubTab] = useState<'play' | 'deck' | 'store' | 'ranked'>('play');

  const getDeckLoadoutFor = (classId: HeroClassId): Partial<StarterLoadoutSelection> => ({
    deckBaseExcludedKeys: getExcludedDeckKeysForHero(classId),
  });

  const meInLobby =
    room && room.phase === 'LOBBY' ? room.players.find((p) => p.id === playerId) : undefined;

  useEffect(() => {
    if (!meInLobby) return;
    setSelectedClass(meInLobby.classId);
  }, [meInLobby?.classId]);

  const handleCopyCode = (code: string) => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?room=${code}`;
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  function handleSelectHero(classId: HeroClassId, notifyRoom = false) {
    soundFx.heroSelect(classId);
    setSelectedClass(classId);
    setFlippedClassId((prev) => (prev === classId ? null : classId));
    if (notifyRoom) {
      onSelectClass(classId, getDeckLoadoutFor(classId));
    }
  }

  function renderChampionStageAndPicker(activeClassId: HeroClassId, notifyRoom = false) {
    const activeCls = HERO_CLASSES[activeClassId];
    const activeHeroLv = getHeroLevelProgress(meta.heroes[activeClassId]?.exp ?? 0);

    return (
      <div className="space-y-3">
        {/* Skin & Meta Progress Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
            <span>
              Skin <strong className="text-slate-100">S{skinIndex}</strong> ·{' '}
              <strong className="text-slate-200 font-sans">{skinLabel}</strong>
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-amber-300 font-bold">
              {activeCls.name} Lv.{activeHeroLv.level}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {ownedSkinCount > 1 && (
              <button
                type="button"
                onClick={() => {
                  toggleHeroArtStyle();
                  soundFx.cardHover();
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${skinAccentClass}`}
              >
                <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Switch ({ownedSkinCount}/{skinCount})
                </span>
              </button>
            )}
            {!notifyRoom && (
              <button
                type="button"
                onClick={() => {
                  soundFx.cardHover();
                  setTitleHubTab('store');
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-lg bg-[#161C28] hover:bg-[#20293B] border border-amber-400/40 text-xs font-semibold text-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
              >
                <Gem className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{meta.fragments}F · Skins</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Animated Dark-Fantasy Hero Stage */}
        <HeroShowcaseCanvas
          classId={activeClassId}
          heroName={activeCls.name}
          role={activeCls.role}
          ultimateName={activeCls.ultimateName}
          compact={isPhone}
        />

        {/* 5 Dark-Fantasy Champion Cards: 3 per line on phone, Picture + Explanation on Front, 1-Click Flip for Stats & Info */}
        <div
          className={`grid items-stretch ${
            isPhone ? 'grid-cols-3 gap-1.5' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5'
          }`}
        >
          {HERO_CLASS_LIST.map((cls) => {
            const active = activeClassId === cls.id;
            const isFlipped = flippedClassId === cls.id;
            const cStyle = CLASS_CARD_STYLE[cls.id];
            const startPath = CLASS_STARTING_PATH[cls.id];
            const recTrees = RECOMMENDED_TREES[cls.id];

            return (
              <div
                key={cls.id}
                className={`card-flip-scene ${
                  isPhone ? 'min-h-[196px]' : 'min-h-[258px] sm:min-h-[272px]'
                }`}
              >
                <div
                  className={`card-flip-inner h-full ${isFlipped ? 'is-flipped-back' : ''}`}
                >
                  {/* FRONT FACE: Portrait + Short Explanation (Clean, zero stat clutter) */}
                  <button
                    type="button"
                    onClick={() => handleSelectHero(cls.id, notifyRoom)}
                    aria-label={`${cls.name} — tap to select and flip for stats`}
                    className={`card-face group w-full h-full text-left rounded-xl border-2 overflow-hidden transition-all duration-150 sm:hover:-translate-y-1 active:scale-[0.985] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 flex flex-col justify-between ${
                      active
                        ? `${cStyle.activeBg} ${cStyle.activeBorder}`
                        : 'bg-[#121722] border-white/10 hover:border-amber-400/45 hover:bg-[#182030]'
                    }`}
                  >
                    {/* Top Portrait + Path Crest */}
                    <div
                      className={`relative w-full overflow-hidden bg-[#090C12] shrink-0 ${
                        isPhone ? 'aspect-[4/3.6]' : 'aspect-[4/3]'
                      }`}
                    >
                      <img
                        src={getHeroPortrait(cls.id, heroArtStyle)}
                        alt={`${cls.name} — ${cls.role}`}
                        referrerPolicy="no-referrer"
                        style={getHeroPortraitImgStyle(heroArtStyle)}
                        className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0D111A] via-[#0D111A]/20 to-[#080B12]/40" />
                      <div className={`absolute ${isPhone ? 'top-1 left-1' : 'top-2 left-2'}`}>
                        <PathTopBadge path={startPath} size={isPhone ? 'mini' : 'big'} />
                      </div>
                      <span
                        className={`absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/80 border border-amber-400/35 font-mono font-bold text-amber-300 tabular-nums ${
                          isPhone ? 'text-[8px]' : 'text-[10px]'
                        }`}
                      >
                        Lv.{getHeroLevelProgress(meta.heroes[cls.id]?.exp ?? 0).level}
                      </span>
                      {active && (
                        <span
                          className={`absolute inline-flex items-center justify-center rounded-md bg-amber-400 text-slate-950 font-mono font-extrabold uppercase shadow-md ${
                            isPhone
                              ? 'top-1 right-1 w-4 h-4'
                              : 'top-2 right-2 gap-1 px-1.5 py-0.5 text-[9px] tracking-wider'
                          }`}
                        >
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                          {!isPhone && 'Picked'}
                        </span>
                      )}
                    </div>

                    {/* Name + Short Explanation + Flip Hint */}
                    <div
                      className={`flex-1 flex flex-col justify-between min-w-0 ${
                        isPhone ? 'p-1.5 gap-1' : 'p-2.5 gap-1.5'
                      }`}
                    >
                      <div className="space-y-0.5 min-w-0">
                        <h3
                          className={`font-display font-bold text-slate-50 leading-tight truncate ${
                            isPhone ? 'text-[11px]' : 'text-sm sm:text-base'
                          }`}
                        >
                          {cls.name}
                        </h3>
                        <div
                          className={`font-semibold truncate ${CLASS_ACCENT[cls.id]} ${
                            isPhone ? 'text-[9px]' : 'text-[11px]'
                          }`}
                        >
                          {cls.role}
                        </div>
                        <p
                          className={`text-slate-300 leading-snug ${
                            isPhone ? 'text-[9px] line-clamp-3' : 'text-[11px] line-clamp-3 pt-0.5'
                          }`}
                        >
                          {cls.tagline}
                        </p>
                      </div>

                      <div
                        className={`pt-1 border-t border-white/8 flex items-center justify-between text-slate-400 ${
                          isPhone ? 'text-[8px]' : 'text-[10px]'
                        }`}
                      >
                        <span className="truncate">{cStyle.specialty}</span>
                        <RotateCw className="w-2.5 h-2.5 shrink-0 text-amber-300/80 ml-1" />
                      </div>
                    </div>
                  </button>

                  {/* BACK FACE: Full Stats, Unlocked Path, Top Splashes & Combat Profile */}
                  <button
                    type="button"
                    onClick={() => handleSelectHero(cls.id, notifyRoom)}
                    aria-label={`${cls.name} stats — tap to flip back`}
                    className={`card-face-back w-full h-full text-left rounded-xl border-2 overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 flex flex-col justify-between ${
                      active
                        ? `${cStyle.activeBg} ${cStyle.activeBorder}`
                        : 'bg-[#121722] border-amber-400/45'
                    } ${isPhone ? 'p-1.5 gap-1' : 'p-2.5 sm:p-3 gap-2'}`}
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between gap-1 border-b border-white/10 pb-1">
                      <div className="min-w-0">
                        <div
                          className={`font-display font-bold text-slate-50 truncate leading-tight ${
                            isPhone ? 'text-[10px]' : 'text-sm'
                          }`}
                        >
                          {cls.name}
                        </div>
                        <div
                          className={`text-slate-400 truncate ${
                            isPhone ? 'text-[8px]' : 'text-[10px]'
                          }`}
                        >
                          {cStyle.range}
                        </div>
                      </div>
                      <RotateCw className="w-3 h-3 text-amber-300 shrink-0" />
                    </div>

                    {/* 4 Core Stat Bars */}
                    <div
                      className={`grid grid-cols-2 ${
                        isPhone ? 'gap-x-1.5 gap-y-1' : 'gap-x-2.5 gap-y-1.5'
                      }`}
                    >
                      <StatMeterRow
                        label="HP"
                        valueText={`${cls.baseStats.maxHp}`}
                        pct={(cls.baseStats.maxHp / STAT_MAX.maxHp) * 100}
                        barColor="bg-emerald-400"
                      />
                      <StatMeterRow
                        label="ATK"
                        valueText={`${cls.baseStats.atk}`}
                        pct={(cls.baseStats.atk / STAT_MAX.atk) * 100}
                        barColor="bg-amber-400"
                      />
                      <StatMeterRow
                        label="ARM"
                        valueText={`${cls.baseStats.def}`}
                        pct={(cls.baseStats.def / STAT_MAX.def) * 100}
                        barColor="bg-sky-400"
                      />
                      <StatMeterRow
                        label="SPD"
                        valueText={`${cls.baseStats.spd}/t`}
                        pct={(cls.baseStats.spd / STAT_MAX.spd) * 100}
                        barColor="bg-purple-400"
                      />
                    </div>

                    {/* Secondary Combat Stats */}
                    <div
                      className={`pt-1 border-t border-white/8 font-mono tabular-nums text-slate-400 leading-tight ${
                        isPhone ? 'text-[8px]' : 'text-[10px]'
                      }`}
                    >
                      <span>
                        ULT <strong className="text-sky-300">+{cls.baseStats.ultRegen}/t</strong>
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>
                        Crit{' '}
                        <strong className="text-amber-300">
                          1/{getCritEveryN(cls.baseStats.crit)}
                        </strong>
                      </span>
                      {cls.baseStats.lifesteal > 0 && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span>
                            Drain{' '}
                            <strong className="text-emerald-300">+{cls.baseStats.lifesteal}</strong>
                          </span>
                        </>
                      )}
                    </div>

                    {/* Unlocked Path & Top Splashes */}
                    <div
                      className={`pt-1 border-t border-white/8 space-y-0.5 text-slate-400 ${
                        isPhone ? 'text-[8px]' : 'text-[10px]'
                      }`}
                    >
                      <div className="flex items-center gap-1 text-emerald-300 font-semibold truncate">
                        <Unlock className="w-2.5 h-2.5 shrink-0" />
                        <TreeGlyph tree={startPath} size="xs" />
                        <span className="truncate">{BUILD_PATH_META[startPath].displayName}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
                        {recTrees.slice(1).map((tree) => (
                          <span
                            key={tree}
                            className="inline-flex items-center gap-0.5 text-slate-200 font-medium"
                          >
                            <TreeGlyph tree={tree} size="xs" />
                            <span>{tree === 'Thief' ? 'Assassin' : tree}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            );
          })}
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
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-amber-400">
              Multiplayer Lobby · {room.players.length}/{room.maxPlayers} Fighters
            </p>
            <h1 className="font-display text-lg sm:text-2xl font-bold text-slate-50 leading-tight">
              Choose Your Class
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

        <div
          className={`grid gap-4 items-start ${
            isPhone ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'
          }`}
        >
          <section className={isPhone ? '' : 'lg:col-span-8'}>
            {renderChampionStageAndPicker(myClass, true)}
          </section>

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
                  {emptySlots} open {emptySlots === 1 ? 'seat' : 'seats'} fill with AI bots on start.
                </p>
              )}
            </div>

            {isHost ? (
              <button
                type="button"
                onClick={onStartMatch}
                className="w-full py-3 px-5 min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.985] text-slate-950 font-semibold text-sm transition-all cursor-pointer whitespace-nowrap shadow-lg shadow-amber-500/15"
              >
                Play Match
              </button>
            ) : (
              <div className="text-center py-3 px-4 rounded-lg bg-[#0E131B] border border-white/8 text-xs sm:text-sm text-slate-300">
                Waiting for host to start...
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // --- TITLE SCREEN: OUT-OF-GAME HUB TABS + MATCH LAUNCH + CHAMPION SELECT ---
  return (
    <div
      className={`mx-auto ${
        isPhone
          ? 'px-2.5 py-2.5 pb-8 space-y-2.5'
          : 'max-w-[1360px] px-4 sm:px-6 py-4 sm:py-5 space-y-4'
      }`}
    >
      {/* Out-of-Game Hub Navigation Tabs (Play · Deck Base · Skin Store · Ranked) */}
      <div
        role="tablist"
        aria-label="Home hub sections"
        className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#141923] border border-white/10"
      >
        <button
          type="button"
          role="tab"
          aria-selected={titleHubTab === 'play'}
          onClick={() => {
            soundFx.cardHover();
            setTitleHubTab('play');
          }}
          className={`inline-flex items-center justify-center gap-1 py-2 px-1.5 min-h-[38px] rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            titleHubTab === 'play'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Swords className="w-3.5 h-3.5 shrink-0" />
          <span>Play</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={titleHubTab === 'deck'}
          onClick={() => {
            soundFx.cardHover();
            setTitleHubTab('deck');
          }}
          className={`inline-flex items-center justify-center gap-1 py-2 px-1.5 min-h-[38px] rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            titleHubTab === 'deck'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5 shrink-0" />
          <span>{isPhone ? 'Deck' : 'Deck Base'}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={titleHubTab === 'store'}
          onClick={() => {
            soundFx.cardHover();
            setTitleHubTab('store');
          }}
          className={`inline-flex items-center justify-center gap-1 py-2 px-1.5 min-h-[38px] rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            titleHubTab === 'store'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Palette className="w-3.5 h-3.5 shrink-0" />
          <span>{isPhone ? 'Skins' : 'Skin Store'}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={titleHubTab === 'ranked'}
          onClick={() => {
            soundFx.cardHover();
            setTitleHubTab('ranked');
          }}
          className={`inline-flex items-center justify-center gap-1 py-2 px-1.5 min-h-[38px] rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            titleHubTab === 'ranked'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Trophy className="w-3.5 h-3.5 shrink-0" />
          <span>{isPhone ? 'Ranked' : 'Ranked & Rewards'}</span>
        </button>
      </div>

      {titleHubTab === 'deck' ? (
        <DeckBasePanel selectedClass={selectedClass} onSelectClass={setSelectedClass} />
      ) : titleHubTab === 'store' ? (
        <SkinStorePanel selectedClass={selectedClass} onSelectClass={setSelectedClass} />
      ) : titleHubTab === 'ranked' ? (
        <MetaHubMockup
          playerName={playerName}
          selectedClass={selectedClass}
          onStartAsyncPreview={() => {
            setTitleHubTab('play');
            onCreateRoom(
              playerName,
              selectedClass,
              matchSize,
              true,
              getDeckLoadoutFor(selectedClass)
            );
          }}
          onStartRankedPreview={() => {
            setTitleHubTab('play');
            onQuickmatch(playerName, selectedClass, matchSize, getDeckLoadoutFor(selectedClass));
          }}
          onOpenSkinStore={() => setTitleHubTab('store')}
          onOpenDeckBase={() => setTitleHubTab('deck')}
        />
      ) : (
        <>
          {/* TOP BAR: ALL 3 STARTING MATCH BUTTONS IN ONE SINGLE LINE */}
          <div className="bg-[#141923] border border-white/10 rounded-xl p-3 space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={!connected}
                onClick={() =>
                  onCreateRoom(
                    playerName,
                    selectedClass,
                    matchSize,
                    true,
                    getDeckLoadoutFor(selectedClass)
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2.5 min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.985] disabled:opacity-50 text-slate-950 font-bold text-xs sm:text-sm transition-all cursor-pointer whitespace-nowrap shadow-lg shadow-amber-500/15"
              >
                <Bot className="w-4 h-4 shrink-0" />
                <span className="truncate">Play vs Bots</span>
              </button>

              <button
                type="button"
                disabled={!connected}
                onClick={() =>
                  onQuickmatch(
                    playerName,
                    selectedClass,
                    matchSize,
                    getDeckLoadoutFor(selectedClass)
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2.5 min-h-[46px] rounded-xl bg-sky-500/20 hover:bg-sky-500/30 active:scale-[0.985] disabled:opacity-50 text-sky-200 font-bold text-xs sm:text-sm border border-sky-400/40 transition-all cursor-pointer whitespace-nowrap"
              >
                <Search className="w-4 h-4 shrink-0 text-sky-300" />
                <span className="truncate">Search for Opponent</span>
              </button>

          <button
            type="button"
            disabled={!connected}
            onClick={() => {
              const next = !showRoomPanel;
              setShowRoomPanel(next);
              if (next) onRefreshRooms();
            }}
            className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2.5 min-h-[46px] rounded-xl active:scale-[0.985] disabled:opacity-50 font-semibold text-xs sm:text-sm border transition-all cursor-pointer whitespace-nowrap ${
              showRoomPanel
                ? 'bg-amber-500/15 border-amber-400/60 text-amber-200'
                : 'bg-[#1F2735] hover:bg-[#293345] border-white/12 text-slate-100'
            }`}
          >
            <DoorOpen className="w-4 h-4 shrink-0 text-amber-400" />
            <span className="truncate">Create / Join Room</span>
          </button>
        </div>

        {/* Compact Hero Name & Arena Size Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/8">
          <div className="flex items-center gap-2 min-w-[200px] flex-1 max-w-xs">
            <label
              htmlFor="hero-name-input"
              className="text-xs font-medium text-slate-400 whitespace-nowrap"
            >
              Hero Name
            </label>
            <input
              id="hero-name-input"
              type="text"
              maxLength={18}
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Enter your name"
              className="flex-1 min-w-0 px-3 py-1.5 min-h-[36px] rounded-lg bg-[#0B0F15] border border-white/12 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-400 whitespace-nowrap">Arena Size</span>
            <div className="flex items-center gap-1 p-0.5 bg-[#0B0F15] rounded-lg border border-white/8">
              {[4, 6, 8].map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setMatchSize(sz)}
                  className={`px-2.5 py-1 min-h-[32px] text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    matchSize === sz
                      ? 'bg-amber-500/20 text-amber-300 font-semibold border border-amber-400/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {sz}P
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Collapsible Create / Join Room Drawer */}
        {showRoomPanel && (
          <div className="pt-3 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-lg bg-[#0D1117] border border-white/8 p-3 flex flex-col justify-between gap-2.5">
              <div>
                <div className="text-xs font-bold text-slate-100">Host Private or Public Room</div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Share your 4-letter code with friends or fill empty seats with AI bots.
                </p>
              </div>
              <button
                type="button"
                disabled={!connected}
                onClick={() =>
                  onCreateRoom(
                    playerName,
                    selectedClass,
                    matchSize,
                    false,
                    getDeckLoadoutFor(selectedClass)
                  )
                }
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                <Users className="w-4 h-4 shrink-0" />
                Create {matchSize}-Fighter Room
              </button>
            </div>

            <div className="rounded-lg bg-[#0D1117] border border-white/8 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-100">Join by Room Code</span>
                <button
                  type="button"
                  onClick={onRefreshRooms}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Refresh
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (joinCode.trim()) {
                    onJoinRoom(
                      joinCode,
                      playerName,
                      selectedClass,
                      getDeckLoadoutFor(selectedClass)
                    );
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
                  className="flex-1 min-w-0 px-3 py-1.5 min-h-[38px] rounded-lg bg-[#141923] border border-white/12 font-mono text-xs sm:text-sm uppercase tracking-wider text-slate-100 placeholder:text-slate-500 placeholder:normal-case placeholder:tracking-normal focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  disabled={!connected || !joinCode.trim()}
                  className="px-4 py-1.5 min-h-[38px] rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Join
                </button>
              </form>

              {openRooms.length > 0 && (
                <div className="pt-1.5 border-t border-white/8 space-y-1.5 max-h-32 overflow-y-auto">
                  {openRooms.map((r) => (
                    <div
                      key={r.code}
                      className="flex items-center justify-between gap-2 py-1.5 px-2.5 rounded bg-[#141923] border border-white/6"
                    >
                      <div className="min-w-0">
                        <span className="text-xs font-medium text-slate-100 truncate">
                          {r.hostName}&apos;s Arena
                        </span>
                        <span className="text-[11px] text-slate-400 font-mono tabular-nums ml-2">
                          {r.code} · {r.playerCount}/{r.maxPlayers}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onJoinRoom(
                            r.code,
                            playerName,
                            selectedClass,
                            getDeckLoadoutFor(selectedClass)
                          )
                        }
                        className="px-2.5 py-1 rounded bg-[#232D3F] hover:bg-amber-500 hover:text-slate-950 text-[11px] font-semibold text-slate-200 transition-colors cursor-pointer shrink-0"
                      >
                        Join
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

          {/* CHAMPION SELECT STAGE & DOSSIER */}
          {renderChampionStageAndPicker(selectedClass, false)}
        </>
      )}
    </div>
  );
}
