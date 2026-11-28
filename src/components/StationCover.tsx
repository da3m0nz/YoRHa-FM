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

const MOTIFS: Partial<Record<Mood, Motif>> & { default: Motif } = {
  synthwave: (r, ink, soft) => (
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
  ),
  lofi: (r, ink) => (
    <>
      <circle cx={62 + r() * 8} cy={34} r="16" fill={ink} opacity="0.95" />
      <circle cx={70 + r() * 8} cy={28} r="14" fill="var(--cover-bg)" />
      {Array.from({ length: 14 }, (_, i) => (
        <circle key={i} cx={r() * 100} cy={r() * 70} r={0.5 + r() * 1.1} fill={ink} opacity={0.4 + r() * 0.5} />
      ))}
      <path d={`M0 ${80 + r() * 4} Q 25 ${72 + r() * 6} 50 ${80} T 100 ${78 + r() * 4} V100 H0Z`} fill={ink} opacity="0.18" />
    </>
  ),
  jazz: (r, ink, soft) => (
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
  ),
  classical: (r, ink) => (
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
  ),
  hiphop: (r, ink, soft) => (
    <>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x={-30 + i * 24} y="-20" width="11" height="150" fill={i % 2 ? soft : ink} opacity={0.35 + (i % 3) * 0.15} transform={`rotate(${28 + r() * 8} 50 50)`} />
      ))}
    </>
  ),
  ambient: (r, ink) => (
    <>
      {[0, 1, 2, 3, 4].map((i) => {
        const y = 40 + i * 11;
        const a = 4 + r() * 5;
        return <path key={i} d={`M-5 ${y} C 20 ${y - a}, 35 ${y + a}, 55 ${y} S 90 ${y - a}, 105 ${y}`} fill="none" stroke={ink} strokeWidth="1.3" opacity={0.25 + i * 0.14} />;
      })}
    </>
  ),
  coding: (r, ink, soft) => (
    <>
      {Array.from({ length: 49 }, (_, i) => (
        <circle key={i} cx={8 + (i % 7) * 14} cy={8 + Math.floor(i / 7) * 14} r="0.8" fill={soft} />
      ))}
      <path d="M38 34 22 50l16 16M62 34l16 16-16 16" fill="none" stroke={ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M55 ${28 + r() * 4} 45 72`} stroke={ink} strokeWidth="4" strokeLinecap="round" opacity="0.7" />
    </>
  ),
  default: (r, ink, soft) => (
    <>
      {Array.from({ length: 5 }, (_, i) => (
        <circle key={i} cx={r() * 100} cy={r() * 100} r={10 + r() * 26} fill={i % 2 ? ink : soft} opacity={0.2 + r() * 0.35} />
      ))}
    </>
  ),
};
MOTIFS.noise = MOTIFS.ambient;
MOTIFS.focus = (r, ink) => (
  <>
    {[34, 26, 18, 10].map((rr, i) => (
      <circle key={rr} cx={50 + r() * 4 - 2} cy={50} r={rr} fill="none" stroke={ink} strokeWidth="1.4" opacity={0.25 + i * 0.18} />
    ))}
    <circle cx="50" cy="50" r="4" fill={ink} />
  </>
);

export const StationCover = memo(function StationCover({ station, showGlyph = true }: { station: Station; showGlyph?: boolean }) {
  const seed = hash(station.id + station.name);
  const r = rng(seed);
  const [h, s, l] = hexToHsl(station.color);
  const sat = Math.max(35, Math.min(75, s));
  const bg1 = hsl(h, sat, Math.max(22, Math.min(46, l)));
  const bg2 = hsl(h + 28 + r() * 30, sat, Math.max(14, Math.min(34, l - 10)));
  const ink = hsl(h - 20 + r() * 40, Math.min(90, sat + 15), 82);
  const soft = hsl(h, sat, 70, 0.55);
  const motif = MOTIFS[station.moods[0] ?? "default"] ?? MOTIFS.default;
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
