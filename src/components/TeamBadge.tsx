import { useState } from 'react';

interface TeamBadgeProps {
  tag: string;
  name: string;
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  dark?: boolean;
}

const BADGE_PALETTES = [
  'from-[#E6007E] to-[#9D0056]',
  'from-[#C89B3C] to-[#8C6414]',
  'from-[#1F2937] to-[#111827]',
  'from-[#BE185D] to-[#701A75]',
  'from-[#B45309] to-[#78350F]',
  'from-[#0F172A] to-[#334155]',
];

function hashTag(tag: string): number {
  let acc = 0;
  for (let i = 0; i < tag.length; i++) {
    acc = (acc * 31 + tag.charCodeAt(i)) % 997;
  }
  return acc % BADGE_PALETTES.length;
}

export function TeamBadge({ tag, name, logoUrl, size = 'sm', dark = false }: TeamBadgeProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'lg'
      ? 'w-11 h-11 text-xs'
      : size === 'md'
        ? 'w-8 h-8 text-[10px]'
        : 'w-7 h-7 text-[9px]';

  if (logoUrl && !imgFailed) {
    return (
      <img
        src={logoUrl}
        alt={`${name} logo`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${dims} rounded-md object-cover shrink-0 border ${
          dark ? 'border-white/20 bg-neutral-900' : 'border-neutral-300 bg-white'
        }`}
      />
    );
  }

  const gradient = BADGE_PALETTES[hashTag(tag || name)];

  return (
    <div
      aria-hidden="true"
      className={`${dims} rounded-md bg-gradient-to-br ${gradient} text-white font-esports font-bold flex items-center justify-center shrink-0 shadow-xs border border-white/25 tracking-tighter select-none`}
    >
      {(tag || name).slice(0, 3).toUpperCase()}
    </div>
  );
}
