import type { ReactNode } from 'react';
import type { CardArtProps } from './types';

/**
 * Custom Nor geometric SVG art for all card games:
 * - Playing suits & court figures (Tiến Lên, Poker, Bài Bịp, Scoundrel)
 * - UNO color emblems & action symbols (Skip, Reverse, +2, +4, Wild)
 * - Mèo Nổ (Exploding Kittens) action & cat emblems
 * - Đảo Chính (Coup) role crests
 * - Loạn Triều (Bang!) wild-west tactical icons
 */

export function SuitIconSvg({ suit, size = 24 }: { suit: NonNullable<CardArtProps['suit']>; size?: number }) {
  switch (suit) {
    case 'spades':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
          <path d="M12 2.5 C8 8.5 4 11.2 4 14.8 C4 17.5 6.2 19 8.5 19 C10 19 11.1 18.2 11.6 17.3 L10.2 21.5 H13.8 L12.4 17.3 C12.9 18.2 14 19 15.5 19 C17.8 19 20 17.5 20 14.8 C20 11.2 16 8.5 12 2.5 Z" fill="currentColor" />
        </svg>
      );
    case 'hearts':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
          <path d="M12 20.5 L4.5 12.8 C2.4 10.6 2.6 6.8 5.4 5.2 C7.8 3.8 10.5 5 12 7.2 C13.5 5 16.2 3.8 18.6 5.2 C21.4 6.8 21.6 10.6 19.5 12.8 Z" fill="currentColor" />
        </svg>
      );
    case 'diamonds':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
          <polygon points="12,2.5 20,12 12,21.5 4,12" fill="currentColor" />
        </svg>
      );
    case 'clubs':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
          <circle cx="12" cy="7.2" r="4.2" fill="currentColor" />
          <circle cx="7.4" cy="13.5" r="4.2" fill="currentColor" />
          <circle cx="16.6" cy="13.5" r="4.2" fill="currentColor" />
          <path d="M11.1 15 L9.8 21.5 H14.2 L12.9 15 Z" fill="currentColor" />
        </svg>
      );
    case 'red':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
          <polygon points="12,3 21,19.5 3,19.5" fill="currentColor" />
        </svg>
      );
    case 'blue':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="currentColor" />
        </svg>
      );
    case 'yellow':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" fill="currentColor" />
        </svg>
      );
    case 'green':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
          <polygon points="12,2.5 21.5,12 12,21.5 2.5,12" fill="currentColor" />
        </svg>
      );
    case 'wild':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
          <rect x="2" y="2" width="9.5" height="9.5" fill="var(--team-1)" />
          <rect x="12.5" y="2" width="9.5" height="9.5" fill="var(--team-2)" />
          <rect x="2" y="12.5" width="9.5" height="9.5" fill="var(--team-3)" />
          <rect x="12.5" y="12.5" width="9.5" height="9.5" fill="var(--team-4)" />
          <polygon points="12,6.5 14,10 17.5,12 14,14 12,17.5 10,14 6.5,12 10,10" fill="var(--bg)" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
          <polygon points="12,2 14.8,9.2 22,12 14.8,14.8 12,22 9.2,14.8 2,12 9.2,9.2" fill="currentColor" />
        </svg>
      );
  }
}

export function CardIllustrationSvg({
  rank,
  suit,
  label,
}: {
  rank: string;
  suit: NonNullable<CardArtProps['suit']>;
  label?: string;
}): ReactNode {
  const key = `${rank} ${label ?? ''}`.toLowerCase();

  // UNO action icons
  if (key.includes('skip') || key.includes('cấm') || rank === '⊘') {
    return (
      <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
        <circle cx="18" cy="18" r="12" fill="none" stroke="currentColor" strokeWidth="2.8" />
        <line x1="9.5" y1="26.5" x2="26.5" y2="9.5" stroke="currentColor" strokeWidth="2.8" />
      </svg>
    );
  }
  if (key.includes('reverse') || key.includes('đảo') || rank === '⇄') {
    return (
      <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
        <path d="M8 14 H26 L21 9 M28 22 H10 L15 27" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" />
      </svg>
    );
  }
  if (key.includes('wild4') || rank === '+4') {
    return (
      <svg viewBox="0 0 40 36" width="36" height="32" aria-hidden="true">
        <rect x="4" y="10" width="11" height="17" fill="var(--team-1)" stroke="var(--bg)" strokeWidth="1.2" />
        <rect x="11" y="7" width="11" height="17" fill="var(--team-2)" stroke="var(--bg)" strokeWidth="1.2" />
        <rect x="18" y="10" width="11" height="17" fill="var(--team-3)" stroke="var(--bg)" strokeWidth="1.2" />
        <rect x="25" y="7" width="11" height="17" fill="var(--team-4)" stroke="var(--bg)" strokeWidth="1.2" />
      </svg>
    );
  }
  if (key.includes('draw2') || rank === '+2') {
    return (
      <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
        <rect x="7" y="10" width="13" height="19" fill="none" stroke="currentColor" strokeWidth="2" />
        <rect x="16" y="6" width="13" height="19" fill="var(--bg)" stroke="currentColor" strokeWidth="2" />
        <text x="22.5" y="19" textAnchor="middle" fontSize="11" fontFamily="var(--font-osd)" fill="currentColor">+2</text>
      </svg>
    );
  }
  if (suit === 'wild' && (key.includes('wild') || key.includes('đổi màu') || rank === '★')) {
    return <SuitIconSvg suit="wild" size={32} />;
  }

  // Mèo Nổ (Exploding Kittens)
  if (key.includes('gỡ bom') || key.includes('defuse')) {
    return (
      <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
        <path d="M18 4 L29 9 V19 C29 25.5 24 30 18 32 C12 30 7 25.5 7 19 V9 Z" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <path d="M13 18 L17 22 L24 14" fill="none" stroke="currentColor" strokeWidth="2.4" />
      </svg>
    );
  }
  if (key.includes('bom') || key.includes('nổ') || key.includes('bomb')) {
    return (
      <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
        <polygon points="10,16 13,9 17,14" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <polygon points="24,16 21,9 17,14" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="17" cy="22" r="9.5" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="14" cy="21" r="1.4" fill="currentColor" />
        <circle cx="20" cy="21" r="1.4" fill="currentColor" />
        <path d="M25 14 Q30 10 32 13" fill="none" stroke="var(--rec)" strokeWidth="1.8" />
        <path d="M31 8 V16 M27 12 H35" stroke="var(--rec)" strokeWidth="1.8" />
      </svg>
    );
  }
  if (key.includes('tấn công') || key.includes('attack')) {
    return (
      <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
        <polygon points="20,4 9,19 17,19 15,32 27,16 19,16" fill="currentColor" />
      </svg>
    );
  }
  if (key.includes('nhìn') || key.includes('tương lai') || key.includes('future')) {
    return (
      <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
        <path d="M4 18 Q18 6 32 18 Q18 30 4 18 Z" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="18" cy="18" r="4.5" fill="currentColor" />
      </svg>
    );
  }
  if (key.includes('xào') || key.includes('trộn') || key.includes('shuffle')) {
    return (
      <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
        <path d="M6 12 H14 L22 24 H30 M26 20 L30 24 L26 28" fill="none" stroke="currentColor" strokeWidth="2.1" />
        <path d="M6 24 H14 L22 12 H30 M26 8 L30 12 L26 16" fill="none" stroke="currentColor" strokeWidth="2.1" />
      </svg>
    );
  }
  if (key.includes('nope') || key.includes('chặn') || key.includes('bỏ lượt')) {
    return (
      <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
        <rect x="6" y="6" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M12 12 L24 24 M24 12 L12 24" stroke="currentColor" strokeWidth="2.6" />
      </svg>
    );
  }
  if (key.includes('xin bài') || key.includes('favor')) {
    return (
      <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
        <rect x="10" y="6" width="16" height="20" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M18 14 V22 M14 18 H22" stroke="currentColor" strokeWidth="2.2" />
        <path d="M7 29 H29" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  }
  if (key.includes('mèo')) {
    return (
      <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
        <polygon points="8,16 11,7 16,13" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <polygon points="28,16 25,7 20,13" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <rect x="9" y="13" width="18" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="14.5" cy="19.5" r="1.5" fill="currentColor" />
        <circle cx="21.5" cy="19.5" r="1.5" fill="currentColor" />
        <path d="M15 24 L18 22 L21 24" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }

  // Loạn Triều (Bang!)
  if (key.includes('pằng') || key.includes('bang') || key.includes('bắn') || key.includes('súng') || key.includes('gatling')) {
    return (
      <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
        <circle cx="18" cy="18" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
        <line x1="18" y1="4" x2="18" y2="32" stroke="currentColor" strokeWidth="1.8" />
        <line x1="4" y1="18" x2="32" y2="18" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="18" cy="18" r="3" fill="currentColor" />
      </svg>
    );
  }
  if (key.includes('né') || key.includes('thùng') || key.includes('missed') || key.includes('barrel')) {
    return (
      <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
        <path d="M18 5 L29 10 V19 C29 25 24 29 18 31 C12 29 7 25 7 19 V10 Z" fill="none" stroke="currentColor" strokeWidth="2.1" />
        <line x1="12" y1="18" x2="24" y2="18" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  }
  if (key.includes('bia') || key.includes('+hp') || key.includes('máu') || key.includes('beer')) {
    return (
      <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
        <path d="M14 7 H22 V13 L27 25 V29 H9 V25 L14 13 Z" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M18 17 V25 M14 21 H22" stroke="currentColor" strokeWidth="2.2" />
      </svg>
    );
  }
  if (key.includes('ngục') || key.includes('jail')) {
    return (
      <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
        <rect x="6" y="7" width="24" height="22" fill="none" stroke="currentColor" strokeWidth="2" />
        <line x1="13" y1="7" x2="13" y2="29" stroke="currentColor" strokeWidth="2" />
        <line x1="23" y1="7" x2="23" y2="29" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  }
  if (key.includes('vũ khí')) {
    return (
      <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
        <path d="M26 6 L13 19 L17 23 L30 10 L30 6 Z" fill="currentColor" />
        <line x1="9" y1="17" x2="19" y2="27" stroke="currentColor" strokeWidth="2.4" />
        <line x1="7" y1="29" x2="14" y2="22" stroke="currentColor" strokeWidth="2.8" />
      </svg>
    );
  }
  if (key.includes('quái')) {
    return (
      <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
        <path d="M9 17 C9 10 13 6 18 6 C23 6 27 10 27 17 V23 H23 V28 H13 V23 H9 Z" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="14.5" cy="16" r="2" fill="currentColor" />
        <circle cx="21.5" cy="16" r="2" fill="currentColor" />
        <line x1="16" y1="24" x2="16" y2="28" stroke="currentColor" strokeWidth="1.6" />
        <line x1="20" y1="24" x2="20" y2="28" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    );
  }

  // Court Playing Cards (J, Q, K, A, JOKER)
  const rUp = rank.trim().toUpperCase();
  if (rUp === 'JOKER') {
    return (
      <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
        <path d="M6 16 L12 8 L18 15 L24 8 L30 16 L26 28 H10 Z" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="12" cy="7" r="2" fill="var(--rec)" />
        <circle cx="18" cy="10" r="2" fill="currentColor" />
        <circle cx="24" cy="7" r="2" fill="var(--rec)" />
        <path d="M13 21 Q18 25 23 21" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (rUp === 'K' || rUp === 'Q' || rUp === 'J') {
    return (
      <svg viewBox="0 0 36 36" width="30" height="30" aria-hidden="true">
        {rUp === 'K' && (
          <>
            <path d="M6 25 L8 12 L14 18 L18 8 L22 18 L28 12 L30 25 Z" fill="none" stroke="currentColor" strokeWidth="2" />
            <line x1="6" y1="29" x2="30" y2="29" stroke="currentColor" strokeWidth="2" />
          </>
        )}
        {rUp === 'Q' && (
          <>
            <path d="M7 25 L10 13 L18 19 L26 13 L29 25 Z" fill="none" stroke="currentColor" strokeWidth="2" />
            <circle cx="10" cy="11" r="2" fill="currentColor" />
            <circle cx="18" cy="9" r="2.2" fill="currentColor" />
            <circle cx="26" cy="11" r="2" fill="currentColor" />
            <line x1="7" y1="29" x2="29" y2="29" stroke="currentColor" strokeWidth="2" />
          </>
        )}
        {rUp === 'J' && (
          <>
            <polygon points="18,6 28,16 18,28 8,16" fill="none" stroke="currentColor" strokeWidth="2" />
            <circle cx="18" cy="16" r="3" fill="currentColor" />
          </>
        )}
      </svg>
    );
  }

  // UNO digits 0-9 -> bold numeral inside geometric badge
  if (['red', 'blue', 'yellow', 'green'].includes(suit) && /^\d+$/.test(rUp)) {
    return (
      <span className="skin-card__uno-digit" aria-hidden="true">
        {rUp}
      </span>
    );
  }

  return <SuitIconSvg suit={suit} size={26} />;
}

export function CoupRoleSvg({ role, size = 30 }: { role: 'duke' | 'assassin' | 'captain' | 'ambassador' | 'contessa'; size?: number }) {
  switch (role) {
    case 'duke':
      return (
        <svg viewBox="0 0 36 36" width={size} height={size} aria-hidden="true">
          <path d="M5 26 L8 11 L14 18 L18 8 L22 18 L28 11 L31 26 Z" fill="none" stroke="currentColor" strokeWidth="2.1" />
          <line x1="6" y1="30" x2="30" y2="30" stroke="currentColor" strokeWidth="2.2" />
        </svg>
      );
    case 'assassin':
      return (
        <svg viewBox="0 0 36 36" width={size} height={size} aria-hidden="true">
          <path d="M28 6 L14 20 L16 22 L30 8 Z" fill="currentColor" />
          <line x1="10" y1="18" x2="18" y2="26" stroke="currentColor" strokeWidth="2.4" />
          <line x1="6" y1="30" x2="14" y2="22" stroke="currentColor" strokeWidth="2.8" />
        </svg>
      );
    case 'captain':
      return (
        <svg viewBox="0 0 36 36" width={size} height={size} aria-hidden="true">
          <circle cx="18" cy="9" r="3" fill="none" stroke="currentColor" strokeWidth="2" />
          <line x1="18" y1="12" x2="18" y2="29" stroke="currentColor" strokeWidth="2.2" />
          <line x1="11" y1="17" x2="25" y2="17" stroke="currentColor" strokeWidth="2" />
          <path d="M8 23 C8 28 13 30 18 30 C23 30 28 28 28 23" fill="none" stroke="currentColor" strokeWidth="2.2" />
        </svg>
      );
    case 'ambassador':
      return (
        <svg viewBox="0 0 36 36" width={size} height={size} aria-hidden="true">
          <line x1="18" y1="6" x2="18" y2="29" stroke="currentColor" strokeWidth="2" />
          <line x1="8" y1="11" x2="28" y2="11" stroke="currentColor" strokeWidth="2" />
          <path d="M8 11 L4 21 H12 Z M28 11 L24 21 H32 Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <line x1="12" y1="29" x2="24" y2="29" stroke="currentColor" strokeWidth="2.2" />
        </svg>
      );
    case 'contessa':
      return (
        <svg viewBox="0 0 36 36" width={size} height={size} aria-hidden="true">
          <path d="M18 5 L29 10 V19 C29 25 24 29 18 31 C12 29 7 25 7 19 V10 Z" fill="none" stroke="currentColor" strokeWidth="2.2" />
          <polygon points="18,12 22,18 18,24 14,18" fill="currentColor" />
        </svg>
      );
  }
}
