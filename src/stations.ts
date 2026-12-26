export type Mood =
  | "coding" | "focus" | "lofi" | "jazz" | "classical" | "instrumental" | "medieval" | "hiphop" | "synthwave" | "ambient" | "noise" | "eclectic"
  | "electronic" | "game" | "postrock" | "soul" | "rock" | "world" | "persian" | "fallout" | "interstellar" | "scenes";

export type MetaSource =
  | { type: "azuracast"; url: string }
  | { type: "somafm"; channel: string }
  | { type: "radioparadise"; chan: number }
  | { type: "plaza" }
  | { type: "youtube" }
  | { type: "icy" }
  | { type: "tv" }
  | { type: "podcast" };

export interface Station {
  id: string;
  name: string;
  network: string;
  tagline: string;
  moods: Mood[];
  /** The user changed which moods this station is under (see "yorha.moodEdits"). */
  moodsEdited?: boolean;
  /** Audio stream URL (empty for YouTube stations). */
  stream: string;
  /** YouTube video id; when set the station plays through YouTube's embedded player. */
  youtube?: string;
  /** Live TV channel (IPTV): plays as video through the TV engine. */
  tv?: { url: string; userAgent?: string; referrer?: string; logo?: string; country?: string; groups?: string[]; geoBlocked?: boolean; quality?: string; tvgId?: string; epg?: string[] };
  /** A podcast episode: plays from where you left off, and can be paused and sought. */
  podcast?: { guid: string; episode: string; art?: string; duration?: number; feedUrl: string };
  meta: MetaSource;
  homepage: string;
  /** Station color: used for its generated artwork and as the accent when no cover art is available. */
  color: string;
  glyph: string;
  /** Added by the user. */
  custom?: boolean;
  /** Came from a live Radio Browser list (country sections). */
  directory?: boolean;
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

/**
 * Stations picked from the Radio Browser directory (radio-browser.info):
 * HTTPS streams that passed its latest availability check. Track titles come
 * from the stream's own ICY metadata.
 */
const directory = (
  id: string,
  name: string,
  network: string,
  tagline: string,
  moods: Mood[],
  stream: string,
  homepage: string,
  color: string,
  glyph: string,
): Station => ({ id, name, network, tagline, moods, stream, meta: { type: "icy" }, homepage, color, glyph });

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

/** Ogg streams (Fallout.fm) play on Windows and Linux; on systems that can't play them they're left out. */
const oggPlays = typeof Audio === "undefined" || new Audio().canPlayType('audio/ogg; codecs="vorbis"') !== "";
export const canPlay = (s: Station) => oggPlays || !/\.ogg(\?|$)/i.test(s.stream);

export const STATIONS: Station[] = [
  {
    id: "coderadio",
    name: "Code Radio",
    network: "freeCodeCamp",
    tagline: "24/7 music designed for coding",
    moods: ["coding", "focus", "lofi"],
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
  soma("defcon", "DEF CON Radio", "Music for hacking", ["coding", "focus", "synthwave"], "#c8423a", "DC"),
  soma("fluid", "Fluid", "Instrumental hip-hop & future soul", ["lofi", "focus"], "#3f74c9", "FL"),
  soma("deepspaceone", "Deep Space One", "Deep ambient electronic & space music", ["ambient", "interstellar"], "#5458c0", "DS"),
  soma("dronezone", "Drone Zone", "Atmospheric textures with minimal beats", ["ambient", "focus"], "#33739a", "DZ"),
  soma("sonicuniverse", "Sonic Universe", "Eclectic, modern takes on jazz", ["jazz", "focus"], "#3d6fa8", "SU"),
  soma("bossa", "Bossa Beyond", "Laid-back bossa nova, samba and jazz", ["jazz", "lofi"], "#c08a3a", "BB"),
  soma("secretagent", "Secret Agent", "Lounge and spy jazz for stylish focus", ["jazz", "focus"], "#4a4a5e", "SA"),
  soma("cliqhop", "cliqhop idm", "Blips and beeps over intelligent beats", ["coding", "focus"], "#2c8a7e", "CQ"),
  soma("vaporwaves", "Vaporwaves", "All vaporwave, all the time", ["synthwave", "lofi"], "#b8548d", "VW"),
  nightride("nightride", "Nightride FM", "Synthwave & retro electronic", ["synthwave"], "#b63b74", "NR"),
  nightride("chillsynth", "Chillsynth", "Chill synthwave & lofi synth", ["synthwave", "lofi"], "#7c5ac4", "CS"),
  nightride("datawave", "Datawave", "Glitchy, data-driven electronica", ["coding", "synthwave", "focus"], "#23887c", "DW"),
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
  // Coding
  directory("epic-workday", "Workday Lounge", "Epic Lounge", "Unobtrusive lounge for long work sessions", ["coding", "focus"], "https://stream.epic-lounge.com/workday-lounge", "https://www.epic-lounge.com/", "#4f6d7a", "WL"),
  // Classical
  directory("walm2", "WALM 2", "WALM", "Classical, warm and timeless (320k)", ["classical", "focus"], "https://icecast.walmradio.com:8443/walm2", "https://walmradio.com/", "#8a6d3b", "W2"),
  directory("klassik-radio", "Klassik Radio", "Klassik Radio · Germany", "Classical, film scores and lounge classics", ["classical"], "https://live.streams.klassikradio.de/klassikradio-deutschland/stream/mp3", "https://www.klassikradio.de/", "#7a3b4f", "KR"),
  directory("epic-classical", "Epic Classical", "Epic Classical", "Calm classical pieces for deep concentration", ["classical", "focus"], "https://stream.epic-classical.com/classical-music-for-sleep", "https://www.epic-classical.com/", "#5d4a8a", "EC"),
  // Hip-hop
  directory("ilove-rap", "US Rap & Hip-Hop", "I Love Radio", "US-only rap and hip-hop, non-stop", ["hiphop"], "https://ilm.stream12.radiohost.de/ilm_iloveusonlyrapradio_mp3-192", "https://www.iloveradio.de/", "#b33a3a", "HH"),
  directory("ilove-chillhop", "I Love Chillhop", "I Love Radio", "Laid-back chillhop beats", ["hiphop", "lofi", "coding"], "https://ilm.stream12.radiohost.de/ilm_ilovechillhop_mp3-192", "https://www.iloveradio.de/", "#3a7bb3", "CH"),
  directory("wefunk", "WEFUNK Radio", "WEFUNK", "Hip-hop and funk since 1996", ["hiphop", "soul", "eclectic"], "https://s-09.wefunkradio.com:8443/wefunk64.mp3", "https://www.wefunkradio.com/", "#c9772f", "WF"),
  // Noise & nature
  directory("brown-noise", "Brown Noise Radio", "Internet Radio", "Steady brown noise for focus", ["noise", "focus"], "https://uk1.internet-radio.com/proxy/brownnoise?mp=/stream;", "https://www.internet-radio.com/", "#6b4f3a", "BN"),
  directory("mynoise-nature", "Pure Nature", "myNoise", "Natural soundscapes without music", ["noise", "ambient"], "https://purenature-mynoise.radioca.st/stream", "https://mynoise.net/", "#3f7a4f", "PN"),
  directory("mynoise-zen", "Zen Garden", "myNoise", "Water, wind and gentle chimes", ["noise", "ambient"], "https://zengarden-mynoise.radioca.st/stream", "https://mynoise.net/", "#4f7a6d", "ZG"),
  directory("nature-rain", "Rain", "Nature Radio", "Rainfall, all day", ["noise", "ambient"], "https://maggie.torontocast.com:2020/stream/natureradiorain", "https://natureradio.org/", "#3d5a80", "RN"),
  // Electronic
  soma("beatblender", "Beat Blender", "Late-night deep house and downtempo", ["electronic", "focus"], "#3b5fb0", "BB"),
  soma("thetrip", "The Trip", "Progressive house and trance", ["electronic"], "#7a3fb0", "TT"),
  soma("dubstep", "Dub Step Beyond", "Dubstep, dub and deep bass", ["electronic"], "#2f6b5a", "DB"),
  // Video game music
  youtube("gamechops-lounge", "h3AMUun9tHk", "Video Game Study Lounge", "GameChops · YouTube", "Lofi and game music for study", ["game", "lofi", "coding"], "#5b4fc4", "GC"),
  youtube("radio-cutman", "HHNtPX5HMvk", "Radio Cutman", "Dj Cutman · YouTube", "Video game lofi and chill beats", ["game", "lofi"], "#3f8a6b", "RC"),
  youtube("vivivgm", "3Me11mlM7W4", "Video Game Music Radio", "ViviVGM · YouTube", "Game soundtracks for study and work", ["game"], "#c04f6b", "VG"),
  directory("zelerk-chiptune", "24/7 Chiptune Radio", "Zelerk", "Chiptune around the clock", ["game", "electronic"], "https://radio.zelerk.com/listen/chiptune/stream.mp3", "https://radio.zelerk.com/", "#2f9a8a", "8B"),
  directory("chiptune-adventures", "Chiptune Adventures", "PixelNatureWave", "Retro lofi chiptune and 16-bit", ["game", "lofi"], "https://a5.asurahosting.com:8150/radio.mp3", "https://a5.asurahosting.com/public/pixelnaturewave__chiptune_adventures_radio", "#4f7ac4", "CA"),
  directory("shmup-radio", "Shoot 'em Up Radio", "shmupradio.com", "Arcade shooter soundtracks (320k)", ["game"], "https://stream.shmupradio.com/320", "https://shmupradio.com/", "#b0472f", "SU"),
  directory("gameoverse", "Gameoverse Radio", "Gameoverse", "Game and anime soundtracks (320k)", ["game"], "https://radio.gameoverse.com/listen/gameoverse_radio/radio.mp3", "https://www.gameoverse.com/radio/", "#6b4fa8", "GV"),
  // Post-rock
  soma("n5md", "n5MD Radio", "Ambient, modern composition and post-rock", ["postrock", "ambient", "focus"], "#4a5a6b", "N5"),
  soma("digitalis", "Digitalis", "Digitally touched analog rock, calm", ["postrock", "rock"], "#5a6f8a", "DG"),
  // Soul & funk
  soma("7soul", "Seven Inch Soul", "Vintage soul from original 45s", ["soul"], "#b0602f", "7S"),
  // Rock & metal
  soma("metal", "Metal Detector", "From doom to prog, thrash to post", ["rock"], "#3a3a3a", "MD"),
  soma("seventies", "Left Coast 70s", "Mellow album rock from the Seventies", ["rock"], "#c0802f", "70"),
  soma("u80s", "Underground 80s", "Early 80s UK synthpop and new wave", ["rock", "synthwave"], "#a0408a", "80"),
  soma("indiepop", "Indie Pop Rocks!", "New and classic indie pop", ["rock"], "#d0583f", "IP"),
  // World
  soma("thistle", "ThistleRadio", "Celtic roots and branches", ["world", "medieval"], "#3f7a4a", "TR"),
  soma("suburbsofgoa", "Suburbs of Goa", "Desi-influenced Asian world beats", ["world"], "#c0603a", "SG"),
  soma("reggae", "Heavyweight Reggae", "Reggae, ska and rocksteady", ["world"], "#3f8a3f", "HR"),
  soma("tikitime", "Tiki Time", "Classic tiki and vintage island rhythms", ["world"], "#2f8a8a", "TK"),
  // Persian
  youtube("persian-instrumental", "ApOp8Rt_u-I", "Persian Instrumental", "Persian Focus Temple · YouTube", "Persian instrumental music for deep work", ["persian", "focus"], "#2f6b8a", "PI"),
  youtube("persian-trance", "I7wtna_yK78", "Persian Sufi Trance", "Persian Focus Temple · YouTube", "Slow Persian sounds for focus and calm", ["persian"], "#8a5a2f", "PT"),
  // Fallout: 1930s–60s American radio
  youtube("old-world-radio", "-e0ckCDh2sE", "Old World Radio", "Old World Radio 2 · YouTube", "Wasteland radio: 1940s and 50s classics", ["fallout"], "#6b7a2f", "OW"),
  youtube("oldies-another-room", "qrZL7xdgQvk", "Oldies in Another Room", "Nemo's Dreamscapes · YouTube", "Old records in the next room, and rain", ["fallout", "scenes"], "#7a6a4a", "OR"),
  youtube("vintage-evening-jazz", "AZRWixZJr-Y", "Vintage Evening Radio", "The Vintage Dreamers · YouTube", "1930s and 40s swing on vinyl", ["fallout", "jazz"], "#8a5a3a", "VE"),
  youtube("vintage-noir-jazz", "X6uPtUNOrPs", "Vintage Noir Jazz", "The Sunday Parlor · YouTube", "Slow 1940s jazz and vinyl crackle", ["fallout", "jazz"], "#4a3a2f", "VN"),
  soma("illstreet", "Illinois Street Lounge", "Bachelor pad, exotica and vintage music of tomorrow", ["jazz"], "#a07a3a", "IL"),
  // Wasteland radio: the songs the Fallout games play on their in-game stations, and 1930s–50s swing.
  directory("megaton-cafe", "Megaton Cafe Radio", "Megaton Cafe", "A wasteland jukebox: 1920s to 50s swing and big band", ["fallout", "jazz"], "http://us2.internet-radio.com:8443/stream", "https://www.megatoncaferadio.com/", "#5a6b2f", "MG"),
  directory("falloutfm-gnr", "Galaxy News Radio", "Fallout.fm", "The songs from Fallout 3's radio", ["fallout", "game"], "http://fallout.fm:8000/falloutfm2.ogg", "http://fallout.fm/", "#3f5a3a", "GN"),
  directory("falloutfm-rnv", "Radio New Vegas", "Fallout.fm", "The songs from Fallout: New Vegas's radio", ["fallout", "game"], "http://fallout.fm:8000/falloutfm3.ogg", "http://fallout.fm/", "#8a5a2a", "NV"),
  directory("falloutfm-dcr", "Diamond City Radio", "Fallout.fm", "The songs from Fallout 4's radio", ["fallout", "game"], "http://fallout.fm:8000/falloutfm6.ogg", "http://fallout.fm/", "#2f4a5a", "DC"),
  directory("pumpkin-1940s", "1940s Radio", "Pumpkin FM", "Big band, swing and old-time radio from the 1940s", ["fallout", "jazz"], "https://cast2.asurahosting.com/proxy/1940sradio/stream", "https://pumpkinfm.com/", "#7a4a3a", "40"),
  directory("walm-classic-vinyl", "Classic Vinyl HD", "WALM", "Big bands and crooners, 1930s to 60s (320k)", ["fallout", "jazz"], "https://icecast.walmradio.com:8443/classic", "https://walmradio.com/classic", "#6b5a3a", "CV"),
  // Interstellar
  soma("spacestation", "Space Station Soma", "Spaced-out ambient and mid-tempo electronica", ["interstellar", "electronic"], "#3a4a8a", "SS"),
  soma("missioncontrol", "Mission Control", "Ambient music with real NASA mission audio", ["interstellar", "ambient"], "#2f3f6b", "MC"),
  soma("synphaera", "Synphaera Radio", "Modern space and ambient electronic", ["interstellar", "ambient", "focus"], "#4a3f7a", "SY"),
  youtube("interstellar-suite", "TGysUwc_LEc", "Interstellar Suite", "View Escape · YouTube", "Deep-space ambient from a quiet cabin", ["interstellar", "scenes"], "#1f2f4a", "IS"),
  youtube("lost-in-deep-space", "Qtb20K6noho", "Lost in Deep Space", "View Escape · YouTube", "A slow journey through outer space", ["interstellar"], "#2a2f5a", "DS"),
  youtube("deep-space-suite", "ztIFFJnV0Lg", "Deep Space Suite", "View Escape · YouTube", "The hum of a starship in flight", ["interstellar", "scenes", "noise"], "#3a3f4f", "SH"),
  // Scenes: immersive places
  youtube("apocalypse-blizzard", "xkp2AOvxZ5c", "Apocalypse Blizzard", "Fantasy Ambience · YouTube", "Locked inside in a blizzard, emergency radio on", ["scenes", "fallout"], "#4a5560", "AB"),
  youtube("blizzard-fireplace", "orGNLuCHNtQ", "Blizzard & Fireplace", "Rainy Guy · YouTube", "Howling wind outside, a fire inside", ["scenes", "noise"], "#8a4f2f", "BF"),
  youtube("cyberpunk-rain", "WckzeouU2zY", "Neon City Rain", "Lofi Ambient · YouTube", "Heavy rain on a cyberpunk balcony", ["scenes", "lofi"], "#5a2f8a", "NC"),
  youtube("tokyo-rain-90s", "J6G-B1DoDAU", "Tokyo, 1990s, Raining", "The Last Cassette · YouTube", "Midnight rain and quiet lofi", ["scenes", "lofi"], "#2f5a7a", "TY"),
  youtube("polar-station", "BNjSqI8FKTk", "Dark Station: Polar Rift", "Ambient Outpost · YouTube", "A winter sci-fi outpost at night", ["scenes", "interstellar"], "#3a5a6b", "PR"),
  youtube("containment", "2T0bV1E6zxA", "Containment", "Ambient Outpost · YouTube", "Dark winter ambient", ["scenes", "ambient"], "#2f3a3f", "CT"),
  // Game worlds: quiet moments from The Last of Us, Life is Strange, GTA VI, NieR:Automata and Resident Evil.
  youtube("sr-tlou-sunset", "fFQaFiWEqAU", "Golden Sunset with Ellie", "Soft Respawn · YouTube", "The Last of Us: a soft breeze and Ellie's guitar", ["scenes", "game"], "#a0702f", "TL"),
  youtube("sr-tlou-rain", "yAv_7rUrq_4", "Quiet Rain, Warm Fire", "Soft Respawn · YouTube", "The Last of Us: rain, a fire and Ellie's walkman", ["scenes", "game"], "#5a4a3a", "EW"),
  youtube("sr-lis-truck", "9t6EhOEzeAo", "Inside Chloe's Truck", "Soft Respawn · YouTube", "Life is Strange: rain and old memories", ["scenes", "game"], "#4a5a6b", "LS"),
  youtube("sr-lis-dorm", "n7GQ0IdlVcY", "Max's Dorm Room", "Soft Respawn · YouTube", "Life is Strange: rain and a cup of coffee", ["scenes", "game"], "#6b5a7a", "MD"),
  youtube("sr-lis-arcadia", "Z1WUZbyJjHI", "Autumn Morning at Arcadia Bay", "Soft Respawn · YouTube", "Life is Strange: a cozy morning with Max", ["scenes", "game"], "#a05a3a", "AR"),
  youtube("sr-gta6-sunset", "hWiSeoundnQ", "A Quiet Sunset in Leonida", "Soft Respawn · YouTube", "GTA VI: gentle waves, no music", ["scenes", "game", "noise"], "#c06a4a", "LE"),
  youtube("gta6-rainy-vice", "HQvJ-AIxOz4", "Rainy Night in Vice City", "DayDream Gaming · YouTube", "GTA VI: a quiet walk in the rain", ["scenes", "game", "noise"], "#4a3a6b", "VC"),
  youtube("gta6-pause", "5PFvGeLAwRk", "GTA VI Pause Music", "Alien Worlds · YouTube", "An hour of the pause-menu soundscape", ["scenes", "game", "ambient"], "#8a3a6b", "G6"),
  youtube("nier-yorha-ambience", "tQ-31hv3N5s", "YoRHa Ambience", "Ambient Fantasy · YouTube", "NieR:Automata music to relax and study", ["scenes", "game", "focus"], "#6b6a5a", "2B"),
  youtube("nier-peaceful", "5fXpDS2u-Ek", "Peaceful NieR", "Sleepy Game Ambience · YouTube", "NieR:Automata and Replicant music and ambience", ["scenes", "game"], "#5a5a4a", "NR"),
  youtube("nier-chill-mix", "nPACM1xmAqg", "NieR Chill Mix", "Square Enix Music · YouTube", "An hour of NieR, mixed by DJ KRO", ["game", "scenes"], "#3a3a3a", "NX"),
  youtube("nier-piano-rain", "2hCLfuwGB-4", "NieR Piano in the Rain", "Square Enix Music · YouTube", "NieR piano collections on a rainy night", ["game", "scenes", "instrumental"], "#2f3f4f", "NP"),
  youtube("sr-re9-rainy", "a4FbpcC51S4", "Working Late on a Rainy Night", "Soft Respawn · YouTube", "Resident Evil: Grace's desk and the rain", ["scenes", "game"], "#3a2f2f", "RE"),
  youtube("claude-fm", "tRsQsTMvPNg", "Claude FM", "YouTube", "Music for coding with Claude", ["coding", "focus", "lofi"], "#c4623f", "C"),
  youtube("lofi-girl", "rFZHOHl-L8A", "Lofi Girl", "YouTube", "lofi hip hop radio, beats to relax/study to", ["lofi", "focus"], "#a0663c", "LG"),
  youtube("lofi-girl-synth", "4xDzrJKXOOY", "Synthwave Radio", "Lofi Girl · YouTube", "Synthwave beats to chill/game to", ["synthwave"], "#7b4fb8", "SR"),
  youtube("chillhop", "5yx6BWlEVcY", "Chillhop Radio", "YouTube", "Jazzy & lofi hip hop beats", ["lofi"], "#4f8a5b", "CH"),
  youtube("lofi-girl-jazz", "E2vONfzoyRI", "Jazz Lofi Radio", "Lofi Girl · YouTube", "Jazzy beats to chill/study to", ["jazz", "lofi"], "#9b5a3a", "JL"),
  youtube("lofi-girl-ambient", "S_MOd40zlYU", "Dark Ambient Radio", "Lofi Girl · YouTube", "Music to escape/dream to", ["ambient", "focus"], "#3c4f7a", "DA"),
  youtube("coffee-shop", "blAFxjhg62k", "Coffee Shop Radio", "STEEZYASFUCK · YouTube", "Chill lo-fi & jazzy beats", ["lofi", "coding"], "#8a6a45", "CS"),
  youtube("jazz-piano", "Dx5qFachd3A", "Relaxing Jazz Piano", "Cafe Music BGM · YouTube", "Slow jazz piano, around the clock", ["jazz", "focus"], "#6f4a6b", "JP"),
  youtube("tavern-music", "vK5VwVyxkbI", "Tavern Music", "Filip Lackovic · YouTube", "Instrumental medieval tavern music", ["medieval"], "#8a5a2b", "TM"),
  youtube("medieval-fantasy", "0p6UidTS7Ao", "Medieval Fantasy Tavern", "Daydreaming of Persephone · YouTube", "Lute, fiddle and fireplace", ["medieval"], "#6d4a2a", "MF"),
  youtube("celtic-woods", "zRit2u28bKU", "Celtic Woods", "The Celtic Folk Channel · YouTube", "Celtic harp & flute, no vocals", ["medieval", "instrumental"], "#3f6b45", "CW"),
  youtube("acoustic-guitar", "0R7O0hwYBTc", "Relaxing Acoustic Guitar", "Calm Seasons Guitar · YouTube", "Slow, calm acoustic guitar", ["instrumental", "focus"], "#9a6b3c", "AG"),
  youtube("ambient-rock", "uxKzgThH9Ms", "Ambient Guitar Rock", "Velvet Guitar Sky · YouTube", "Guitar-driven instrumental rock", ["instrumental"], "#4a4f8a", "GR"),
  youtube("slow-blues", "HzQnvF6smik", "Instrumental Blues", "Chicago Blues Radio · YouTube", "Slow blues for focus & night work", ["instrumental", "jazz"], "#2f4f7a", "IB"),
  youtube("classical-piano", "y6TZHLAzg5o", "Classical Piano & Fireplace", "Odd Eagle · YouTube", "Mozart, Chopin, Beethoven, Bach", ["classical", "focus"], "#7a5a2e", "CP"),
  // Essential Classics: long, calm classical mixes.
  youtube("ec-classical-focus", "LwTv8S5co5Q", "Classical Focus", "Essential Classics · YouTube", "Classical music for studying", ["classical", "focus"], "#6b4a2e", "CF"),
  youtube("ec-deep-focus", "uqtFjrDwL1E", "Deep Focus", "Essential Classics · YouTube", "Classical music for thinking", ["classical", "focus", "coding"], "#3a4a6b", "DF"),
  youtube("ec-morning-study", "usQvdsTRVgE", "Morning Study Session", "Essential Classics · YouTube", "Chopin, Grieg and Debussy for focus", ["classical", "focus"], "#8a6a3a", "MS"),
  youtube("ec-quiet-mornings", "ZBHTd3WU2To", "Quiet Mornings", "Essential Classics · YouTube", "Grieg, Bach, Schubert and Mozart", ["classical"], "#7a7a4a", "QM"),
  youtube("ec-writing", "q5ZEaPY98p8", "Classical Music for Writing", "Essential Classics · YouTube", "Rachmaninoff, Mozart and Tchaikovsky", ["classical", "focus"], "#5a3a4a", "CW"),
  youtube("ec-tchaikovsky", "js6zXgxk0cQ", "Best of Tchaikovsky", "Essential Classics · YouTube", "Swan Lake, the Nutcracker and more", ["classical"], "#6b2f3a", "TC"),
  youtube("ec-bach", "rU90XOXo7WA", "Best of Bach", "Essential Classics · YouTube", "Fifteen essential pieces", ["classical"], "#4a3a2a", "BA"),
  youtube("ec-chopin", "fFPLd2m51Hk", "Chopin: The Best Piano Pieces", "Essential Classics · YouTube", "Nocturnes, études, preludes and ballades", ["classical", "instrumental"], "#2f3a4a", "CH"),
  youtube("ec-chopin-focus", "OYifjZ8jLQs", "Chopin for Study and Focus", "Essential Classics · YouTube", "Three hours of calm piano", ["classical", "focus"], "#3a4f5a", "CS"),
  youtube("ec-mozart", "il6RqTSw0tY", "4 Hours of Mozart", "Essential Classics · YouTube", "Mozart's greatest works", ["classical"], "#8a5a2a", "MZ"),
];

export const MOODS: Mood[] = [
  "coding", "focus", "lofi", "jazz", "classical", "instrumental", "medieval", "hiphop", "synthwave", "ambient", "noise", "eclectic",
  "electronic", "game", "postrock", "soul", "rock", "world", "persian", "fallout", "interstellar", "scenes",
];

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
