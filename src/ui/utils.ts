import {
  hexToRgbTuple,
  rgbToHex,
  srgbToLinear,
  linearToSrgb,
  rgbToOklab,
  oklabToRgb,
  oklabToOklch,
  oklchToOklab,
  hexToOklch,
  oklchToHex,
} from '../lib/color';

// ========== Types ==========

export interface ColorRGB {
  r: number;
  g: number;
  b: number;
}

export interface ColorRGBA extends ColorRGB {
  a: number;
}

export interface DerivedColors {
  base: ColorRGBA;
  foreground: ColorRGBA;
  hover: ColorRGBA;
  soft: ColorRGBA;
  softForeground: ColorRGBA;
  softHover: ColorRGBA;
}

// ========== Color Conversion ==========

export function hexToRgb(hex: string): ColorRGB {
  const [r, g, b] = hexToRgbTuple(hex);
  return { r, g, b };
}

export { rgbToHex, hexToOklch, oklchToHex };

// ========== Color Mix ==========

function colorMixOklab(color1: ColorRGB, color2: ColorRGB, p1: number): ColorRGB {
  const p2 = 1 - p1;
  const lab1 = rgbToOklab(color1.r, color1.g, color1.b);
  const lab2 = rgbToOklab(color2.r, color2.g, color2.b);
  const mixL = lab1.L * p1 + lab2.L * p2;
  const mixA = lab1.a * p1 + lab2.a * p2;
  const mixB = lab1.b * p1 + lab2.b * p2;
  const [r, g, b] = oklabToRgb(mixL, mixA, mixB);
  return { r, g, b };
}

function colorMixOklabTransparent(color: ColorRGB, percentage: number): ColorRGBA {
  return {
    r: color.r,
    g: color.g,
    b: color.b,
    a: percentage
  };
}

// ========== Derived Colors ==========

export function generateDerivedColors(baseHex: string, foregroundHex: string): DerivedColors {
  const base = hexToRgb(baseHex);
  const fg = hexToRgb(foregroundHex);
  return {
    base: { ...base, a: 1 },
    foreground: { ...fg, a: 1 },
    hover: { ...colorMixOklab(base, fg, 0.9), a: 1 },
    soft: colorMixOklabTransparent(base, 0.15),
    softForeground: { ...base, a: 1 },
    softHover: colorMixOklabTransparent(base, 0.20),
  };
}

// ========== Format Helpers ==========

export function rgbaToCSS(c: ColorRGBA): string {
  const r = Math.round(Math.min(1, Math.max(0, c.r)) * 255);
  const g = Math.round(Math.min(1, Math.max(0, c.g)) * 255);
  const b = Math.round(Math.min(1, Math.max(0, c.b)) * 255);
  if (c.a !== undefined && c.a < 1) {
    return `rgba(${r}, ${g}, ${b}, ${c.a.toFixed(2)})`;
  }
  return `rgb(${r}, ${g}, ${b})`;
}

export function compositeOverWhite(c: ColorRGBA): ColorRGBA {
  const a = c.a !== undefined ? c.a : 1;
  return {
    r: c.r * a + 1 * (1 - a),
    g: c.g * a + 1 * (1 - a),
    b: c.b * a + 1 * (1 - a),
    a: 1
  };
}

export function colorToHexStr(c: ColorRGB): string {
  return rgbToHex(c.r, c.g, c.b);
}

export function normalizeHex(hex: string): string {
  hex = hex.trim();
  if (!hex.startsWith('#')) hex = '#' + hex;
  if (hex.length === 4) hex = '#' + hex[1]+hex[1] + hex[2]+hex[2] + hex[3]+hex[3];
  return hex;
}

export function isValidHex(hex: string): boolean {
  return /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex.trim());
}
