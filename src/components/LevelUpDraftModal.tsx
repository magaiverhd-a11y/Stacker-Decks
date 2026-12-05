import { ShieldCheck, Sparkles, Swords, Zap } from 'lucide-react';
import { TREE_STYLE } from '../client/assets';
import { useLayoutMode } from '../client/layoutMode';
import { soundFx } from '../client/sound';
import {
  BUILD_PATH_META,
  computeBuildProfile,
  CROSS_COMBOS,
  previewUnlockForSkill,
  SKILL_CATALOG,
  TREE_SYNERGIES,
} from '../shared/gameData';
import {
  BuildPathId,
  HeroClassId,
  LevelUpDraft,
  PlayerSkill,
  PlayerState,
  SkillId,
  SkillTree,
} from '../shared/gameTypes';
import { AffinityMeterBar, TreeGlyph, TreeIcon } from './AffinityIcons';

interface LevelUpDraftModalProps {
  draft: LevelUpDraft;
  pendingCount: number;
  heroClassId: HeroClassId;
  existingSkills: PlayerSkill[];
  pathCardCounts?: Record<BuildPathId, number>;
  unlockedPaths?: BuildPathId[];
  rivals?: PlayerState[];
  onPickSkill: (draftId: string, skillId: SkillId) => void;
}

export function LevelUpDraftModal({
  draft,
  pendingCount,
  heroClassId,
  existingSkills,
  pathCardCounts,
  unlockedPaths,
  rivals = [],
  onPickSkill,
}: LevelUpDraftModalProps) {
  const { isPhone } = useLayoutMode();
  const myProfile = computeBuildProfile(existingSkills, pathCardCounts, unlockedPaths);
  const myPrimary = myProfile.primaryPath;
  const rivalPrimaryPaths = rivals
    .map((r) => r.buildProfile?.primaryPath)
    .filter((p): p is BuildPathId => Boolean(p));

  function getPairingHints(tree: SkillTree): Array<{ partner: SkillTree; name: string }> {
    const ownedTrees = new Set(
      existingSkills.map((sk) => SKILL_CATALOG[sk.id]?.tree).filter(Boolean) as SkillTree[]
    );
    const sameTree = { partner: tree, name: TREE_SYNERGIES[tree].name };
    const crossHints: Array<{ partner: SkillTree; name: string; priority: number }> = [];
    for (const combo of CROSS_COMBOS) {
      if (combo.trees.includes(tree)) {
        const partner = combo.trees.find((t) => t !== tree) ?? tree;
        crossHints.push({
          partner,
          name: combo.name,
          priority: ownedTrees.has(partner) ? 1 : 0,
        });
      }
    }
    crossHints.sort((a, b) => b.priority - a.priority);
    return [sameTree, ...crossHints.slice(0, 2).map(({ partner, name }) => ({ partner, name }))];
  }

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-center bg-[#070A0F]/85 backdrop-blur-sm overflow-y-auto ${
        isPhone ? 'items-end p-2.5' : 'items-end sm:items-center p-2.5 sm:p-4'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="levelup-draft-title"
    >
      <div
        className={`w-full rounded-2xl bg-[#131822] border border-amber-400/45 shadow-2xl my-auto max-h-[92vh] overflow-y-auto ${
          isPhone ? 'max-w-[410px] p-4 space-y-4' : 'max-w-4xl p-4 sm:p-7 space-y-4 sm:space-y-5'
        }`}
      >
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400">
            <Sparkles className="w-4 h-4" />
            <span>
              {draft.source === 'skill_book'
                ? 'Ancient Skill Tome · Bonus Skill Pick'
                : `Hero Reached Level ${draft.forLevel}`}
              {pendingCount > 1 ? ` · ${pendingCount} Skill Picks Pending` : ''}
            </span>
          </div>
          <h2
            id="levelup-draft-title"
            className="font-display text-xl sm:text-3xl font-bold text-slate-50 [text-wrap:balance]"
          >
            {draft.source === 'skill_book' ? 'Choose a Bonus Skill' : 'Choose a Skill'}
          </h2>
        </div>

        {/* Current Build Path Progress */}
        <div className="max-w-2xl mx-auto p-2.5 sm:p-3 rounded-xl bg-[#0B0F16] border border-white/8 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400 gap-2 flex-wrap">
            <span className="font-medium text-slate-300">
              Path: <strong className="text-amber-300">{myProfile.label}</strong>
            </span>
          </div>
          <AffinityMeterBar
            skills={existingSkills}
            pathCardCounts={pathCardCounts}
            unlockedPaths={unlockedPaths}
          />
        </div>

        <div
          className={`grid grid-cols-3 ${
            isPhone ? 'gap-1.5' : 'gap-3 sm:gap-4'
          }`}
        >
          {draft.options.map((skillId) => {
            const def = SKILL_CATALOG[skillId];
            if (!def) return null;
            const owned = existingSkills.find((s) => s.id === skillId);
            const nextRank = (owned?.rank ?? 0) + 1;
            const style = TREE_STYLE[def.tree];
            const pathMeta = BUILD_PATH_META[def.tree];
            const classMatch = def.preferredClasses.includes(heroClassId);
            const unlocks = previewUnlockForSkill(existingSkills, skillId);
            const pairingHints = getPairingHints(def.tree);

            // Live rival scouting intelligence
            const counteredRivalPaths = rivalPrimaryPaths.filter((rp) =>
              pathMeta.counters.includes(rp)
            );
            const uniqueCountered = Array.from(new Set(counteredRivalPaths));

            const myWeaknesses = myPrimary ? BUILD_PATH_META[myPrimary].weakTo : [];
            const threatsPresent = myWeaknesses.filter((w) => rivalPrimaryPaths.includes(w));
            const patchesThreat =
              Boolean(myPrimary) &&
              def.tree !== myPrimary &&
              threatsPresent.some((threat) => pathMeta.counters.includes(threat));
            const patchesNaturalWeakness =
              Boolean(myPrimary) &&
              def.tree !== myPrimary &&
              myWeaknesses.some((w) => pathMeta.counters.includes(w));

            return (
              <button
                key={skillId}
                type="button"
                onClick={() => {
                  soundFx.levelUp();
                  onPickSkill(draft.id, skillId);
                }}
                className={`group text-left flex flex-col justify-between ${
                  isPhone ? 'p-2' : 'p-4 sm:p-5'
                } rounded-xl border transition-all duration-150 hover:-translate-y-1 active:scale-[0.985] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 bg-[#0E131C] hover:bg-[#171F2E] ${
                  unlocks.length > 0 ? 'border-amber-400/70 ring-1 ring-amber-400/25' : style.border
                }`}
              >
                <div className={isPhone ? 'space-y-1.5' : 'space-y-3'}>
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-1.5">
                    <div
                      className={`${
                        isPhone ? 'w-7 h-7' : 'w-10 h-10'
                      } rounded-lg flex items-center justify-center border shrink-0 ${style.bg} ${style.border}`}
                    >
                      <TreeIcon tree={def.tree} className={isPhone ? 'w-3.5 h-3.5' : 'w-5 h-5'} />
                    </div>

                    <div
                      className={`text-right font-mono tabular-nums min-w-0 ${
                        isPhone ? 'text-[9px]' : 'text-xs'
                      }`}
                    >
                      <span className={`${style.text} block truncate`}>
                        {def.tree}
                        {!isPhone &&
                          ` · ${
                            def.kind === 'active'
                              ? `Every ${def.cooldownCount} ${def.cooldownUnit === 'attacks' ? 'Atk' : 'Turns'}`
                              : 'Passive'
                          }`}
                      </span>
                      <div className="text-amber-300 font-semibold mt-0.5 truncate">
                        {owned ? `R${owned.rank}→${nextRank}` : pathMeta.shortRole}
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3
                      className={`font-display font-bold text-slate-50 group-hover:text-amber-300 transition-colors leading-tight ${
                        isPhone ? 'text-xs' : 'text-lg'
                      }`}
                    >
                      {def.name}
                    </h3>
                    {classMatch && (
                      <p className={`${isPhone ? 'text-[9px]' : 'text-[11px]'} text-amber-300/90 mt-0.5 font-medium`}>
                        Class Match
                      </p>
                    )}
                  </div>

                  {/* Counter & Rival Info */}
                  <div
                    className={`${
                      isPhone ? 'px-1.5 py-1 text-[8px]' : 'px-2.5 py-1.5 text-[10px]'
                    } rounded-lg bg-[#0A0E16] border border-white/8 space-y-1`}
                  >
                    <div className="flex items-center justify-between gap-1 flex-wrap">
                      <span className="text-emerald-300">
                        Beats: <strong>{pathMeta.counters.join(', ')}</strong>
                      </span>
                      <span className="text-rose-300">
                        Weak: <strong>{pathMeta.weakTo.join(', ')}</strong>
                      </span>
                    </div>
                    {patchesThreat ? (
                      <div className="inline-flex items-center gap-1 text-sky-300 font-semibold">
                        <ShieldCheck className="w-3 h-3 shrink-0" />
                        Covers vs {threatsPresent.join('/')}
                      </div>
                    ) : uniqueCountered.length > 0 ? (
                      <div className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                        <Swords className="w-3 h-3 shrink-0" />
                        Counters {counteredRivalPaths.length} {counteredRivalPaths.length === 1 ? 'rival' : 'rivals'}
                      </div>
                    ) : patchesNaturalWeakness ? (
                      <div className="inline-flex items-center gap-1 text-sky-300/90 font-medium">
                        <ShieldCheck className="w-3 h-3 shrink-0" />
                        Covers {myPrimary} weakness
                      </div>
                    ) : null}
                  </div>

                  {/* Stat Path Boost */}
                  <div className="py-2 px-3 rounded-lg bg-[#161D2A] border border-white/8 text-xs font-mono tabular-nums text-emerald-300 font-semibold">
                    {def.statSummary}
                  </div>

                  {/* Combat Skill Mechanic */}
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {def.descriptionByRank(nextRank)}
                  </p>

                  {/* Visual Synergy / Cross-Tree Combo Formula Cue */}
                  {unlocks.length > 0 ? (
                    <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-400/45 space-y-2">
                      {unlocks.map((syn) => {
                        const fTrees: [SkillTree, SkillTree] =
                          syn.trees.length === 2
                            ? [syn.trees[0], syn.trees[1]]
                            : [syn.trees[0], syn.trees[0]];
                        return (
                          <div key={syn.id} className="text-xs space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <TreeGlyph tree={fTrees[0]} size="xs" />
                              <span className="text-[10px] font-mono text-amber-200/70">+</span>
                              <TreeGlyph tree={fTrees[1]} size="xs" />
                              <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                                <Zap className="w-3.5 h-3.5 shrink-0" />
                                Unlocks {syn.name}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-300 leading-snug">
                              {syn.description}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="pt-2.5 border-t border-white/8 space-y-1.5">
                      <span className="text-[11px] font-medium text-slate-400 block">
                        Builds toward:
                      </span>
                      <div className="space-y-1">
                        {pairingHints.map((h) => (
                          <div key={h.name} className="flex items-center gap-1.5 text-[11px] text-slate-400">
                            <TreeGlyph tree={def.tree} size="xs" />
                            <span className="font-mono text-slate-600">+</span>
                            <TreeGlyph tree={h.partner} size="xs" lit={false} />
                            <span className="text-slate-300 truncate">{h.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-5 pt-3 border-t border-white/8 text-center">
                  <span
                    className={`inline-block w-full py-2.5 px-3 rounded-lg font-semibold text-xs transition-colors ${
                      unlocks.length > 0
                        ? 'bg-amber-500 text-slate-950 group-hover:bg-amber-400'
                        : 'bg-amber-500/15 group-hover:bg-amber-500 text-amber-300 group-hover:text-slate-950'
                    }`}
                  >
                    {owned
                      ? `Upgrade to Rank ${nextRank}`
                      : unlocks.length > 0
                        ? `Learn & Unlock Combo`
                        : `Learn ${def.name}`}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
