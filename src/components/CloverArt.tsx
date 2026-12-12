import type { CSSProperties } from 'react';

interface CloverArtProps {
  id: string;
  size?: number;
  className?: string;
  style?: CSSProperties;
}

const INK = '#12100e';

export function CloverArt({ id, size = 44, className, style }: CloverArtProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="cpGold" x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#EAB308" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <linearGradient id="cpRed" x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FCA5A5" />
          <stop offset="45%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#7F1D1D" />
        </linearGradient>
        <linearGradient id="cpGreen" x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#86EFAC" />
          <stop offset="50%" stopColor="#16A34A" />
          <stop offset="100%" stopColor="#14532D" />
        </linearGradient>
        <linearGradient id="cpCyan" x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#BAE6FD" />
          <stop offset="50%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#0C4A6E" />
        </linearGradient>
        <linearGradient id="cpPurple" x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E9D5FF" />
          <stop offset="50%" stopColor="#9333EA" />
          <stop offset="100%" stopColor="#3B0764" />
        </linearGradient>
      </defs>
      {renderCloverArt(id)}
    </svg>
  );
}

function renderCloverArt(id: string) {
  switch (id) {
    // === 7 CLASSIC CLOVERPIT SYMBOLS + 666 ===
    case 'lemon':
      return (
        <g>
          <path d="M12 36 C12 20 28 12 48 16 C54 28 46 48 28 50 C18 51 12 44 12 36 Z" fill="url(#cpGold)" stroke={INK} strokeWidth="3.4" />
          <path d="M44 16 C49 11 55 12 56 17 C51 20 46 19 44 16 Z" fill="#22C55E" stroke={INK} strokeWidth="2.4" />
          <path d="M21 26 C26 21 34 20 40 22" stroke="#FEF9C3" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
        </g>
      );

    case 'cherry':
      return (
        <g>
          <path d="M23 36 C25 22 33 14 40 11 C38 20 41 27 44 37" stroke="#15803D" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M39 11 C46 10 52 14 51 19 C45 20 41 16 39 11 Z" fill="#22C55E" stroke={INK} strokeWidth="2.4" />
          <circle cx="22" cy="43" r="12" fill="url(#cpRed)" stroke={INK} strokeWidth="3.2" />
          <circle cx="43" cy="45" r="12" fill="url(#cpRed)" stroke={INK} strokeWidth="3.2" />
          <circle cx="18" cy="39" r="3" fill="#FECACA" />
          <circle cx="39" cy="41" r="3" fill="#FECACA" />
        </g>
      );

    case 'clover':
      return (
        <g>
          <circle cx="23" cy="23" r="10.5" fill="url(#cpGreen)" stroke={INK} strokeWidth="3.2" />
          <circle cx="41" cy="23" r="10.5" fill="url(#cpGreen)" stroke={INK} strokeWidth="3.2" />
          <circle cx="23" cy="39" r="10.5" fill="url(#cpGreen)" stroke={INK} strokeWidth="3.2" />
          <circle cx="41" cy="39" r="10.5" fill="url(#cpGreen)" stroke={INK} strokeWidth="3.2" />
          <path d="M32 39 Q32 51 23 57" stroke={INK} strokeWidth="6" strokeLinecap="round" />
          <path d="M32 39 Q32 51 23 57" stroke="#22C55E" strokeWidth="3" strokeLinecap="round" />
          <circle cx="32" cy="31" r="4.5" fill="#FEF08A" stroke={INK} strokeWidth="2" />
        </g>
      );

    case 'bell':
      return (
        <g>
          <circle cx="32" cy="51" r="6" fill="#92400E" stroke={INK} strokeWidth="3" />
          <path d="M32 10 C21 10 17 20 16 33 L11 45 H53 L48 33 C47 20 43 10 32 10 Z" fill="url(#cpGold)" stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
          <path d="M24 19 C22 25 21 32 20 38" stroke="#FEF9C3" strokeWidth="3.2" strokeLinecap="round" opacity="0.8" />
        </g>
      );

    case 'diamond':
      return (
        <g>
          <polygon points="18,14 46,14 56,28 32,54 8,28" fill="url(#cpCyan)" stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
          <path d="M8 28 H56 M18 14 L24 28 L32 54 L40 28 L46 14" stroke="#E0F2FE" strokeWidth="2" />
          <polygon points="24,28 32,14 40,28" fill="#FFFFFF" fillOpacity="0.35" />
        </g>
      );

    case 'treasure':
      return (
        <g>
          <rect x="9" y="24" width="46" height="28" rx="5" fill="#78350F" stroke={INK} strokeWidth="3.4" />
          <path d="M9 26 C9 14 19 12 32 12 C45 12 55 14 55 26 Z" fill="#92400E" stroke={INK} strokeWidth="3.4" />
          <path d="M9 28 H55" stroke="url(#cpGold)" strokeWidth="5" />
          <rect x="26" y="24" width="12" height="13" rx="2.5" fill="url(#cpGold)" stroke={INK} strokeWidth="2.8" />
          <circle cx="32" cy="30" r="2.2" fill={INK} />
          <circle cx="17" cy="20" r="3.5" fill="#FEF08A" />
          <circle cx="47" cy="20" r="3.5" fill="#FEF08A" />
        </g>
      );

    case 'seven':
      return (
        <g>
          <path d="M12 12 H52 L31 54 H18 L37 22 H12 Z" fill="url(#cpRed)" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M16 16 H46" stroke="#FEF08A" strokeWidth="3" strokeLinecap="round" />
        </g>
      );

    case 'six':
      return (
        <g>
          <rect x="6" y="6" width="52" height="52" rx="10" fill="#180406" stroke="#DC2626" strokeWidth="3.5" />
          <text x="32" y="47" textAnchor="middle" fill="#EF4444" stroke="#000000" strokeWidth="2" fontSize="42" fontWeight="900">6</text>
        </g>
      );

    // === CHARMS & OBJECTS ===
    case 'phone':
      return (
        <g>
          <rect x="14" y="28" width="36" height="24" rx="5" fill="url(#cpRed)" stroke={INK} strokeWidth="3.2" />
          <circle cx="32" cy="40" r="7" fill="#FEF08A" stroke={INK} strokeWidth="2.4" />
          <path d="M10 22 C16 11 48 11 54 22 L49 28 L41 24 L40 20 H24 L23 24 L15 28 Z" fill="#EF4444" stroke={INK} strokeWidth="3.2" strokeLinejoin="round" />
        </g>
      );

    case 'ticket':
      return (
        <g>
          <rect x="8" y="17" width="48" height="30" rx="5" fill="url(#cpGold)" stroke={INK} strokeWidth="3.2" />
          <circle cx="8" cy="32" r="5" fill="#181715" />
          <circle cx="56" cy="32" r="5" fill="#181715" />
          <path d="M22 17 V47" stroke={INK} strokeWidth="2" strokeDasharray="4 3" />
          <text x="39" y="37" textAnchor="middle" fill={INK} fontSize="14" fontWeight="900">TKT</text>
        </g>
      );

    case 'red_pepper':
      return (
        <g>
          <path d="M44 13 C48 11 52 14 50 18" stroke="#16A34A" strokeWidth="4" strokeLinecap="round" />
          <path d="M45 18 C48 34 36 52 14 50 C24 41 30 30 33 17 Z" fill="url(#cpRed)" stroke={INK} strokeWidth="3.2" strokeLinejoin="round" />
        </g>
      );

    case 'rabbit_foot':
      return (
        <g>
          <rect x="24" y="10" width="16" height="10" rx="3" fill="url(#cpGold)" stroke={INK} strokeWidth="2.8" />
          <path d="M22 20 H42 C46 34 45 50 32 54 C19 50 18 34 22 20 Z" fill="#F5F5F4" stroke={INK} strokeWidth="3.2" />
          <circle cx="27" cy="44" r="3" fill="#FCA5A5" />
          <circle cx="37" cy="44" r="3" fill="#FCA5A5" />
          <circle cx="32" cy="48" r="3.5" fill="#FCA5A5" />
        </g>
      );

    case 'car_battery':
      return (
        <g>
          <rect x="16" y="13" width="8" height="7" fill="#DC2626" stroke={INK} strokeWidth="2.5" />
          <rect x="40" y="13" width="8" height="7" fill="#3B82F6" stroke={INK} strokeWidth="2.5" />
          <rect x="10" y="20" width="44" height="32" rx="5" fill="#334155" stroke={INK} strokeWidth="3.2" />
          <path d="M34 24 L25 37 H33 L29 48 L41 34 H33 Z" fill="#FEF08A" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </g>
      );

    case 'cherry_photo':
    case 'clover_photo':
      return (
        <g>
          <rect x="11" y="9" width="42" height="46" rx="4" fill="#F5F5F4" stroke={INK} strokeWidth="3.2" />
          <rect x="16" y="14" width="32" height="28" fill="#1C1917" stroke={INK} strokeWidth="2" />
          {id === 'cherry_photo' ? (
            <>
              <circle cx="27" cy="31" r="6" fill="#EF4444" />
              <circle cx="37" cy="32" r="6" fill="#DC2626" />
              <path d="M27 25 L32 18 L37 26" stroke="#22C55E" strokeWidth="2.5" />
            </>
          ) : (
            <>
              <circle cx="28" cy="24" r="5" fill="#22C55E" />
              <circle cx="36" cy="24" r="5" fill="#22C55E" />
              <circle cx="28" cy="32" r="5" fill="#22C55E" />
              <circle cx="36" cy="32" r="5" fill="#22C55E" />
            </>
          )}
        </g>
      );

    case 'diamond_loupe':
      return (
        <g>
          <circle cx="28" cy="28" r="16" fill="#E0F2FE" stroke={INK} strokeWidth="3.4" />
          <polygon points="22,22 34,22 38,28 28,37 18,28" fill="#0EA5E9" stroke={INK} strokeWidth="2" />
          <path d="M40 40 L53 53" stroke={INK} strokeWidth="7" strokeLinecap="round" />
          <path d="M40 40 L53 53" stroke="#D97706" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      );

    case 'lucky_seven_ring':
      return (
        <g>
          <circle cx="32" cy="36" r="17" fill="none" stroke="url(#cpGold)" strokeWidth="7" />
          <circle cx="32" cy="36" r="17" fill="none" stroke={INK} strokeWidth="2" />
          <rect x="22" y="10" width="20" height="16" rx="4" fill="url(#cpRed)" stroke={INK} strokeWidth="2.8" />
          <text x="32" y="23" textAnchor="middle" fill="#FEF08A" fontSize="13" fontWeight="900">7</text>
        </g>
      );

    case 'cloverpet':
      return (
        <g>
          <circle cx="32" cy="34" r="19" fill="url(#cpGreen)" stroke={INK} strokeWidth="3.2" />
          <circle cx="24" cy="30" r="3" fill={INK} />
          <circle cx="40" cy="30" r="3" fill={INK} />
          <path d="M26 40 Q32 45 38 40" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <path d="M26 14 L32 8 L38 14" stroke="#4ADE80" strokeWidth="4" strokeLinecap="round" />
        </g>
      );

    case 'golden_horseshoe':
      return (
        <g>
          <path d="M16 14 V34 A16 16 0 0 0 48 34 V14" fill="none" stroke={INK} strokeWidth="14" strokeLinecap="round" />
          <path d="M16 14 V34 A16 16 0 0 0 48 34 V14" fill="none" stroke="url(#cpGold)" strokeWidth="8.5" strokeLinecap="round" />
        </g>
      );

    case 'prism_lens':
      return (
        <g>
          <polygon points="32,10 54,50 10,50" fill="url(#cpPurple)" stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
          <path d="M32 18 L44 44 H20 Z" fill="#E0F2FE" fillOpacity="0.45" />
        </g>
      );

    case 'megaphone':
      return (
        <g>
          <path d="M14 27 L46 14 V46 L14 35 Z" fill="#F97316" stroke={INK} strokeWidth="3.2" strokeLinejoin="round" />
          <path d="M20 37 L24 52 H17 L14 36" fill="#475569" stroke={INK} strokeWidth="2.8" />
          <path d="M51 22 L56 18 M52 30 H58 M51 38 L56 42" stroke="#FEF08A" strokeWidth="3" strokeLinecap="round" />
        </g>
      );

    case 'holy_bible':
      return (
        <g>
          <rect x="13" y="10" width="38" height="44" rx="4" fill="#451A03" stroke={INK} strokeWidth="3.2" />
          <rect x="17" y="14" width="30" height="36" rx="2" fill="#78350F" />
          <path d="M32 20 V42 M24 27 H40" stroke="#FEF08A" strokeWidth="4.5" strokeLinecap="round" />
        </g>
      );

    case 'devil_horns':
      return (
        <g>
          <path d="M12 46 C10 24 18 14 28 12 C23 22 24 32 27 42 Z" fill="url(#cpRed)" stroke={INK} strokeWidth="3.2" strokeLinejoin="round" />
          <path d="M52 46 C54 24 46 14 36 12 C41 22 40 32 37 42 Z" fill="url(#cpRed)" stroke={INK} strokeWidth="3.2" strokeLinejoin="round" />
          <text x="32" y="54" textAnchor="middle" fill="#EF4444" fontSize="13" fontWeight="900">666</text>
        </g>
      );

    case 'loaded_dice':
      return (
        <g>
          <rect x="11" y="11" width="42" height="42" rx="8" fill="#D6D3D1" stroke={INK} strokeWidth="3.4" />
          <circle cx="22" cy="22" r="4" fill="#DC2626" />
          <circle cx="42" cy="22" r="4" fill={INK} />
          <circle cx="32" cy="32" r="4.5" fill="#DC2626" />
          <circle cx="22" cy="42" r="4" fill={INK} />
          <circle cx="42" cy="42" r="4" fill="#DC2626" />
        </g>
      );

    case 'nine_seal':
      return (
        <g>
          <circle cx="32" cy="32" r="23" fill="url(#cpGold)" stroke={INK} strokeWidth="3.4" />
          <circle cx="32" cy="32" r="17" fill="#1C1917" stroke="#FEF08A" strokeWidth="2" />
          <text x="32" y="42" textAnchor="middle" fill="#FEF08A" fontSize="22" fontWeight="900">999</text>
        </g>
      );

    case 'lemon_stamp':
      return (
        <g>
          <rect x="10" y="10" width="44" height="44" rx="4" fill="#FEF9C3" stroke={INK} strokeWidth="3" strokeDasharray="5 3" />
          <path d="M18 35 C18 24 29 19 44 22 C48 30 42 43 29 45 C22 46 18 41 18 35 Z" fill="url(#cpGold)" stroke={INK} strokeWidth="2.8" />
        </g>
      );

    case 'bell_key':
      return (
        <g>
          <circle cx="24" cy="24" r="12" fill="url(#cpGold)" stroke={INK} strokeWidth="3.2" />
          <circle cx="24" cy="24" r="5" fill="#1C1917" />
          <path d="M33 33 L52 52 M44 44 L50 38 M48 48 L54 42" stroke={INK} strokeWidth="7" strokeLinecap="round" />
          <path d="M33 33 L52 52 M44 44 L50 38 M48 48 L54 42" stroke="#EAB308" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      );

    case 'atm_chip':
    default:
      return (
        <g>
          <rect x="12" y="12" width="40" height="40" rx="6" fill="#0F766E" stroke={INK} strokeWidth="3.2" />
          <rect x="21" y="21" width="22" height="22" rx="3" fill="url(#cpGold)" stroke={INK} strokeWidth="2.4" />
          <path d="M26 12 V7 M38 12 V7 M26 57 V52 M38 57 V52 M12 26 H7 M12 38 H7 M57 26 H52 M57 38 H52" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
  }
}
