export type RGB = [number, number, number];

export function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h /= 6;
  return [h * 360, s, l];
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Is the color colorful enough to be used as an accent? */
export const isColorful = (rgb: RGB) => rgbToHsl(rgb)[1] > 0.12;

/**
 * CSS variables for one accent color, tuned for readable text on light and dark
 * backgrounds (lightness fixed per scheme, saturation kept moderate).
 */
export function accentVars(rgb: RGB): React.CSSProperties {
  const [h, s] = rgbToHsl(rgb);
  const sat = clamp(s, 0.4, 0.75) * 100;
  return {
    "--accent-light": `hsl(${h.toFixed(0)} ${sat.toFixed(0)}% 40%)`,
    "--accent-dark": `hsl(${h.toFixed(0)} ${sat.toFixed(0)}% 68%)`,
  } as React.CSSProperties;
}

/** Average color of an image, weighted toward saturated, mid-tone pixels. */
export function dominantColor(img: HTMLImageElement): RGB | null {
  const size = 32;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, size, size);
  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, size, size).data;
  } catch {
    return null; // cross-origin image
  }
  let r = 0, g = 0, b = 0, total = 0;
  for (let i = 0; i < data.length; i += 4) {
    const pr = data[i], pg = data[i + 1], pb = data[i + 2];
    const max = Math.max(pr, pg, pb);
    const min = Math.min(pr, pg, pb);
    const sat = max === 0 ? 0 : (max - min) / max;
    const mid = 1 - Math.abs(max / 255 - 0.6);
    const w = sat * sat * mid + 0.002;
    r += pr * w;
    g += pg * w;
    b += pb * w;
    total += w;
  }
  return total ? [r / total, g / total, b / total] : null;
}
