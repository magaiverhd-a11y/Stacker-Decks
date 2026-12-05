import {
  Check,
  Crosshair,
  Flame,
  Gem,
  Lock,
  PawPrint,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  Sun,
  Sword,
} from 'lucide-react';
import {
  ALL_SKILL_TREES,
  BUILD_PATH_META,
  getPathSynergyTier,
  getTreeAffinityCounts,
  PATH_SYNERGY_THRESHOLDS,
  SynergyProgressItem,
} from '../shared/gameData';
import {
  BuildPathId,
  CompanionId,
  MatchupEvaluation,
  PlayerBuildProfile,
  PlayerSkill,
  RelicCategory,
  SkillTree,
} from '../shared/gameTypes';

export const TREE_META: Record<
  BuildPathId,
  {
    shortLabel: string;
    text: string;
    bg: string;
    border: string;
    pipOn: string;
    pipOff: string;
  }
> = {
  Warrior: {
    shortLabel: 'War',
    text: 'text-sky-300',
    bg: 'bg-sky-500/15',
    border: 'border-sky-400/45',
    pipOn: 'bg-sky-400 border-sky-200 shadow-[0_0_6px_rgba(56,189,248,0.75)]',
    pipOff: 'bg-[#0B0F15] border-white/20',
  },
  Thief: {
    shortLabel: 'Thief',
    text: 'text-rose-300',
    bg: 'bg-rose-500/15',
    border: 'border-rose-400/45',
    pipOn: 'bg-rose-400 border-rose-200 shadow-[0_0_6px_rgba(251,113,133,0.75)]',
    pipOff: 'bg-[#0B0F15] border-white/20',
  },
  Ranger: {
    shortLabel: 'Rng',
    text: 'text-emerald-300',
    bg: 'bg-emerald-500/15',
    border: 'border-emerald-400/45',
    pipOn: 'bg-emerald-400 border-emerald-200 shadow-[0_0_6px_rgba(52,211,153,0.75)]',
    pipOff: 'bg-[#0B0F15] border-white/20',
  },
  Wizard: {
    shortLabel: 'Wiz',
    text: 'text-amber-300',
    bg: 'bg-amber-500/15',
    border: 'border-amber-400/45',
    pipOn: 'bg-amber-400 border-amber-200 shadow-[0_0_6px_rgba(251,191,36,0.75)]',
    pipOff: 'bg-[#0B0F15] border-white/20',
  },
  Necromancer: {
    shortLabel: 'Necro',
    text: 'text-purple-300',
    bg: 'bg-purple-500/15',
    border: 'border-purple-400/45',
    pipOn: 'bg-purple-400 border-purple-200 shadow-[0_0_6px_rgba(192,132,252,0.75)]',
    pipOff: 'bg-[#0B0F15] border-white/20',
  },
};

export function TreeIcon({ tree, className = 'w-4 h-4' }: { tree: SkillTree; className?: string }) {
  switch (tree) {
    case 'Warrior':
      return <Shield className={`${className} text-sky-400 shrink-0`} />;
    case 'Thief':
      return <Crosshair className={`${className} text-rose-400 shrink-0`} />;
    case 'Ranger':
      return <PawPrint className={`${className} text-emerald-400 shrink-0`} />;
    case 'Wizard':
      return <Flame className={`${className} text-amber-300 shrink-0`} />;
    case 'Necromancer':
      return <Skull className={`${className} text-purple-400 shrink-0`} />;
  }
}

export function TreeGlyph({
  tree,
  size = 'sm',
  lit = true,
}: {
  tree: SkillTree;
  size?: 'xs' | 'sm';
  lit?: boolean;
}) {
  const meta = TREE_META[tree];
  const dim = size === 'xs' ? 'w-5 h-5' : 'w-6 h-6';
  const iconDim = size === 'xs' ? 'w-3 h-3' : 'w-3.5 h-3.5';
  return (
    <span
      title={`${tree} (${BUILD_PATH_META[tree].shortRole})`}
      className={`${dim} rounded-md border inline-flex items-center justify-center shrink-0 ${
        lit ? `${meta.bg} ${meta.border}` : 'bg-[#0C1018] border-white/12 opacity-55'
      }`}
    >
      <TreeIcon tree={tree} className={iconDim} />
    </span>
  );
}

/**
 * Compact Build Path readout for Scouting Rivals & Hero Header (shows Path & Splash — never exact skills).
 */
export function BuildPathInline({
  profile,
  compact = false,
}: {
  profile?: PlayerBuildProfile | null;
  compact?: boolean;
}) {
  if (!profile || !profile.primaryPath) {
    return (
      <span className="text-[10px] text-slate-500 font-medium">
        Uncommitted Path
      </span>
    );
  }
  const primary = profile.primaryPath;
  const secondary = profile.secondaryPath;
  const pMeta = TREE_META[primary];

  return (
    <span className="inline-flex items-center gap-1 min-w-0">
      <TreeGlyph tree={primary} size="xs" />
      <span className={`text-[11px] font-semibold truncate ${pMeta.text}`}>
        {primary}
      </span>
      {secondary && (
        <>
          <span className="text-[10px] text-slate-500">+</span>
          <TreeGlyph tree={secondary} size="xs" />
          {!compact && (
            <span className={`text-[10px] font-medium truncate ${TREE_META[secondary].text}`}>
              {secondary}
            </span>
          )}
        </>
      )}
    </span>
  );
}

export function MatchupTag({ matchup }: { matchup: MatchupEvaluation }) {
  if (matchup.status === 'advantage') {
    return (
      <span
        title={matchup.detail}
        className="text-[10px] font-semibold text-emerald-300 bg-emerald-950/50 border border-emerald-500/40 px-1.5 py-0.5 rounded whitespace-nowrap shrink-0 tabular-nums"
      >
        +{matchup.bonusPct} dmg Edge
      </span>
    );
  }
  if (matchup.status === 'disadvantage') {
    return (
      <span
        title={matchup.detail}
        className="text-[10px] font-semibold text-rose-300 bg-rose-950/50 border border-rose-500/40 px-1.5 py-0.5 rounded whitespace-nowrap shrink-0 tabular-nums"
      >
        {matchup.bonusPct} dmg Risk
      </span>
    );
  }
  if (matchup.status === 'patched') {
    return (
      <span
        title={matchup.detail}
        className="text-[10px] font-semibold text-sky-300 bg-sky-950/50 border border-sky-500/40 px-1.5 py-0.5 rounded whitespace-nowrap shrink-0"
      >
        Covered
      </span>
    );
  }
  return (
    <span
      title={matchup.detail}
      className="text-[10px] font-medium text-slate-400 whitespace-nowrap shrink-0"
    >
      Even
    </span>
  );
}

export function RelicCategoryIcon({
  category,
  className = 'w-4 h-4',
}: {
  category: RelicCategory;
  className?: string;
}) {
  switch (category) {
    case 'blade':
      return <Sword className={`${className} text-rose-300 shrink-0`} />;
    case 'aegis':
      return <Shield className={`${className} text-sky-300 shrink-0`} />;
    case 'charm':
      return <Gem className={`${className} text-violet-300 shrink-0`} />;
  }
}

export function FamiliarThemeIcon({
  companionId,
  className = 'w-4 h-4',
}: {
  companionId: CompanionId;
  className?: string;
}) {
  switch (companionId) {
    case 'ember_fox':
      return <Flame className={`${className} text-orange-400 shrink-0`} />;
    case 'frost_owl':
      return <Snowflake className={`${className} text-sky-400 shrink-0`} />;
    case 'iron_hound':
      return <Shield className={`${className} text-slate-300 shrink-0`} />;
    case 'sun_sprite':
      return <Sun className={`${className} text-amber-300 shrink-0`} />;
  }
}

export function AffinityMeterBar({
  skills,
  pathCardCounts,
  unlockedPaths,
  compact = false,
}: {
  skills: PlayerSkill[];
  pathCardCounts?: Record<BuildPathId, number>;
  unlockedPaths?: BuildPathId[];
  compact?: boolean;
}) {
  const counts = getTreeAffinityCounts(skills);

  return (
    <div className={`grid ${compact ? 'grid-cols-5 gap-1' : 'grid-cols-2 sm:grid-cols-5 gap-1.5'}`}>
      {ALL_SKILL_TREES.map((tree) => {
        const count = counts[tree];
        const cardCount = pathCardCounts?.[tree] ?? 0;
        const owned = unlockedPaths ? unlockedPaths.includes(tree) : count > 0 || cardCount > 0;
        const tier = getPathSynergyTier(cardCount);
        const meta = TREE_META[tree];
        const pathInfo = BUILD_PATH_META[tree];
        const maxed = tier >= 4 || (!pathCardCounts && count >= 2);
        return (
          <div
            key={tree}
            title={`${pathInfo.displayName} (${pathInfo.shortRole}) — ${cardCount} cards (Tiers at 4/8/16/32) · Counters ${pathInfo.counters.join(' & ')} · Weak vs ${pathInfo.weakTo.join(' & ')}`}
            className={`rounded-lg border px-1.5 py-1.5 transition-colors flex flex-col items-center gap-1 ${
              maxed || tier >= 2
                ? `${meta.bg} ${meta.border}`
                : owned
                  ? 'bg-[#111723] border-white/20'
                  : 'bg-[#0C1018] border-white/8 opacity-55'
            }`}
          >
            <div className="flex items-center gap-1 max-w-full">
              <TreeIcon tree={tree} className="w-3.5 h-3.5" />
              <span
                className={`text-[10px] font-semibold truncate ${
                  owned ? meta.text : 'text-slate-500'
                }`}
              >
                {compact ? meta.shortLabel : tree}
              </span>
            </div>

            {pathCardCounts ? (
              <div className="flex items-center gap-1 font-mono text-[9px] tabular-nums">
                <span className={owned ? 'text-slate-200 font-bold' : 'text-slate-600'}>
                  {cardCount}
                </span>
                <div className="flex items-center gap-0.5" aria-hidden="true">
                  {PATH_SYNERGY_THRESHOLDS.map((th) => (
                    <span
                      key={th}
                      className={`w-1.5 h-1.5 rotate-45 rounded-[1px] border transition-all ${
                        cardCount >= th ? meta.pipOn : meta.pipOff
                      }`}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-1.5" aria-hidden="true">
                {[0, 1].map((pipIdx) => (
                  <span
                    key={pipIdx}
                    className={`w-2 h-2 rotate-45 rounded-[1px] border transition-all ${
                      count > pipIdx ? meta.pipOn : meta.pipOff
                    }`}
                  />
                ))}
                {maxed && <Check className="w-2.5 h-2.5 text-emerald-400" />}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Clean tactical Counter Guide table showing the 5-Path Rock-Paper-Scissors Pentagon.
 */
export function CounterGuideTable({ highlightPath }: { highlightPath?: BuildPathId | null }) {
  return (
    <div className="space-y-1.5">
      {ALL_SKILL_TREES.map((path) => {
        const info = BUILD_PATH_META[path];
        const isCurrent = highlightPath === path;
        return (
          <div
            key={path}
            className={`px-2 py-1.5 rounded-lg border text-[10px] space-y-1 ${
              isCurrent
                ? `${TREE_META[path].bg} ${TREE_META[path].border}`
                : 'bg-[#0C1018] border-white/8'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <TreeIcon tree={path} className="w-3.5 h-3.5" />
                <span className={`font-semibold ${TREE_META[path].text}`}>{path}</span>
                <span className="text-slate-500 truncate">{info.shortRole}</span>
              </div>
              {isCurrent && (
                <span className="text-[9px] font-bold text-amber-300 shrink-0">YOUR PATH</span>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px]">
              <span className="text-emerald-300">
                Beats: <strong className="font-semibold">{info.counters.join(', ')}</strong>
              </span>
              <span className="text-rose-300">
                Weak: <strong className="font-semibold">{info.weakTo.join(', ')}</strong>
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ComboFormulaRow({
  item,
  counts,
}: {
  item: SynergyProgressItem;
  counts: Record<SkillTree, number>;
}) {
  const [t1, t2] = item.formulaTrees;
  const isSameTree = t1 === t2;
  const lit1 = counts[t1] >= 1;
  const lit2 = isSameTree ? counts[t1] >= 2 : counts[t2] >= 1;

  return (
    <div
      className={`px-2.5 py-1.5 rounded-lg border transition-colors space-y-0.5 ${
        item.active
          ? 'bg-amber-950/25 border-amber-400/50'
          : item.missingCount === 1
            ? 'bg-[#121926] border-sky-400/30'
            : 'bg-[#0C1018] border-white/7 opacity-75'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 min-w-0">
          <TreeGlyph tree={t1} size="xs" lit={lit1} />
          <span className="text-[10px] font-mono text-slate-500">+</span>
          <TreeGlyph tree={t2} size="xs" lit={lit2} />
          <span
            className={`text-[11px] font-semibold truncate ml-0.5 ${
              item.active ? 'text-amber-300' : item.missingCount === 1 ? 'text-slate-100' : 'text-slate-400'
            }`}
          >
            {item.synergy.name}
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-0.5 text-[10px] font-semibold whitespace-nowrap shrink-0 ${
            item.active
              ? 'text-emerald-400'
              : item.missingCount === 1
                ? 'text-sky-300'
                : 'text-slate-500'
          }`}
        >
          {item.active ? (
            <>
              <Check className="w-3 h-3" /> Active
            </>
          ) : item.missingCount === 1 ? (
            <>
              <Sparkles className="w-2.5 h-2.5" /> 1 away
            </>
          ) : (
            <>
              <Lock className="w-2.5 h-2.5" /> {isSameTree ? `2 ${t1}` : `${t1}+${t2}`}
            </>
          )}
        </span>
      </div>

      <p className="text-[10px] text-slate-400 leading-snug">{item.synergy.description}</p>
    </div>
  );
}
