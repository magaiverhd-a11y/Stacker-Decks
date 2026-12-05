import React, { useId, useState } from 'react';
import {
  Bomb,
  Crosshair,
  Droplets,
  Flame,
  FlaskConical,
  Music,
  PawPrint,
  Shield,
  Skull,
  Target,
} from 'lucide-react';
import {
  CARD_PATH_ART,
  getPathHeroPortrait,
  SCENE_BLACKSMITH_FORGE,
  SCENE_QUEST_VAULT,
  SCENE_WILDERNESS_HUNT,
  SHOP_BG_ACADEMY,
  SHOP_BG_CARAVAN,
  SHOP_BG_CRUCIBLE,
  SHOP_BG_DICE_PIT,
  SHOP_BG_FORTUNE,
  SHOP_BG_PAWN,
} from '../client/assets';
import {
  COMPANION_CATALOG,
  PREP_SKILL_CATALOG,
  SKILL_CATALOG,
  TURN_CARD_CATALOG,
  ULTIMATE_CHOICE_CATALOG,
} from '../shared/gameData';
import {
  BuildPathId,
  CompanionId,
  PrepSkillId,
  RelicItem,
  ShopItemOffer,
  SkillId,
  StageCard,
  TurnCardId,
  UltimateChoiceId,
} from '../shared/gameTypes';

export type CardRoleKey =
  | 'prep'
  | 'active'
  | 'ultimate'
  | 'passive'
  | 'relic'
  | 'companion'
  | 'free';

export interface CardRoleStyle {
  label: string;
  border: string;
  bg: string;
  topBar: string;
  labelText: string;
  filigree: string;
  backBorder: string;
  slotEmpty: string;
  slotAccentText: string;
}

/**
 * Unmistakable per-role card colors so players immediately distinguish:
 * Preparation (Sky Blue), Active Skills (Crimson Red), Ultimate (Royal Gold),
 * Passive Skills (Arcane Purple), Relics (Forge Orange), Companions (Emerald Teal).
 */
export const CARD_ROLE_STYLE: Record<CardRoleKey, CardRoleStyle> = {
  prep: {
    label: 'Preparation',
    border: 'border-sky-400/85 hover:border-sky-200',
    bg: 'bg-gradient-to-b from-[#0D2D4F] via-[#0B1C32] to-[#08101C]',
    topBar: 'bg-sky-400',
    labelText: 'text-sky-300',
    filigree: 'text-sky-300/85',
    backBorder: 'border-sky-400/60',
    slotEmpty: 'border-sky-400/45 bg-sky-950/15 hover:border-sky-300/80',
    slotAccentText: 'text-sky-300',
  },
  active: {
    label: 'Active',
    border: 'border-rose-500/85 hover:border-rose-300',
    bg: 'bg-gradient-to-b from-[#3E101F] via-[#250C16] to-[#0E0910]',
    topBar: 'bg-rose-500',
    labelText: 'text-rose-300',
    filigree: 'text-rose-300/85',
    backBorder: 'border-rose-500/65',
    slotEmpty: 'border-rose-500/45 bg-rose-950/15 hover:border-rose-300/80',
    slotAccentText: 'text-rose-300',
  },
  ultimate: {
    label: 'Ultimate',
    border: 'border-amber-400/95 hover:border-amber-200',
    bg: 'bg-gradient-to-b from-[#422B07] via-[#281A08] to-[#100C07]',
    topBar: 'bg-amber-400',
    labelText: 'text-amber-300',
    filigree: 'text-amber-300/95',
    backBorder: 'border-amber-400/75',
    slotEmpty: 'border-amber-400/45 bg-amber-950/15 hover:border-amber-300/80',
    slotAccentText: 'text-amber-300',
  },
  passive: {
    label: 'Passive',
    border: 'border-purple-400/85 hover:border-purple-200',
    bg: 'bg-gradient-to-b from-[#301552] via-[#1D0F33] to-[#0C0916]',
    topBar: 'bg-purple-400',
    labelText: 'text-purple-300',
    filigree: 'text-purple-300/85',
    backBorder: 'border-purple-400/65',
    slotEmpty: 'border-purple-400/45 bg-purple-950/15 hover:border-purple-300/80',
    slotAccentText: 'text-purple-300',
  },
  relic: {
    label: 'Relic',
    border: 'border-orange-400/85 hover:border-orange-200',
    bg: 'bg-gradient-to-b from-[#42200A] via-[#28140A] to-[#0F0A08]',
    topBar: 'bg-orange-400',
    labelText: 'text-orange-300',
    filigree: 'text-orange-300/85',
    backBorder: 'border-orange-400/65',
    slotEmpty: 'border-orange-400/45 bg-orange-950/15 hover:border-orange-300/80',
    slotAccentText: 'text-orange-300',
  },
  companion: {
    label: 'Companion',
    border: 'border-emerald-400/85 hover:border-emerald-200',
    bg: 'bg-gradient-to-b from-[#09362A] via-[#0B211C] to-[#071110]',
    topBar: 'bg-emerald-400',
    labelText: 'text-emerald-300',
    filigree: 'text-emerald-300/85',
    backBorder: 'border-emerald-400/65',
    slotEmpty: 'border-emerald-400/45 bg-emerald-950/15 hover:border-emerald-300/80',
    slotAccentText: 'text-emerald-300',
  },
  free: {
    label: 'Starter',
    border: 'border-slate-400/65 hover:border-slate-200',
    bg: 'bg-gradient-to-b from-[#1E2636] via-[#131924] to-[#0A0D14]',
    topBar: 'bg-slate-400',
    labelText: 'text-slate-300',
    filigree: 'text-slate-300/65',
    backBorder: 'border-slate-400/50',
    slotEmpty: 'border-slate-500/40 bg-slate-900/20 hover:border-slate-300/70',
    slotAccentText: 'text-slate-300',
  },
};

export const PATH_TOP_BADGE_STYLE: Record<
  BuildPathId,
  {
    name: string;
    plateClass: string;
    iconClass: string;
  }
> = {
  Warrior: {
    name: 'Warrior',
    plateClass: 'bg-sky-950/92 border-sky-400/85 text-sky-100',
    iconClass: 'text-sky-300',
  },
  Bloodbath: {
    name: 'Bloodbath',
    plateClass: 'bg-red-950/92 border-red-400/90 text-red-100',
    iconClass: 'text-red-300',
  },
  Thief: {
    name: 'Assassin',
    plateClass: 'bg-yellow-950/92 border-yellow-400/90 text-yellow-100',
    iconClass: 'text-yellow-300',
  },
  Minstrel: {
    name: 'Minstrel',
    plateClass: 'bg-pink-950/92 border-pink-400/85 text-pink-100',
    iconClass: 'text-pink-300',
  },
  Ranger: {
    name: 'Ranger',
    plateClass: 'bg-emerald-950/92 border-emerald-400/85 text-emerald-100',
    iconClass: 'text-emerald-300',
  },
  Beastmaster: {
    name: 'Beastmaster',
    plateClass: 'bg-lime-950/92 border-lime-400/85 text-lime-100',
    iconClass: 'text-lime-300',
  },
  Wizard: {
    name: 'Wizard',
    plateClass: 'bg-amber-950/92 border-amber-400/90 text-amber-100',
    iconClass: 'text-amber-300',
  },
  Explosion: {
    name: 'Explosion',
    plateClass: 'bg-orange-950/92 border-orange-400/90 text-orange-100',
    iconClass: 'text-orange-300',
  },
  Necromancer: {
    name: 'Necromancer',
    plateClass: 'bg-purple-950/92 border-purple-400/85 text-purple-100',
    iconClass: 'text-purple-300',
  },
  Witch: {
    name: 'Witch',
    plateClass: 'bg-fuchsia-950/92 border-fuchsia-400/85 text-fuchsia-100',
    iconClass: 'text-fuchsia-300',
  },
};

/**
 * Distinct top-of-card Path color + symbol crest so players can tell a card's
 * Path at a glance independently from the card's Role color.
 */
export function PathTopBadge({
  path,
  size = 'big',
  slotLabel,
}: {
  path: BuildPathId;
  size?: 'big' | 'mini' | 'compact';
  slotLabel?: string;
}) {
  const st = PATH_TOP_BADGE_STYLE[path];
  const iconCls =
    size === 'big'
      ? `w-3.5 h-3.5 shrink-0 ${st.iconClass}`
      : size === 'mini'
        ? `w-2.5 h-2.5 shrink-0 ${st.iconClass}`
        : `w-2.5 h-2.5 shrink-0 ${st.iconClass}`;

  const icon =
    path === 'Warrior' ? (
      <Shield className={iconCls} />
    ) : path === 'Bloodbath' ? (
      <Droplets className={iconCls} />
    ) : path === 'Thief' ? (
      <Crosshair className={iconCls} />
    ) : path === 'Minstrel' ? (
      <Music className={iconCls} />
    ) : path === 'Ranger' ? (
      <Target className={iconCls} />
    ) : path === 'Beastmaster' ? (
      <PawPrint className={iconCls} />
    ) : path === 'Wizard' ? (
      <Flame className={iconCls} />
    ) : path === 'Explosion' ? (
      <Bomb className={iconCls} />
    ) : path === 'Witch' ? (
      <FlaskConical className={iconCls} />
    ) : (
      <Skull className={iconCls} />
    );

  if (size === 'compact') {
    return (
      <span
        title={st.name}
        className={`inline-flex items-center justify-center p-0.5 rounded border shadow-sm ${st.plateClass}`}
      >
        {icon}
      </span>
    );
  }

  if (size === 'mini') {
    return (
      <span
        title={`${st.name} Path`}
        className={`inline-flex items-center gap-0.5 px-1 py-0.5 rounded border shadow-sm leading-none ${st.plateClass}`}
      >
        {icon}
        {slotLabel && (
          <span className="text-[8px] font-mono font-extrabold tracking-tight">{slotLabel}</span>
        )}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border shadow-md leading-none ${st.plateClass}`}
    >
      {icon}
      <span className="text-[9px] font-mono font-extrabold uppercase tracking-wider">{st.name}</span>
    </span>
  );
}

export type CardArtMotif =
  | 'greatsword_cleave'
  | 'tower_bulwark'
  | 'sun_hammer'
  | 'barbed_thorns'
  | 'aegis_shockwave'
  | 'war_banner'
  | 'steel_whirlwind'
  | 'titan_heart'
  | 'twin_daggers'
  | 'eclipse_lunge'
  | 'venom_fang'
  | 'guillotine_blade'
  | 'smoke_shroud'
  | 'knife_barrage'
  | 'heartseeker_mark'
  | 'crimson_crescent'
  | 'recurve_bow'
  | 'spirit_wolf'
  | 'verdant_sun'
  | 'solar_flame'
  | 'arcane_prism'
  | 'lightning_meteor'
  | 'lich_skull'
  | 'cursed_chalice'
  | 'iron_sword'
  | 'focus_hourglass'
  | 'frost_owl'
  | 'relic_blade'
  | 'relic_aegis'
  | 'relic_charm'
  | 'merchant_scale'
  | 'forge_anvil'
  | 'fortune_altar'
  | 'slot_sigil'
  | 'monster_fang'
  | 'crown_crest';

export interface CardVisualSpec {
  motif: CardArtMotif;
  backdropUrl: string;
  primaryHex: string;
  secondaryHex: string;
  glowRgba: string;
  fallbackGradient: string;
  filigreeClass: string;
  artFocalClass?: string;
}

const PATH_PALETTES: Record<
  BuildPathId,
  { primary: string; secondary: string; glow: string; gradient: string; filigree: string }
> = {
  Warrior: {
    primary: '#7dd3fc',
    secondary: '#fbbf24',
    glow: 'rgba(56, 189, 248, 0.34)',
    gradient: 'from-[#102338] via-[#172133] to-[#0b0f18]',
    filigree: 'text-sky-300/75',
  },
  Bloodbath: {
    primary: '#f87171',
    secondary: '#fca5a5',
    glow: 'rgba(239, 68, 68, 0.38)',
    gradient: 'from-[#2e1014] via-[#22121a] to-[#0d0a0f]',
    filigree: 'text-red-300/80',
  },
  Thief: {
    primary: '#fde047',
    secondary: '#f43f5e',
    glow: 'rgba(250, 204, 21, 0.30)',
    gradient: 'from-[#1f1c14] via-[#181724] to-[#0b0d14]',
    filigree: 'text-amber-300/75',
  },
  Minstrel: {
    primary: '#f472b6',
    secondary: '#fde047',
    glow: 'rgba(244, 114, 182, 0.34)',
    gradient: 'from-[#2b1227] via-[#1b1428] to-[#0b0d15]',
    filigree: 'text-pink-300/80',
  },
  Ranger: {
    primary: '#6ee7b7',
    secondary: '#fcd34d',
    glow: 'rgba(52, 211, 153, 0.32)',
    gradient: 'from-[#0e261f] via-[#131f24] to-[#0a0f14]',
    filigree: 'text-emerald-300/75',
  },
  Beastmaster: {
    primary: '#bef264',
    secondary: '#34d399',
    glow: 'rgba(132, 204, 22, 0.34)',
    gradient: 'from-[#1a2910] via-[#142018] to-[#0a0f0c]',
    filigree: 'text-lime-300/80',
  },
  Wizard: {
    primary: '#fbbf24',
    secondary: '#fb7185',
    glow: 'rgba(251, 191, 36, 0.36)',
    gradient: 'from-[#2a1c0e] via-[#1c1726] to-[#0b0d15]',
    filigree: 'text-amber-300/80',
  },
  Explosion: {
    primary: '#fb923c',
    secondary: '#ef4444',
    glow: 'rgba(249, 115, 22, 0.42)',
    gradient: 'from-[#33160b] via-[#261116] to-[#0d0a0c]',
    filigree: 'text-orange-300/85',
  },
  Necromancer: {
    primary: '#d8b4fe',
    secondary: '#34d399',
    glow: 'rgba(192, 132, 252, 0.36)',
    gradient: 'from-[#221233] via-[#151324] to-[#0a0b14]',
    filigree: 'text-purple-300/80',
  },
  Witch: {
    primary: '#e879f9',
    secondary: '#a3e635',
    glow: 'rgba(217, 70, 239, 0.36)',
    gradient: 'from-[#27102f] via-[#161a21] to-[#0a0c12]',
    filigree: 'text-fuchsia-300/80',
  },
};

function makePathSpec(
  path: BuildPathId,
  motif: CardArtMotif,
  overrides?: Partial<CardVisualSpec>
): CardVisualSpec {
  const pal = PATH_PALETTES[path];
  return {
    motif,
    backdropUrl: CARD_PATH_ART[path],
    primaryHex: pal.primary,
    secondaryHex: pal.secondary,
    glowRgba: pal.glow,
    fallbackGradient: pal.gradient,
    filigreeClass: pal.filigree,
    ...overrides,
  };
}

export function getTurnCardArt(cardId: TurnCardId): CardVisualSpec {
  if (cardId === 'basic_attack') {
    return {
      motif: 'iron_sword',
      backdropUrl: CARD_PATH_ART.Warrior,
      primaryHex: '#e2e8f0',
      secondaryHex: '#f59e0b',
      glowRgba: 'rgba(226, 232, 240, 0.24)',
      fallbackGradient: 'from-[#1a2230] via-[#131823] to-[#0a0d14]',
      filigreeClass: 'text-slate-300/60',
    };
  }
  if (cardId === 'wait_focus') {
    return {
      motif: 'focus_hourglass',
      backdropUrl: CARD_PATH_ART.Wizard,
      primaryHex: '#93c5fd',
      secondaryHex: '#fde68a',
      glowRgba: 'rgba(147, 197, 253, 0.26)',
      fallbackGradient: 'from-[#131d30] via-[#121623] to-[#090c14]',
      filigreeClass: 'text-sky-300/60',
    };
  }

  const def = TURN_CARD_CATALOG[cardId];
  const path = def?.path ?? 'Warrior';

  switch (cardId) {
    // Warrior 12 Actives
    case 'vanguard_shield_cleave':
      return makePathSpec('Warrior', 'greatsword_cleave', { primaryHex: '#bae6fd', secondaryHex: '#fbbf24' });
    case 'vanguard_bulwark_charge':
      return makePathSpec('Warrior', 'tower_bulwark', { primaryHex: '#7dd3fc', secondaryHex: '#e2e8f0' });
    case 'vanguard_oath_breaker':
      return makePathSpec('Warrior', 'steel_whirlwind', { primaryHex: '#fda4af', secondaryHex: '#fbbf24' });
    case 'shield_bash':
      return makePathSpec('Warrior', 'aegis_shockwave', { primaryHex: '#38bdf8', secondaryHex: '#fde047' });
    case 'iron_fortress':
      return makePathSpec('Warrior', 'tower_bulwark', { primaryHex: '#94a3b8', secondaryHex: '#38bdf8' });
    case 'juggernaut_titan_aegis':
      return makePathSpec('Warrior', 'aegis_shockwave', { primaryHex: '#fde047', secondaryHex: '#38bdf8' });
    case 'warrior_iron_sweep':
      return makePathSpec('Warrior', 'greatsword_cleave', { primaryHex: '#cbd5e1', secondaryHex: '#38bdf8' });
    case 'warrior_crushing_blow':
      return makePathSpec('Warrior', 'sun_hammer', { primaryHex: '#fbbf24', secondaryHex: '#fb7185' });
    case 'warrior_war_cry':
      return makePathSpec('Warrior', 'war_banner', { primaryHex: '#fb7185', secondaryHex: '#fbbf24' });
    case 'warrior_stone_skin':
      return makePathSpec('Warrior', 'barbed_thorns', { primaryHex: '#94a3b8', secondaryHex: '#fb923c' });
    case 'warrior_steel_tempest':
      return makePathSpec('Warrior', 'steel_whirlwind', { primaryHex: '#7dd3fc', secondaryHex: '#f8fafc' });
    case 'warrior_colossus_slam':
      return makePathSpec('Warrior', 'sun_hammer', { primaryHex: '#fde68a', secondaryHex: '#f97316' });

    // Assassin / Thief 12 Actives
    case 'shadowblade_twin_fang':
      return makePathSpec('Thief', 'twin_daggers', { primaryHex: '#fef08a', secondaryHex: '#cbd5e1' });
    case 'shadowblade_shadow_step':
      return makePathSpec('Thief', 'eclipse_lunge', { primaryHex: '#c4b5fd', secondaryHex: '#fde047' });
    case 'shadowblade_venom_edge':
      return makePathSpec('Thief', 'venom_fang', { primaryHex: '#4ade80', secondaryHex: '#fde047' });
    case 'twin_slash':
      return makePathSpec('Thief', 'twin_daggers', { primaryHex: '#f8fafc', secondaryHex: '#fb7185' });
    case 'storm_flurry':
      return makePathSpec('Thief', 'knife_barrage', { primaryHex: '#7dd3fc', secondaryHex: '#fde047' });
    case 'guillotine_cut':
      return makePathSpec('Thief', 'guillotine_blade', { primaryHex: '#fb7185', secondaryHex: '#fef08a' });
    case 'flurry_tempest_barrage':
      return makePathSpec('Thief', 'knife_barrage', { primaryHex: '#fde047', secondaryHex: '#f97316' });
    case 'executioner_death_mark':
      return makePathSpec('Thief', 'heartseeker_mark', { primaryHex: '#f43f5e', secondaryHex: '#fde047' });
    case 'thief_backstab':
      return makePathSpec('Thief', 'heartseeker_mark', { primaryHex: '#e2e8f0', secondaryHex: '#f43f5e' });
    case 'thief_smoke_bomb':
      return makePathSpec('Thief', 'smoke_shroud', { primaryHex: '#94a3b8', secondaryHex: '#a78bfa' });
    case 'thief_viper_flurry':
      return makePathSpec('Thief', 'venom_fang', { primaryHex: '#34d399', secondaryHex: '#a3e635' });
    case 'thief_eviscerate':
      return makePathSpec('Thief', 'guillotine_blade', { primaryHex: '#fda4af', secondaryHex: '#fbbf24' });
    case 'thief_shadow_dance':
      return makePathSpec('Thief', 'crimson_crescent', { primaryHex: '#f472b6', secondaryHex: '#fde047' });

    // Ranger Actives (Ranged Multi-Strikes, Precision & Spotter)
    case 'warden_briar_arrow':
      return makePathSpec('Ranger', 'recurve_bow', { primaryHex: '#34d399', secondaryHex: '#a7f3d0' });
    case 'warden_gale_barrage':
      return makePathSpec('Ranger', 'knife_barrage', { primaryHex: '#6ee7b7', secondaryHex: '#7dd3fc' });
    case 'wild_shot':
      return makePathSpec('Ranger', 'recurve_bow', { primaryHex: '#a7f3d0', secondaryHex: '#fde047' });
    case 'warden_hunt_command':
      return makePathSpec('Ranger', 'spirit_wolf', { primaryHex: '#34d399', secondaryHex: '#fde68a' });
    case 'ranger_twin_volley':
      return makePathSpec('Ranger', 'recurve_bow', { primaryHex: '#6ee7b7', secondaryHex: '#f8fafc' });
    case 'ranger_heartpiercer':
      return makePathSpec('Ranger', 'heartseeker_mark', { primaryHex: '#34d399', secondaryHex: '#fde047' });
    case 'ranger_deadeye_barrage':
      return makePathSpec('Ranger', 'knife_barrage', { primaryHex: '#10b981', secondaryHex: '#fef08a' });

    // Beastmaster 6 Actives (Companions, Pack Scaling & High HP)
    case 'beastmaster_fang_command':
      return makePathSpec('Beastmaster', 'spirit_wolf', { primaryHex: '#a3e635', secondaryHex: '#fde047' });
    case 'beastmaster_wild_mend':
      return makePathSpec('Beastmaster', 'verdant_sun', { primaryHex: '#bef264', secondaryHex: '#4ade80' });
    case 'beastmaster_pack_ambush':
      return makePathSpec('Beastmaster', 'crimson_crescent', { primaryHex: '#a3e635', secondaryHex: '#fb923c' });
    case 'alpha_roar':
      return makePathSpec('Beastmaster', 'spirit_wolf', { primaryHex: '#d9f99d', secondaryHex: '#f59e0b' });
    case 'beastmaster_behemoth_roar':
      return makePathSpec('Beastmaster', 'tower_bulwark', { primaryHex: '#84cc16', secondaryHex: '#fde68a' });
    case 'beastmaster_primal_stampede':
      return makePathSpec('Beastmaster', 'titan_heart', { primaryHex: '#a3e635', secondaryHex: '#fde047' });

    // Wizard Actives
    case 'pyromancer_cinder_bolt':
    case 'pyromancer_flame_nova':
    case 'fireball':
      return makePathSpec('Wizard', 'solar_flame');
    case 'pyromancer_molten_ward':
    case 'aether_surge':
    case 'prism_ward':
    case 'artificer_omega_prism':
      return makePathSpec('Wizard', 'arcane_prism');

    // Necromancer Actives
    case 'necromancer_grave_bolt':
    case 'necromancer_bone_spear':
    case 'soul_bolt':
      return makePathSpec('Necromancer', 'lich_skull');
    case 'necromancer_wither_burst':
    case 'curse_detonate':
    case 'occultist_abyssal_ritual':
      return makePathSpec('Necromancer', 'cursed_chalice');

    // Bloodbath 6 Actives
    case 'bloodbath_rending_cleave':
      return makePathSpec('Bloodbath', 'greatsword_cleave', { primaryHex: '#f87171', secondaryHex: '#fbbf24' });
    case 'bloodbath_crimson_flurry':
      return makePathSpec('Bloodbath', 'steel_whirlwind', { primaryHex: '#fb7185', secondaryHex: '#fca5a5' });
    case 'bloodbath_blood_sacrifice':
      return makePathSpec('Bloodbath', 'cursed_chalice', { primaryHex: '#ef4444', secondaryHex: '#fde047' });
    case 'bloodbath_savage_rampage':
      return makePathSpec('Bloodbath', 'crimson_crescent', { primaryHex: '#f87171', secondaryHex: '#fb923c' });
    case 'bloodbath_undying_roar':
      return makePathSpec('Bloodbath', 'titan_heart', { primaryHex: '#fca5a5', secondaryHex: '#ef4444' });
    case 'bloodbath_berserker_cataclysm':
      return makePathSpec('Bloodbath', 'sun_hammer', { primaryHex: '#ef4444', secondaryHex: '#fde047' });

    // Minstrel 6 Actives
    case 'minstrel_flourish':
      return makePathSpec('Minstrel', 'eclipse_lunge', { primaryHex: '#f472b6', secondaryHex: '#fde047' });
    case 'minstrel_feint_step':
      return makePathSpec('Minstrel', 'smoke_shroud', { primaryHex: '#f9a8d4', secondaryHex: '#c4b5fd' });
    case 'minstrel_crescendo_slash':
      return makePathSpec('Minstrel', 'crimson_crescent', { primaryHex: '#f472b6', secondaryHex: '#fef08a' });
    case 'minstrel_ballad_of_blades':
      return makePathSpec('Minstrel', 'knife_barrage', { primaryHex: '#f9a8d4', secondaryHex: '#38bdf8' });
    case 'minstrel_phantom_waltz':
      return makePathSpec('Minstrel', 'verdant_sun', { primaryHex: '#f472b6', secondaryHex: '#e9d5ff' });
    case 'minstrel_grand_finale':
      return makePathSpec('Minstrel', 'crown_crest', { primaryHex: '#fde047', secondaryHex: '#f472b6' });

    // Witch's Path 6 Actives (Hexes, Volatile Brews & Cauldron Detonations)
    case 'witch_hex_bolt':
      return makePathSpec('Witch', 'arcane_prism', { primaryHex: '#e879f9', secondaryHex: '#a3e635' });
    case 'witch_bubbling_brew':
      return makePathSpec('Witch', 'cursed_chalice', { primaryHex: '#a3e635', secondaryHex: '#e879f9' });
    case 'witch_venom_tincture':
      return makePathSpec('Witch', 'venom_fang', { primaryHex: '#c084fc', secondaryHex: '#84cc16' });
    case 'witch_wither_ward':
      return makePathSpec('Witch', 'smoke_shroud', { primaryHex: '#d946ef', secondaryHex: '#c4b5fd' });
    case 'witch_boil_over':
      return makePathSpec('Witch', 'solar_flame', { primaryHex: '#f0abfc', secondaryHex: '#bef264' });
    case 'witch_grand_cauldron':
      return makePathSpec('Witch', 'cursed_chalice', { primaryHex: '#f472b6', secondaryHex: '#fde047' });

    // Megumin Starters & Explosion Path Actives (Ultimate Cycling, Ultimate Power & Companions)
    case 'megumin_chant_verse':
      return makePathSpec('Explosion', 'solar_flame', { primaryHex: '#fb923c', secondaryHex: '#fef08a' });
    case 'megumin_staff_bonk':
      return makePathSpec('Explosion', 'sun_hammer', { primaryHex: '#f87171', secondaryHex: '#fbbf24' });
    case 'megumin_familiar_shield':
      return makePathSpec('Explosion', 'spirit_wolf', { primaryHex: '#ef4444', secondaryHex: '#fde047' });
    case 'explosion_mana_chant':
      return makePathSpec('Explosion', 'arcane_prism', { primaryHex: '#fb923c', secondaryHex: '#fde047' });
    case 'explosion_bodyguard_call':
      return makePathSpec('Explosion', 'spirit_wolf', { primaryHex: '#fb923c', secondaryHex: '#34d399' });
    case 'explosion_aether_battery':
      return makePathSpec('Explosion', 'lightning_meteor', { primaryHex: '#fde047', secondaryHex: '#ef4444' });
    case 'explosion_bunker_ward':
      return makePathSpec('Explosion', 'tower_bulwark', { primaryHex: '#f87171', secondaryHex: '#7dd3fc' });
    case 'explosion_familiar_rally':
      return makePathSpec('Explosion', 'war_banner', { primaryHex: '#fb923c', secondaryHex: '#bef264' });
    case 'explosion_apocalypse_rite':
      return makePathSpec('Explosion', 'solar_flame', { primaryHex: '#fef08a', secondaryHex: '#dc2626' });

    default:
      return makePathSpec(path, 'greatsword_cleave');
  }
}

export function getPrepSkillArt(prepId: PrepSkillId): CardVisualSpec {
  const def = PREP_SKILL_CATALOG[prepId];
  const path = def?.path ?? 'Warrior';

  switch (prepId) {
    case 'vanguard_iron_bastion':
      return makePathSpec('Warrior', 'tower_bulwark', { primaryHex: '#7dd3fc', secondaryHex: '#f8fafc' });
    case 'vanguard_war_banner':
      return makePathSpec('Warrior', 'war_banner', { primaryHex: '#fbbf24', secondaryHex: '#fb7185' });
    case 'vanguard_thorn_oath':
      return makePathSpec('Warrior', 'barbed_thorns', { primaryHex: '#fb923c', secondaryHex: '#7dd3fc' });
    case 'shadowblade_quickstep':
      return makePathSpec('Thief', 'eclipse_lunge', { primaryHex: '#fde047', secondaryHex: '#38bdf8' });
    case 'shadowblade_keen_edge':
      return makePathSpec('Thief', 'crimson_crescent', { primaryHex: '#fb7185', secondaryHex: '#fef08a' });
    case 'shadowblade_smoke_veil':
      return makePathSpec('Thief', 'smoke_shroud', { primaryHex: '#cbd5e1', secondaryHex: '#a78bfa' });
    case 'pyromancer_arcane_conduit':
      return makePathSpec('Wizard', 'arcane_prism');
    case 'pyromancer_ignite_rune':
    case 'pyromancer_ember_ward':
      return makePathSpec('Wizard', 'lightning_meteor');
    case 'warden_pack_call':
      return makePathSpec('Ranger', 'spirit_wolf');
    case 'warden_hunters_focus':
      return makePathSpec('Ranger', 'recurve_bow');
    case 'warden_verdant_blessing':
      return makePathSpec('Ranger', 'verdant_sun');
    case 'necromancer_bone_armor':
      return makePathSpec('Necromancer', 'lich_skull');
    case 'necromancer_hex_ritual':
    case 'necromancer_blood_pact':
      return makePathSpec('Necromancer', 'cursed_chalice');
    case 'megumin_crimson_chant':
      return makePathSpec('Explosion', 'solar_flame', { primaryHex: '#fb923c', secondaryHex: '#fef08a' });
    case 'megumin_chomusuke_guard':
      return makePathSpec('Explosion', 'spirit_wolf', { primaryHex: '#ef4444', secondaryHex: '#fde047' });
    case 'megumin_eyepatch_seal':
      return makePathSpec('Explosion', 'arcane_prism', { primaryHex: '#f87171', secondaryHex: '#fbbf24' });
    default:
      return makePathSpec(path, 'tower_bulwark');
  }
}

export function getUltimateArt(ultId: UltimateChoiceId): CardVisualSpec {
  const def = ULTIMATE_CHOICE_CATALOG[ultId];
  const path = def?.path ?? 'Warrior';
  const goldTrim = {
    filigreeClass: 'text-amber-300/90',
    glowRgba: 'rgba(251, 191, 36, 0.42)',
  };

  switch (ultId) {
    case 'vanguard_sunbreaker':
      return makePathSpec('Warrior', 'sun_hammer', { ...goldTrim, primaryHex: '#fef08a', secondaryHex: '#f97316' });
    case 'vanguard_aegis_fortress':
      return makePathSpec('Warrior', 'aegis_shockwave', { ...goldTrim, primaryHex: '#fde68a', secondaryHex: '#38bdf8' });
    case 'vanguard_judgement_hammer':
      return makePathSpec('Warrior', 'sun_hammer', { ...goldTrim, primaryHex: '#fbbf24', secondaryHex: '#fb7185' });
    case 'shadowblade_eclipse':
      return makePathSpec('Thief', 'eclipse_lunge', { ...goldTrim, primaryHex: '#fde047', secondaryHex: '#c084fc' });
    case 'shadowblade_phantom_flurry':
      return makePathSpec('Thief', 'knife_barrage', { ...goldTrim, primaryHex: '#fef08a', secondaryHex: '#38bdf8' });
    case 'shadowblade_crimson_reap':
      return makePathSpec('Thief', 'crimson_crescent', { ...goldTrim, primaryHex: '#fb7185', secondaryHex: '#fde047' });
    case 'pyromancer_supernova':
    case 'pyromancer_phoenix_flare':
      return makePathSpec('Wizard', 'solar_flame', { ...goldTrim, primaryHex: '#fef08a', secondaryHex: '#fb7185' });
    case 'pyromancer_meteor_cataclysm':
      return makePathSpec('Wizard', 'lightning_meteor', { ...goldTrim, primaryHex: '#fde047', secondaryHex: '#f97316' });
    case 'warden_storm_volley':
      return makePathSpec('Ranger', 'recurve_bow', { ...goldTrim, primaryHex: '#6ee7b7', secondaryHex: '#fde047' });
    case 'warden_alpha_stampede':
      return makePathSpec('Ranger', 'spirit_wolf', { ...goldTrim, primaryHex: '#fde047', secondaryHex: '#34d399' });
    case 'warden_sanctuary_roots':
      return makePathSpec('Ranger', 'verdant_sun', { ...goldTrim, primaryHex: '#86efac', secondaryHex: '#fbbf24' });
    case 'necromancer_soul_harvest':
    case 'necromancer_lich_aegis':
      return makePathSpec('Necromancer', 'lich_skull', { ...goldTrim, primaryHex: '#e9d5ff', secondaryHex: '#fbbf24' });
    case 'necromancer_plague_eruption':
      return makePathSpec('Necromancer', 'cursed_chalice', { ...goldTrim, primaryHex: '#c084fc', secondaryHex: '#4ade80' });
    case 'megumin_explosion':
      return makePathSpec('Explosion', 'solar_flame', { ...goldTrim, primaryHex: '#fef08a', secondaryHex: '#dc2626' });
    case 'megumin_crimson_nova':
      return makePathSpec('Explosion', 'lightning_meteor', { ...goldTrim, primaryHex: '#fb923c', secondaryHex: '#ef4444' });
    case 'megumin_bakuretsu_finale':
      return makePathSpec('Explosion', 'crown_crest', { ...goldTrim, primaryHex: '#fde047', secondaryHex: '#dc2626' });
    default:
      return makePathSpec(path, 'crown_crest', goldTrim);
  }
}

export function getPassiveSkillArt(skillId: SkillId): CardVisualSpec {
  const def = SKILL_CATALOG[skillId];
  const tree = def?.tree ?? 'Warrior';

  switch (skillId) {
    // Warrior 12 Passives
    case 'warrior_passive':
      return makePathSpec('Warrior', 'tower_bulwark', { primaryHex: '#7dd3fc', secondaryHex: '#fbbf24' });
    case 'warrior_active':
      return makePathSpec('Warrior', 'steel_whirlwind', { primaryHex: '#bae6fd', secondaryHex: '#fb923c' });
    case 'warrior_thornmail':
      return makePathSpec('Warrior', 'barbed_thorns', { primaryHex: '#fb7185', secondaryHex: '#94a3b8' });
    case 'warrior_juggernaut_heart':
      return makePathSpec('Warrior', 'titan_heart', { primaryHex: '#fb923c', secondaryHex: '#fde047' });
    case 'warrior_steel_resolve':
      return makePathSpec('Warrior', 'tower_bulwark', { primaryHex: '#cbd5e1', secondaryHex: '#38bdf8' });
    case 'warrior_warlord_might':
      return makePathSpec('Warrior', 'greatsword_cleave', { primaryHex: '#fbbf24', secondaryHex: '#fb7185' });
    case 'warrior_shield_mastery':
      return makePathSpec('Warrior', 'aegis_shockwave', { primaryHex: '#38bdf8', secondaryHex: '#e2e8f0' });
    case 'warrior_vengeance_vow':
      return makePathSpec('Warrior', 'barbed_thorns', { primaryHex: '#fda4af', secondaryHex: '#fbbf24' });
    case 'warrior_second_wind':
      return makePathSpec('Warrior', 'titan_heart', { primaryHex: '#6ee7b7', secondaryHex: '#7dd3fc' });
    case 'warrior_shield_bash_reflex':
      return makePathSpec('Warrior', 'aegis_shockwave', { primaryHex: '#fde047', secondaryHex: '#7dd3fc' });
    case 'warrior_battle_fervor':
      return makePathSpec('Warrior', 'war_banner', { primaryHex: '#fb7185', secondaryHex: '#fde68a' });
    case 'warrior_titan_grip':
      return makePathSpec('Warrior', 'sun_hammer', { primaryHex: '#cbd5e1', secondaryHex: '#fbbf24' });

    // Assassin / Thief 12 Passives
    case 'thief_passive':
      return makePathSpec('Thief', 'twin_daggers', { primaryHex: '#fde047', secondaryHex: '#e2e8f0' });
    case 'thief_active':
      return makePathSpec('Thief', 'knife_barrage', { primaryHex: '#7dd3fc', secondaryHex: '#fde047' });
    case 'thief_lethal_tempo':
      return makePathSpec('Thief', 'knife_barrage', { primaryHex: '#fde047', secondaryHex: '#fb923c' });
    case 'thief_shadow_evasion':
      return makePathSpec('Thief', 'smoke_shroud', { primaryHex: '#c4b5fd', secondaryHex: '#94a3b8' });
    case 'thief_venom_glands':
      return makePathSpec('Thief', 'venom_fang', { primaryHex: '#4ade80', secondaryHex: '#fde047' });
    case 'thief_heartseeker':
      return makePathSpec('Thief', 'heartseeker_mark', { primaryHex: '#fb7185', secondaryHex: '#fef08a' });
    case 'thief_crimson_thirst':
      return makePathSpec('Thief', 'crimson_crescent', { primaryHex: '#f43f5e', secondaryHex: '#fda4af' });
    case 'thief_merciless_finisher':
      return makePathSpec('Thief', 'guillotine_blade', { primaryHex: '#fb7185', secondaryHex: '#fbbf24' });
    case 'thief_blade_momentum':
      return makePathSpec('Thief', 'twin_daggers', { primaryHex: '#fef08a', secondaryHex: '#38bdf8' });
    case 'thief_shadow_ambush':
      return makePathSpec('Thief', 'eclipse_lunge', { primaryHex: '#e9d5ff', secondaryHex: '#fde047' });
    case 'thief_rip_armor':
      return makePathSpec('Thief', 'guillotine_blade', { primaryHex: '#cbd5e1', secondaryHex: '#f97316' });
    case 'thief_phantom_guard':
      return makePathSpec('Thief', 'smoke_shroud', { primaryHex: '#7dd3fc', secondaryHex: '#c4b5fd' });

    // Bloodbath 4 Passives
    case 'bloodbath_passive':
      return makePathSpec('Bloodbath', 'crimson_crescent', { primaryHex: '#f87171', secondaryHex: '#fde047' });
    case 'bloodbath_active':
      return makePathSpec('Bloodbath', 'greatsword_cleave', { primaryHex: '#ef4444', secondaryHex: '#fca5a5' });
    case 'bloodbath_vital_surge':
      return makePathSpec('Bloodbath', 'titan_heart', { primaryHex: '#fb7185', secondaryHex: '#fbbf24' });
    case 'bloodbath_relentless_fury':
      return makePathSpec('Bloodbath', 'steel_whirlwind', { primaryHex: '#f87171', secondaryHex: '#fb923c' });

    // Minstrel 4 Passives
    case 'minstrel_passive':
      return makePathSpec('Minstrel', 'eclipse_lunge', { primaryHex: '#f472b6', secondaryHex: '#fde047' });
    case 'minstrel_active':
      return makePathSpec('Minstrel', 'crown_crest', { primaryHex: '#f9a8d4', secondaryHex: '#fef08a' });
    case 'minstrel_nimble_footwork':
      return makePathSpec('Minstrel', 'smoke_shroud', { primaryHex: '#fbcfe8', secondaryHex: '#c4b5fd' });
    case 'minstrel_virtuoso_tempo':
      return makePathSpec('Minstrel', 'heartseeker_mark', { primaryHex: '#f472b6', secondaryHex: '#fbbf24' });

    // Ranger 4 Passives
    case 'ranger_passive':
      return makePathSpec('Ranger', 'recurve_bow', { primaryHex: '#34d399', secondaryHex: '#fde047' });
    case 'ranger_active':
      return makePathSpec('Ranger', 'knife_barrage', { primaryHex: '#6ee7b7', secondaryHex: '#7dd3fc' });
    case 'ranger_quiver_tempo':
      return makePathSpec('Ranger', 'recurve_bow', { primaryHex: '#a7f3d0', secondaryHex: '#38bdf8' });
    case 'ranger_eagle_eye':
      return makePathSpec('Ranger', 'heartseeker_mark', { primaryHex: '#34d399', secondaryHex: '#fef08a' });

    // Beastmaster 4 Passives
    case 'beastmaster_passive':
      return makePathSpec('Beastmaster', 'spirit_wolf', { primaryHex: '#a3e635', secondaryHex: '#fde047' });
    case 'beastmaster_active':
      return makePathSpec('Beastmaster', 'spirit_wolf', { primaryHex: '#bef264', secondaryHex: '#fb923c' });
    case 'beastmaster_thick_hide':
      return makePathSpec('Beastmaster', 'titan_heart', { primaryHex: '#84cc16', secondaryHex: '#6ee7b7' });
    case 'beastmaster_feral_bond':
      return makePathSpec('Beastmaster', 'verdant_sun', { primaryHex: '#a3e635', secondaryHex: '#fbbf24' });

    // Witch's Path 4 Passives
    case 'witch_passive':
      return makePathSpec('Witch', 'cursed_chalice', { primaryHex: '#e879f9', secondaryHex: '#a3e635' });
    case 'witch_active':
      return makePathSpec('Witch', 'solar_flame', { primaryHex: '#d946ef', secondaryHex: '#bef264' });
    case 'witch_coven_elixir':
      return makePathSpec('Witch', 'verdant_sun', { primaryHex: '#a3e635', secondaryHex: '#f0abfc' });
    case 'witch_malefic_hex':
      return makePathSpec('Witch', 'lich_skull', { primaryHex: '#c084fc', secondaryHex: '#f472b6' });

    // Explosion Path 4 Passives
    case 'explosion_passive':
      return makePathSpec('Explosion', 'solar_flame', { primaryHex: '#fef08a', secondaryHex: '#dc2626' });
    case 'explosion_active':
      return makePathSpec('Explosion', 'lightning_meteor', { primaryHex: '#fb923c', secondaryHex: '#ef4444' });
    case 'explosion_crimson_bunker':
      return makePathSpec('Explosion', 'tower_bulwark', { primaryHex: '#f87171', secondaryHex: '#fbbf24' });
    case 'explosion_familiar_pact':
      return makePathSpec('Explosion', 'spirit_wolf', { primaryHex: '#fb923c', secondaryHex: '#6ee7b7' });

    // Other 2 Paths
    case 'wizard_passive':
      return makePathSpec('Wizard', 'arcane_prism');
    case 'wizard_active':
      return makePathSpec('Wizard', 'solar_flame');
    case 'necromancer_passive':
      return makePathSpec('Necromancer', 'lich_skull');
    case 'necromancer_active':
      return makePathSpec('Necromancer', 'cursed_chalice');
    default:
      return makePathSpec(tree, 'crown_crest');
  }
}

export function getRelicArt(relic: RelicItem): CardVisualSpec {
  const motif: CardArtMotif =
    relic.category === 'blade'
      ? 'relic_blade'
      : relic.category === 'aegis'
        ? 'relic_aegis'
        : 'relic_charm';
  const rarityColors =
    relic.rarity === 'legendary'
      ? { primaryHex: '#fda4af', secondaryHex: '#fbbf24', filigreeClass: 'text-rose-300/85' }
      : relic.rarity === 'epic'
        ? { primaryHex: '#fde047', secondaryHex: '#fb923c', filigreeClass: 'text-amber-300/85' }
        : relic.rarity === 'rare'
          ? { primaryHex: '#7dd3fc', secondaryHex: '#e2e8f0', filigreeClass: 'text-sky-300/80' }
          : { primaryHex: '#cbd5e1', secondaryHex: '#94a3b8', filigreeClass: 'text-slate-300/65' };

  return makePathSpec(relic.affinityPath ?? 'Warrior', motif, {
    ...rarityColors,
    backdropUrl: SCENE_QUEST_VAULT,
  });
}

export function getCompanionArt(companionId: CompanionId): CardVisualSpec {
  const comp = COMPANION_CATALOG[companionId];
  switch (companionId) {
    case 'ember_fox':
      return makePathSpec('Wizard', 'solar_flame', {
        primaryHex: '#fb923c',
        secondaryHex: '#fef08a',
        filigreeClass: 'text-orange-300/85',
      });
    case 'frost_owl':
      return {
        motif: 'frost_owl',
        backdropUrl: CARD_PATH_ART.Warrior,
        primaryHex: '#67e8f9',
        secondaryHex: '#e0f2fe',
        glowRgba: 'rgba(103, 232, 249, 0.34)',
        fallbackGradient: 'from-[#0e2433] via-[#131d2e] to-[#0a0f18]',
        filigreeClass: 'text-cyan-300/85',
      };
    case 'iron_hound':
      return makePathSpec('Ranger', 'spirit_wolf', {
        primaryHex: '#cbd5e1',
        secondaryHex: '#67e8f9',
        filigreeClass: 'text-slate-200/80',
      });
    case 'sun_sprite':
      return makePathSpec('Ranger', 'verdant_sun', {
        primaryHex: '#fde047',
        secondaryHex: '#86efac',
        filigreeClass: 'text-amber-300/85',
      });
    default:
      return makePathSpec(comp?.theme === 'Flame' ? 'Wizard' : 'Ranger', 'spirit_wolf');
  }
}

export function getStageCardArt(card: StageCard): CardVisualSpec {
  if (card.kind === 'turn_card' || card.kind === 'choose_starter') {
    if (card.turnCardId) return getTurnCardArt(card.turnCardId);
  }
  if (card.kind === 'passive_skill' && card.passiveSkillId) {
    return getPassiveSkillArt(card.passiveSkillId);
  }
  if (card.kind === 'choose_prep' && card.prepSkillId) {
    return getPrepSkillArt(card.prepSkillId);
  }
  if (card.kind === 'choose_ultimate' && card.ultimateId) {
    return getUltimateArt(card.ultimateId);
  }
  if (card.kind === 'relic_vault' && card.offeredRelic) {
    return getRelicArt(card.offeredRelic);
  }
  if (card.kind === 'recruit' && card.companionId) {
    return getCompanionArt(card.companionId);
  }
  if (card.kind === 'path_unlock' && card.pathId) {
    const pal = PATH_PALETTES[card.pathId];
    const motifByPath: Record<BuildPathId, CardArtMotif> = {
      Warrior: 'tower_bulwark',
      Bloodbath: 'crimson_crescent',
      Thief: 'twin_daggers',
      Minstrel: 'eclipse_lunge',
      Ranger: 'recurve_bow',
      Beastmaster: 'spirit_wolf',
      Wizard: 'arcane_prism',
      Explosion: 'solar_flame',
      Necromancer: 'lich_skull',
      Witch: 'cursed_chalice',
    };
    return {
      motif: motifByPath[card.pathId],
      backdropUrl: getPathHeroPortrait(card.pathId),
      primaryHex: pal.primary,
      secondaryHex: pal.secondary,
      glowRgba: pal.glow,
      fallbackGradient: pal.gradient,
      filigreeClass: pal.filigree,
      artFocalClass: 'object-top',
    };
  }
  if (card.kind === 'slot_unlock') {
    const isPassive = card.slotUnlockKind === 'passive';
    const isRelic = card.slotUnlockKind === 'relic';
    return {
      motif: 'slot_sigil',
      backdropUrl: isPassive
        ? CARD_PATH_ART.Necromancer
        : isRelic
          ? SCENE_QUEST_VAULT
          : CARD_PATH_ART.Ranger,
      primaryHex: isPassive ? '#d8b4fe' : isRelic ? '#fde047' : '#67e8f9',
      secondaryHex: '#f8fafc',
      glowRgba: isPassive
        ? 'rgba(192, 132, 252, 0.38)'
        : isRelic
          ? 'rgba(251, 191, 36, 0.38)'
          : 'rgba(56, 189, 248, 0.38)',
      fallbackGradient: 'from-[#1e1834] via-[#131926] to-[#0a0d15]',
      filigreeClass: isPassive
        ? 'text-violet-300/85'
        : isRelic
          ? 'text-amber-300/85'
          : 'text-cyan-300/85',
    };
  }
  if (card.kind === 'battle') {
    const isEasy = card.fightTier === 'easy';
    const isChallenge = card.fightTier === 'challenge' || card.isRare;
    return {
      motif: 'monster_fang',
      backdropUrl: SCENE_WILDERNESS_HUNT,
      primaryHex: isEasy ? '#6ee7b7' : isChallenge ? '#fb7185' : '#fbbf24',
      secondaryHex: '#f8fafc',
      glowRgba: isEasy
        ? 'rgba(52, 211, 153, 0.34)'
        : isChallenge
          ? 'rgba(244, 63, 94, 0.40)'
          : 'rgba(251, 191, 36, 0.34)',
      fallbackGradient: isChallenge
        ? 'from-[#2e121a] via-[#1a1320] to-[#0b0d14]'
        : 'from-[#15231d] via-[#141a24] to-[#0b0e16]',
      filigreeClass: isEasy
        ? 'text-emerald-300/80'
        : isChallenge
          ? 'text-rose-300/85'
          : 'text-amber-300/80',
    };
  }
  if (card.kind === 'shop_trip') {
    if (card.shopTripCategory === 'scrapping') {
      return {
        motif: 'forge_anvil',
        backdropUrl: SHOP_BG_CRUCIBLE,
        primaryHex: '#fb923c',
        secondaryHex: '#f8fafc',
        glowRgba: 'rgba(251, 146, 60, 0.38)',
        fallbackGradient: 'from-[#2e1a10] via-[#1c1518] to-[#0b0d14]',
        filigreeClass: 'text-orange-300/85',
      };
    }
    if (card.shopTripCategory === 'gambling') {
      return {
        motif: 'fortune_altar',
        backdropUrl: SHOP_BG_FORTUNE,
        primaryHex: '#f0abfc',
        secondaryHex: '#fde047',
        glowRgba: 'rgba(232, 121, 249, 0.42)',
        fallbackGradient: 'from-[#2e1338] via-[#1a1326] to-[#0b0c14]',
        filigreeClass: 'text-fuchsia-300/85',
      };
    }
    return {
      motif: 'merchant_scale',
      backdropUrl: SHOP_BG_CARAVAN,
      primaryHex: '#fde047',
      secondaryHex: '#fb923c',
      glowRgba: 'rgba(251, 191, 36, 0.38)',
      fallbackGradient: 'from-[#2b200f] via-[#1a1722] to-[#0b0d14]',
      filigreeClass: 'text-amber-300/85',
    };
  }
  if (card.kind === 'scrap_station') {
    if (card.shopDestinationId === 'alchemist_crucible') {
      return {
        motif: 'fortune_altar',
        backdropUrl: SHOP_BG_CRUCIBLE,
        primaryHex: '#c084fc',
        secondaryHex: '#38bdf8',
        glowRgba: 'rgba(192, 132, 252, 0.40)',
        fallbackGradient: 'from-[#251338] via-[#161529] to-[#0a0c14]',
        filigreeClass: 'text-purple-300/85',
      };
    }
    if (card.shopDestinationId === 'pawn_broker') {
      return {
        motif: 'merchant_scale',
        backdropUrl: SHOP_BG_PAWN,
        primaryHex: '#34d399',
        secondaryHex: '#fde047',
        glowRgba: 'rgba(52, 211, 153, 0.36)',
        fallbackGradient: 'from-[#0f2920] via-[#141c20] to-[#0a0d14]',
        filigreeClass: 'text-emerald-300/85',
      };
    }
    return {
      motif: 'forge_anvil',
      backdropUrl: SCENE_WILDERNESS_HUNT,
      primaryHex: '#fb923c',
      secondaryHex: '#fde047',
      glowRgba: 'rgba(251, 146, 60, 0.40)',
      fallbackGradient: 'from-[#2e180f] via-[#1b151a] to-[#0c0d14]',
      filigreeClass: 'text-orange-300/85',
    };
  }
  if (card.kind === 'blacksmith_forge' || card.kind === 'training') {
    return {
      motif: 'forge_anvil',
      backdropUrl: SCENE_BLACKSMITH_FORGE,
      primaryHex: '#fb923c',
      secondaryHex: '#fde047',
      glowRgba: 'rgba(251, 146, 60, 0.38)',
      fallbackGradient: 'from-[#2e180f] via-[#1b151a] to-[#0c0d14]',
      filigreeClass: 'text-orange-300/85',
    };
  }
  if (card.kind === 'gamble_shrine') {
    if (card.shopDestinationId === 'relic_roulette') {
      return {
        motif: 'crown_crest',
        backdropUrl: SCENE_QUEST_VAULT,
        primaryHex: '#e879f9',
        secondaryHex: '#fb923c',
        glowRgba: 'rgba(232, 121, 249, 0.42)',
        fallbackGradient: 'from-[#2d1330] via-[#1c1322] to-[#0b0c14]',
        filigreeClass: 'text-fuchsia-300/85',
      };
    }
    if (card.shopDestinationId === 'cursed_dice_pit') {
      return {
        motif: 'fortune_altar',
        backdropUrl: SHOP_BG_DICE_PIT,
        primaryHex: '#fb7185',
        secondaryHex: '#e879f9',
        glowRgba: 'rgba(244, 63, 94, 0.42)',
        fallbackGradient: 'from-[#331020] via-[#1b1124] to-[#0b0c14]',
        filigreeClass: 'text-rose-300/85',
      };
    }
    return {
      motif: 'fortune_altar',
      backdropUrl: SHOP_BG_FORTUNE,
      primaryHex: '#f0abfc',
      secondaryHex: '#fde047',
      glowRgba: 'rgba(232, 121, 249, 0.38)',
      fallbackGradient: 'from-[#2a1333] via-[#181426] to-[#0b0c14]',
      filigreeClass: 'text-fuchsia-300/85',
    };
  }
  if (card.kind === 'merchant_shop' || card.kind === 'quest' || card.kind === 'treasure_hunter') {
    if (card.shopDestinationId === 'arcane_academy') {
      return {
        motif: 'crown_crest',
        backdropUrl: SHOP_BG_ACADEMY,
        primaryHex: '#38bdf8',
        secondaryHex: '#c084fc',
        glowRgba: 'rgba(56, 189, 248, 0.38)',
        fallbackGradient: 'from-[#0f2438] via-[#16192c] to-[#0b0d14]',
        filigreeClass: 'text-sky-300/85',
      };
    }
    return {
      motif: 'merchant_scale',
      backdropUrl: SHOP_BG_CARAVAN,
      primaryHex: '#fde047',
      secondaryHex: '#fb923c',
      glowRgba: 'rgba(251, 191, 36, 0.35)',
      fallbackGradient: 'from-[#291e0f] via-[#181722] to-[#0b0d14]',
      filigreeClass: 'text-amber-300/85',
    };
  }
  return {
    motif: card.specialRewardType === 'relic_temper' ? 'forge_anvil' : 'crown_crest',
    backdropUrl: SCENE_QUEST_VAULT,
    primaryHex: '#fde047',
    secondaryHex: '#f97316',
    glowRgba: 'rgba(251, 191, 36, 0.38)',
    fallbackGradient: 'from-[#281e12] via-[#181722] to-[#0b0d14]',
    filigreeClass: 'text-amber-300/85',
  };
}

export function getShopOfferArt(item: ShopItemOffer): CardVisualSpec {
  if (item.kind === 'active_card' && item.turnCardId) {
    return getTurnCardArt(item.turnCardId);
  }
  if (item.kind === 'passive_skill' && item.passiveSkillId) {
    return getPassiveSkillArt(item.passiveSkillId);
  }
  if (item.kind === 'relic' && item.relic) {
    return getRelicArt(item.relic);
  }
  if (item.kind === 'companion_pack' && item.companionId) {
    return getCompanionArt(item.companionId);
  }
  if (item.kind === 'skill_tome') {
    return {
      motif: 'arcane_prism',
      backdropUrl: SHOP_BG_ACADEMY,
      primaryHex: '#c084fc',
      secondaryHex: '#38bdf8',
      glowRgba: 'rgba(192, 132, 252, 0.42)',
      fallbackGradient: 'from-[#261442] via-[#141529] to-[#0a0d16]',
      filigreeClass: 'text-purple-300/85',
    };
  }
  if (item.kind === 'forge_pack') {
    return {
      motif: 'forge_anvil',
      backdropUrl: SCENE_BLACKSMITH_FORGE,
      primaryHex: '#fb923c',
      secondaryHex: '#fde047',
      glowRgba: 'rgba(251, 146, 60, 0.42)',
      fallbackGradient: 'from-[#2e180d] via-[#1a151a] to-[#0b0d14]',
      filigreeClass: 'text-orange-300/85',
    };
  }
  if (item.kind === 'crown_salve') {
    return {
      motif: 'titan_heart',
      backdropUrl: SHOP_BG_CRUCIBLE,
      primaryHex: '#34d399',
      secondaryHex: '#a7f3d0',
      glowRgba: 'rgba(52, 211, 153, 0.42)',
      fallbackGradient: 'from-[#0d2d22] via-[#111c20] to-[#0a0f16]',
      filigreeClass: 'text-emerald-300/85',
    };
  }
  if (item.kind === 'war_tonic') {
    return {
      motif: 'solar_flame',
      backdropUrl: SHOP_BG_CRUCIBLE,
      primaryHex: '#fb923c',
      secondaryHex: '#f43f5e',
      glowRgba: 'rgba(249, 115, 22, 0.42)',
      fallbackGradient: 'from-[#36160d] via-[#1e1218] to-[#0b0d14]',
      filigreeClass: 'text-orange-300/85',
    };
  }
  return {
    motif: 'merchant_scale',
    backdropUrl: SHOP_BG_ACADEMY,
    primaryHex: '#38bdf8',
    secondaryHex: '#fde047',
    glowRgba: 'rgba(56, 189, 248, 0.38)',
    fallbackGradient: 'from-[#0f243a] via-[#131a2a] to-[#0a0e17]',
    filigreeClass: 'text-sky-300/85',
  };
}

/**
 * Ornate L-shaped metallic corner filigree accents for collectible tabletop cards.
 */
export function CardCornerFiligree({
  className = 'text-amber-300/65',
  size = 'big',
}: {
  className?: string;
  size?: 'big' | 'mini';
}) {
  const dim = size === 'big' ? 'w-4 h-4' : 'w-2.5 h-2.5';
  const offset = size === 'big' ? '2px' : '1px';
  const cornerPath =
    size === 'big'
      ? 'M1 14V4.5C1 2.5 2.5 1 4.5 1H14M4 10V5.5C4 4.6 4.6 4 5.5 4H10'
      : 'M1 9V3.2C1 2 2 1 3.2 1H9';

  return (
    <span aria-hidden="true" className={`pointer-events-none absolute inset-0 z-20 ${className}`}>
      <svg
        viewBox={size === 'big' ? '0 0 16 16' : '0 0 10 10'}
        fill="none"
        className={`absolute ${dim}`}
        style={{ top: offset, left: offset }}
      >
        <path d={cornerPath} stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
      </svg>
      <svg
        viewBox={size === 'big' ? '0 0 16 16' : '0 0 10 10'}
        fill="none"
        className={`absolute ${dim} -scale-x-100`}
        style={{ top: offset, right: offset }}
      >
        <path d={cornerPath} stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
      </svg>
      <svg
        viewBox={size === 'big' ? '0 0 16 16' : '0 0 10 10'}
        fill="none"
        className={`absolute ${dim} -scale-y-100`}
        style={{ bottom: offset, left: offset }}
      >
        <path d={cornerPath} stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
      </svg>
      <svg
        viewBox={size === 'big' ? '0 0 16 16' : '0 0 10 10'}
        fill="none"
        className={`absolute ${dim} -scale-x-100 -scale-y-100`}
        style={{ bottom: offset, right: offset }}
      >
        <path d={cornerPath} stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
      </svg>
    </span>
  );
}

/**
 * Bespoke multi-tone dark-fantasy emblem SVG designed for instant 0.2s recognition
 * at both mini-card (26–34px) and big draft-card (56–72px) scale.
 */
export function CardMotifSvg({
  motif,
  primary,
  secondary,
  className = 'w-8 h-8',
}: {
  motif: CardArtMotif;
  primary: string;
  secondary: string;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const g1 = `g1_${uid}`;
  const g2 = `g2_${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={g1} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
          <stop offset="45%" stopColor={primary} />
          <stop offset="100%" stopColor={secondary} />
        </linearGradient>
        <linearGradient id={g2} x1="56" y1="8" x2="8" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={secondary} />
          <stop offset="100%" stopColor={primary} stopOpacity="0.88" />
        </linearGradient>
      </defs>

      {motif === 'greatsword_cleave' && (
        <g>
          <path
            d="M12 46C18 24 36 12 56 12C43 20 33 32 28 50L12 46Z"
            fill={`url(#${g2})`}
            opacity="0.28"
          />
          <path
            d="M14 52L20 46M18 42L26 50M21 43L49 11L53 15L25 47L21 43Z"
            fill={`url(#${g1})`}
            stroke="#0b0f18"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M27 39L48 15" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
          <path d="M10 38C17 22 30 13 46 10" stroke={secondary} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="14" cy="52" r="3" fill={secondary} stroke="#0b0f18" strokeWidth="1.5" />
        </g>
      )}

      {motif === 'tower_bulwark' && (
        <g>
          <path
            d="M32 6L52 13V31C52 44.5 43.2 53.6 32 58C20.8 53.6 12 44.5 12 31V13L32 6Z"
            fill="#0d1522"
            stroke={`url(#${g1})`}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M32 12L46 17V31C46 40.8 39.8 47.8 32 51.5C24.2 47.8 18 40.8 18 31V17L32 12Z"
            fill={`url(#${g1})`}
            opacity="0.26"
          />
          <path d="M32 13V51M19 28H45" stroke={secondary} strokeWidth="2.6" strokeLinecap="round" />
          <polygon points="32,20 38,28 32,36 26,28" fill={`url(#${g1})`} stroke="#0b0f18" strokeWidth="1.5" />
        </g>
      )}

      {motif === 'sun_hammer' && (
        <g>
          <circle cx="32" cy="24" r="16" stroke={secondary} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.7" />
          <path d="M32 29V56" stroke={secondary} strokeWidth="5.2" strokeLinecap="round" />
          <path d="M32 29V56" stroke="#0b0f18" strokeWidth="1.5" strokeDasharray="3 4" />
          <path
            d="M14 14H50L46 31H18L14 14Z"
            fill={`url(#${g1})`}
            stroke="#0b0f18"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M23 14V31M41 14V31" stroke="#0b0f18" strokeWidth="2" opacity="0.65" />
          <polygon points="32,17 36,22.5 32,28 28,22.5" fill="#ffffff" opacity="0.9" />
          <circle cx="32" cy="56" r="3.5" fill={primary} stroke="#0b0f18" strokeWidth="1.5" />
        </g>
      )}

      {motif === 'barbed_thorns' && (
        <g>
          <path
            d="M32 9L48 16V32C48 43 41 51 32 55C23 51 16 43 16 32V16L32 9Z"
            fill="#14131d"
            stroke={primary}
            strokeWidth="2.8"
          />
          <path
            d="M32 3L35 12L29 12Z M58 24L48 27L48 21Z M6 24L16 21L16 27Z M53 45L44 43L47 38Z M11 45L17 38L20 43Z"
            fill={`url(#${g1})`}
            stroke="#0b0f18"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path
            d="M22 23L42 41M42 23L22 41"
            stroke={secondary}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="32" cy="32" r="5" fill={`url(#${g1})`} stroke="#0b0f18" strokeWidth="1.6" />
        </g>
      )}

      {motif === 'aegis_shockwave' && (
        <g>
          <circle cx="32" cy="32" r="24" stroke={primary} strokeWidth="2" strokeDasharray="8 5" opacity="0.65" />
          <circle cx="32" cy="32" r="18" stroke={secondary} strokeWidth="2.4" opacity="0.85" />
          <path
            d="M32 14L46 20V33C46 41.5 40 47.5 32 51C24 47.5 18 41.5 18 33V20L32 14Z"
            fill={`url(#${g1})`}
            stroke="#0b0f18"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 20V44M24 31H40" stroke="#0b0f18" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}

      {motif === 'war_banner' && (
        <g>
          <path d="M18 8V57" stroke={secondary} strokeWidth="3.5" strokeLinecap="round" />
          <polygon points="18,4 22,10 14,10" fill={primary} />
          <path
            d="M20 13H50L44 26L50 39H20V13Z"
            fill={`url(#${g1})`}
            stroke="#0b0f18"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <polygon points="33,19 36,24 42,24 37,28 39,34 33,30 27,34 29,28 24,24 30,24" fill="#0b0f18" opacity="0.72" />
        </g>
      )}

      {motif === 'steel_whirlwind' && (
        <g>
          <path
            d="M12 28C14 14 30 8 44 13C52 16 56 24 54 32"
            stroke={primary}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M52 36C50 50 34 56 20 51C12 48 8 40 10 32"
            stroke={secondary}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M20 18L48 44M44 18L16 44"
            stroke={`url(#${g1})`}
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <circle cx="32" cy="31" r="6" fill="#0b0f18" stroke={secondary} strokeWidth="2.5" />
          <circle cx="32" cy="31" r="2.2" fill="#ffffff" />
        </g>
      )}

      {motif === 'titan_heart' && (
        <g>
          <path
            d="M32 54C32 54 11 41 11 24C11 15.5 17.5 10 24.5 10C28.5 10 30.8 12.2 32 14.8C33.2 12.2 35.5 10 39.5 10C46.5 10 53 15.5 53 24C53 41 32 54 32 54Z"
            fill="#141824"
            stroke={`url(#${g1})`}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M32 45C32 45 19 36 19 25C19 20.5 22.5 17.5 26 17.5C28.5 17.5 30.5 19 32 21.5C33.5 19 35.5 17.5 38 17.5C41.5 17.5 45 20.5 45 25C45 36 32 45 32 45Z"
            fill={`url(#${g1})`}
            opacity="0.72"
          />
          <path d="M17 29H26L29 22L35 37L38 29H47" stroke="#0b0f18" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {motif === 'twin_daggers' && (
        <g>
          <path
            d="M14 10C22 14 34 25 44 39L39 44C27 33 17 22 14 10Z"
            fill={`url(#${g1})`}
            stroke="#0b0f18"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M50 10C42 14 30 25 20 39L25 44C37 33 47 22 50 10Z"
            fill={`url(#${g2})`}
            stroke="#0b0f18"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M42 42L51 51M22 42L13 51" stroke={secondary} strokeWidth="3.8" strokeLinecap="round" />
          <path d="M37 46L46 37M18 37L27 46" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {motif === 'eclipse_lunge' && (
        <g>
          <path
            d="M38 11C25 11 15 21 15 33C15 45 25 54 38 54C30 50 26 42 26 33C26 24 30 16 38 11Z"
            fill={`url(#${g2})`}
            stroke="#0b0f18"
            strokeWidth="1.8"
          />
          <path
            d="M11 49L53 15L42 35L11 49Z"
            fill={`url(#${g1})`}
            stroke="#0b0f18"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="46" cy="21" r="2.6" fill="#ffffff" />
        </g>
      )}

      {motif === 'venom_fang' && (
        <g>
          <path
            d="M49 9C47 25 38 38 22 46L17 41C25 28 36 16 49 9Z"
            fill={`url(#${g1})`}
            stroke="#0b0f18"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M12 52L20 44M15 39L25 49" stroke={secondary} strokeWidth="3.2" strokeLinecap="round" />
          <path
            d="M46 37C46 37 52 44 52 48.5C52 51.8 49.3 54.5 46 54.5C42.7 54.5 40 51.8 40 48.5C40 44 46 37 46 37Z"
            fill={primary}
            stroke="#0b0f18"
            strokeWidth="1.8"
          />
          <circle cx="44.5" cy="48" r="1.4" fill="#ffffff" />
        </g>
      )}

      {motif === 'guillotine_blade' && (
        <g>
          <path
            d="M14 10H48L52 38L24 52L14 10Z"
            fill={`url(#${g1})`}
            stroke="#0b0f18"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M47 36L25 47" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="24" cy="21" r="3.5" fill="#0b0f18" stroke={secondary} strokeWidth="1.6" />
          <path d="M10 10H54" stroke={secondary} strokeWidth="3.2" strokeLinecap="round" />
        </g>
      )}

      {motif === 'smoke_shroud' && (
        <g>
          <path
            d="M14 48C8 43 10 34 17 32C16 22 23 14 32 14C41 14 48 22 47 32C54 34 56 43 50 48H14Z"
            fill="#121622"
            stroke={`url(#${g1})`}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path
            d="M32 10C22 16 19 28 21 43H43C45 28 42 16 32 10Z"
            fill={`url(#${g1})`}
            opacity="0.32"
          />
          <path d="M24 31L29 33L25 35Z M40 31L35 33L39 35Z" fill={secondary} />
          <path d="M12 53C22 49 42 49 52 53" stroke={primary} strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
        </g>
      )}

      {motif === 'knife_barrage' && (
        <g>
          <path d="M32 8L36 28L32 34L28 28L32 8Z" fill={`url(#${g1})`} stroke="#0b0f18" strokeWidth="1.8" />
          <path d="M12 16L27 31L26 36L21 34L12 16Z" fill={`url(#${g2})`} stroke="#0b0f18" strokeWidth="1.8" />
          <path d="M52 16L37 31L38 36L43 34L52 16Z" fill={`url(#${g2})`} stroke="#0b0f18" strokeWidth="1.8" />
          <path d="M9 38L26 40L29 44L23 45L9 38Z" fill={primary} stroke="#0b0f18" strokeWidth="1.6" />
          <path d="M55 38L38 40L35 44L41 45L55 38Z" fill={primary} stroke="#0b0f18" strokeWidth="1.6" />
          <circle cx="32" cy="49" r="5" fill={secondary} stroke="#0b0f18" strokeWidth="2" />
        </g>
      )}

      {motif === 'heartseeker_mark' && (
        <g>
          <polygon
            points="32,8 54,32 32,56 10,32"
            fill="#14121d"
            stroke={secondary}
            strokeWidth="2.6"
          />
          <circle cx="32" cy="32" r="10" stroke={primary} strokeWidth="2.4" />
          <path d="M32 4V16M32 48V60M4 32H16M48 32H60" stroke={primary} strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="32" cy="32" r="4" fill={secondary} />
        </g>
      )}

      {motif === 'crimson_crescent' && (
        <g>
          <path
            d="M46 10C26 11 12 24 14 42C16 50 23 55 33 55C23 49 22 36 29 27C34 21 41 18 50 18L46 10Z"
            fill={`url(#${g1})`}
            stroke="#0b0f18"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M44 18L54 48" stroke={secondary} strokeWidth="3.4" strokeLinecap="round" />
          <circle cx="45" cy="35" r="3" fill={primary} />
          <circle cx="37" cy="44" r="2.2" fill={secondary} />
        </g>
      )}

      {motif === 'recurve_bow' && (
        <g>
          <path
            d="M19 10C37 15 45 24 45 32C45 40 37 49 19 54"
            stroke={`url(#${g1})`}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path d="M19 11L19 53" stroke="#e2e8f0" strokeWidth="1.5" opacity="0.7" />
          <path d="M11 32H54" stroke={secondary} strokeWidth="3" strokeLinecap="round" />
          <polygon points="56,32 45,26 48,32 45,38" fill={`url(#${g1})`} stroke="#0b0f18" strokeWidth="1.4" />
          <path d="M11 32L17 27M11 32L17 37" stroke={primary} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {motif === 'spirit_wolf' && (
        <g>
          <path
            d="M14 12L25 22L32 19L39 22L50 12L48 31L53 39L32 54L11 39L16 31L14 12Z"
            fill="#101c1d"
            stroke={`url(#${g1})`}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path d="M22 33L28 35L23 37Z M42 33L36 35L41 37Z" fill={secondary} />
          <path d="M27 44L32 48L37 44" stroke={primary} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M32 23V37" stroke={primary} strokeWidth="1.8" opacity="0.65" />
        </g>
      )}

      {motif === 'verdant_sun' && (
        <g>
          <circle cx="32" cy="24" r="10" fill={`url(#${g1})`} stroke="#0b0f18" strokeWidth="1.8" />
          <path
            d="M32 6V10M18 11L21 14M46 11L43 14M13 24H18M46 24H51"
            stroke={secondary}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M32 34V55M32 45C22 45 15 39 14 31C22 31 28 36 32 45ZM32 45C42 45 49 39 50 31C42 31 36 36 32 45Z"
            fill={`url(#${g2})`}
            stroke="#0b0f18"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </g>
      )}

      {motif === 'solar_flame' && (
        <g>
          <path
            d="M33 7C43 17 51 25 51 37C51 47.5 42.5 55 32 55C21.5 55 13 47.5 13 37C13 29 18 22 22 18C22 23 25 25 27 25C25 18 28 11 33 7Z"
            fill={`url(#${g1})`}
            stroke="#0b0f18"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M32 28C37 33 40 37 40 42C40 46.5 36.4 50 32 50C27.6 50 24 46.5 24 42C24 37 28 33 32 28Z"
            fill="#ffffff"
            opacity="0.85"
          />
        </g>
      )}

      {motif === 'arcane_prism' && (
        <g>
          <ellipse cx="32" cy="32" rx="24" ry="9" transform="rotate(-24 32 32)" stroke={secondary} strokeWidth="2" opacity="0.8" />
          <polygon
            points="32,7 48,32 32,57 16,32"
            fill={`url(#${g1})`}
            stroke="#0b0f18"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 7V57M16 32H48" stroke="#0b0f18" strokeWidth="1.5" opacity="0.55" />
          <polygon points="32,16 40,32 32,48 24,32" fill="#ffffff" opacity="0.4" />
        </g>
      )}

      {motif === 'lightning_meteor' && (
        <g>
          <path d="M47 9L28 24L37 26L17 44" stroke={secondary} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24" cy="40" r="13" fill={`url(#${g1})`} stroke="#0b0f18" strokeWidth="2.2" />
          <path d="M34 12L54 10M39 20L55 18" stroke={primary} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="21" cy="42" r="5" fill="#ffffff" opacity="0.85" />
        </g>
      )}

      {motif === 'lich_skull' && (
        <g>
          <path
            d="M17 29C17 18 23.5 11 32 11C40.5 11 47 18 47 29C47 36 43.5 40 41 42V49H23V42C20.5 40 17 36 17 29Z"
            fill="#151024"
            stroke={`url(#${g1})`}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path d="M17 19L9 11L14 25M47 19L55 11L50 25" stroke={primary} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="26" cy="29" r="3.6" fill={secondary} />
          <circle cx="38" cy="29" r="3.6" fill={secondary} />
          <polygon points="32,33 35,38 29,38" fill={primary} />
          <path d="M27 49V44M32 49V44M37 49V44" stroke={primary} strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {motif === 'cursed_chalice' && (
        <g>
          <path
            d="M18 20H46L42 36C40.8 40.5 36.8 43 32 43C27.2 43 23.2 40.5 22 36L18 20Z"
            fill={`url(#${g1})`}
            stroke="#0b0f18"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 43V53M21 54H43" stroke={secondary} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M24 15C24 10 29 10 29 6M35 16C35 11 40 11 40 7" stroke={secondary} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="32" cy="30" r="4" fill="#0b0f18" stroke={secondary} strokeWidth="1.6" />
        </g>
      )}

      {motif === 'iron_sword' && (
        <g>
          <path
            d="M49 11L53 15L27 41L23 37L49 11Z"
            fill={`url(#${g1})`}
            stroke="#0b0f18"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M18 33L31 46" stroke={secondary} strokeWidth="4" strokeLinecap="round" />
          <path d="M22 42L13 51" stroke={secondary} strokeWidth="4.2" strokeLinecap="round" />
          <circle cx="12" cy="52" r="3.2" fill={primary} stroke="#0b0f18" strokeWidth="1.5" />
        </g>
      )}

      {motif === 'focus_hourglass' && (
        <g>
          <path d="M18 10H46M18 54H46" stroke={secondary} strokeWidth="4" strokeLinecap="round" />
          <path
            d="M21 12H43C43 22 36 28 32 32C36 36 43 42 43 52H21C21 42 28 36 32 32C28 28 21 22 21 12Z"
            fill="#101827"
            stroke={`url(#${g1})`}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <polygon points="26,18 38,18 32,27" fill={secondary} opacity="0.85" />
          <polygon points="32,41 39,50 25,50" fill={primary} opacity="0.9" />
        </g>
      )}

      {motif === 'frost_owl' && (
        <g>
          <path
            d="M16 14L25 21H39L48 14L46 36C46 46 39 53 32 55C25 53 18 46 18 36L16 14Z"
            fill="#0e1e2d"
            stroke={`url(#${g1})`}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <circle cx="26" cy="30" r="4.5" fill={primary} stroke="#0b0f18" strokeWidth="1.5" />
          <circle cx="38" cy="30" r="4.5" fill={primary} stroke="#0b0f18" strokeWidth="1.5" />
          <polygon points="32,33 36,39 32,44 28,39" fill={secondary} />
        </g>
      )}

      {motif === 'relic_blade' && (
        <g>
          <circle cx="32" cy="32" r="22" stroke={secondary} strokeWidth="1.6" strokeDasharray="5 4" opacity="0.65" />
          <path
            d="M32 7L38 22L36 42H28L26 22L32 7Z"
            fill={`url(#${g1})`}
            stroke="#0b0f18"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M21 42H43M32 42V55" stroke={secondary} strokeWidth="3.8" strokeLinecap="round" />
          <circle cx="32" cy="25" r="2.6" fill="#ffffff" />
        </g>
      )}

      {motif === 'relic_aegis' && (
        <g>
          <path
            d="M32 8L50 15V31C50 43 42 51.5 32 56C22 51.5 14 43 14 31V15L32 8Z"
            fill={`url(#${g1})`}
            stroke="#0b0f18"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <polygon points="32,19 41,31 32,43 23,31" fill="#0b0f18" stroke={secondary} strokeWidth="2" />
          <circle cx="32" cy="31" r="3.5" fill={secondary} />
        </g>
      )}

      {motif === 'relic_charm' && (
        <g>
          <path d="M22 10C22 17 26 20 32 20C38 20 42 17 42 10" stroke={secondary} strokeWidth="2.8" strokeLinecap="round" />
          <polygon
            points="32,18 48,34 32,54 16,34"
            fill={`url(#${g1})`}
            stroke="#0b0f18"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <polygon points="32,26 40,34 32,44 24,34" fill="#ffffff" opacity="0.65" />
        </g>
      )}

      {motif === 'merchant_scale' && (
        <g>
          <path d="M32 11V52M21 53H43M14 21H50" stroke={secondary} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M16 21L10 35H22L16 21Z M48 21L42 35H54L48 21Z" stroke={primary} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M10 35C10 39 22 39 22 35Z M42 35C42 39 54 39 54 35Z" fill={`url(#${g1})`} />
          <circle cx="32" cy="11" r="3.5" fill={primary} />
        </g>
      )}

      {motif === 'forge_anvil' && (
        <g>
          <path
            d="M11 28H49L55 34H43L47 47H17L21 37H11V28Z"
            fill={`url(#${g1})`}
            stroke="#0b0f18"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M22 11L38 23M34 9L45 17" stroke={secondary} strokeWidth="4" strokeLinecap="round" />
          <circle cx="48" cy="16" r="2.2" fill="#fef08a" />
          <circle cx="52" cy="22" r="1.8" fill={primary} />
        </g>
      )}

      {motif === 'fortune_altar' && (
        <g>
          <rect
            x="16"
            y="16"
            width="32"
            height="32"
            rx="7"
            transform="rotate(14 32 32)"
            fill="#191026"
            stroke={`url(#${g1})`}
            strokeWidth="3"
          />
          <circle cx="25" cy="25" r="2.8" fill={secondary} />
          <circle cx="39" cy="25" r="2.8" fill={secondary} />
          <circle cx="32" cy="32" r="3.2" fill={primary} />
          <circle cx="25" cy="39" r="2.8" fill={secondary} />
          <circle cx="39" cy="39" r="2.8" fill={secondary} />
        </g>
      )}

      {motif === 'slot_sigil' && (
        <g>
          <polygon
            points="32,7 53,19 53,45 32,57 11,45 11,19"
            fill="#141326"
            stroke={`url(#${g1})`}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path d="M32 20V44M20 32H44" stroke={secondary} strokeWidth="4.2" strokeLinecap="round" />
          <circle cx="32" cy="32" r="5" fill={primary} stroke="#0b0f18" strokeWidth="1.6" />
        </g>
      )}

      {motif === 'monster_fang' && (
        <g>
          <path
            d="M14 14C24 22 33 34 38 50M26 11C35 21 42 33 46 47M39 14C46 23 50 32 52 42"
            stroke={`url(#${g1})`}
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path d="M14 48L50 16" stroke={secondary} strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
        </g>
      )}

      {motif === 'crown_crest' && (
        <g>
          <path
            d="M11 45L15 19L25 30L32 14L39 30L49 19L53 45H11Z"
            fill={`url(#${g1})`}
            stroke="#0b0f18"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <rect x="13" y="45" width="38" height="6" rx="2" fill={secondary} stroke="#0b0f18" strokeWidth="1.8" />
          <circle cx="32" cy="34" r="3" fill="#ffffff" />
        </g>
      )}
    </svg>
  );
}

/**
 * Framed dark-fantasy card art window combining the painted backdrop image,
 * measured contrast scrim, glowing sigil ring, and crisp bespoke SVG motif.
 */
export function CardArtBanner({
  art,
  size = 'big',
  topBarClass,
  topLeft,
  topRight,
  bottomOverlay,
  className = '',
}: {
  art: CardVisualSpec;
  size?: 'big' | 'shop' | 'mini' | 'compact';
  topBarClass?: string;
  topLeft?: React.ReactNode;
  topRight?: React.ReactNode;
  bottomOverlay?: React.ReactNode;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const heightClass =
    size === 'big'
      ? 'h-[116px] sm:h-[126px]'
      : size === 'shop'
        ? 'h-[68px] sm:h-[78px]'
        : size === 'mini'
          ? 'h-[44px]'
          : 'h-[28px]';

  const emblemSize =
    size === 'big'
      ? 'w-[62px] h-[62px] sm:w-[68px] sm:h-[68px]'
      : size === 'shop'
        ? 'w-11 h-11 sm:w-12 sm:h-12'
        : size === 'mini'
          ? 'w-7 h-7'
          : 'w-5 h-5';

  return (
    <div
      className={`relative w-full overflow-hidden bg-gradient-to-br ${art.fallbackGradient} ${heightClass} ${className}`}
    >
      {/* Solid top role-color bar for instant at-a-glance card type recognition */}
      {topBarClass && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 z-30 ${
            size === 'big' || size === 'shop' ? 'h-[4px]' : 'h-[3px]'
          } ${topBarClass}`}
        />
      )}
      {/* Painted Dark-Fantasy Card Backdrop */}
      {!imgFailed && art.backdropUrl && (
        <img
          src={art.backdropUrl}
          alt=""
          aria-hidden="true"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`absolute inset-0 w-full h-full object-cover ${
            art.artFocalClass ?? 'object-center'
          } ${
            size === 'big' || size === 'shop'
              ? 'opacity-72 scale-[1.03] group-hover:scale-110 transition-transform duration-300'
              : 'opacity-55 scale-[1.06]'
          }`}
        />
      )}

      {/* Measured Dark-Fantasy Scrim for Text Contrast & Vignette */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 ${
          size === 'big' || size === 'shop'
            ? 'bg-gradient-to-t from-[#0B0F18] via-[#0B0F18]/40 to-[#080B12]/70'
            : 'bg-gradient-to-t from-[#090D16]/95 via-[#090D16]/45 to-[#090D16]/60'
        }`}
      />

      {/* Luminous Emblem Aura + Bespoke Multi-Tone SVG Motif */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div
          className={`relative flex items-center justify-center rounded-full ${
            size === 'big' ? 'p-2.5' : size === 'shop' ? 'p-1.5' : 'p-1'
          }`}
          style={{
            background: `radial-gradient(circle, ${art.glowRgba} 0%, rgba(10,14,22,0) 72%)`,
          }}
        >
          {(size === 'big' || size === 'shop') && (
            <span
              aria-hidden="true"
              className="absolute inset-0.5 rounded-full border border-white/15"
            />
          )}
          <CardMotifSvg
            motif={art.motif}
            primary={art.primaryHex}
            secondary={art.secondaryHex}
            className={`${emblemSize} drop-shadow-[0_3px_10px_rgba(0,0,0,0.85)]`}
          />
        </div>
      </div>

      {/* Top Overlay Slots (Path/Kind label + Geometric CD/Rank/Mana Medallion) */}
      {(topLeft || topRight) && (
        <div className="relative z-10 flex items-start justify-between gap-1.5 px-2.5 pt-2">
          <div className="min-w-0">{topLeft}</div>
          <div className="shrink-0">{topRight}</div>
        </div>
      )}

      {/* Bottom Overlay Slot (e.g., Mini stack / cooldown tag) */}
      {bottomOverlay && (
        <div className="absolute inset-x-0 bottom-0 z-10 px-1.5 pb-1">{bottomOverlay}</div>
      )}
    </div>
  );
}
