// HSL/OKLCH 색상 변환 및 조작 유틸리티
// 코어 변환은 lib/color-core.ts에서 가져오고, HSL/Lab/APCA를 추가

import {
  hexToRgbTuple,
  rgbToHex,
  srgbToLinear,
  hexToOklch as coreHexToOklch,
  oklchToHex as coreOklchToHex,
} from '../lib/color';

// ========== Types ==========

export interface HSL {
  h: number; // 0-360
  s: number; // 0-1
  l: number; // 0-1
}

export interface OKLCH {
  L: number; // 0-1
  C: number; // 0-~0.4
  H: number; // 0-360
}

// ========== RGB <-> HSL ==========

function rgbToHsl(r: number, g: number, b: number): HSL {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l < 0.5 ? d / (max + min) : d / (2 - max - min);
    if (r === max) h = (g - b) / d;
    else if (g === max) h = 2 + (b - r) / d;
    else h = 4 + (r - g) / d;
    h *= 60;
    if (h < 0) h += 360;
  }

  return { h, s, l };
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) return [l, l, l];

  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (6 * t < 1) return p + (q - p) * 6 * t;
    if (2 * t < 1) return q;
    if (3 * t < 2) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hNorm = h / 360;

  return [
    Math.round(hue2rgb(p, q, hNorm + 1 / 3) * 255) / 255,
    Math.round(hue2rgb(p, q, hNorm) * 255) / 255,
    Math.round(hue2rgb(p, q, hNorm - 1 / 3) * 255) / 255,
  ];
}

// ========== CIE L*a*b* (for deltaE) ==========

const LAB_CONSTANTS = {
  Xn: 0.95047, Yn: 1, Zn: 1.08883,
  t0: 0.137931034, t1: 0.206896552, t2: 0.12841855, t3: 0.008856452,
};

function labF(t: number): number {
  return t > LAB_CONSTANTS.t3
    ? Math.pow(t, 1 / 3)
    : t / LAB_CONSTANTS.t2 + LAB_CONSTANTS.t0;
}

function rgbToLab(r: number, g: number, b: number) {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);
  const x = labF((0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb) / LAB_CONSTANTS.Xn);
  const y = labF((0.2126729 * lr + 0.7151522 * lg + 0.072175 * lb) / LAB_CONSTANTS.Yn);
  const z = labF((0.0193339 * lr + 0.119192 * lg + 0.9503041 * lb) / LAB_CONSTANTS.Zn);
  const lStar = 116 * y - 16;
  return { L: lStar < 0 ? 0 : lStar, a: 500 * (x - y), b: 200 * (y - z) };
}

// ========== Public API ==========

export function hexToHsl(hex: string): HSL {
  const [r, g, b] = hexToRgbTuple(hex);
  return rgbToHsl(r, g, b);
}

export function hslToHex(h: number, s: number, l: number): string {
  const [r, g, b] = hslToRgb(h, s, l);
  return rgbToHex(r, g, b);
}

export function hexToOklch(hex: string): OKLCH {
  return coreHexToOklch(hex);
}

export function oklchToHex(L: number, C: number, H: number): string {
  return coreOklchToHex(L, C, H);
}

export function getHslChannel(hex: string, channel: 'h' | 's' | 'l'): number {
  const hsl = hexToHsl(hex);
  return hsl[channel];
}

export function setHslChannel(hex: string, channel: 'h' | 's' | 'l', value: number): string {
  const hsl = hexToHsl(hex);
  hsl[channel] = value;
  return hslToHex(hsl.h, hsl.s, hsl.l);
}

export function getOklchChannel(hex: string, channel: 'L' | 'C' | 'H'): number {
  const oklch = hexToOklch(hex);
  return oklch[channel];
}

/** CIE76 deltaE — chroma.js 기본 deltaE와 동일 */
export function deltaE(hex1: string, hex2: string): number {
  const [r1, g1, b1] = hexToRgbTuple(hex1);
  const [r2, g2, b2] = hexToRgbTuple(hex2);
  const lab1 = rgbToLab(r1, g1, b1);
  const lab2 = rgbToLab(r2, g2, b2);
  return Math.sqrt(
    (lab1.L - lab2.L) ** 2 +
    (lab1.a - lab2.a) ** 2 +
    (lab1.b - lab2.b) ** 2
  );
}

/** APCA 대비 계산 (간소화 버전) */
export function apcaContrast(textRgb: [number, number, number], bgRgb: [number, number, number]): number {
  const sRco = 0.2126729, sGco = 0.7151522, sBco = 0.0722169;
  const normBG = 0.56, normTXT = 0.57, revTXT = 0.62, revBG = 0.65;
  const blkThrs = 0.022, blkClmp = 1.414, scaleBoW = 1.14, scaleWoB = 1.14;
  const loBoWoffset = 0.027, loWoBoffset = 0.027, loClip = 0.1, deltaYmin = 0.0005;

  const toLinear = (c: number) =>
    c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

  let Ytxt = sRco * toLinear(textRgb[0]) + sGco * toLinear(textRgb[1]) + sBco * toLinear(textRgb[2]);
  let Ybg = sRco * toLinear(bgRgb[0]) + sGco * toLinear(bgRgb[1]) + sBco * toLinear(bgRgb[2]);

  if (Ytxt < blkThrs) Ytxt += Math.pow(blkThrs - Ytxt, blkClmp);
  if (Ybg < blkThrs) Ybg += Math.pow(blkThrs - Ybg, blkClmp);

  if (Math.abs(Ybg - Ytxt) < deltaYmin) return 0;

  let SAPC: number;
  if (Ybg > Ytxt) {
    SAPC = (Math.pow(Ybg, normBG) - Math.pow(Ytxt, normTXT)) * scaleBoW;
    return SAPC < loClip ? 0 : (SAPC - loBoWoffset) * 100;
  } else {
    SAPC = (Math.pow(Ybg, revBG) - Math.pow(Ytxt, revTXT)) * scaleWoB;
    return SAPC > -loClip ? 0 : (SAPC + loWoBoffset) * 100;
  }
}

export { hexToRgbTuple } from '../lib/color';
