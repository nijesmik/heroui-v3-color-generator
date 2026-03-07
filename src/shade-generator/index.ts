// uicolors.app 스타일 Tailwind 셰이드 생성기
// 입력 색상에서 50~950 단계의 색상 팔레트를 생성

import { tailwindColors, type TailwindColorFamily } from './constants/tailwind-colors';
import {
  hexToHsl,
  hslToHex,
  hexToOklch,
  oklchToHex,
  getHslChannel,
  setHslChannel,
  getOklchChannel,
  deltaE,
  apcaContrast,
  hexToRgbTuple,
} from './utils';

// ========== Types ==========

export const SHADE_NUMBERS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export type ShadeNumber = typeof SHADE_NUMBERS[number];

export interface ShadeHSL {
  hue: number;       // 0-360
  saturation: number; // 0-100
  lightness: number;  // 0-100
}

export interface ShadeOKLCH {
  lightness: number; // 0-100
  chroma: number;    // 0-~40 (C*100)
  hue: number;       // 0-360
}

export interface Shade {
  number: string;
  hexcode: string;
  hsl: ShadeHSL;
  oklch: ShadeOKLCH;
  isLocked: boolean;
}

export interface ColorScale {
  name: string;
  closestColorFamily: string;
  shades: Shade[];
}

export type GeneratorMode = 'default' | 'lockInputColor' | 'apca';

// ========== Internal: Closest Color Family Finder ==========

interface MatchedFamily extends TailwindColorFamily {
  shades: (TailwindColorFamily['shades'][number] & {
    delta?: number;
    lightnessDiff?: number;
  })[];
  closestShade?: TailwindColorFamily['shades'][number] & { delta?: number };
  closestShadeLightness?: TailwindColorFamily['shades'][number] & { lightnessDiff?: number };
}

const GRAY_FAMILIES = new Set(['Slate', 'Gray', 'Zinc', 'Stone']);

function isGrayFamily(name: string): boolean {
  return GRAY_FAMILIES.has(name);
}

function filterFamilies(inputHex: string): MatchedFamily[] {
  const saturation = getHslChannel(inputHex, 's');
  return tailwindColors
    .filter(f => f.name !== 'Neutral')
    .filter(f => (saturation > 0.15 ? !isGrayFamily(f.name) : isGrayFamily(f.name)))
    .map(f => ({ ...f, shades: f.shades.map(s => ({ ...s })) }));
}

/**
 * 입력 hex와 가장 가까운 Tailwind 색상 패밀리를 찾는다.
 * 1) deltaE로 가장 가까운 셰이드를 가진 패밀리 선택
 * 2) 해당 패밀리 내에서 HSL lightness가 가장 가까운 셰이드를 기준 셰이드로 지정
 */
function findClosestFamily(inputHex: string, families: MatchedFamily[]): MatchedFamily {
  // 각 셰이드별 deltaE 계산
  for (const family of families) {
    for (const shade of family.shades) {
      shade.delta = deltaE(inputHex, shade.hexcode);
    }
    family.closestShade = family.shades.reduce((a, b) =>
      (a.delta ?? Infinity) < (b.delta ?? Infinity) ? a : b
    );
  }

  // deltaE가 가장 작은 패밀리 선택
  const closest = families.reduce((a, b) =>
    (a.closestShade?.delta ?? Infinity) < (b.closestShade?.delta ?? Infinity) ? a : b
  );

  // 같은 패밀리 내에서 HSL lightness가 가장 가까운 셰이드 찾기
  const inputL = getHslChannel(inputHex, 'l');
  for (const shade of closest.shades) {
    shade.lightnessDiff = Math.abs(getHslChannel(shade.hexcode, 'l') - inputL);
  }
  closest.closestShadeLightness = closest.shades.reduce((a, b) =>
    (a.lightnessDiff ?? Infinity) < (b.lightnessDiff ?? Infinity) ? a : b
  );

  return closest;
}

// ========== Shade Builder ==========

function buildShade(hexcode: string, number: number, isLocked: boolean): Shade {
  const hsl = hexToHsl(hexcode);
  const oklch = hexToOklch(hexcode);
  return {
    number: number.toString(),
    hexcode,
    hsl: {
      hue: Math.round(hsl.h) || 0,
      saturation: Math.round(hsl.s * 100),
      lightness: Math.round(hsl.l * 100),
    },
    oklch: {
      lightness: Math.round(oklch.L * 100),
      chroma: Number((oklch.C * 100).toFixed(1)),
      hue: Math.round(oklch.H) || 0,
    },
    isLocked,
  };
}

// ========== Mode 1: Default (Tailwind 참조 팔레트 기반) ==========

/**
 * 입력 hex에서 가장 가까운 Tailwind 색상 패밀리를 찾고,
 * hue offset + saturation ratio로 보정하여 셰이드를 생성한다.
 */
export function generateFromHex(inputHex: string): ColorScale {
  const families = filterFamilies(inputHex);
  const matched = findClosestFamily(inputHex, families);

  const refShadeHex = matched.closestShadeLightness!.hexcode;
  const inputHue = getHslChannel(inputHex, 'h');
  const refHue = getHslChannel(refShadeHex, 'h');
  const hueOffset = inputHue - (refHue || 0);

  const inputSat = getHslChannel(inputHex, 's');
  const refSat = getHslChannel(refShadeHex, 's');
  const satRatio = refSat > 0 ? inputSat / refSat : 1;

  const shades: Shade[] = matched.shades.map(shade => {
    // 기준 셰이드 위치에는 원본색 고정
    if (matched.closestShadeLightness!.number === shade.number) {
      return buildShade(inputHex, shade.number, true);
    }

    // saturation 비율 보정 후 hue 오프셋 적용
    const shadeSat = getHslChannel(shade.hexcode, 's');
    let hex = setHslChannel(shade.hexcode, 's', shadeSat * satRatio);
    if (hueOffset === 0) {
      // 원본: hueOffset이 0이면 입력색의 hue 절대값으로 통일
      hex = setHslChannel(hex, 'h', inputHue);
    } else {
      // 원본: hueOffset이 ±이면 현재 hue에 상대적으로 더함
      const currentHue = getHslChannel(hex, 'h');
      hex = setHslChannel(hex, 'h', currentHue + hueOffset);
    }

    return buildShade(hex, shade.number, false);
  });

  return {
    name: '',
    closestColorFamily: matched.name,
    shades,
  };
}

/**
 * OKLCH 입력값에서 셰이드 생성 (Vi 함수 대응)
 */
export function generateFromOklch(lightness: number, chroma: number, hue: number): ColorScale {
  const inputHex = oklchToHex(lightness / 100, chroma, hue);
  return generateFromHex(inputHex);
}

// ========== Mode 2: Lock Input Color (선택 셰이드에 입력색 고정) ==========

/**
 * 기존 셰이드 배열에서 특정 위치에 입력색을 고정하고,
 * HSL 차이를 비례적으로 보간하여 나머지 셰이드를 조정한다.
 */
export function generateWithLockedShade(
  inputHex: string,
  baseShades: Shade[],
  lockedShadeNumber: ShadeNumber = 500
): Shade[] {
  const shadeIndex = SHADE_NUMBERS.indexOf(lockedShadeNumber);
  const idx = shadeIndex === -1 ? 5 : shadeIndex;

  const refHex = baseShades[idx].hexcode;
  const inputL = getHslChannel(inputHex, 'l') * 100;
  const refL = getHslChannel(refHex, 'l') * 100;
  const lightnessDiff = inputL - refL;

  const inputS = getHslChannel(inputHex, 's') * 100;
  const refS = getHslChannel(refHex, 's') * 100;
  const satDiff = inputS - refS;

  const inputH = getHslChannel(inputHex, 'h');
  const refH = getHslChannel(refHex, 'h');
  const hueDiff = inputH - refH;

  return baseShades.map(shade => {
    const num = Number(shade.number);

    // 고정 셰이드는 입력색 그대로
    if (num === lockedShadeNumber) {
      return buildShade(inputHex, num, true);
    }

    const shadeL = getHslChannel(shade.hexcode, 'l') * 100;

    // 블렌드 팩터: 기준보다 어두우면 shadeL/refL, 밝으면 (100-shadeL)/refL
    let blendFactor: number;
    if (shadeL < refL + 1) {
      blendFactor = refL > 0 ? shadeL / refL : 0;
    } else {
      blendFactor = refL > 0 ? (100 - shadeL) / refL : 0;
    }
    blendFactor = Math.min(1, blendFactor);

    const newL = (shadeL + blendFactor * lightnessDiff) / 100;
    const newS = (getHslChannel(shade.hexcode, 's') * 100 + satDiff) / 100;
    const newH = getHslChannel(shade.hexcode, 'h') + hueDiff;

    let hex = setHslChannel(shade.hexcode, 'l', Math.max(0, Math.min(1, newL)));
    hex = setHslChannel(hex, 's', Math.max(0, Math.min(1, newS)));
    hex = setHslChannel(hex, 'h', newH);

    return buildShade(hex, num, false);
  });
}

// ========== Mode 3: APCA (접근성 기반 명도 보정) ==========

/** 각 셰이드의 목표 APCA 대비 값 */
const APCA_TARGETS: { number: ShadeNumber; apcaOnWhite: number; apcaOnBlack: number }[] = [
  { number: 50,  apcaOnWhite: 0,   apcaOnBlack: -103 },
  { number: 100, apcaOnWhite: 5,   apcaOnBlack: -97  },
  { number: 200, apcaOnWhite: 16,  apcaOnBlack: -88  },
  { number: 300, apcaOnWhite: 28,  apcaOnBlack: -75  },
  { number: 400, apcaOnWhite: 42,  apcaOnBlack: -60  },
  { number: 500, apcaOnWhite: 55,  apcaOnBlack: -47  },
  { number: 600, apcaOnWhite: 67,  apcaOnBlack: -34  },
  { number: 700, apcaOnWhite: 78,  apcaOnBlack: -23  },
  { number: 800, apcaOnWhite: 86,  apcaOnBlack: -16  },
  { number: 900, apcaOnWhite: 92,  apcaOnBlack: -10  },
  { number: 950, apcaOnWhite: 101, apcaOnBlack: 0    },
];

/**
 * hue/saturation를 유지한 채로, 목표 APCA 대비에 가장 가까운 lightness를 찾는다.
 * lightness 1~99를 브루트포스 탐색한다.
 */
function findLightnessForApca(
  targetApca: number,
  bgHex: string,
  sourceHex: string
): string {
  const hue = getHslChannel(sourceHex, 'h');
  const sat = getHslChannel(sourceHex, 's');
  const bgRgb = hexToRgbTuple(bgHex);

  let bestDiff = 110;
  let bestL = 50;

  for (let l = 1; l < 100; l++) {
    const testHex = hslToHex(hue, sat, l / 100);
    const testRgb = hexToRgbTuple(testHex);
    const contrast = apcaContrast(testRgb, bgRgb);
    const diff = Math.abs(Math.abs(targetApca) - Math.abs(contrast));
    if (diff < bestDiff) {
      bestDiff = diff;
      bestL = l;
    }
  }

  return hslToHex(hue, sat, bestL / 100);
}

/**
 * 기존 셰이드의 hue/saturation은 유지하면서,
 * 각 셰이드의 lightness를 APCA 목표 대비에 맞게 조정한다.
 */
export function generateWithApca(baseShades: Shade[]): Shade[] {
  return baseShades.map(shade => {
    const num = Number(shade.number) as ShadeNumber;
    const target = APCA_TARGETS.find(t => t.number === num);
    if (!target) return shade;

    let newHex: string;
    if (num >= 500) {
      // 밝은 배경(흰색) 위 대비
      newHex = findLightnessForApca(target.apcaOnWhite, '#ffffff', shade.hexcode);
    } else {
      // 어두운 배경(검정) 위 대비
      newHex = findLightnessForApca(target.apcaOnBlack, '#000000', shade.hexcode);
    }

    return buildShade(newHex, num, false);
  });
}

// ========== Unified Generator ==========

/**
 * 통합 셰이드 생성 함수
 * @param inputHex - 입력 색상 hex
 * @param mode - 생성 모드
 * @param lockedShadeNumber - lockInputColor 모드에서 고정할 셰이드 번호
 */
export function generateShades(
  inputHex: string,
  mode: GeneratorMode = 'default',
  lockedShadeNumber: ShadeNumber = 500
): ColorScale {
  // 1단계: 기본 셰이드 생성
  const scale = generateFromHex(inputHex);

  // 2단계: 모드별 후처리
  if (mode === 'lockInputColor') {
    scale.shades = generateWithLockedShade(inputHex, scale.shades, lockedShadeNumber);
  } else if (mode === 'apca') {
    scale.shades = generateWithApca(scale.shades);
  }

  return scale;
}
