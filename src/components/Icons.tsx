import { useState } from 'react';
import {
  Award,
  Compass,
  Globe,
  Landmark,
  Leaf,
  Scale,
  Shield,
  UserRound,
  Zap,
} from 'lucide-react';

export function CandidateSymbolIcon({
  symbol,
  className = 'w-4 h-4',
}: {
  symbol: string;
  className?: string;
}) {
  const key = symbol.trim().toLowerCase();
  switch (key) {
    case 'compass':
      return <Compass className={className} aria-hidden="true" />;
    case 'scale':
      return <Scale className={className} aria-hidden="true" />;
    case 'leaf':
      return <Leaf className={className} aria-hidden="true" />;
    case 'shield':
      return <Shield className={className} aria-hidden="true" />;
    case 'globe':
      return <Globe className={className} aria-hidden="true" />;
    case 'landmark':
      return <Landmark className={className} aria-hidden="true" />;
    case 'zap':
      return <Zap className={className} aria-hidden="true" />;
    default:
      return <Award className={className} aria-hidden="true" />;
  }
}

export function CandidateAvatar({
  src,
  alt,
  name,
  symbol,
  className = 'w-full h-56',
}: {
  src?: string;
  alt: string;
  name: string;
  symbol: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const initials = name
      .split(' ')
      .map((part) => part[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase();

    return (
      <div
        className={`${className} flex flex-col items-center justify-center bg-gradient-to-br from-[#0F1E3A] via-[#122042] to-[#1D1538] text-slate-200 select-none`}
        role="img"
        aria-label={alt}
      >
        <div className="w-14 h-14 rounded-full bg-[#060B18]/70 border border-cyan-400/30 flex items-center justify-center mb-2 text-cyan-300">
          {initials ? (
            <span className="font-display font-semibold text-lg tracking-wide">{initials}</span>
          ) : (
            <UserRound className="w-6 h-6" aria-hidden="true" />
          )}
        </div>
        <div className="flex items-center gap-1.5 text-xs text-slate-400">
          <CandidateSymbolIcon symbol={symbol} className="w-3.5 h-3.5 text-purple-300" />
          <span>{symbol}</span>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-cover object-top bg-[#0B1325]`}
    />
  );
}

export function CivicLogoMark({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 2L20 6.6V17.4L12 22L4 17.4V6.6L12 2Z"
        stroke="url(#civicLogoGrad)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M8.5 12.2L11 14.7L15.8 9.5"
        stroke="#22D3EE"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <defs>
        <linearGradient id="civicLogoGrad" x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#22D3EE" />
          <stop offset="1" stopColor="#A855F7" />
        </linearGradient>
      </defs>
    </svg>
  );
}
