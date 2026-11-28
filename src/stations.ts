export type Mood = "focus" | "lofi" | "synthwave" | "ambient" | "eclectic";

export type MetaSource =
  | { type: "azuracast"; url: string }
  | { type: "somafm"; channel: string }
  | { type: "radioparadise"; chan: number }
  | { type: "plaza" }
  | { type: "icy" };

export interface Station {
  id: string;
  name: string;
  network: string;
  tagline: string;
  moods: Mood[];
  stream: string;
  meta: MetaSource;
  homepage: string;
  /** Two neon colors used for the station's generated artwork and the UI accent. */
  colors: [string, string];
  glyph: string;
}

const soma = (
  channel: string,
  name: string,
  tagline: string,
  moods: Mood[],
  colors: [string, string],
  glyph: string,
): Station => ({
  id: `somafm-${channel}`,
  name,
  network: "SomaFM",
  tagline,
  moods,
  stream: `https://ice1.somafm.com/${channel}-128-mp3`,
  meta: { type: "somafm", channel },
  homepage: `https://somafm.com/${channel}/`,
  colors,
  glyph,
});

const nightride = (
  slug: string,
  name: string,
  tagline: string,
  moods: Mood[],
  colors: [string, string],
  glyph: string,
): Station => ({
  id: `nightride-${slug}`,
  name,
  network: "Nightride FM",
  tagline,
  moods,
  stream: `https://stream.nightride.fm/${slug}.mp3`,
  meta: { type: "icy" },
  homepage: "https://nightride.fm/",
  colors,
  glyph,
});

export const STATIONS: Station[] = [
  {
    id: "coderadio",
    name: "Code Radio",
    network: "freeCodeCamp",
    tagline: "24/7 music designed for coding",
    moods: ["focus", "lofi"],
    stream: "https://coderadio-admin-v2.freecodecamp.org/listen/coderadio/radio.mp3",
    meta: {
      type: "azuracast",
      url: "https://coderadio-admin-v2.freecodecamp.org/api/nowplaying_static/coderadio.json",
    },
    homepage: "https://coderadio.freecodecamp.org/",
    colors: ["#00f0ff", "#7c3aed"],
    glyph: "</>",
  },
  soma("groovesalad", "Groove Salad", "Ambient & downtempo beats and grooves", ["focus", "ambient"], ["#22d3ee", "#10b981"], "GS"),
  soma("defcon", "DEF CON Radio", "Music for hacking", ["focus", "synthwave"], ["#ff2d55", "#7c3aed"], "DC"),
  soma("fluid", "Fluid", "Instrumental hip-hop & future soul", ["lofi", "focus"], ["#38bdf8", "#a855f7"], "FL"),
  soma("deepspaceone", "Deep Space One", "Deep ambient electronic & space music", ["ambient"], ["#6366f1", "#0ea5e9"], "DS"),
  soma("dronezone", "Drone Zone", "Atmospheric textures with minimal beats", ["ambient", "focus"], ["#0ea5e9", "#1e3a8a"], "DZ"),
  soma("vaporwaves", "Vaporwaves", "All vaporwave, all the time", ["synthwave", "lofi"], ["#f472b6", "#22d3ee"], "VW"),
  nightride("nightride", "Nightride FM", "Synthwave & retro electronic", ["synthwave"], ["#ff00aa", "#7c3aed"], "NR"),
  nightride("chillsynth", "Chillsynth", "Chill synthwave & lofi synth", ["synthwave", "lofi"], ["#c084fc", "#22d3ee"], "CS"),
  nightride("datawave", "Datawave", "Glitchy, data-driven electronica", ["synthwave", "focus"], ["#00ff9d", "#0891b2"], "DW"),
  {
    id: "plaza",
    name: "Nightwave Plaza",
    network: "Plaza One",
    tagline: "Vaporwave & future funk around the clock",
    moods: ["synthwave", "lofi"],
    stream: "https://radio.plaza.one/mp3",
    meta: { type: "plaza" },
    homepage: "https://plaza.one/",
    colors: ["#ff71ce", "#01cdfe"],
    glyph: "NP",
  },
  {
    id: "rp-mellow",
    name: "Mellow Mix",
    network: "Radio Paradise",
    tagline: "Hand-curated, mellow and eclectic",
    moods: ["eclectic", "ambient"],
    stream: "https://stream.radioparadise.com/mellow-320",
    meta: { type: "radioparadise", chan: 1 },
    homepage: "https://radioparadise.com/",
    colors: ["#f59e0b", "#ef4444"],
    glyph: "RP",
  },
  {
    id: "rp-main",
    name: "Main Mix",
    network: "Radio Paradise",
    tagline: "Eclectic, listener-supported radio",
    moods: ["eclectic"],
    stream: "https://stream.radioparadise.com/aac-320",
    meta: { type: "radioparadise", chan: 0 },
    homepage: "https://radioparadise.com/",
    colors: ["#fb923c", "#db2777"],
    glyph: "RP",
  },
];

export const MOODS: Mood[] = ["focus", "lofi", "synthwave", "ambient", "eclectic"];
