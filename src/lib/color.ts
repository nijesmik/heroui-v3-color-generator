// 공통 색상 변환 코어
// colors.ts와 shade-generator/color-utils.ts에서 공유

// ========== Hex <-> RGB ==========

export function hexToRgbTuple(hex: string): [number, number, number] {
  hex = hex.replace('#', '');
  if (hex.length === 3) {
    hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  }
  return [
    parseInt(hex.substring(0, 2), 16) / 255,
    parseInt(hex.substring(2, 4), 16) / 255,
    parseInt(hex.substring(4, 6), 16) / 255,
  ];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toByte = (c: number) =>
    Math.round(Math.min(1, Math.max(0, c)) * 255)
      .toString(16)
      .padStart(2, '0');
  return '#' + toByte(r) + toByte(g) + toByte(b);
}

// ========== sRGB <-> Linear ==========

export function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function linearToSrgb(c: number): number {
  return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

// ========== RGB <-> OKLab ==========

export function rgbToOklab(r: number, g: number, b: number) {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);
  const l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
  const m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
  const s = 0.0883024619 * lr + 0.2220049168 * lg + 0.6696926213 * lb;
  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);
  return {
    L: 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_,
  };
}

export function oklabToRgb(L: number, a: number, b: number): [number, number, number] {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  return [
    Math.min(1, Math.max(0, linearToSrgb(+4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s))),
    Math.min(1, Math.max(0, linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s))),
    Math.min(1, Math.max(0, linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s))),
  ];
}

// ========== OKLab <-> OKLCH ==========

export function oklabToOklch(L: number, a: number, b: number) {
  const C = Math.sqrt(a * a + b * b);
  let H = Math.atan2(b, a) * (180 / Math.PI);
  if (H < 0) H += 360;
  return { L, C, H };
}

export function oklchToOklab(L: number, C: number, H: number) {
  const hRad = H * (Math.PI / 180);
  return {
    L,
    a: C * Math.cos(hRad),
    b: C * Math.sin(hRad),
  };
}

// ========== Hex <-> OKLCH ==========

export function hexToOklch(hex: string) {
  const [r, g, b] = hexToRgbTuple(hex);
  const lab = rgbToOklab(r, g, b);
  return oklabToOklch(lab.L, lab.a, lab.b);
}

export function oklchToHex(L: number, C: number, H: number): string {
  const lab = oklchToOklab(L, C, H);
  const [r, g, b] = oklabToRgb(lab.L, lab.a, lab.b);
  return rgbToHex(r, g, b);
}
