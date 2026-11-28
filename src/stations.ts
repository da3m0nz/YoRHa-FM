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
  /** Station color: used for its generated artwork and as the accent when no cover art is available. */
  color: string;
  glyph: string;
}

const soma = (
  channel: string,
  name: string,
  tagline: string,
  moods: Mood[],
  color: string,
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
  color,
  glyph,
});

const nightride = (
  slug: string,
  name: string,
  tagline: string,
  moods: Mood[],
  color: string,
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
  color,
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
    color: "#2f6fde",
    glyph: "</>",
  },
  soma("groovesalad", "Groove Salad", "Ambient & downtempo beats and grooves", ["focus", "ambient"], "#2f8f62", "GS"),
  soma("defcon", "DEF CON Radio", "Music for hacking", ["focus", "synthwave"], "#c8423a", "DC"),
  soma("fluid", "Fluid", "Instrumental hip-hop & future soul", ["lofi", "focus"], "#3f74c9", "FL"),
  soma("deepspaceone", "Deep Space One", "Deep ambient electronic & space music", ["ambient"], "#5458c0", "DS"),
  soma("dronezone", "Drone Zone", "Atmospheric textures with minimal beats", ["ambient", "focus"], "#33739a", "DZ"),
  soma("vaporwaves", "Vaporwaves", "All vaporwave, all the time", ["synthwave", "lofi"], "#b8548d", "VW"),
  nightride("nightride", "Nightride FM", "Synthwave & retro electronic", ["synthwave"], "#b63b74", "NR"),
  nightride("chillsynth", "Chillsynth", "Chill synthwave & lofi synth", ["synthwave", "lofi"], "#7c5ac4", "CS"),
  nightride("datawave", "Datawave", "Glitchy, data-driven electronica", ["synthwave", "focus"], "#23887c", "DW"),
  {
    id: "plaza",
    name: "Nightwave Plaza",
    network: "Plaza One",
    tagline: "Vaporwave & future funk around the clock",
    moods: ["synthwave", "lofi"],
    stream: "https://radio.plaza.one/mp3",
    meta: { type: "plaza" },
    homepage: "https://plaza.one/",
    color: "#c4558f",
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
    color: "#c0802a",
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
    color: "#c95b33",
    glyph: "RP",
  },
];

export const MOODS: Mood[] = ["focus", "lofi", "synthwave", "ambient", "eclectic"];
