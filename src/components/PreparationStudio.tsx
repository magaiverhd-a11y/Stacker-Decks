import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Crown,
  Layers,
  LayoutGrid,
} from 'lucide-react';
import { soundFx } from '../client/sound';
import {
  MAX_TURN_SLOTS,
  validateTurnSequence,
} from '../shared/gameData';
import {
  CompanionId,
  PlayerState,
  PrepSkillId,
  SkillId,
  TurnCardId,
  UltimateChoiceId,
} from '../shared/gameTypes';
import { TurnSequenceBar } from './TurnSequenceBar';

export type PrepStudioMode = 'pre_fight' | 'pre_arena' | 'deck_tab';

interface PreparationStudioProps {
  me: PlayerState;
  stage: number;
  biomeHue: string;
  editable: boolean;
  prepMode: PrepStudioMode;
  pveDone: boolean;
  onExitPreview?: () => void;
  onProceedToFight?: () => void;
  onFinishPrep: () => void;
  onSwapTurnSlots: (fromIndex: number, toIndex: number) => void;
  onRemoveTurnSlot: (slotIndex: number) => void;
  onAssignTurnSlot: (slotIndex: number, cardId: TurnCardId) => void;
  onAutofillWaitSlots: () => void;
  onSetPrepStance: (prepSkillId: PrepSkillId) => void;
  onSetUltimateChoice: (ultimateId: UltimateChoiceId) => void;
  onAssignPassiveSlot: (slotIndex: number, skillId: SkillId) => void;
  onRemovePassiveSlot: (slotIndex: number) => void;
  onEquipRelic: (relicId: string, replaceRelicId?: string) => void;
  onUnequipRelic: (relicId: string) => void;
  onAssignCompanionSlot: (slotIndex: number, companionId: CompanionId) => void;
  onRemoveCompanionSlot: (slotIndex: number) => void;
}

export function PreparationStudio({
  me,
  editable,
  prepMode,
  pveDone,
  onExitPreview,
  onProceedToFight,
  onFinishPrep,
  onSwapTurnSlots,
  onRemoveTurnSlot,
  onAssignTurnSlot,
  onAutofillWaitSlots,
  onSetPrepStance,
  onSetUltimateChoice,
  onAssignPassiveSlot,
  onRemovePassiveSlot,
  onEquipRelic,
  onUnequipRelic,
  onAssignCompanionSlot,
  onRemoveCompanionSlot,
}: PreparationStudioProps) {
  const [activePrepView, setActivePrepView] = useState<'board' | 'deck'>('board');

  const seqValidation = validateTurnSequence(me.turnSlots);
  const sequenceReady = seqValidation.valid;

  return (
    <div className="space-y-2">
      {/* Compact Top Bar: 2 View Buttons (Prep Board / Deck) + Primary Action CTA */}
      <div className="rounded-xl border border-amber-400/35 bg-[#131824] px-2 sm:px-2.5 py-1.5 flex items-center justify-between gap-2 shadow-[0_8px_24px_rgba(0,0,0,0.4)]">
        <div
          role="tablist"
          aria-label="Preparation view"
          className="inline-flex items-center p-0.5 rounded-lg bg-[#090D16] border border-white/10 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activePrepView === 'board'}
            onClick={() => {
              soundFx.cardHover();
              setActivePrepView('board');
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[32px] rounded-md text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              activePrepView === 'board'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
            <span>Prep Board</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activePrepView === 'deck'}
            onClick={() => {
              soundFx.cardHover();
              setActivePrepView('deck');
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[32px] rounded-md text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              activePrepView === 'deck'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span>Deck</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {prepMode === 'deck_tab' && onExitPreview ? (
            <button
              type="button"
              onClick={onExitPreview}
              className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[34px] rounded-lg bg-[#1A2233] hover:bg-[#242F45] border border-white/15 text-slate-100 font-semibold text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
          ) : prepMode === 'pre_fight' && onProceedToFight ? (
            <button
              type="button"
              onClick={onProceedToFight}
              disabled={!pveDone || !sequenceReady}
              className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 min-h-[34px] rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 text-slate-950 font-bold text-[11px] sm:text-xs cursor-pointer whitespace-nowrap shrink-0 shadow-md shadow-amber-500/20 transition-all"
            >
              <span>
                {!sequenceReady ? `Fill ${MAX_TURN_SLOTS} Slots` : 'Continue to Fight'}
              </span>
              {sequenceReady && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          ) : (
            <button
              type="button"
              onClick={onFinishPrep}
              disabled={me.readyForNext || !pveDone || !sequenceReady}
              className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 min-h-[34px] rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 text-slate-950 font-bold text-[11px] sm:text-xs cursor-pointer whitespace-nowrap shrink-0 shadow-md shadow-amber-500/20 transition-all"
            >
              <Crown className="w-3.5 h-3.5" />
              {!sequenceReady
                ? `Fill ${MAX_TURN_SLOTS} Slots`
                : me.readyForNext
                  ? 'Waiting...'
                  : 'Enter 1v1 Arena'}
            </button>
          )}
        </div>
      </div>

      {/* 3×5 Interactive Board OR Deck Layer (switched via top Prep Board / Deck buttons) */}
      <TurnSequenceBar
        slots={me.turnSlots}
        classId={me.classId}
        spd={me.stats.spd}
        prepSkillId={me.prepSkillId}
        ultimateId={me.ultimateId}
        ownedPrepSkills={me.ownedPrepSkills}
        ownedUltimates={me.ownedUltimates}
        ownedTurnCards={me.ownedTurnCards}
        showFullBoard
        isPreparePhase
        activePrepView={activePrepView}
        onChangePrepView={setActivePrepView}
        ownedPassives={me.ownedPassives}
        equippedPassives={me.equippedPassives}
        unlockedPassiveSlots={me.unlockedPassiveSlots}
        equippedRelics={me.equippedRelics}
        relicBag={me.relicBag}
        unlockedRelicSlots={me.unlockedRelicSlots}
        companions={me.companions}
        ownedCompanions={me.ownedCompanions}
        unlockedCompanionSlots={me.unlockedCompanionSlots}
        editable={editable}
        prepLayout="war_table"
        onSwapSlots={onSwapTurnSlots}
        onRemoveSlot={onRemoveTurnSlot}
        onAssignSlot={onAssignTurnSlot}
        onAutofillWait={onAutofillWaitSlots}
        onSetPrepStance={onSetPrepStance}
        onSetUltimateChoice={onSetUltimateChoice}
        onAssignPassive={onAssignPassiveSlot}
        onRemovePassive={onRemovePassiveSlot}
        onEquipRelic={onEquipRelic}
        onUnequipRelic={onUnequipRelic}
        onAssignCompanion={onAssignCompanionSlot}
        onRemoveCompanion={onRemoveCompanionSlot}
      />
    </div>
  );
}
