import { describe, it, expect } from 'vitest';
import { generateShades } from '../index';

function hexDistance(a: string, b: string): number {
  const parse = (hex: string) => {
    hex = hex.replace(/^#+/, '');
    return [
      parseInt(hex.substring(0, 2), 16),
      parseInt(hex.substring(2, 4), 16),
      parseInt(hex.substring(4, 6), 16),
    ];
  };
  const [r1, g1, b1] = parse(a);
  const [r2, g2, b2] = parse(b);
  return Math.max(Math.abs(r1 - r2), Math.abs(g1 - g2), Math.abs(b1 - b2));
}

describe('generateShades - #f30efe (uicolors.app 참조)', () => {
  const expected: Record<string, string> = {
    '50': '#fff2ff',
    '100': '#ffe3ff',
    '200': '#ffc6ff',
    '300': '#ff9afc',
    '400': '#ff5ef8',
    '500': '#ff22fc',
    '600': '#f30efe',
    '700': '#c900ce',
    '800': '#a600a8',
    '900': '#880787',
    '950': '#5e005e',
  };

  const scale = generateShades('#f30efe');

  it('11개 셰이드 생성', () => {
    expect(scale.shades).toHaveLength(11);
  });

  it('600번이 입력색으로 locked', () => {
    const locked = scale.shades.find(s => s.number === '600');
    expect(locked?.isLocked).toBe(true);
    expect(locked?.hexcode).toBe('#f30efe');
  });

  for (const [num, hex] of Object.entries(expected)) {
    it(`${num}: 기대 ${hex}`, () => {
      const shade = scale.shades.find(s => s.number === num);
      expect(shade, `셰이드 ${num}번을 찾을 수 없음`).toBeDefined();

      const dist = hexDistance(shade!.hexcode, hex);
      const match = dist === 0 ? '완전 일치' : `차이: ${dist}`;

      expect(
        dist,
        `셰이드 ${num} | 실제: ${shade!.hexcode} | 기대: ${hex} | ${match}`
      ).toBeLessThanOrEqual(5);
    });
  }
});

describe('generateShades - #7ee3d8 (uicolors.app 참조)', () => {
  const expected: Record<string, string> = {
    '50': '#f1fcfa',
    '100': '#d0f7f1',
    '200': '#a1eee3',
    '300': '#7ee3d8',
    '400': '#3bc6bc',
    '500': '#21aba3',
    '600': '#188984',
    '700': '#176e6b',
    '800': '#175857',
    '900': '#184948',
    '950': '#08292b',
  };

  const scale = generateShades('#7ee3d8');

  it('11개 셰이드 생성', () => {
    expect(scale.shades).toHaveLength(11);
  });

  it('300번이 입력색으로 locked', () => {
    const locked = scale.shades.find(s => s.number === '300');
    expect(locked?.isLocked).toBe(true);
    expect(locked?.hexcode).toBe('#7ee3d8');
  });

  for (const [num, hex] of Object.entries(expected)) {
    it(`${num}: 기대 ${hex}`, () => {
      const shade = scale.shades.find(s => s.number === num);
      expect(shade, `셰이드 ${num}번을 찾을 수 없음`).toBeDefined();

      const dist = hexDistance(shade!.hexcode, hex);
      const match = dist === 0 ? '완전 일치' : `차이: ${dist}`;

      expect(
        dist,
        `셰이드 ${num} | 실제: ${shade!.hexcode} | 기대: ${hex} | ${match}`
      ).toBeLessThanOrEqual(5);
    });
  }
});
