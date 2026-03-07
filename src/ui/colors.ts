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
  hex = hex.replace('#', '');
  if (hex.length === 3) {
    hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  }
  const r = parseInt(hex.substring(0, 2), 16) / 255;
  const g = parseInt(hex.substring(2, 4), 16) / 255;
  const b = parseInt(hex.substring(4, 6), 16) / 255;
  return { r, g, b };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHexByte = (c: number) => {
    const v = Math.round(Math.min(1, Math.max(0, c)) * 255);
    return v.toString(16).padStart(2, '0');
  };
  return '#' + toHexByte(r) + toHexByte(g) + toHexByte(b);
}

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(c: number): number {
  return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

function linearRgbToOklab(r: number, g: number, b: number) {
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2220049168 * g + 0.6696926213 * b;
  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);
  return {
    L: 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_
  };
}

function oklabToLinearRgb(L: number, a: number, b: number): [number, number, number] {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bOut = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
  return [
    Math.min(1, Math.max(0, r)),
    Math.min(1, Math.max(0, g)),
    Math.min(1, Math.max(0, bOut))
  ];
}

function oklabToOklch(L: number, a: number, b: number) {
  const C = Math.sqrt(a * a + b * b);
  let H = Math.atan2(b, a) * (180 / Math.PI);
  if (H < 0) H += 360;
  return { L, C, H };
}

function oklchToOklab(L: number, C: number, H: number) {
  const hRad = H * (Math.PI / 180);
  return {
    L,
    a: C * Math.cos(hRad),
    b: C * Math.sin(hRad)
  };
}

export function hexToOklch(hex: string) {
  const rgb = hexToRgb(hex);
  const linR = srgbToLinear(rgb.r);
  const linG = srgbToLinear(rgb.g);
  const linB = srgbToLinear(rgb.b);
  const lab = linearRgbToOklab(linR, linG, linB);
  return oklabToOklch(lab.L, lab.a, lab.b);
}

export function oklchToHex(L: number, C: number, H: number): string {
  const lab = oklchToOklab(L, C, H);
  const [lr, lg, lb] = oklabToLinearRgb(lab.L, lab.a, lab.b);
  const r = linearToSrgb(lr);
  const g = linearToSrgb(lg);
  const b = linearToSrgb(lb);
  return rgbToHex(r, g, b);
}

// ========== Color Mix ==========

function colorMixOklab(color1: ColorRGB, color2: ColorRGB, p1: number): ColorRGB {
  const p2 = 1 - p1;
  const lin1r = srgbToLinear(color1.r);
  const lin1g = srgbToLinear(color1.g);
  const lin1b = srgbToLinear(color1.b);
  const lin2r = srgbToLinear(color2.r);
  const lin2g = srgbToLinear(color2.g);
  const lin2b = srgbToLinear(color2.b);
  const lab1 = linearRgbToOklab(lin1r, lin1g, lin1b);
  const lab2 = linearRgbToOklab(lin2r, lin2g, lin2b);
  const mixL = lab1.L * p1 + lab2.L * p2;
  const mixA = lab1.a * p1 + lab2.a * p2;
  const mixB = lab1.b * p1 + lab2.b * p2;
  const [lr, lg, lb] = oklabToLinearRgb(mixL, mixA, mixB);
  return {
    r: Math.min(1, Math.max(0, linearToSrgb(lr))),
    g: Math.min(1, Math.max(0, linearToSrgb(lg))),
    b: Math.min(1, Math.max(0, linearToSrgb(lb)))
  };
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
