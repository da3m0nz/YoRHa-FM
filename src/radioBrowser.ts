/**
 * Live station lists from the Radio Browser directory (https://www.radio-browser.info),
 * a free, community-maintained index of internet radio that checks every station regularly.
 */
import type { Mood, Station } from "./stations";
import { fetchJson } from "./platform";

export interface CountryList {
  id: string;
  /** Radio Browser queries; results are merged and de-duplicated. */
  queries: string[];
  code: string;
}

export const COUNTRY_LISTS: CountryList[] = [
  { id: "US", code: "US", queries: ["countrycode=US"] },
  // Persian: stations in Iran plus Persian-language stations broadcasting from abroad.
  { id: "IR", code: "IR", queries: ["countrycode=IR", "language=persian"] },
];

const SERVERS = ["https://de1.api.radio-browser.info", "https://de2.api.radio-browser.info", "https://fi1.api.radio-browser.info"];
const PLAYABLE_CODECS = new Set(["MP3", "AAC", "AAC+"]);
const CACHE_MS = 6 * 60 * 60 * 1000;
const PALETTE = ["#3f74c9", "#2f8f62", "#c8423a", "#7c5ac4", "#b8548d", "#c0802a", "#23887c", "#5458c0", "#c4623f", "#33739a"];

interface RBStation {
  stationuuid: string;
  name: string;
  url_resolved: string;
  homepage: string;
  tags: string;
  country: string;
  countrycode: string;
  state: string;
  codec: string;
  votes: number;
  lastcheckok: number;
  hls: number;
}

const hashIndex = (s: string, n: number) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % n;
};

function glyphOf(name: string) {
  const words = name
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const g = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "♪").slice(0, 2);
  return g.toUpperCase();
}

const regionNames = (() => {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" });
  } catch {
    return null;
  }
})();

/** Short, standard country names ("Iran", not "Islamic Republic Of Iran"). */
const countryName = (s: RBStation) => (s.countrycode && regionNames?.of(s.countrycode.toUpperCase())) || s.country;

/** Guess moods from the directory's free-form tags (used for the cover motif and search). */
const TAG_MOODS: [RegExp, Mood][] = [
  [/jazz|swing|bossa|blues/, "jazz"],
  [/classical|baroque|opera|symphon|piano/, "classical"],
  [/hip ?hop|rap|r&b|rnb|urban/, "hiphop"],
  [/lo-?fi|chillhop/, "lofi"],
  [/synth|retro|80s|vapor/, "synthwave"],
  [/ambient|chill|lounge|relax|meditation|sleep/, "ambient"],
  [/nature|noise|rain/, "noise"],
];
function inferMoods(name: string, tags: string[]): Mood[] {
  const text = `${name} ${tags.join(" ")}`.toLowerCase();
  const moods = TAG_MOODS.filter(([re]) => re.test(text)).map(([, m]) => m);
  return [...new Set(moods)].slice(0, 2);
}

function toStation(s: RBStation): Station {
  const name = s.name.trim().replace(/\s+/g, " ");
  const tags = s.tags
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  return {
    id: `rb-${s.stationuuid}`,
    name,
    network: [s.state, countryName(s)].filter(Boolean).join(", ") || "Radio Browser",
    tagline: tags.slice(0, 3).join(" · "),
    moods: inferMoods(name, tags),
    stream: s.url_resolved,
    meta: { type: "icy" },
    homepage: s.homepage?.startsWith("http") ? s.homepage : `https://www.radio-browser.info/history/${s.stationuuid}`,
    color: PALETTE[hashIndex(s.stationuuid, PALETTE.length)],
    glyph: glyphOf(name),
    directory: true,
  };
}

async function query(params: string): Promise<RBStation[]> {
  let lastError: unknown;
  for (const server of SERVERS) {
    try {
      return await fetchJson<RBStation[]>(`${server}/json/stations/search?${params}&hidebroken=true&order=votes&reverse=true&limit=80`);
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
}

/** The most-voted working stations for a country list, cached for a few hours. */
export async function fetchCountry(list: CountryList): Promise<Station[]> {
  const key = `yorha.rb.v3.${list.id}`;
  try {
    const cached = JSON.parse(localStorage.getItem(key) ?? "null");
    if (cached && Date.now() - cached.at < CACHE_MS && Array.isArray(cached.stations)) return cached.stations;
  } catch {
    /* ignore */
  }
  const results = (await Promise.all(list.queries.map(query))).flat();
  const seen = new Set<string>();
  const stations = results
    .filter((s) => s.lastcheckok === 1 && !s.hls && PLAYABLE_CODECS.has(s.codec.toUpperCase()) && /^https?:\/\//.test(s.url_resolved))
    .sort((a, b) => b.votes - a.votes)
    .filter((s) => {
      const k = s.name.trim().toLowerCase();
      if (seen.has(k) || seen.has(s.url_resolved)) return false;
      seen.add(k);
      seen.add(s.url_resolved);
      return true;
    })
    .slice(0, 40)
    .map(toStation);
  localStorage.setItem(key, JSON.stringify({ at: Date.now(), stations }));
  return stations;
}
