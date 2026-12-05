import { useState } from 'react';
import { Check, Crown, Gem, Lock, Palette, Sparkles } from 'lucide-react';
import { getHeroPortrait, getHeroPortraitImgStyle } from '../client/assets';
import { useHeroArtStyle } from '../client/heroArtStyle';
import { useLayoutMode } from '../client/layoutMode';
import {
  BASE_SKIN_ID,
  MetaSkinId,
  SKIN_STORE_CATALOG,
  SkinStoreItem,
  purchaseSkin,
  useMetaProfile,
} from '../client/metaProfile';
import { soundFx } from '../client/sound';
import { HERO_CLASSES, HERO_CLASS_LIST } from '../shared/gameData';
import type { HeroClassId } from '../shared/gameTypes';

interface SkinStorePanelProps {
  selectedClass: HeroClassId;
  onSelectClass: (classId: HeroClassId) => void;
}

const RARITY_STYLE: Record<
  SkinStoreItem['rarity'],
  { label: string; text: string; border: string; glow: string }
> = {
  base: {
    label: 'Base Skin',
    text: 'text-purple-300',
    border: 'border-purple-400/50',
    glow: 'from-[#221630] to-[#121722]',
  },
  common: {
    label: 'Classic',
    text: 'text-slate-300',
    border: 'border-slate-400/40',
    glow: 'from-[#1B2230] to-[#121722]',
  },
  rare: {
    label: 'Rare',
    text: 'text-emerald-300',
    border: 'border-emerald-400/50',
    glow: 'from-[#122620] to-[#121722]',
  },
  epic: {
    label: 'Epic',
    text: 'text-cyan-300',
    border: 'border-cyan-400/55',
    glow: 'from-[#122330] to-[#121722]',
  },
  legendary: {
    label: 'Legendary',
    text: 'text-amber-300',
    border: 'border-amber-400/65',
    glow: 'from-[#2A2011] to-[#121722]',
  },
};

export function SkinStorePanel({ selectedClass, onSelectClass }: SkinStorePanelProps) {
  const { isPhone } = useLayoutMode();
  const meta = useMetaProfile();
  const { heroArtStyle, setHeroArtStyle } = useHeroArtStyle();

  const [inspectedSkinId, setInspectedSkinId] = useState<MetaSkinId>(heroArtStyle);
  const [purchaseNotice, setPurchaseNotice] = useState<string | null>(null);

  const inspectedSkin =
    SKIN_STORE_CATALOG.find((s) => s.id === inspectedSkinId) ?? SKIN_STORE_CATALOG[0];
  const isInspectedOwned = meta.ownedSkins.includes(inspectedSkin.id);
  const isInspectedEquipped = heroArtStyle === inspectedSkin.id;
  const canAffordInspected = meta.fragments >= inspectedSkin.price;
  const rarityStyle = RARITY_STYLE[inspectedSkin.rarity];

  const handleBuyAndEquip = (skin: SkinStoreItem) => {
    const res = purchaseSkin(skin.id);
    if (!res.ok) {
      soundFx.cardHover();
      setPurchaseNotice(res.reason ?? 'Not enough Fragments.');
      return;
    }
    soundFx.relicClaim(skin.rarity === 'legendary' ? 'legendary' : 'rare');
    setHeroArtStyle(skin.id);
    setPurchaseNotice(`Unlocked & equipped ${skin.code} · ${skin.name}!`);
  };

  return (
    <div className="space-y-3">
      {/* Top Wallet & Hero Preview Switcher */}
      <section className="rounded-xl bg-[#141923] border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="px-3 py-1.5 rounded-lg bg-[#0B0F17] border border-amber-400/45 inline-flex items-center gap-1.5 font-mono text-xs sm:text-sm font-extrabold text-amber-300 tabular-nums">
            <Gem className="w-4 h-4 text-amber-400" />
            <span>{meta.fragments} Fragments</span>
          </div>
          <span className="text-xs font-mono text-slate-400 tabular-nums">
            Owned <strong className="text-slate-100">{meta.ownedSkins.length}</strong> /{' '}
            {SKIN_STORE_CATALOG.length}
          </span>
        </div>

        {/* Preview Hero Selector */}
        <div className="flex items-center gap-1 overflow-x-auto">
          {HERO_CLASS_LIST.map((cls) => {
            const active = cls.id === selectedClass;
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => {
                  soundFx.cardHover();
                  onSelectClass(cls.id);
                }}
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-[#0D1119] text-slate-300 hover:text-white border border-white/8'
                }`}
              >
                {cls.name}
              </button>
            );
          })}
        </div>
      </section>

      {/* Live Skin Spotlight + 1-Click Buy / Equip Action */}
      <section
        className={`rounded-xl border p-3 sm:p-4 bg-gradient-to-r ${rarityStyle.glow} ${rarityStyle.border}`}
      >
        <div className={`flex items-center gap-3 sm:gap-4 ${isPhone ? 'flex-col sm:flex-row' : ''}`}>
          {/* Large Live Hero Portrait Preview in Selected Skin */}
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden bg-[#080B12] border-2 border-white/15 shrink-0 shadow-xl">
            <img
              src={getHeroPortrait(selectedClass, inspectedSkin.id)}
              alt={`${HERO_CLASSES[selectedClass].name} — ${inspectedSkin.name}`}
              referrerPolicy="no-referrer"
              style={getHeroPortraitImgStyle(inspectedSkin.id)}
              className="w-full h-full object-cover object-top"
            />
            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/80 font-mono text-[10px] font-black text-amber-300">
              {inspectedSkin.code}
            </span>
            {!isInspectedOwned && (
              <span className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-black/80 border border-white/15 text-slate-300">
                <Lock className="w-3 h-3" />
              </span>
            )}
          </div>

          {/* Info & Action Button */}
          <div className="flex-1 min-w-0 space-y-2 text-center sm:text-left">
            <div>
              <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                <span className={`font-mono text-[11px] font-bold uppercase ${rarityStyle.text}`}>
                  {inspectedSkin.code} · {rarityStyle.label}
                </span>
                {inspectedSkin.id === BASE_SKIN_ID && (
                  <span className="font-mono text-[10px] text-purple-200 font-semibold">
                    · Default Unlocked
                  </span>
                )}
              </div>
              <h2 className="font-display text-base sm:text-xl font-bold text-slate-50 leading-tight">
                {inspectedSkin.name}
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">{inspectedSkin.tagline}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Applies across all 5 Champions in Battle, Prep &amp; Lobby · Previewing{' '}
                <strong className="text-slate-200">{HERO_CLASSES[selectedClass].name}</strong>
              </p>
            </div>

            {purchaseNotice && (
              <div className="text-xs font-semibold text-emerald-300 inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                {purchaseNotice}
              </div>
            )}

            <div className="flex items-center justify-center sm:justify-start gap-2 pt-0.5">
              {isInspectedEquipped ? (
                <div className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 font-bold text-xs sm:text-sm">
                  <Check className="w-4 h-4" />
                  Equipped
                </div>
              ) : isInspectedOwned ? (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.cardSelect(true);
                    setHeroArtStyle(inspectedSkin.id);
                    setPurchaseNotice(`Equipped ${inspectedSkin.code} · ${inspectedSkin.name}`);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.985] text-slate-950 font-bold text-xs sm:text-sm cursor-pointer transition-all"
                >
                  <Palette className="w-4 h-4" />
                  Equip Skin
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!canAffordInspected}
                  onClick={() => handleBuyAndEquip(inspectedSkin)}
                  className={`inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
                    canAffordInspected
                      ? 'bg-amber-500 hover:bg-amber-400 active:scale-[0.985] text-slate-950 shadow-lg shadow-amber-500/20'
                      : 'bg-[#1A202D] border border-white/10 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Gem className="w-4 h-4" />
                  {canAffordInspected
                    ? `Unlock for ${inspectedSkin.price} Fragments`
                    : `Need ${inspectedSkin.price - meta.fragments} More Fragments`}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 6-Skin Store Grid (3 per line on phone & desktop) */}
      <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
        {SKIN_STORE_CATALOG.map((skin) => {
          const owned = meta.ownedSkins.includes(skin.id);
          const equipped = heroArtStyle === skin.id;
          const inspecting = inspectedSkin.id === skin.id;
          const rStyle = RARITY_STYLE[skin.rarity];

          return (
            <button
              key={skin.id}
              type="button"
              onClick={() => {
                soundFx.cardHover();
                setInspectedSkinId(skin.id);
                setPurchaseNotice(null);
              }}
              className={`group text-left rounded-xl border-2 overflow-hidden transition-all cursor-pointer flex flex-col justify-between ${
                inspecting
                  ? `${rStyle.border} bg-[#182030] ring-1 ring-amber-400/45 -translate-y-0.5`
                  : equipped
                    ? 'border-emerald-400/70 bg-[#121F1D]'
                    : owned
                      ? 'border-white/15 bg-[#131823] hover:border-white/35'
                      : 'border-white/10 bg-[#0E121B] hover:border-amber-400/45'
              }`}
            >
              {/* Skin Portrait Preview */}
              <div className={`relative w-full overflow-hidden bg-[#080B12] ${isPhone ? 'aspect-square' : 'aspect-[4/3]'}`}>
                <img
                  src={getHeroPortrait(selectedClass, skin.id)}
                  alt={skin.name}
                  referrerPolicy="no-referrer"
                  style={getHeroPortraitImgStyle(skin.id)}
                  className={`w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105 ${
                    !owned ? 'brightness-75 saturate-75' : ''
                  }`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D111A] via-transparent to-black/35" />

                {/* Code Badge */}
                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/80 font-mono text-[9px] sm:text-[10px] font-black text-slate-100">
                  {skin.code}
                </span>

                {/* Status Badge */}
                {equipped ? (
                  <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 font-mono text-[9px] font-black uppercase">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                    {!isPhone && 'Equipped'}
                  </span>
                ) : !owned ? (
                  <span className="absolute top-1.5 right-1.5 p-1 rounded bg-black/80 border border-white/15 text-slate-300">
                    <Lock className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                  </span>
                ) : null}
              </div>

              {/* Name & Price Footer */}
              <div className={isPhone ? 'p-1.5 space-y-0.5' : 'p-2.5 space-y-1'}>
                <div
                  className={`font-display font-bold text-slate-100 leading-tight truncate ${
                    isPhone ? 'text-[10px]' : 'text-xs sm:text-sm'
                  }`}
                >
                  {skin.name}
                </div>
                <div className="flex items-center justify-between gap-1 font-mono tabular-nums">
                  {owned ? (
                    <span
                      className={`font-bold ${
                        equipped ? 'text-emerald-300' : 'text-slate-300'
                      } ${isPhone ? 'text-[9px]' : 'text-[11px]'}`}
                    >
                      {skin.id === BASE_SKIN_ID ? 'Base · Owned' : equipped ? 'Equipped' : 'Owned'}
                    </span>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-0.5 font-bold ${
                        meta.fragments >= skin.price ? 'text-amber-300' : 'text-slate-400'
                      } ${isPhone ? 'text-[9px]' : 'text-[11px]'}`}
                    >
                      <Gem className="w-2.5 h-2.5 shrink-0" />
                      {skin.price}
                    </span>
                  )}
                  {skin.rarity === 'legendary' && (
                    <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
