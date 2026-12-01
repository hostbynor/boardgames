import type { ComponentType } from 'react';
import type { GameCoverProps } from './types';

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 160 90" width="100%" height="100%" aria-hidden="true">
      <rect x="0" y="0" width="160" height="90" fill="none" />
      <path d="M8 14 V8 H14 M146 8 H152 V14 M8 76 V82 H14 M146 82 H152 V76" stroke="var(--border-strong)" strokeWidth="1" fill="none" opacity="0.55" />
      {children}
    </svg>
  );
}

export function CaroCover(_props: GameCoverProps) {
  return (
    <Frame>
      <g stroke="currentColor" strokeWidth="1" fill="none" opacity="0.5">
        {[40, 56, 72, 88, 104, 120].map((x) => (
          <line key={`v${x}`} x1={x} y1="13" x2={x} y2="77" />
        ))}
        {[13, 29, 45, 61, 77].map((y) => (
          <line key={`h${y}`} x1="40" y1={y} x2="120" y2={y} />
        ))}
      </g>
      <g stroke="var(--team-2)" strokeWidth="1.6" fill="none">
        <circle cx="64" cy="21" r="4.5" />
        <circle cx="80" cy="53" r="4.5" />
        <circle cx="96" cy="37" r="4.5" />
      </g>
      <g stroke="var(--rec)" strokeWidth="1.8" fill="none">
        <path d="M44 17 L52 25 M52 17 L44 25" />
        <path d="M60 33 L68 41 M68 33 L60 41" />
        <path d="M76 49 L84 57 M84 49 L76 57" />
        <path d="M92 65 L100 73 M100 65 L92 73" />
        <line x1="43" y1="16" x2="101" y2="74" strokeWidth="1.2" strokeDasharray="3 2" />
      </g>
    </Frame>
  );
}

export function CoVuaCover(_props: GameCoverProps) {
  return (
    <Frame>
      <g stroke="currentColor" strokeWidth="1" fill="none">
        <rect x="44" y="13" width="72" height="64" />
        {[0, 1, 2, 3].map((r) =>
          [0, 1, 2, 3].map((c) =>
            (r + c) % 2 === 1 ? (
              <rect
                key={`${r}-${c}`}
                x={44 + c * 18}
                y={13 + r * 16}
                width="18"
                height="16"
                fill="currentColor"
                opacity="0.12"
                stroke="none"
              />
            ) : null,
          ),
        )}
      </g>
      {/* Minimalist King */}
      <g transform="translate(56, 20)" stroke="currentColor" strokeWidth="1.5" fill="var(--bg)">
        <line x1="12" y1="2" x2="12" y2="10" />
        <line x1="8" y1="6" x2="16" y2="6" />
        <path d="M5 14 L19 14 L17 34 L7 34 Z" />
        <rect x="3" y="34" width="18" height="5" />
        <circle cx="12" cy="22" r="2.2" fill="var(--rec)" stroke="none" />
      </g>
      {/* Minimalist Knight */}
      <g transform="translate(88, 28)" stroke="currentColor" strokeWidth="1.5" fill="currentColor">
        <path d="M6 34 L18 34 L16 14 L19 10 L11 4 L4 11 L7 15 L11 13 L8 24 L6 34 Z" />
        <circle cx="11" cy="9" r="1.2" fill="var(--bg)" stroke="none" />
      </g>
    </Frame>
  );
}

export function CoTuongCover(_props: GameCoverProps) {
  return (
    <Frame>
      <g stroke="currentColor" strokeWidth="1" fill="none" opacity="0.55">
        <rect x="28" y="13" width="104" height="64" />
        <line x1="28" y1="39" x2="132" y2="39" />
        <line x1="28" y1="51" x2="132" y2="51" />
        <line x1="68" y1="13" x2="92" y2="39" />
        <line x1="92" y1="13" x2="68" y2="39" />
        <line x1="68" y1="51" x2="92" y2="77" />
        <line x1="92" y1="51" x2="68" y2="77" />
      </g>
      <text x="80" y="47.5" textAnchor="middle" fontSize="7" fontFamily="var(--font-osd)" fill="var(--muted)" letterSpacing="3">
        SỞ HÀ · HÁN GIỚI
      </text>
      <g transform="translate(52, 26)">
        <circle r="11" fill="var(--bg)" stroke="var(--team-1)" strokeWidth="1.5" />
        <circle r="8.5" fill="none" stroke="var(--team-1)" strokeWidth="0.7" />
        <text y="3.5" textAnchor="middle" fontSize="11" fontFamily="var(--font-serif)" fill="var(--team-1)">帥</text>
      </g>
      <g transform="translate(108, 64)">
        <circle r="11" fill="var(--bg)" stroke="currentColor" strokeWidth="1.5" />
        <circle r="8.5" fill="none" stroke="currentColor" strokeWidth="0.7" />
        <text y="3.5" textAnchor="middle" fontSize="11" fontFamily="var(--font-serif)" fill="currentColor">將</text>
      </g>
    </Frame>
  );
}

export function BanTauCover(_props: GameCoverProps) {
  return (
    <Frame>
      <g stroke="currentColor" strokeWidth="0.9" fill="none" opacity="0.4">
        {[30, 50, 70, 90, 110, 130].map((x) => (
          <line key={x} x1={x} y1="15" x2={x} y2="75" />
        ))}
        {[15, 35, 55, 75].map((y) => (
          <line key={y} x1="30" y1={y} x2="130" y2={y} />
        ))}
      </g>
      {/* Ship hull */}
      <polygon points="38,50 108,50 118,44 102,38 46,38 38,44" fill="var(--surface)" stroke="currentColor" strokeWidth="1.4" />
      <rect x="64" y="31" width="16" height="7" fill="var(--bg)" stroke="currentColor" strokeWidth="1.2" />
      {/* Target reticle */}
      <g stroke="var(--rec)" strokeWidth="1.4" fill="none">
        <circle cx="94" cy="44" r="12" />
        <line x1="94" y1="27" x2="94" y2="61" />
        <line x1="77" y1="44" x2="111" y2="44" />
        <circle cx="94" cy="44" r="2.5" fill="var(--rec)" />
      </g>
    </Frame>
  );
}

export function OAnQuanCover(_props: GameCoverProps) {
  return (
    <Frame>
      <g stroke="currentColor" strokeWidth="1.4" fill="var(--surface)">
        <path d="M36 24 A21 21 0 0 0 36 66 Z" />
        <path d="M124 24 A21 21 0 0 1 124 66 Z" />
        <rect x="36" y="24" width="88" height="42" />
      </g>
      <g stroke="currentColor" strokeWidth="1">
        <line x1="36" y1="45" x2="124" y2="45" />
        {[53.6, 71.2, 88.8, 106.4].map((x) => (
          <line key={x} x1={x} y1="24" x2={x} y2="66" />
        ))}
      </g>
      <circle cx="26" cy="45" r="5" fill="var(--rec)" />
      <circle cx="134" cy="45" r="5" fill="var(--rec)" />
      {[45, 62, 80, 98, 115].map((x, idx) => (
        <g key={x} fill="currentColor">
          <circle cx={x - 2} cy="34" r="1.8" />
          <circle cx={x + 2.5} cy="36" r="1.8" />
          <circle cx={x} cy={idx % 2 === 0 ? 55 : 57} r="1.8" />
          <circle cx={x + 3} cy="53" r="1.8" />
        </g>
      ))}
    </Frame>
  );
}

export function LanhDiaCover(_props: GameCoverProps) {
  return (
    <Frame>
      {/* 3 interlocking square tiles */}
      <g stroke="currentColor" strokeWidth="1.3" fill="var(--surface)">
        <rect x="32" y="21" width="32" height="32" />
        <rect x="64" y="21" width="32" height="32" />
        <rect x="96" y="37" width="32" height="32" />
      </g>
      {/* City wedge */}
      <path d="M32 21 L64 21 L48 37 Z" fill="var(--team-3)" opacity="0.55" />
      {/* Continuous road */}
      <path d="M48 53 L48 37 L80 37 L80 53 M96 53 L128 53" stroke="currentColor" strokeWidth="2.2" fill="none" />
      {/* Monastery cross */}
      <path d="M80 26 V34 M76 30 H84" stroke="var(--rec)" strokeWidth="1.8" />
      {/* Meeple */}
      <path d="M112 44 C114 44 114 47 112 48 L116 50 L114 55 L117 61 L113 61 L112 56 L111 61 L107 61 L110 55 L108 50 L112 48 C110 47 110 44 112 44 Z" fill="var(--rec)" />
    </Frame>
  );
}

export function CoCaNguaCover(_props: GameCoverProps) {
  return (
    <Frame>
      {/* Cross track */}
      <path d="M66 13 H94 V33 H114 V57 H94 V77 H66 V57 H46 V33 H66 Z" fill="var(--surface)" stroke="currentColor" strokeWidth="1.3" />
      {/* 4 corner yards */}
      <rect x="46" y="13" width="16" height="16" fill="none" stroke="var(--team-1)" strokeWidth="1.4" />
      <rect x="98" y="13" width="16" height="16" fill="none" stroke="var(--team-2)" strokeWidth="1.4" />
      <rect x="98" y="61" width="16" height="16" fill="none" stroke="var(--team-3)" strokeWidth="1.4" />
      <rect x="46" y="61" width="16" height="16" fill="none" stroke="var(--team-4)" strokeWidth="1.4" />
      <polygon points="54,17 58,25 50,25" fill="var(--team-1)" />
      <circle cx="106" cy="21" r="3.5" fill="var(--team-2)" />
      <rect x="103" y="66" width="6" height="6" fill="var(--team-3)" />
      <polygon points="54,65 58,69 54,73 50,69" fill="var(--team-4)" />
      {/* Center goal */}
      <rect x="72" y="37" width="16" height="16" fill="var(--bg)" stroke="var(--rec)" strokeWidth="1.4" />
      <circle cx="80" cy="45" r="3" fill="var(--rec)" />
    </Frame>
  );
}

export function CoTyPhuCover(_props: GameCoverProps) {
  return (
    <Frame>
      <rect x="44" y="13" width="72" height="64" fill="var(--surface)" stroke="currentColor" strokeWidth="1.4" />
      <rect x="58" y="25" width="44" height="40" fill="var(--bg)" stroke="currentColor" strokeWidth="1" />
      {/* Group color bars */}
      <rect x="58" y="13" width="14" height="5" fill="var(--team-1)" />
      <rect x="88" y="13" width="14" height="5" fill="var(--team-2)" />
      <rect x="58" y="72" width="14" height="5" fill="var(--team-4)" />
      <rect x="111" y="29" width="5" height="14" fill="var(--team-3)" />
      {/* House icon in center */}
      <path d="M72 48 L80 40 L88 48 V56 H72 Z" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <rect x="78" y="50" width="4" height="6" fill="var(--rec)" />
      {/* Corner GO */}
      <text x="51" y="74" textAnchor="middle" fontSize="8" fontFamily="var(--font-osd)" fill="var(--rec)">GO</text>
    </Frame>
  );
}

export function KhaiHoangCover(_props: GameCoverProps) {
  const hex = (cx: number, cy: number, r = 13) => {
    const pts = Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    }).join(' ');
    return pts;
  };
  return (
    <Frame>
      <g stroke="currentColor" strokeWidth="1.2" fill="var(--surface)">
        <polygon points={hex(80, 45)} />
        <polygon points={hex(57.5, 45)} />
        <polygon points={hex(102.5, 45)} />
        <polygon points={hex(68.7, 25.5)} />
        <polygon points={hex(91.3, 25.5)} />
        <polygon points={hex(68.7, 64.5)} />
        <polygon points={hex(91.3, 64.5)} />
      </g>
      {/* Road + Settlements */}
      <line x1="68.7" y1="38.5" x2="80" y2="32" stroke="var(--rec)" strokeWidth="2.4" />
      <line x1="80" y1="32" x2="91.3" y2="38.5" stroke="var(--rec)" strokeWidth="2.4" />
      <circle cx="80" cy="32" r="3.6" fill="var(--rec)" />
      <circle cx="68.7" cy="51.5" r="3.2" fill="var(--team-2)" />
      <text x="80" y="48" textAnchor="middle" fontSize="8" fontFamily="var(--font-osd)" fill="currentColor">8</text>
    </Frame>
  );
}

export function BowlingCover(_props: GameCoverProps) {
  return (
    <Frame>
      {/* Perspective lane */}
      <line x1="28" y1="76" x2="62" y2="16" stroke="currentColor" strokeWidth="1.3" />
      <line x1="132" y1="76" x2="98" y2="16" stroke="currentColor" strokeWidth="1.3" />
      {/* 10-pin triangle */}
      {[
        [80, 34],
        [74, 28], [86, 28],
        [68, 22], [80, 22], [92, 22],
        [62, 16], [74, 16], [86, 16], [98, 16],
      ].map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="2.3" fill="var(--bg)" stroke="currentColor" strokeWidth="1.1" />
      ))}
      {/* Ball */}
      <circle cx="80" cy="60" r="12" fill="var(--rec)" />
      <circle cx="77" cy="55" r="1.5" fill="var(--bg)" />
      <circle cx="83" cy="55" r="1.5" fill="var(--bg)" />
      <circle cx="80" cy="60" r="1.6" fill="var(--bg)" />
      <line x1="80" y1="46" x2="80" y2="38" stroke="var(--rec)" strokeWidth="1.3" strokeDasharray="2 2" />
    </Frame>
  );
}

export function BiACover(_props: GameCoverProps) {
  return (
    <Frame>
      <rect x="26" y="18" width="108" height="54" fill="var(--surface)" stroke="currentColor" strokeWidth="1.5" />
      {/* 6 pockets */}
      {[
        [26, 18], [80, 18], [134, 18],
        [26, 72], [80, 72], [134, 72],
      ].map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="4" fill="currentColor" />
      ))}
      {/* Aim line + Cue stick */}
      <line x1="34" y1="54" x2="54" y2="48" stroke="currentColor" strokeWidth="2.4" />
      <line x1="60" y1="46" x2="96" y2="36" stroke="var(--rec)" strokeWidth="1.2" strokeDasharray="3 2" />
      {/* Cue ball & 8 ball */}
      <circle cx="58" cy="47" r="5" fill="var(--bg)" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="102" cy="34" r="6" fill="currentColor" />
      <circle cx="102" cy="34" r="2.8" fill="var(--bg)" />
      <text x="102" y="36.2" textAnchor="middle" fontSize="6" fontFamily="var(--font-osd)" fill="currentColor">8</text>
      <circle cx="114" cy="45" r="5" fill="var(--rec)" />
    </Frame>
  );
}

export function DominoCover(_props: GameCoverProps) {
  return (
    <Frame>
      {/* Horizontal tile */}
      <g stroke="currentColor" strokeWidth="1.3" fill="var(--surface)">
        <rect x="28" y="34" width="48" height="22" />
        <line x1="52" y1="34" x2="52" y2="56" />
        {/* Second linked tile */}
        <rect x="76" y="34" width="48" height="22" />
        <line x1="100" y1="34" x2="100" y2="56" />
      </g>
      {/* Pips */}
      <circle cx="40" cy="45" r="2.4" fill="currentColor" />
      <circle cx="60" cy="40" r="2" fill="var(--rec)" />
      <circle cx="68" cy="50" r="2" fill="var(--rec)" />
      <circle cx="84" cy="40" r="2" fill="var(--rec)" />
      <circle cx="92" cy="50" r="2" fill="var(--rec)" />
      {[
        [108, 40], [116, 40], [112, 45], [108, 50], [116, 50],
      ].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="1.8" fill="currentColor" />
      ))}
    </Frame>
  );
}

export function TienLenCover(_props: GameCoverProps) {
  return (
    <Frame>
      <g stroke="currentColor" strokeWidth="1.3" fill="var(--bg)">
        <rect x="34" y="22" width="32" height="48" transform="rotate(-10 50 46)" />
        <rect x="54" y="18" width="32" height="48" transform="rotate(-3 70 42)" />
        <rect x="74" y="18" width="32" height="48" transform="rotate(4 90 42)" />
        <rect x="94" y="22" width="32" height="48" transform="rotate(11 110 46)" stroke="var(--rec)" />
      </g>
      <text x="45" y="36" fontSize="11" fontFamily="var(--font-osd)" fill="currentColor">3♠</text>
      <text x="103" y="37" fontSize="12" fontFamily="var(--font-osd)" fill="var(--rec)">2♥</text>
      <text x="108" y="56" fontSize="14" textAnchor="middle" fill="var(--rec)">♥</text>
    </Frame>
  );
}

export function PokerCover(_props: GameCoverProps) {
  return (
    <Frame>
      <g stroke="currentColor" strokeWidth="1.3" fill="var(--bg)">
        <rect x="34" y="16" width="28" height="40" />
        <rect x="66" y="16" width="28" height="40" />
        <rect x="98" y="16" width="28" height="40" />
      </g>
      <text x="48" y="40" textAnchor="middle" fontSize="13" fontFamily="var(--font-osd)" fill="currentColor">A♠</text>
      <text x="80" y="40" textAnchor="middle" fontSize="13" fontFamily="var(--font-osd)" fill="var(--rec)">K♦</text>
      <text x="112" y="40" textAnchor="middle" fontSize="13" fontFamily="var(--font-osd)" fill="currentColor">Q♣</text>
      {/* Chips */}
      <circle cx="62" cy="70" r="8" fill="var(--surface)" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="80" cy="70" r="8" fill="var(--rec)" />
      <text x="80" y="73" textAnchor="middle" fontSize="8" fontFamily="var(--font-osd)" fill="var(--bg)">D</text>
      <circle cx="98" cy="70" r="8" fill="var(--surface)" stroke="currentColor" strokeWidth="1.4" />
    </Frame>
  );
}

export function UnoCover(_props: GameCoverProps) {
  return (
    <Frame>
      <g strokeWidth="1.4" fill="var(--bg)">
        <rect x="38" y="20" width="34" height="50" stroke="var(--team-2)" transform="rotate(-10 55 45)" />
        <rect x="63" y="16" width="34" height="50" stroke="var(--team-1)" />
        <rect x="88" y="20" width="34" height="50" stroke="var(--team-4)" transform="rotate(10 105 45)" />
      </g>
      <text x="51" y="49" textAnchor="middle" fontSize="12" fontFamily="var(--font-osd)" fill="var(--team-2)">●</text>
      <text x="80" y="45" textAnchor="middle" fontSize="15" fontFamily="var(--font-osd)" fill="var(--team-1)">+4</text>
      <polygon points="80,52 84,59 76,59" fill="var(--team-1)" />
      <text x="108" y="49" textAnchor="middle" fontSize="12" fontFamily="var(--font-osd)" fill="var(--team-4)">◆</text>
    </Frame>
  );
}

export function BaiBipCover(_props: GameCoverProps) {
  return (
    <Frame>
      {/* 2 face-down cards + 1 revealed card */}
      <rect x="32" y="20" width="30" height="44" fill="var(--surface)" stroke="currentColor" strokeWidth="1.3" />
      <path d="M36 24 L58 60 M58 24 L36 60" stroke="var(--border-strong)" strokeWidth="1" />
      <rect x="65" y="16" width="30" height="44" fill="var(--bg)" stroke="var(--rec)" strokeWidth="1.5" />
      <text x="80" y="43" textAnchor="middle" fontSize="16" fontFamily="var(--font-osd)" fill="var(--rec)">A?</text>
      {/* 6-chamber revolver dial */}
      <g transform="translate(116, 45)">
        <circle r="15" fill="var(--surface)" stroke="currentColor" strokeWidth="1.3" />
        {[0, 60, 120, 180, 240, 300].map((deg, idx) => {
          const rad = (deg * Math.PI) / 180;
          return (
            <circle
              key={deg}
              cx={Math.cos(rad) * 8.5}
              cy={Math.sin(rad) * 8.5}
              r="2.6"
              fill={idx === 0 ? 'var(--rec)' : 'var(--bg)'}
              stroke="currentColor"
              strokeWidth="1"
            />
          );
        })}
      </g>
    </Frame>
  );
}

export function MeoNoCover(_props: GameCoverProps) {
  return (
    <Frame>
      {/* Minimalist angular cat bomb */}
      <g stroke="currentColor" strokeWidth="1.5" fill="var(--surface)">
        <polygon points="62,36 68,20 76,32" />
        <polygon points="98,36 92,20 84,32" />
        <circle cx="80" cy="50" r="20" />
      </g>
      <circle cx="73" cy="48" r="2.2" fill="currentColor" />
      <circle cx="87" cy="48" r="2.2" fill="currentColor" />
      <path d="M76 56 L80 53 L84 56" stroke="currentColor" strokeWidth="1.3" fill="none" />
      {/* Fuse & red spark */}
      <path d="M96 34 Q108 26 114 34" stroke="currentColor" strokeWidth="1.4" fill="none" />
      <path d="M114 26 V42 M106 34 H122 M109 29 L119 39 M119 29 L109 39" stroke="var(--rec)" strokeWidth="1.6" />
    </Frame>
  );
}

export function DaoChinhCover(_props: GameCoverProps) {
  return (
    <Frame>
      <rect x="34" y="18" width="38" height="52" fill="var(--surface)" stroke="currentColor" strokeWidth="1.3" />
      <line x1="34" y1="30" x2="72" y2="30" stroke="var(--border-strong)" strokeWidth="1" />
      <text x="53" y="50" textAnchor="middle" fontSize="11" fontFamily="var(--font-osd)" fill="var(--muted)">ẨN</text>
      <rect x="78" y="18" width="38" height="52" fill="var(--bg)" stroke="var(--rec)" strokeWidth="1.5" />
      {/* Geometric Crown */}
      <path d="M85 48 L87 34 L94 41 L97 31 L100 41 L107 34 L109 48 Z" fill="none" stroke="var(--rec)" strokeWidth="1.4" />
      {/* Coins */}
      <circle cx="128" cy="58" r="8" fill="var(--surface)" stroke="var(--team-3)" strokeWidth="1.4" />
      <text x="128" y="61" textAnchor="middle" fontSize="9" fontFamily="var(--font-osd)" fill="var(--team-3)">XU</text>
    </Frame>
  );
}

export function LoanTrieuCover(_props: GameCoverProps) {
  return (
    <Frame>
      {/* Sheriff 5-point star */}
      <polygon
        points="62,20 67,35 83,35 70,44 75,60 62,50 49,60 54,44 41,35 57,35"
        fill="var(--surface)"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      {/* Target crosshair */}
      <g stroke="var(--rec)" strokeWidth="1.4" fill="none" transform="translate(108, 42)">
        <circle r="14" />
        <line x1="0" y1="-19" x2="0" y2="19" />
        <line x1="-19" y1="0" x2="19" y2="0" />
        <circle r="3" fill="var(--rec)" />
      </g>
      {/* HP notches */}
      {[42, 54, 66, 78].map((x, idx) => (
        <rect key={x} x={x} y="70" width="8" height="5" fill={idx < 3 ? 'var(--rec)' : 'none'} stroke="currentColor" strokeWidth="1" />
      ))}
    </Frame>
  );
}

export function ScoundrelCover(_props: GameCoverProps) {
  return (
    <Frame>
      {/* 4 Dungeon room slots */}
      {[
        { x: 24, sym: '♠', col: 'currentColor' },
        { x: 54, sym: '♦', col: 'var(--team-2)' },
        { x: 84, sym: '♥', col: 'var(--rec)' },
        { x: 114, sym: '♣', col: 'currentColor' },
      ].map((c) => (
        <g key={c.x}>
          <rect x={c.x} y="18" width="24" height="38" fill="var(--bg)" stroke="currentColor" strokeWidth="1.2" />
          <text x={c.x + 12} y="42" textAnchor="middle" fontSize="14" fill={c.col}>{c.sym}</text>
        </g>
      ))}
      {/* HP Bar */}
      <rect x="24" y="65" width="114" height="8" fill="var(--surface)" stroke="currentColor" strokeWidth="1.1" />
      <rect x="25" y="66" width="76" height="6" fill="var(--rec)" />
    </Frame>
  );
}

export function NoiTuCover(_props: GameCoverProps) {
  return (
    <Frame>
      <rect x="22" y="26" width="52" height="34" fill="var(--surface)" stroke="currentColor" strokeWidth="1.3" />
      <rect x="86" y="26" width="52" height="34" fill="var(--bg)" stroke="var(--rec)" strokeWidth="1.4" />
      <line x1="74" y1="43" x2="86" y2="43" stroke="var(--rec)" strokeWidth="1.8" />
      <polygon points="86,43 81,39 81,47" fill="var(--rec)" />
      <text x="48" y="47" textAnchor="middle" fontSize="12" fontFamily="var(--font-osd)" fill="currentColor">HÒA BÌNH</text>
      <text x="112" y="47" textAnchor="middle" fontSize="12" fontFamily="var(--font-osd)" fill="var(--rec)">BÌNH AN</text>
    </Frame>
  );
}

export function MaSoiCover(_props: GameCoverProps) {
  return (
    <Frame>
      {/* Night sky split */}
      <rect x="24" y="14" width="112" height="62" fill="var(--surface)" stroke="currentColor" strokeWidth="1.3" />
      {/* Crescent moon */}
      <path d="M52 24 A12 12 0 1 0 64 40 A9 9 0 1 1 52 24 Z" fill="currentColor" />
      {/* Geometric wolf silhouette */}
      <polygon points="78,66 86,36 92,26 98,38 106,26 112,38 122,50 112,56 106,66" fill="var(--bg)" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="96" cy="44" r="2.2" fill="var(--rec)" />
      <circle cx="106" cy="44" r="2.2" fill="var(--rec)" />
    </Frame>
  );
}

export function GianDiepCover(_props: GameCoverProps) {
  return (
    <Frame>
      {/* Dossier cards */}
      <rect x="30" y="20" width="44" height="50" fill="var(--surface)" stroke="currentColor" strokeWidth="1.3" />
      <line x1="38" y1="34" x2="66" y2="34" stroke="currentColor" strokeWidth="1.2" />
      <line x1="38" y1="44" x2="60" y2="44" stroke="var(--muted)" strokeWidth="1.2" />
      <rect x="86" y="20" width="44" height="50" fill="var(--bg)" stroke="var(--rec)" strokeWidth="1.5" />
      <text x="108" y="52" textAnchor="middle" fontSize="22" fontFamily="var(--font-osd)" fill="var(--rec)">?</text>
      {/* Magnifier */}
      <circle cx="78" cy="44" r="11" fill="var(--bg)" stroke="currentColor" strokeWidth="1.6" />
      <line x1="86" y1="52" x2="94" y2="62" stroke="currentColor" strokeWidth="2.2" />
    </Frame>
  );
}

export function HoSoMatCover(_props: GameCoverProps) {
  return (
    <Frame>
      {/* 3-column deduction grid */}
      <rect x="28" y="16" width="104" height="58" fill="var(--surface)" stroke="currentColor" strokeWidth="1.3" />
      <line x1="62" y1="16" x2="62" y2="74" stroke="currentColor" strokeWidth="1" />
      <line x1="96" y1="16" x2="96" y2="74" stroke="currentColor" strokeWidth="1" />
      <line x1="28" y1="32" x2="132" y2="32" stroke="currentColor" strokeWidth="1" />
      <line x1="28" y1="52" x2="132" y2="52" stroke="var(--border-strong)" strokeWidth="0.9" />
      {/* Crossed-out marks & red evidence check */}
      <path d="M40 38 L50 46 M50 38 L40 46" stroke="var(--muted)" strokeWidth="1.4" />
      <path d="M74 58 L84 66 M84 58 L74 66" stroke="var(--muted)" strokeWidth="1.4" />
      <rect x="103" y="36" width="22" height="12" fill="none" stroke="var(--rec)" strokeWidth="1.5" />
      <text x="114" y="45" textAnchor="middle" fontSize="8" fontFamily="var(--font-osd)" fill="var(--rec)">MẬT</text>
    </Frame>
  );
}

export function VeDoanCover(_props: GameCoverProps) {
  return (
    <Frame>
      <rect x="28" y="14" width="104" height="48" fill="var(--bg)" stroke="currentColor" strokeWidth="1.3" />
      {/* Vector sketch stroke */}
      <path d="M42 46 Q56 22 72 42 T106 30" fill="none" stroke="currentColor" strokeWidth="2" />
      {/* Stylus nib */}
      <polygon points="106,30 116,20 120,24 110,34" fill="var(--rec)" />
      {/* Word blanks */}
      {[42, 58, 74, 90, 106].map((x) => (
        <line key={x} x1={x} y1="73" x2={x + 11} y2="73" stroke="currentColor" strokeWidth="1.8" />
      ))}
    </Frame>
  );
}

export const GAME_COVERS: Record<string, ComponentType<GameCoverProps>> = {
  caro: CaroCover,
  'co-vua': CoVuaCover,
  'co-tuong': CoTuongCover,
  'ban-tau': BanTauCover,
  'o-an-quan': OAnQuanCover,
  'lanh-dia': LanhDiaCover,
  'co-ca-ngua': CoCaNguaCover,
  'co-ty-phu': CoTyPhuCover,
  'khai-hoang': KhaiHoangCover,
  bowling: BowlingCover,
  'bi-a': BiACover,
  domino: DominoCover,
  'tien-len': TienLenCover,
  poker: PokerCover,
  uno: UnoCover,
  'bai-bip': BaiBipCover,
  'meo-no': MeoNoCover,
  'dao-chinh': DaoChinhCover,
  'loan-trieu': LoanTrieuCover,
  scoundrel: ScoundrelCover,
  'noi-tu': NoiTuCover,
  'ma-soi': MaSoiCover,
  'gian-diep': GianDiepCover,
  'ho-so-mat': HoSoMatCover,
  've-doan': VeDoanCover,
};
