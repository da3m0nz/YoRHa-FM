export type Mood = "focus" | "lofi" | "jazz" | "synthwave" | "ambient" | "eclectic";

export type MetaSource =
  | { type: "azuracast"; url: string }
  | { type: "somafm"; channel: string }
  | { type: "radioparadise"; chan: number }
  | { type: "plaza" }
  | { type: "youtube" }
  | { type: "icy" };

export interface Station {
  id: string;
  name: string;
  network: string;
  tagline: string;
  moods: Mood[];
  /** Audio stream URL (empty for YouTube stations). */
  stream: string;
  /** YouTube video id; when set the station plays through YouTube's embedded player. */
  youtube?: string;
  meta: MetaSource;
  homepage: string;
  /** Station color: used for its generated artwork and as the accent when no cover art is available. */
  color: string;
  glyph: string;
  /** Added by the user. */
  custom?: boolean;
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

const youtube = (
  id: string,
  videoId: string,
  name: string,
  network: string,
  tagline: string,
  moods: Mood[],
  color: string,
  glyph: string,
): Station => ({
  id: `yt-${id}`,
  name,
  network,
  tagline,
  moods,
  stream: "",
  youtube: videoId,
  meta: { type: "youtube" },
  homepage: `https://www.youtube.com/watch?v=${videoId}`,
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
  soma("sonicuniverse", "Sonic Universe", "Eclectic, modern takes on jazz", ["jazz", "focus"], "#3d6fa8", "SU"),
  soma("bossa", "Bossa Beyond", "Laid-back bossa nova, samba and jazz", ["jazz", "lofi"], "#c08a3a", "BB"),
  soma("secretagent", "Secret Agent", "Lounge and spy jazz for stylish focus", ["jazz", "focus"], "#4a4a5e", "SA"),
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
  youtube("claude-fm", "tRsQsTMvPNg", "Claude FM", "YouTube", "Music for coding with Claude", ["focus", "lofi"], "#c4623f", "C"),
  youtube("lofi-girl", "jfKfPfyJRdk", "Lofi Girl", "YouTube", "lofi hip hop radio, beats to relax/study to", ["lofi", "focus"], "#a0663c", "LG"),
  youtube("lofi-girl-synth", "4xDzrJKXOOY", "Synthwave Radio", "Lofi Girl · YouTube", "Synthwave beats to chill/game to", ["synthwave"], "#7b4fb8", "SR"),
  youtube("chillhop", "5yx6BWlEVcY", "Chillhop Radio", "YouTube", "Jazzy & lofi hip hop beats", ["lofi"], "#4f8a5b", "CH"),
];

export const MOODS: Mood[] = ["focus", "lofi", "jazz", "synthwave", "ambient", "eclectic"];

const YT_PATTERNS = [
  /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|live\/|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/,
];

/** Extract a YouTube video id from a link, or null when it isn't a YouTube link. */
export function youtubeId(url: string): string | null {
  for (const re of YT_PATTERNS) {
    const m = url.match(re);
    if (m) return m[1];
  }
  return null;
}

const CUSTOM_COLORS = ["#c4623f", "#3f74c9", "#2f8f62", "#7c5ac4", "#b8548d", "#c0802a", "#23887c"];

/** Build a station from a user-supplied name and link (YouTube or a direct audio stream). */
export function customStation(name: string, url: string): Station | null {
  const trimmed = url.trim();
  const vid = youtubeId(trimmed);
  if (!vid && !/^https?:\/\/\S+$/i.test(trimmed)) return null;
  const label = name.trim() || (vid ? "YouTube" : new URL(trimmed).hostname);
  const id = `custom-${Date.now().toString(36)}`;
  const glyph = label.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "♪";
  const color = CUSTOM_COLORS[Math.floor(Math.random() * CUSTOM_COLORS.length)];
  if (vid) {
    return { ...youtube(id, vid, label, "YouTube", "", [], color, glyph), id, custom: true };
  }
  return {
    id,
    name: label,
    network: new URL(trimmed).hostname.replace(/^www\./, ""),
    tagline: "",
    moods: [],
    stream: trimmed,
    meta: { type: "icy" },
    homepage: trimmed,
    color,
    glyph,
    custom: true,
  };
}
