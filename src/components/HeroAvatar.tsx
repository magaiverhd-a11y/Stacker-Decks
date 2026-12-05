import { useEffect, useState } from 'react';
import { Flame, Shield, Skull, Swords, Target } from 'lucide-react';
import { getHeroPortrait, getHeroPortraitImgStyle } from '../client/assets';
import { useHeroArtStyle } from '../client/heroArtStyle';
import { HeroClassId } from '../shared/gameTypes';

interface HeroAvatarProps {
  classId: HeroClassId | 'monster';
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<HeroAvatarProps['size']>, string> = {
  sm: 'w-9 h-9 rounded-lg',
  md: 'w-12 h-12 rounded-lg',
  lg: 'w-20 h-20 rounded-xl',
  xl: 'w-28 h-28 sm:w-32 sm:h-32 rounded-xl',
};

export function HeroAvatar({ classId, name, size = 'md', className = '' }: HeroAvatarProps) {
  const { heroArtStyle } = useHeroArtStyle();
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [classId, heroArtStyle]);

  if (classId === 'monster' || imgFailed) {
    const Icon =
      classId === 'monster' || classId === 'necromancer'
        ? Skull
        : classId === 'vanguard'
          ? Shield
          : classId === 'shadowblade'
            ? Swords
            : classId === 'pyromancer' || classId === 'megumin'
              ? Flame
              : Target;

    const bg =
      classId === 'monster'
        ? 'from-rose-950 via-slate-900 to-stone-950 text-rose-400'
        : classId === 'vanguard'
          ? 'from-amber-950 via-slate-900 to-slate-950 text-amber-400'
          : classId === 'shadowblade'
            ? 'from-slate-800 via-slate-900 to-black text-slate-300'
            : classId === 'pyromancer'
              ? 'from-orange-950 via-rose-950 to-slate-950 text-orange-400'
              : classId === 'megumin'
                ? 'from-red-950 via-orange-950 to-slate-950 text-red-400'
                : classId === 'necromancer'
                  ? 'from-purple-950 via-violet-950 to-slate-950 text-purple-300'
                  : 'from-emerald-950 via-slate-900 to-slate-950 text-emerald-400';

    return (
      <div
        className={`relative flex items-center justify-center bg-gradient-to-br border border-white/10 overflow-hidden shrink-0 ${bg} ${SIZE_CLASSES[size]} ${className}`}
        aria-label={name}
      >
        <Icon className={size === 'sm' ? 'w-4 h-4' : size === 'md' ? 'w-5 h-5' : 'w-9 h-9'} />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden border border-white/15 bg-slate-900 shrink-0 ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src={getHeroPortrait(classId, heroArtStyle)}
        alt={`${name} (${classId})`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        style={getHeroPortraitImgStyle(heroArtStyle)}
        className="w-full h-full object-cover object-top"
      />
    </div>
  );
}
