import { useEffect } from 'react';
import { Crown, Gem, LayoutGrid, Shield, Store, Swords } from 'lucide-react';
import { useLayoutMode } from '../client/layoutMode';
import { soundFx } from '../client/sound';
import { getStageTheme } from '../shared/gameData';
import { StageThemeConfig } from '../shared/gameTypes';

export type ScreenTransitionKind = 'round' | 'duel' | 'prep' | 'fight' | 'spoils' | 'station';

export interface RoundTransitionData {
  id: number;
  stage: number;
  kind: ScreenTransitionKind;
  kicker?: string;
  title?: string;
  subtitle?: string;
}

interface RoundTransitionOverlayProps {
  transition: RoundTransitionData;
  onComplete: () => void;
}

type PaletteKey = StageThemeConfig['biomeHue'] | 'duel' | 'prep' | 'fight' | 'spoils' | 'station';

const TRANSITION_PALETTE: Record<
  PaletteKey,
  {
    accentText: string;
    border: string;
    glow: string;
    bar: string;
    slash: string;
  }
> = {
  forest: {
    accentText: 'text-emerald-300',
    border: 'border-emerald-400/50',
    glow: 'from-emerald-500/25 via-amber-400/15 to-transparent',
    bar: 'from-transparent via-emerald-400/80 to-transparent',
    slash: 'from-transparent via-emerald-200/45 to-transparent',
  },
  ruins: {
    accentText: 'text-amber-300',
    border: 'border-amber-400/55',
    glow: 'from-amber-500/25 via-yellow-300/15 to-transparent',
    bar: 'from-transparent via-amber-400/85 to-transparent',
    slash: 'from-transparent via-amber-200/50 to-transparent',
  },
  cinder: {
    accentText: 'text-orange-300',
    border: 'border-orange-400/55',
    glow: 'from-orange-500/28 via-rose-500/15 to-transparent',
    bar: 'from-transparent via-orange-400/85 to-transparent',
    slash: 'from-transparent via-orange-200/50 to-transparent',
  },
  frostspire: {
    accentText: 'text-sky-300',
    border: 'border-sky-400/55',
    glow: 'from-sky-400/25 via-cyan-300/15 to-transparent',
    bar: 'from-transparent via-sky-400/85 to-transparent',
    slash: 'from-transparent via-sky-200/50 to-transparent',
  },
  sanctum: {
    accentText: 'text-violet-300',
    border: 'border-violet-400/55',
    glow: 'from-violet-500/28 via-amber-400/15 to-transparent',
    bar: 'from-transparent via-violet-400/85 to-transparent',
    slash: 'from-transparent via-violet-200/50 to-transparent',
  },
  duel: {
    accentText: 'text-rose-300',
    border: 'border-rose-400/65',
    glow: 'from-rose-500/32 via-amber-400/20 to-transparent',
    bar: 'from-transparent via-rose-400/90 to-transparent',
    slash: 'from-transparent via-amber-200/60 to-transparent',
  },
  fight: {
    accentText: 'text-rose-300',
    border: 'border-rose-400/60',
    glow: 'from-rose-500/28 via-orange-400/16 to-transparent',
    bar: 'from-transparent via-rose-400/85 to-transparent',
    slash: 'from-transparent via-rose-200/55 to-transparent',
  },
  prep: {
    accentText: 'text-sky-300',
    border: 'border-sky-400/60',
    glow: 'from-sky-500/28 via-amber-300/15 to-transparent',
    bar: 'from-transparent via-sky-400/85 to-transparent',
    slash: 'from-transparent via-sky-200/50 to-transparent',
  },
  spoils: {
    accentText: 'text-amber-300',
    border: 'border-amber-400/65',
    glow: 'from-amber-500/32 via-orange-300/18 to-transparent',
    bar: 'from-transparent via-amber-400/90 to-transparent',
    slash: 'from-transparent via-amber-200/60 to-transparent',
  },
  station: {
    accentText: 'text-orange-300',
    border: 'border-orange-400/60',
    glow: 'from-orange-500/28 via-amber-400/16 to-transparent',
    bar: 'from-transparent via-orange-400/85 to-transparent',
    slash: 'from-transparent via-amber-200/50 to-transparent',
  },
};

export function RoundTransitionOverlay({
  transition,
  onComplete,
}: RoundTransitionOverlayProps) {
  const { isPhone } = useLayoutMode();
  const theme = getStageTheme(transition.stage);
  const isMajor = transition.kind === 'round' || transition.kind === 'duel';
  const durationMs = isMajor ? 1380 : 860;

  const paletteKey: PaletteKey =
    transition.kind === 'round' ? theme.biomeHue : transition.kind;
  const palette = TRANSITION_PALETTE[paletteKey] ?? TRANSITION_PALETTE.ruins;

  const kicker =
    transition.kicker ??
    (transition.kind === 'duel'
      ? '1v1 Arena Clash'
      : transition.kind === 'prep'
        ? 'War Table'
        : transition.kind === 'fight'
          ? 'Wild Encounter'
          : transition.kind === 'spoils'
            ? 'Vault Unlocked'
            : transition.kind === 'station'
              ? 'Camp Stop'
              : `Stage ${transition.stage}`);

  const title =
    transition.title ??
    (transition.kind === 'duel'
      ? `ROUND ${transition.stage} DUEL`
      : transition.kind === 'prep'
        ? 'PREPARATION'
        : transition.kind === 'fight'
          ? 'BATTLE'
          : transition.kind === 'spoils'
            ? 'VICTORY SPOILS'
            : transition.kind === 'station'
              ? 'CAMP STATION'
              : `ROUND ${transition.stage}`);

  const subtitle =
    transition.subtitle ?? (transition.kind === 'round' ? theme.name : '');

  useEffect(() => {
    soundFx.screenTransition(transition.kind);
    const timer = window.setTimeout(() => {
      onComplete();
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [transition.id, transition.kind, durationMs, onComplete]);

  const renderIcon = () => {
    const cls = `w-6 h-6 sm:w-7 sm:h-7 ${palette.accentText}`;
    switch (transition.kind) {
      case 'duel':
      case 'fight':
        return <Swords className={cls} />;
      case 'prep':
        return transition.title?.includes('DECK') ? (
          <LayoutGrid className={cls} />
        ) : (
          <Shield className={cls} />
        );
      case 'spoils':
        return <Gem className={cls} />;
      case 'station':
        return <Store className={cls} />;
      case 'round':
      default:
        return <Crown className={cls} />;
    }
  };

  return (
    <div
      key={transition.id}
      aria-live="polite"
      className="fixed inset-0 z-50 pointer-events-none flex justify-center overflow-hidden"
    >
      <div
        className={`relative w-full h-full overflow-hidden ${
          isMajor ? 'animate-round-overlay' : 'animate-screen-overlay'
        } ${isPhone ? 'max-w-[430px]' : ''}`}
      >
        {/* Split Iron & Gold Arena Gates */}
        <div
          className={`absolute inset-y-0 left-0 w-1/2 ${
            isMajor ? 'animate-round-gate-left' : 'animate-screen-gate-left'
          } bg-gradient-to-r from-[#07090F] via-[#0E131E] to-[#131926] border-r border-amber-400/35 shadow-[12px_0_40px_rgba(0,0,0,0.85)]`}
        >
          <div className="absolute inset-y-0 right-2 w-px bg-amber-300/15" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_100%_50%,rgba(251,191,36,0.12),transparent_65%)]" />
        </div>
        <div
          className={`absolute inset-y-0 right-0 w-1/2 ${
            isMajor ? 'animate-round-gate-right' : 'animate-screen-gate-right'
          } bg-gradient-to-l from-[#07090F] via-[#0E131E] to-[#131926] border-l border-amber-400/35 shadow-[-12px_0_40px_rgba(0,0,0,0.85)]`}
        >
          <div className="absolute inset-y-0 left-2 w-px bg-amber-300/15" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_0%_50%,rgba(251,191,36,0.12),transparent_65%)]" />
        </div>

        {/* Sweeping Diagonal Golden Sheen */}
        <div
          className={`absolute -inset-y-12 left-0 w-44 ${
            isMajor ? 'animate-round-slash' : 'animate-screen-slash'
          } bg-gradient-to-r ${palette.slash} blur-md`}
        />

        {/* Central Crest */}
        <div className="absolute inset-0 flex items-center justify-center px-6">
          <div
            className={`relative flex flex-col items-center text-center ${
              isMajor ? 'animate-round-crest' : 'animate-screen-crest'
            }`}
          >
            {/* Radial Backlight */}
            <div
              className={`absolute -inset-16 rounded-full bg-radial ${palette.glow} blur-2xl`}
              aria-hidden="true"
            />

            {/* Top Engraved Rule */}
            <div className={`w-44 sm:w-64 h-[2px] bg-gradient-to-r ${palette.bar} mb-3`} />

            {/* Crest Emblem */}
            <div
              className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#101624]/95 border ${palette.border} shadow-[0_0_28px_rgba(251,191,36,0.28)] flex items-center justify-center mb-2.5`}
            >
              {renderIcon()}
            </div>

            <span
              className={`relative font-mono uppercase tracking-[0.28em] font-bold ${palette.accentText} ${
                isPhone ? 'text-[10px]' : 'text-xs'
              }`}
            >
              {kicker}
            </span>

            <h2
              className={`relative font-display font-bold tracking-[0.12em] text-amber-50 drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)] mt-0.5 ${
                isPhone ? 'text-2xl' : 'text-4xl sm:text-5xl'
              }`}
            >
              {title}
            </h2>

            {subtitle && (
              <p
                className={`relative font-display tracking-wider text-slate-300 mt-1 ${
                  isPhone ? 'text-xs' : 'text-sm sm:text-base'
                }`}
              >
                {subtitle}
              </p>
            )}

            {/* Bottom Engraved Rule */}
            <div className={`w-44 sm:w-64 h-[2px] bg-gradient-to-r ${palette.bar} mt-3`} />
          </div>
        </div>
      </div>
    </div>
  );
}
