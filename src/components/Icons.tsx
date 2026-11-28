import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = (p: P): P => ({
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
  ...p,
});

export const PlayIcon = (p: P) => (
  <svg {...base(p)} fill="currentColor" stroke="none">
    <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
  </svg>
);
export const PauseIcon = (p: P) => (
  <svg {...base(p)} fill="currentColor" stroke="none">
    <rect x="6" y="5" width="4" height="14" rx="1.2" />
    <rect x="14" y="5" width="4" height="14" rx="1.2" />
  </svg>
);
export const PrevIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M18 6 10 12l8 6V6z" fill="currentColor" />
    <path d="M6 6v12" />
  </svg>
);
export const NextIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="m6 6 8 6-8 6V6z" fill="currentColor" />
    <path d="M18 6v12" />
  </svg>
);
export const VolumeIcon = ({ level, ...p }: P & { level: number }) => (
  <svg {...base(p)}>
    <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
    {level > 0 && <path d="M15.5 9.5a3.5 3.5 0 0 1 0 5" />}
    {level > 0.5 && <path d="M18 7a7 7 0 0 1 0 10" />}
    {level === 0 && <path d="m16 10 4 4m0-4-4 4" />}
  </svg>
);
export const HeartIcon = ({ filled, ...p }: P & { filled?: boolean }) => (
  <svg {...base(p)} fill={filled ? "currentColor" : "none"}>
    <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
  </svg>
);
export const StarIcon = ({ filled, ...p }: P & { filled?: boolean }) => (
  <svg {...base(p)} fill={filled ? "currentColor" : "none"}>
    <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" />
  </svg>
);
export const SearchIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.2-4.2" />
  </svg>
);
export const MiniIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <rect x="12" y="12" width="7" height="5" rx="1.2" fill="currentColor" stroke="none" />
  </svg>
);
export const ExpandIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
  </svg>
);
export const GlobeIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M3.5 12h17M12 3.5c2.5 2.6 3.6 5.4 3.6 8.5s-1.1 5.9-3.6 8.5c-2.5-2.6-3.6-5.4-3.6-8.5S9.5 6.1 12 3.5z" />
  </svg>
);
export const ExternalIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
  </svg>
);
export const MinimizeIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M6 12h12" />
  </svg>
);
export const MaximizeIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="6" y="6" width="12" height="12" rx="1.5" />
  </svg>
);
export const CloseIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="m7 7 10 10M17 7 7 17" />
  </svg>
);
export const RadioIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="2" fill="currentColor" />
    <path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8" />
  </svg>
);
export const MoreIcon = (p: P) => (
  <svg {...base(p)} fill="currentColor" stroke="none">
    <circle cx="5.5" cy="12" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="18.5" cy="12" r="1.8" />
  </svg>
);
export const FocusIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="3.5" />
  </svg>
);
export const CoffeeIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9z" />
    <path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5v2.5M11.5 3.5v2.5" />
  </svg>
);
export const SunsetIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M6.5 16a5.5 5.5 0 0 1 11 0M3 16h18M5 20h14M12 4.5v3M4.6 8.6l2 2M19.4 8.6l-2 2" />
  </svg>
);
export const CloudIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 11a3.75 3.75 0 0 0 0 7.5z" />
  </svg>
);
export const ShuffleIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 7h3.5c4 0 5 10 9 10H20M4 17h3.5c1.4 0 2.4-1.2 3.2-2.8M13.3 9.8C14.1 8.2 15 7 16.5 7H20M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5" />
  </svg>
);
export const SpeakerWaveIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
    <path d="M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10" />
  </svg>
);
export const PlusIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
export const TimerIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="13.5" r="7.5" />
    <path d="M12 9.5v4l2.5 2M9.5 3h5" />
  </svg>
);
export const RainIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M7 15h10a3.75 3.75 0 0 0 .55-7.46A5 5 0 0 0 7.8 8.2 3.4 3.4 0 0 0 7 15z" />
    <path d="M8.5 18 7.5 20.5M12.5 18l-1 2.5M16.5 18l-1 2.5" />
  </svg>
);
export const WavesIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 9c2 0 2-1.5 4.5-1.5S9.5 9 12 9s2-1.5 4.5-1.5S18.5 9 21 9M3 14c2 0 2-1.5 4.5-1.5S9.5 14 12 14s2-1.5 4.5-1.5S18.5 14 21 14M3 19c2 0 2-1.5 4.5-1.5S9.5 19 12 19s2-1.5 4.5-1.5S18.5 19 21 19" />
  </svg>
);
export const FlameIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 21c-3.6 0-6-2.4-6-5.6 0-3.3 2.6-5 3.4-8.4.9 1.1 1.4 2.3 1.4 3.6C12.8 8 13.4 5.6 15 3.5c.5 3.2 3 5.7 3 10 0 4.6-2.6 7.5-6 7.5z" />
  </svg>
);
export const KeyboardIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="3" y="6.5" width="18" height="11" rx="2" />
    <path d="M7 10h.01M10 10h.01M13 10h.01M16 10h.01M8 14h8" />
  </svg>
);
export const NoiseIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 12h2l1.5-4 2 9 2-12 2 14 2-10 2 6 1.5-3H21" />
  </svg>
);
export const SkipIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="m5 6 8 6-8 6V6zM13 6l8 6-8 6" />
  </svg>
);
export const ResetIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" />
  </svg>
);
export const GearIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </svg>
);
export const VideoIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="3" y="6" width="13" height="12" rx="2.5" />
    <path d="m16 10.5 5-3v9l-5-3z" />
  </svg>
);
export const AntennaIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="3" y="9" width="18" height="11" rx="2.5" />
    <path d="M7 9 16 4M15.5 14.5h.01M7 13h5M7 16h5" />
    <circle cx="16" cy="14.5" r="2" />
  </svg>
);
export const OfficeIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="5" y="3.5" width="14" height="17" rx="1.5" />
    <path d="M9 7.5h.01M12 7.5h.01M15 7.5h.01M9 11h.01M12 11h.01M15 11h.01M9 14.5h.01M15 14.5h.01M10.5 20.5v-3h3v3" />
  </svg>
);
export const SaxIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M15.5 3.5 18 6M16.75 4.75l-6.5 6.5v5.5a3.25 3.25 0 0 1-6.5 0V15" />
    <path d="M10.25 13.5h.01M12.5 11.25h.01M14.25 9.5h.01" />
    <path d="M3.75 15h3" />
  </svg>
);
export const CodeIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14" />
  </svg>
);
export const ViolinIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M9 20.5c-2.5 0-4.5-1.6-4.5-4 0-1.6 1-2.5 1-3.5S4.8 11.2 4.8 10c0-2 1.7-3.5 4.2-3.5s4.2 1.5 4.2 3.5c0 1.2-.7 2-.7 3s1 1.9 1 3.5c0 2.4-2 4-4.5 4z" transform="rotate(35 9 13.5)" />
    <path d="m13.5 9.5 6-6M18 3l3 3M8.5 14.5l1 1" />
  </svg>
);
export const HeadphonesIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 15v-3a8 8 0 0 1 16 0v3" />
    <rect x="3" y="14" width="5" height="7" rx="2" />
    <rect x="16" y="14" width="5" height="7" rx="2" />
  </svg>
);
export const LeafIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15z" />
    <path d="M5 19 13 11" />
  </svg>
);
export const GlobeSmallIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M3.5 12h17M12 3.5c2.4 2.4 3.5 5.2 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.2-3.5-8.5s1.1-6.1 3.5-8.5z" />
  </svg>
);
export const GridIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="4" y="4" width="7" height="7" rx="1.5" />
    <rect x="13" y="4" width="7" height="7" rx="1.5" />
    <rect x="4" y="13" width="7" height="7" rx="1.5" />
    <rect x="13" y="13" width="7" height="7" rx="1.5" />
  </svg>
);
export const ListIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
  </svg>
);
/** Heraldic eagle under a star — used for the USA Radio list. */
export const UsaIcon = (p: P) => (
  <svg {...base(p)} fill="currentColor" stroke="none">
    <path d="M12 1.2l.62 1.26 1.39.2-1 .98.23 1.38L12 4.37l-1.24.65.23-1.38-1-.98 1.39-.2z"/>
    <path d="M12 6.2c.95 0 1.6.62 1.6 1.45 0 .3-.08.55-.22.78l.95.42-1.05.2c-.25.38-.55.6-.85.75v.6h-.86v-.6c-.62-.3-1.17-.95-1.17-1.9 0-.95.7-1.7 1.6-1.7z"/>
    <path d="M10.6 10.3c-1.6-.2-3-1.1-4-2.4-.9-1.2-1.6-2.6-3.6-3.3.4.9.4 1.6.2 2.2.6.1 1 .5 1.2.9-.5.1-.9.4-1.1.8.7.1 1.2.5 1.4.9-.5.1-.9.4-1.1.9.8 0 1.4.3 1.8.8-.4.2-.7.6-.8 1 .9-.1 1.7.1 2.4.6 1.2.8 2.5 1 3.6.9z"/>
    <path d="M13.4 10.3c1.6-.2 3-1.1 4-2.4.9-1.2 1.6-2.6 3.6-3.3-.4.9-.4 1.6-.2 2.2-.6.1-1 .5-1.2.9.5.1.9.4 1.1.8-.7.1-1.2.5-1.4.9.5.1.9.4 1.1.9-.8 0-1.4.3-1.8.8.4.2.7.6.8 1-.9-.1-1.7.1-2.4.6-1.2.8-2.5 1-3.6.9z"/>
    <path d="M10.3 10.6h3.4v3.6c0 1.3-.8 2.3-1.7 2.8-.9-.5-1.7-1.5-1.7-2.8z"/>
    <path d="M10.6 17.2 12 17.9l1.4-.7.9 2.6-1.1-.4-.4 1.4-.8-.9-.8.9-.4-1.4-1.1.4z"/>
    <path d="M9.9 15.6c-.9.5-1.9.6-2.8.4l.5.8-.9.3c1.3.5 2.6.4 3.6-.3zM14.1 15.6c.9.5 1.9.6 2.8.4l-.5.8.9.3c-1.3.5-2.6.4-3.6-.3z"/>
  </svg>
);
/** Lion and Sun — used for the Persian Radio list. */
export const PersianIcon = (p: P) => (
  <svg {...base(p)} fill="currentColor" stroke="none">
    <circle cx="14.6" cy="4.4" r="1.9" />
    <g stroke="currentColor" strokeWidth="1" strokeLinecap="round"><path d="M17.00 5.39L18.02 5.82"/><path d="M15.59 6.80L16.02 7.82"/><path d="M13.61 6.80L13.18 7.82"/><path d="M12.20 5.39L11.18 5.82"/><path d="M12.20 3.41L11.18 2.98"/><path d="M13.61 2.00L13.18 0.98"/><path d="M15.59 2.00L16.02 0.98"/><path d="M17.00 3.41L18.02 2.98"/></g>
    <path d="M2 11.9L3 9.9L3.9 8.9L3.9 7.6L5.1 8L5.6 6.6L6.6 7.6L7.5 6.4L8.1 7.8L9.4 7.3L9.3 8.7L10.7 8.9L10 10.1L11.2 10.9L10.6 11.6L11.4 12.2H17.6C19 12.2 20 13.2 20 14.5V21H18.4L18 17.6H17L16.6 20.6H15.1L14.9 17.6H11.1L10.8 20.6H9.3L9.1 17.6L8.7 21H7.1V16.4L6.1 16.6L6.4 15.3L5.2 15.3L5.6 14.2L4.4 14L4.5 13.1L3.3 13.2L2.2 12.8Z" />
    <path d="M19.6 13.4c1.4-.3 1.9-1.6 2-3" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
    <path d="M21.7 8.2c.8.5 1.1 1.4.7 2.1-.4.6-1.3.7-1.8.2-.2-.9.4-1.8 1.1-2.3z" />
  </svg>
);
export const MoonIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
  </svg>
);
export const CopyIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="8" y="8" width="12" height="12" rx="2.5" />
    <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
  </svg>
);
export const CheckIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);
/** Circle with three arcs (stands for Spotify). */
export const SpotifyIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M7.5 9.6c3-1 6.4-.7 9 .8M8 12.6c2.5-.7 5.2-.4 7.3.8M8.6 15.4c1.9-.5 3.9-.3 5.5.6" />
  </svg>
);
/** Play button in a rounded rectangle (stands for YouTube Music). */
export const YoutubeIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="3" y="5.5" width="18" height="13" rx="3.5" />
    <path d="m10.5 9.5 4 2.5-4 2.5z" fill="currentColor" />
  </svg>
);
