import type { RGB } from "./color";

/**
 * Share cards: a picture of a track, or of a few lines of its lyrics, drawn
 * on a canvas (1080×1350, the portrait size social apps use). The footer
 * says it came from YoRHa FM.
 */
export interface CardInput {
  title: string;
  artist: string;
  station: string;
  /** Same-origin image URL (a blob URL inside the app). */
  cover?: string;
  /** Station color + glyph: the placeholder when there's no cover. */
  color: RGB;
  glyph: string;
  /** Lyrics lines; none makes a track card. */
  lines?: string[];
  label: string;
  footer: string;
  /** A listening recap instead of a track (all text already in the reader's language). */
  recap?: {
    heading: string;
    big: string;
    bigLabel: string;
    lists: { label: string; items: string[] }[];
    facts: { label: string; value: string }[];
  };
}

const W = 1080;
/** Track cards are 4:5. Lyrics cards grow with their text between 5:4 and 4:5 (the range social apps take as-is). */
const TRACK_H = 1350;
const LYRICS_MIN_H = 864;
const LYRICS_MAX_H = 1350;
const LYRICS_TOP = 96 + 132 + 90; // padding + cover + gap
const LYRICS_BOTTOM = 96 + 120; // footer + padding
const PAD = 96;
const SANS = '"Inter Variable", "Vazirmatn Variable", sans-serif';
const SERIF = '"Source Serif 4 Variable", "Doran", Georgia, serif';
const RTL = /[֐-ࣿיִ-ﻼ]/;

function hsl([r, g, b]: RGB): [number, number, number] {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [h * 60, s * 100, l * 100];
}

async function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Cover art, or a tile in the station's color with its initials. */
async function drawCover(ctx: CanvasRenderingContext2D, input: CardInput, x: number, y: number, size: number, radius: number) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = size * 0.12;
  ctx.shadowOffsetY = size * 0.04;
  roundRect(ctx, x, y, size, size, radius);
  ctx.fillStyle = `rgb(${input.color.join(",")})`;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, x, y, size, size, radius);
  ctx.clip();
  const img = input.cover ? await loadImage(input.cover) : null;
  if (img) {
    const s = Math.min(img.width, img.height);
    ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, x, y, size, size);
  } else {
    const [h, sat] = hsl(input.color);
    const g = ctx.createLinearGradient(x, y, x + size, y + size);
    g.addColorStop(0, `hsl(${h} ${Math.max(35, sat)}% 46%)`);
    g.addColorStop(1, `hsl(${h + 30} ${Math.max(35, sat)}% 28%)`);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.font = `700 ${Math.round(size * 0.3)}px ${SANS}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(input.glyph, x + size / 2, y + size / 2);
  }
  ctx.restore();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const words = text.split(/\s+/);
  const out: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > width && line) {
      out.push(line);
      line = w;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

function fitText(ctx: CanvasRenderingContext2D, text: string, font: (size: number) => string, size: number, max: number) {
  let s = size;
  ctx.font = font(s);
  while (ctx.measureText(text).width > max && s > 20) ctx.font = font((s -= 2));
  let t = text;
  if (ctx.measureText(t).width > max) {
    while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
    t += "…";
  }
  return t;
}

function setDir(ctx: CanvasRenderingContext2D, text: string) {
  ctx.direction = RTL.test(text) ? "rtl" : "ltr";
}

export async function renderShareCard(input: CardInput): Promise<Blob> {
  // Canvas text doesn't trigger web-font loading: load the faces we draw with first.
  await Promise.all(
    ['600 40px "Inter Variable"', '700 40px "Inter Variable"', '500 40px "Inter Variable"', '500 40px "Source Serif 4 Variable"', 'italic 500 40px "Source Serif 4 Variable"', '600 40px "Vazirmatn Variable"'].map((f) =>
      document.fonts.load(f).catch(() => []),
    ),
  );
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  let ctx = canvas.getContext("2d")!;

  // Lyrics: pick the type size for the number of lines, then size the card to the text.
  let lyric: { size: number; lines: string[] } | null = null;
  let H = TRACK_H;
  if (input.lines?.length) {
    const chosen = input.lines.slice(0, 6);
    const maxW = W - PAD * 2;
    const START = [0, 80, 70, 62, 56, 50, 46];
    const room = LYRICS_MAX_H - LYRICS_TOP - LYRICS_BOTTOM;
    let size = START[chosen.length];
    let wrapped: string[] = [];
    for (; size >= 32; size -= 2) {
      ctx.font = `600 ${size}px ${SANS}`;
      wrapped = chosen.flatMap((l) => wrap(ctx, l, maxW));
      if (wrapped.length * size * 1.3 <= room) break;
    }
    const block = wrapped.length * size * 1.3;
    // Breathing room around the text grows a little with the card.
    H = Math.round(Math.min(LYRICS_MAX_H, Math.max(LYRICS_MIN_H, LYRICS_TOP + block + LYRICS_BOTTOM + 80)));
    lyric = { size, lines: wrapped };
  }
  canvas.height = H;
  ctx = canvas.getContext("2d")!;
  const [h, s] = hsl(input.color);
  const sat = Math.max(30, Math.min(70, s));

  // Background: the track's color, deep and soft, with a glow from the top corner.
  const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
  bg.addColorStop(0, `hsl(${h} ${sat}% 34%)`);
  bg.addColorStop(1, `hsl(${h + 25} ${sat}% 14%)`);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.15, H * 0.05, 0, W * 0.15, H * 0.05, W * 0.9);
  glow.addColorStop(0, "rgba(255,255,255,0.16)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  const white = (a: number) => `rgba(255,255,255,${a})`;

  if (input.recap) {
    // Recap card: the period, the big number, top lists and a few facts.
    const r = input.recap;
    ctx.textAlign = "left";
    const rtl = RTL.test(r.heading);
    const x0 = rtl ? W - PAD : PAD;
    ctx.textAlign = rtl ? "right" : "left";
    ctx.direction = rtl ? "rtl" : "ltr";
    ctx.fillStyle = white(0.7);
    ctx.font = `600 30px ${SANS}`;
    ctx.fillText(input.label, x0, PAD + 30);
    ctx.fillStyle = white(1);
    ctx.font = `500 76px ${SERIF}`;
    ctx.fillText(fitText(ctx, r.heading, (z) => `500 ${z}px ${SERIF}`, 76, W - PAD * 2), x0, PAD + 130);
    ctx.font = `600 150px ${SANS}`;
    ctx.fillText(r.big, x0, PAD + 310);
    ctx.fillStyle = white(0.72);
    ctx.font = `500 34px ${SANS}`;
    ctx.fillText(r.bigLabel, x0, PAD + 365);
    let y = PAD + 470;
    const colW = (W - PAD * 2 - 60) / 2;
    r.lists.slice(0, 2).forEach((list, col) => {
      const cx = rtl ? W - PAD - col * (colW + 60) : PAD + col * (colW + 60);
      ctx.fillStyle = white(0.6);
      ctx.font = `600 26px ${SANS}`;
      ctx.fillText(list.label.toUpperCase(), cx, y);
      list.items.slice(0, 3).forEach((item, i) => {
        ctx.fillStyle = white(1);
        ctx.font = `600 38px ${SANS}`;
        const text = fitText(ctx, `${i + 1}. ${item}`, (z) => `600 ${z}px ${SANS}`, 38, colW);
        ctx.fillText(text, cx, y + 62 + i * 58);
      });
      if (!list.items.length) {
        ctx.fillStyle = white(0.5);
        ctx.font = `500 32px ${SANS}`;
        ctx.fillText("—", cx, y + 62);
      }
    });
    y += 300;
    ctx.fillStyle = white(0.12);
    ctx.fillRect(PAD, y - 50, W - PAD * 2, 2);
    const fw = (W - PAD * 2) / Math.max(1, r.facts.length);
    r.facts.forEach((f, i) => {
      const fx = rtl ? W - PAD - i * fw : PAD + i * fw;
      ctx.fillStyle = white(0.6);
      ctx.font = `600 24px ${SANS}`;
      ctx.fillText(f.label.toUpperCase(), fx, y + 10);
      ctx.fillStyle = white(1);
      ctx.font = `600 46px ${SANS}`;
      ctx.fillText(fitText(ctx, f.value, (z) => `600 ${z}px ${SANS}`, 46, fw - 20), fx, y + 70);
    });
  } else if (input.lines?.length) {
    // Lyrics card: small cover and track at the top, the chosen lines large.
    const cover = 132;
    await drawCover(ctx, input, PAD, PAD, cover, 18);
    const tx = PAD + cover + 32;
    const tw = W - tx - PAD;
    ctx.fillStyle = white(1);
    setDir(ctx, input.title);
    ctx.fillText(fitText(ctx, input.title, (z) => `700 ${z}px ${SANS}`, 46, tw), tx, PAD + 58);
    ctx.fillStyle = white(0.72);
    setDir(ctx, input.artist);
    ctx.fillText(fitText(ctx, input.artist, (z) => `500 ${z}px ${SANS}`, 36, tw), tx, PAD + 108);

    const top = LYRICS_TOP;
    const bottom = H - LYRICS_BOTTOM;
    const { size } = lyric!;
    let wrapped = lyric!.lines;
    const lh = size * 1.3;
    const maxLines = Math.floor((bottom - top) / lh);
    if (wrapped.length > maxLines) wrapped = [...wrapped.slice(0, maxLines - 1), `${wrapped[maxLines - 1]}…`];
    // Centre the lines between the track and the footer (a touch above the middle).
    let y = top + Math.max(0, (bottom - top - wrapped.length * lh) * 0.42) + size;
    // (Resizing the canvas reset its state: set the lyric font again.)
    ctx.font = `600 ${size}px ${SANS}`;
    ctx.fillStyle = white(1);
    for (const l of wrapped) {
      setDir(ctx, l);
      ctx.textAlign = "left";
      ctx.fillText(l, PAD, y);
      y += lh;
    }
  } else {
    // Track card: big cover, then the track.
    const cover = 720;
    const cx = (W - cover) / 2;
    // (H is TRACK_H here.)
    await drawCover(ctx, input, cx, 150, cover, 36);
    ctx.textAlign = "center";
    ctx.fillStyle = white(0.6);
    ctx.font = `600 26px ${SANS}`;
    ctx.fillText(input.label.toUpperCase(), W / 2, 150 + cover + 78);
    ctx.fillStyle = white(1);
    setDir(ctx, input.title);
    ctx.fillText(fitText(ctx, input.title, (z) => `700 ${z}px ${SANS}`, 64, W - PAD * 2), W / 2, 150 + cover + 150);
    ctx.fillStyle = white(0.75);
    setDir(ctx, input.artist);
    ctx.fillText(fitText(ctx, input.artist, (z) => `500 ${z}px ${SANS}`, 42, W - PAD * 2), W / 2, 150 + cover + 210);
    ctx.fillStyle = white(0.5);
    setDir(ctx, input.station);
    ctx.fillText(fitText(ctx, input.station, (z) => `500 ${z}px ${SANS}`, 30, W - PAD * 2), W / 2, 150 + cover + 258);
  }

  // Footer: the app icon, name, and where this came from.
  ctx.direction = "ltr";
  ctx.textAlign = "left";
  const fy = H - PAD;
  const icon = await loadImage(import.meta.env.BASE_URL + "icon.svg");
  if (icon) ctx.drawImage(icon, PAD - 8, fy - 58, 72, 72);
  ctx.fillStyle = white(1);
  ctx.font = `500 38px ${SERIF}`;
  ctx.fillText("YoRHa", PAD + 76, fy - 12);
  const yw = ctx.measureText("YoRHa ").width;
  ctx.font = `italic 500 38px ${SERIF}`;
  ctx.fillStyle = white(0.85);
  ctx.fillText("FM", PAD + 76 + yw, fy - 12);
  ctx.fillStyle = white(0.55);
  ctx.font = `500 24px ${SANS}`;
  ctx.textAlign = "right";
  setDir(ctx, input.footer);
  ctx.fillText(input.footer, W - PAD, fy - 14);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("canvas"))), "image/png"));
}
