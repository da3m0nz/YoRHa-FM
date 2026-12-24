import { memo } from "react";
import type { Mood, Station } from "../stations";

/**
 * Generated cover art for stations without an image. Deterministic: the same
 * station always gets the same cover. Colours come from the station's colour,
 * the motif from its first mood, and small variations from a hash of its id,
 * so stations added by hand get their own cover automatically.
 */

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  let s = seed || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 10000) / 10000;
  };
}

function hexToHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s * 100, l * 100];
}

const hsl = (h: number, s: number, l: number, a = 1) => `hsl(${((h % 360) + 360) % 360} ${s}% ${l}% / ${a})`;

type Motif = (r: () => number, ink: string, soft: string) => React.ReactNode;

/* ---------- Motifs: two or three per mood, so neighbouring covers differ ---------- */

const sunsetGrid: Motif = (r, ink, soft) => (
  <>
    <circle cx="50" cy={46 + r() * 6} r="22" fill={ink} opacity="0.9" />
    {[0, 1, 2, 3].map((i) => (
      <rect key={i} x="20" y={50 + i * 5} width="60" height={1.4 + i * 0.5} fill={soft} />
    ))}
    {Array.from({ length: 9 }, (_, i) => (
      <line key={`v${i}`} x1={50} y1={68} x2={-20 + i * 17.5} y2={100} stroke={ink} strokeWidth="0.6" opacity="0.6" />
    ))}
    {[72, 78, 86, 96].map((y) => (
      <line key={y} x1="0" y1={y} x2="100" y2={y} stroke={ink} strokeWidth="0.6" opacity="0.6" />
    ))}
  </>
);
const neonTriangles: Motif = (r, ink, soft) => (
  <>
    {[0, 1, 2].map((i) => {
      const s = 46 - i * 12;
      const cy = 52 + r() * 4;
      return <path key={i} d={`M50 ${cy - s * 0.8} L${50 + s} ${cy + s * 0.6} L${50 - s} ${cy + s * 0.6}Z`} fill="none" stroke={i === 1 ? ink : soft} strokeWidth={i === 1 ? 2.2 : 1} opacity={0.5 + i * 0.2} />;
    })}
    {Array.from({ length: 18 }, (_, i) => (
      <circle key={i} cx={r() * 100} cy={r() * 40} r={0.4 + r() * 0.8} fill={ink} opacity={0.5 + r() * 0.4} />
    ))}
  </>
);
const palmSun: Motif = (r, ink, soft) => (
  <>
    <circle cx={58 + r() * 8} cy="40" r="20" fill={soft} />
    {[0, 1, 2, 3, 4].map((i) => (
      <rect key={i} x="30" y={44 + i * 3.6} width="60" height="1.4" fill="var(--cover-bg)" />
    ))}
    <path d="M28 100 C 30 80, 31 64, 34 50" fill="none" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
    {[-60, -25, 10, 40, 75].map((a, i) => (
      <path key={i} d={`M34 50 q ${Math.cos((a * Math.PI) / 180) * 10} ${-6 + Math.sin((a * Math.PI) / 180) * 4} ${Math.cos((a * Math.PI) / 180) * 18} ${4 + Math.sin((a * Math.PI) / 180) * 10}`} fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
    ))}
  </>
);

const moonNight: Motif = (r, ink) => (
  <>
    <circle cx={62 + r() * 8} cy={34} r="16" fill={ink} opacity="0.95" />
    <circle cx={70 + r() * 8} cy={28} r="14" fill="var(--cover-bg)" />
    {Array.from({ length: 14 }, (_, i) => (
      <circle key={i} cx={r() * 100} cy={r() * 70} r={0.5 + r() * 1.1} fill={ink} opacity={0.4 + r() * 0.5} />
    ))}
    <path d={`M0 ${80 + r() * 4} Q 25 ${72 + r() * 6} 50 ${80} T 100 ${78 + r() * 4} V100 H0Z`} fill={ink} opacity="0.18" />
  </>
);
const rainyWindow: Motif = (r, ink, soft) => (
  <>
    <rect x="18" y="16" width="64" height="62" rx="3" fill="none" stroke={ink} strokeWidth="2" opacity="0.85" />
    <line x1="50" y1="16" x2="50" y2="78" stroke={ink} strokeWidth="1.6" opacity="0.7" />
    <line x1="18" y1="47" x2="82" y2="47" stroke={ink} strokeWidth="1.6" opacity="0.7" />
    {Array.from({ length: 22 }, (_, i) => {
      const x = 20 + r() * 60;
      const y = 18 + r() * 54;
      return <line key={i} x1={x} y1={y} x2={x - 1.5} y2={y + 4 + r() * 4} stroke={soft} strokeWidth="0.8" strokeLinecap="round" />;
    })}
    <rect x="10" y="78" width="80" height="3" rx="1.5" fill={ink} opacity="0.6" />
  </>
);
const cassette: Motif = (r, ink, soft) => (
  <>
    <rect x="16" y={30 + r() * 4} width="68" height="42" rx="5" fill="none" stroke={ink} strokeWidth="2" />
    <rect x="26" y={38 + r() * 4} width="48" height="16" rx="8" fill={soft} />
    {[38, 62].map((cx) => (
      <g key={cx}>
        <circle cx={cx} cy={48} r="5.5" fill="var(--cover-bg)" />
        <circle cx={cx} cy={48} r="2" fill={ink} />
      </g>
    ))}
    <path d="M30 72 l6 -8 h28 l6 8" fill="none" stroke={ink} strokeWidth="1.6" opacity="0.8" />
  </>
);

const vinyl: Motif = (r, ink, soft) => (
  <>
    {[0, 1].map((i) => {
      const cx = 34 + i * 34 + r() * 6;
      const cy = 48 + (i ? -8 : 10);
      return (
        <g key={i} opacity={i ? 0.95 : 0.6}>
          <circle cx={cx} cy={cy} r="24" fill={ink} />
          {[19, 15, 11].map((rr) => (
            <circle key={rr} cx={cx} cy={cy} r={rr} fill="none" stroke={soft} strokeWidth="0.5" />
          ))}
          <circle cx={cx} cy={cy} r="5" fill={soft} />
        </g>
      );
    })}
  </>
);
const pianoKeys: Motif = (r, ink) => {
  const tilt = -14 + r() * 8;
  return (
    <g transform={`rotate(${tilt} 50 50)`}>
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={-4 + i * 11.5} y="34" width="10.5" height="80" rx="1.5" fill={ink} opacity="0.9" />
      ))}
      {[0, 1, 3, 4, 5, 7, 8].map((i) => (
        <rect key={`b${i}`} x={3.5 + i * 11.5} y="34" width="7" height="46" rx="1" fill="var(--cover-bg)" />
      ))}
    </g>
  );
};
const notesStaff: Motif = (r, ink, soft) => (
  <>
    {[0, 1, 2, 3, 4].map((i) => (
      <line key={i} x1="0" y1={36 + i * 7} x2="100" y2={36 + i * 7 + (r() - 0.5) * 2} stroke={soft} strokeWidth="0.8" />
    ))}
    {Array.from({ length: 5 }, (_, i) => {
      const x = 14 + i * 17 + r() * 4;
      const y = 40 + Math.round(r() * 5) * 3.5;
      return (
        <g key={i}>
          <ellipse cx={x} cy={y} rx="4.4" ry="3.2" transform={`rotate(-20 ${x} ${y})`} fill={ink} />
          <line x1={x + 4} y1={y} x2={x + 4} y2={y - 20} stroke={ink} strokeWidth="1.4" />
        </g>
      );
    })}
  </>
);

const arches: Motif = (r, ink) => (
  <>
    {[0, 1, 2, 3, 4].map((i) => (
      <path
        key={i}
        d={`M${14 + i * 6} 100 V${56 - i * 6} A${36 - i * 6} ${36 - i * 6} 0 0 1 ${86 - i * 6} ${56 - i * 6} V100`}
        fill="none"
        stroke={ink}
        strokeWidth="1.2"
        opacity={0.25 + i * 0.15}
      />
    ))}
    <circle cx="50" cy={22 + r() * 4} r="3" fill={ink} />
  </>
);
const columns: Motif = (r, ink, soft) => (
  <>
    <path d={`M10 34 L50 ${16 + r() * 4} L90 34Z`} fill={ink} opacity="0.85" />
    <rect x="12" y="35" width="76" height="3" fill={ink} opacity="0.85" />
    {[0, 1, 2, 3, 4].map((i) => (
      <g key={i}>
        <rect x={16 + i * 15.5} y="40" width="7" height="44" fill={i % 2 ? soft : ink} opacity="0.8" />
        {[1.5, 3.5, 5.5].map((dx) => (
          <line key={dx} x1={16 + i * 15.5 + dx} y1="41" x2={16 + i * 15.5 + dx} y2="83" stroke="var(--cover-bg)" strokeWidth="0.4" opacity="0.5" />
        ))}
      </g>
    ))}
    <rect x="8" y="85" width="84" height="4" fill={ink} opacity="0.85" />
  </>
);

const stripes: Motif = (r, ink, soft) => (
  <>
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <rect key={i} x={-30 + i * 24} y="-20" width="11" height="150" fill={i % 2 ? soft : ink} opacity={0.35 + (i % 3) * 0.15} transform={`rotate(${28 + r() * 8} 50 50)`} />
    ))}
  </>
);
const boombox: Motif = (r, ink, soft) => (
  <>
    <rect x="10" y="32" width="80" height="42" rx="6" fill="none" stroke={ink} strokeWidth="2" />
    <path d="M28 32 V24 H72 V32" fill="none" stroke={ink} strokeWidth="2" />
    {[30, 70].map((cx) => (
      <g key={cx}>
        <circle cx={cx} cy="54" r="13" fill={soft} />
        <circle cx={cx} cy="54" r="8" fill="none" stroke={ink} strokeWidth="1.4" />
        <circle cx={cx} cy="54" r="2.6" fill={ink} />
      </g>
    ))}
    {[0, 1, 2].map((i) => (
      <rect key={i} x="44" y={42 + i * 5} width={12 - r() * 4} height="2" rx="1" fill={ink} opacity="0.7" />
    ))}
  </>
);
const halftone: Motif = (r, ink) => {
  const ox = 20 + r() * 60;
  const oy = 20 + r() * 60;
  return (
    <>
      {Array.from({ length: 121 }, (_, i) => {
        const x = 5 + (i % 11) * 9;
        const y = 5 + Math.floor(i / 11) * 9;
        const d = Math.hypot(x - ox, y - oy);
        const rr = Math.max(0, 3.6 - d / 22);
        return rr > 0.25 ? <circle key={i} cx={x} cy={y} r={rr} fill={ink} opacity="0.85" /> : null;
      })}
    </>
  );
};

const waves: Motif = (r, ink) => (
  <>
    {[0, 1, 2, 3, 4].map((i) => {
      const y = 40 + i * 11;
      const a = 4 + r() * 5;
      return <path key={i} d={`M-5 ${y} C 20 ${y - a}, 35 ${y + a}, 55 ${y} S 90 ${y - a}, 105 ${y}`} fill="none" stroke={ink} strokeWidth="1.3" opacity={0.25 + i * 0.14} />;
    })}
  </>
);
const ripples: Motif = (r, ink) => {
  const cx = r() > 0.5 ? 18 : 82;
  return (
    <>
      {[12, 24, 36, 50, 66, 84].map((rr, i) => (
        <circle key={rr} cx={cx} cy={80} r={rr} fill="none" stroke={ink} strokeWidth={1.4 - i * 0.12} opacity={0.85 - i * 0.12} />
      ))}
      <circle cx={cx} cy={80} r="4" fill={ink} />
    </>
  );
};
const mountains: Motif = (r, ink, soft) => (
  <>
    <circle cx={30 + r() * 40} cy="30" r="9" fill={soft} />
    {[0, 1, 2].map((i) => {
      const base = 64 + i * 12;
      const p1 = base - 22 - r() * 12;
      const p2 = base - 14 - r() * 14;
      return <path key={i} d={`M0 ${base} L${18 + r() * 10} ${p1} L${44 + r() * 8} ${base - 6} L${66 + r() * 10} ${p2} L100 ${base - 4} V100 H0Z`} fill={ink} opacity={0.3 + i * 0.25} />;
    })}
  </>
);

const brackets: Motif = (r, ink, soft) => (
  <>
    {Array.from({ length: 49 }, (_, i) => (
      <circle key={i} cx={8 + (i % 7) * 14} cy={8 + Math.floor(i / 7) * 14} r="0.8" fill={soft} />
    ))}
    <path d="M38 34 22 50l16 16M62 34l16 16-16 16" fill="none" stroke={ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    <path d={`M55 ${28 + r() * 4} 45 72`} stroke={ink} strokeWidth="4" strokeLinecap="round" opacity="0.7" />
  </>
);
const terminal: Motif = (r, ink, soft) => (
  <>
    <rect x="12" y="20" width="76" height="60" rx="5" fill="var(--cover-bg)" stroke={ink} strokeWidth="1.6" />
    <path d="M12 30 H88" stroke={ink} strokeWidth="1.2" opacity="0.6" />
    {[0, 1, 2].map((i) => (
      <circle key={i} cx={19 + i * 5} cy="25" r="1.5" fill={ink} opacity="0.8" />
    ))}
    <path d="M20 40 l5 4 -5 4" fill="none" stroke={ink} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    {[0, 1, 2, 3].map((i) => (
      <rect key={i} x={i === 0 ? 30 : 20} y={41 + i * 8} width={18 + r() * 40} height="3" rx="1.5" fill={i === 0 ? ink : soft} />
    ))}
    <rect x="20" y="73" width="6" height="3" fill={ink} />
  </>
);
const circuit: Motif = (r, ink, soft) => (
  <>
    {Array.from({ length: 9 }, (_, i) => {
      const y = 10 + i * 10;
      const x1 = r() * 30;
      const x2 = 40 + r() * 50;
      const up = r() > 0.5 ? -10 : 10;
      return (
        <g key={i} opacity={0.45 + r() * 0.5}>
          <path d={`M${x1} ${y} H${x2} l6 ${up} H100`} fill="none" stroke={i % 3 ? soft : ink} strokeWidth="1.2" />
          <circle cx={x1} cy={y} r="1.8" fill={ink} />
        </g>
      );
    })}
    <rect x="38" y="38" width="24" height="24" rx="3" fill={ink} />
  </>
);

const target: Motif = (r, ink) => (
  <>
    {[34, 26, 18, 10].map((rr, i) => (
      <circle key={rr} cx={50 + r() * 4 - 2} cy={50} r={rr} fill="none" stroke={ink} strokeWidth="1.4" opacity={0.25 + i * 0.18} />
    ))}
    <circle cx="50" cy="50" r="4" fill={ink} />
  </>
);
const horizon: Motif = (r, ink, soft) => (
  <>
    <line x1="0" y1={58 + r() * 6} x2="100" y2={58 + r() * 6} stroke={ink} strokeWidth="1.2" opacity="0.8" />
    <circle cx={30 + r() * 40} cy="40" r="7" fill={ink} />
    {[0, 1, 2, 3].map((i) => (
      <line key={i} x1={20 + i * 3} y1={70 + i * 6} x2={80 - i * 3} y2={70 + i * 6} stroke={soft} strokeWidth="0.8" opacity={0.8 - i * 0.15} />
    ))}
  </>
);
const squares: Motif = (r, ink, soft) => {
  const pick = Math.floor(r() * 16);
  return (
    <>
      {Array.from({ length: 16 }, (_, i) => (
        <rect key={i} x={14 + (i % 4) * 19} y={14 + Math.floor(i / 4) * 19} width="15" height="15" rx="3" fill={i === pick ? ink : "none"} stroke={i === pick ? "none" : soft} strokeWidth="1" />
      ))}
    </>
  );
};

const bubbles: Motif = (r, ink, soft) => (
  <>
    {Array.from({ length: 5 }, (_, i) => (
      <circle key={i} cx={r() * 100} cy={r() * 100} r={10 + r() * 26} fill={i % 2 ? ink : soft} opacity={0.2 + r() * 0.35} />
    ))}
  </>
);
const confetti: Motif = (r, ink, soft) => (
  <>
    {Array.from({ length: 16 }, (_, i) => {
      const x = r() * 100;
      const y = r() * 85;
      const a = r() * 180;
      const c = i % 2 ? ink : soft;
      return i % 3 === 0 ? (
        <circle key={i} cx={x} cy={y} r={2 + r() * 3} fill={c} />
      ) : i % 3 === 1 ? (
        <rect key={i} x={x} y={y} width={7} height={3} rx="1" fill={c} transform={`rotate(${a} ${x} ${y})`} />
      ) : (
        <path key={i} d={`M${x} ${y} l4 7 h-8z`} fill={c} transform={`rotate(${a} ${x} ${y})`} />
      );
    })}
  </>
);
const split: Motif = (r, ink, soft) => (
  <>
    <path d={`M0 ${30 + r() * 30} L100 ${50 + r() * 30} V100 H0Z`} fill={ink} opacity="0.35" />
    <circle cx={25 + r() * 50} cy={38 + r() * 10} r="14" fill={soft} />
  </>
);

const castle: Motif = (r, ink, soft) => (
  <>
    <circle cx={70 + r() * 10} cy="24" r="8" fill={soft} />
    <path
      d="M14 100 V52 h6 v-5 h5 v5 h5 v-5 h5 v5 h6 V70 h18 V40 h6 v-6 h5 v6 h5 v-6 h5 v6 h6 V100Z"
      fill={ink}
      opacity="0.9"
    />
    <path d="M60 34 V18 l10 4 -10 4" fill="none" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M42 100 v-12 a6 6 0 0 1 12 0 v12Z" fill="var(--cover-bg)" />
    {[[22, 62], [66, 52], [78, 52]].map(([x, y]) => (
      <rect key={`${x}`} x={x} y={y} width="3" height="6" rx="1.5" fill="var(--cover-bg)" />
    ))}
  </>
);
const heraldry: Motif = (r, ink, soft) => {
  const half = r() > 0.5;
  return (
    <>
      <path d="M50 16 L78 26 V50 C78 70 64 82 50 88 C36 82 22 70 22 50 V26Z" fill="none" stroke={ink} strokeWidth="2.4" />
      <path d={half ? "M50 16 L78 26 V50 C78 70 64 82 50 88Z" : "M22 50 H78 C78 70 64 82 50 88 C36 82 22 70 22 50Z"} fill={soft} />
      <path d="M50 34 l4 9 h9 l-7 6 3 9 -9-6 -9 6 3-9 -7-6 h9z" fill={ink} />
    </>
  );
};
const lute: Motif = (r, ink, soft) => {
  const tilt = -30 + r() * 12;
  return (
    <g transform={`rotate(${tilt} 50 55)`}>
      <ellipse cx="50" cy="66" rx="20" ry="24" fill={ink} opacity="0.9" />
      <circle cx="50" cy="62" r="6" fill="var(--cover-bg)" />
      <rect x="47" y="10" width="6" height="34" rx="2" fill={ink} />
      <path d="M45 10 h10 l-2 -6 h-6z" fill={ink} />
      {[48, 50, 52].map((x) => (
        <line key={x} x1={x} y1="10" x2={x} y2="84" stroke={soft} strokeWidth="0.5" />
      ))}
    </g>
  );
};
const guitarHole: Motif = (r, ink, soft) => (
  <>
    <circle cx="50" cy="56" r="30" fill={ink} opacity="0.85" />
    <circle cx="50" cy="56" r="17" fill="var(--cover-bg)" />
    {[20, 23].map((rr) => (
      <circle key={rr} cx="50" cy="56" r={rr} fill="none" stroke={soft} strokeWidth="1" />
    ))}
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <line key={i} x1={41 + i * 3.6} y1="0" x2={41 + i * 3.6} y2="100" stroke={soft} strokeWidth={0.5 + (5 - i) * 0.12} opacity={0.6 + r() * 0.3} />
    ))}
  </>
);
const soundBars: Motif = (r, ink, soft) => (
  <>
    {Array.from({ length: 15 }, (_, i) => {
      const h = 10 + Math.abs(Math.sin(i * 0.7 + r() * 2)) * 50;
      return <rect key={i} x={8 + i * 5.8} y={56 - h / 2} width="3.2" height={h} rx="1.6" fill={i % 4 === 0 ? soft : ink} opacity={0.6 + (i % 3) * 0.15} />;
    })}
  </>
);

const planetRing: Motif = (r, ink, soft) => (
  <>
    {Array.from({ length: 18 }, (_, i) => (
      <circle key={i} cx={r() * 100} cy={r() * 100} r={0.4 + r() * 0.9} fill={ink} opacity={0.35 + r() * 0.5} />
    ))}
    <circle cx={50 + r() * 6} cy={44} r="17" fill={ink} opacity="0.92" />
    <ellipse cx={50 + r() * 2} cy={46} rx="32" ry="7" fill="none" stroke={soft} strokeWidth="2.2" transform={`rotate(${-14 - r() * 8} 50 46)`} />
    <circle cx={22 + r() * 8} cy={76} r="4" fill={soft} opacity="0.8" />
  </>
);
const atomic: Motif = (r, ink, soft) => (
  <>
    <circle cx="50" cy="48" r="5" fill={ink} />
    {[0, 60, 120].map((a) => (
      <ellipse key={a} cx="50" cy="48" rx="30" ry="10" fill="none" stroke={ink} strokeWidth="1.8" opacity="0.85" transform={`rotate(${a + r() * 6} 50 48)`} />
    ))}
    {[0, 1, 2].map((i) => (
      <circle key={i} cx={20 + r() * 60} cy={20 + r() * 56} r="2.4" fill={soft} />
    ))}
  </>
);
const pixels: Motif = (r, ink, soft) => (
  <>
    {Array.from({ length: 7 }, (_, row) =>
      Array.from({ length: 7 }, (_, col) => {
        // A little invader, mirrored down the middle.
        const shape = ["0010100", "0111110", "1101011", "1111111", "1011101", "1000001", "0100010"];
        return shape[row][col] === "1" ? <rect key={`${row}-${col}`} x={22 + col * 8} y={20 + row * 8} width="7.4" height="7.4" fill={row === 2 && (col === 2 || col === 4) ? soft : ink} opacity="0.9" /> : null;
      }),
    )}
    {Array.from({ length: 6 }, (_, i) => (
      <rect key={`d${i}`} x={8 + r() * 84} y={82 + r() * 10} width="3" height="3" fill={soft} opacity="0.8" />
    ))}
  </>
);

const MOTIFS: Record<Mood | "default", Motif[]> = {
  medieval: [castle, heraldry, lute],
  instrumental: [guitarHole, soundBars, pianoKeys],
  synthwave: [sunsetGrid, neonTriangles, palmSun],
  lofi: [moonNight, rainyWindow, cassette],
  jazz: [vinyl, pianoKeys, notesStaff],
  classical: [arches, columns, notesStaff],
  hiphop: [stripes, boombox, halftone],
  ambient: [waves, ripples, mountains],
  noise: [mountains, waves, ripples],
  coding: [brackets, terminal, circuit],
  focus: [target, horizon, squares],
  eclectic: [bubbles, confetti, split],
  electronic: [soundBars, neonTriangles, circuit],
  game: [pixels, squares, neonTriangles],
  postrock: [mountains, horizon, waves],
  soul: [vinyl, halftone, stripes],
  rock: [guitarHole, stripes, halftone],
  world: [ripples, bubbles, arches],
  persian: [arches, columns, ripples],
  fallout: [atomic, vinyl, halftone],
  interstellar: [planetRing, moonNight, horizon],
  scenes: [rainyWindow, mountains, moonNight],
  default: [bubbles, confetti, split],
};

const motifsFor = (station: Station) => MOTIFS[station.moods[0] ?? "default"] ?? MOTIFS.default;

/** Variant chosen for each station the last time a list was laid out (keeps the big cover in step). */
const chosen = new Map<string, number>();

/**
 * Picks cover variants for a list so stations next to each other (and one
 * further) never get the same design. Stable: each station starts from its
 * own preferred variant and only moves off it to avoid a clash.
 */
export function assignCoverVariants(stations: Station[]): Map<string, number> {
  const out = new Map<string, number>();
  const prev: Motif[] = [];
  for (const st of stations) {
    const set = motifsFor(st);
    const n = set.length;
    const pref = hash(st.id) % n;
    const taken = new Set(prev.slice(-2));
    let v = pref;
    for (let k = 0; k < n && taken.has(set[v]); k++) v = (v + 1) % n;
    out.set(st.id, v);
    chosen.set(st.id, v);
    prev.push(set[v]);
  }
  return out;
}

export const StationCover = memo(function StationCover({ station, showGlyph = true, variant }: { station: Station; showGlyph?: boolean; variant?: number }) {
  const seed = hash(station.id + station.name);
  const r = rng(seed);
  const [h, s, l] = hexToHsl(station.color);
  const sat = Math.max(35, Math.min(75, s));
  const bg1 = hsl(h, sat, Math.max(22, Math.min(46, l)));
  const bg2 = hsl(h + 28 + r() * 30, sat, Math.max(14, Math.min(34, l - 10)));
  const ink = hsl(h - 20 + r() * 40, Math.min(90, sat + 15), 82);
  const soft = hsl(h, sat, 70, 0.55);
  const set = motifsFor(station);
  const motif = set[(variant ?? chosen.get(station.id) ?? hash(station.id) % set.length) % set.length];
  const id = `cv${seed.toString(36)}`;
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden style={{ ["--cover-bg" as string]: bg1 }}>
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={bg1} />
          <stop offset="1" stopColor={bg2} />
        </linearGradient>
        <radialGradient id={`${id}l`} cx="0.25" cy="0.2" r="0.9">
          <stop offset="0" stopColor="white" stopOpacity="0.22" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#${id}g)`} />
      {motif(r, ink, soft)}
      <rect width="100" height="100" fill={`url(#${id}l)`} />
      {showGlyph && (
        <text
          x="8"
          y="92"
          fill="white"
          fillOpacity="0.92"
          fontFamily="Inter Variable, Vazirmatn Variable, sans-serif"
          fontWeight="700"
          fontSize={station.glyph.length > 2 ? 11 : 13}
          style={{ direction: "ltr" }}
        >
          {station.glyph}
        </text>
      )}
    </svg>
  );
});
