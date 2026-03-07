# Shade Generator 알고리즘 평가 보고서

## 개요

uicolors.app의 색상 생성 로직을 분석하여 TypeScript로 재구현한 shade-generator의 알고리즘 품질, 색상 공간 선택, 엣지 케이스 처리, 성능, 개선 가능성을 평가한다.

### 대상 파일

```
src/shade-generator/
├── index.ts                      — 3가지 모드의 셰이드 생성 알고리즘
├── utils.ts                      — HSL 변환, deltaE, APCA 등 유틸
└── constants/tailwind-colors.ts  — Tailwind v3 참조 팔레트 (22개 × 11셰이드)
src/lib/
└── color.ts                      — 공통 코어 (hex↔RGB, sRGB↔linear, OKLab, OKLCH)
```

### 종합 점수: 7 / 10

| 항목 | 점수 | 요약 |
|---|---|---|
| 알고리즘 품질 | 7/10 | Tailwind 참조 기반이 실용적. hue shift per lightness 부재와 단일 satRatio가 약점 |
| 색상 공간 선택 | 7/10 | OKLCH L을 기준 셰이드 매칭에 활용. 나머지 조작은 HSL 기반 |
| 엣지 케이스 | 5/10 | saturation 경계 hard cutoff, hueOffset 분기 불연속, saturation 클램핑 부재 |
| 성능 | 7/10 | brute force는 이 규모에서 합리적. 반복 변환은 비효율이나 실해 없음 |

---

## 1. 알고리즘 품질 — 7/10

### 동작 원리

입력 hex 색상에서 Tailwind CSS v3의 22개 색상 패밀리(Red, Orange, ..., Stone, Neutral)를 참조 팔레트로 사용하여, 가장 가까운 패밀리를 찾고 HSL 보정으로 11단계(50~950) 셰이드를 생성한다.

### 3가지 생성 모드

| 모드 | 함수 | 원리 |
|---|---|---|
| default | `generateFromHex()` | deltaE로 가장 가까운 Tailwind 패밀리를 찾고, hue offset + saturation ratio로 보정 |
| lockInputColor | `generateWithLockedShade()` | 특정 셰이드에 입력색 고정, HSL 차이를 비례 보간 |
| apca | `generateWithApca()` | APCA 목표 대비에 맞춰 lightness를 brute force 탐색 |

### 장점

- **검증된 참조 팔레트 활용**: Tailwind 팔레트는 수년간 디자이너들이 다듬은 결과물이다. 순수 수학적 곡선 생성보다 "디자이너가 의도한 밝기 분포"를 자연스럽게 물려받는다. 특히 밝은 쪽(50~200)의 미묘한 tint 조절이나 어두운 쪽(800~950)의 채도 변화 같은 비선형적 감각이 보존됨.
- **3단계 파이프라인**: `generateFromHex` → `generateWithLockedShade` → `generateWithApca` 순서의 파이프라인이 관심사를 잘 분리하고 있다.

### 한계

- **참조 팔레트에 없는 색상 영역에서 품질 저하**: Tailwind에는 brown, coral, chartreuse 같은 색이 없다. 예를 들어 `#8B4513`(saddle brown)은 Orange나 Amber에 매핑되면서 갈색 고유의 톤이 손실된다.
- **hue offset 단일값 적용**: 모든 셰이드에 동일한 hue offset을 적용한다. 실제 좋은 팔레트는 밝기에 따라 hue가 미묘하게 회전한다(예: 밝은 노랑은 약간 주황 쪽, 어두운 파랑은 약간 보라 쪽). 이 "hue shift per lightness" 패턴이 반영되지 않는다.

```typescript
// index.ts:159-166 — 모든 셰이드에 동일한 hueOffset 적용
if (hueOffset === 0) {
  hex = setHslChannel(hex, 'h', inputHue);
} else {
  const currentHue = getHslChannel(hex, 'h');
  hex = setHslChannel(hex, 'h', currentHue + hueOffset);
}
```

- **saturation ratio 단일 비율 적용**: `satRatio = inputSat / refSat`를 모든 셰이드에 균일하게 곱한다. 어두운 셰이드에서 채도가 과도하게 높아지거나, 밝은 셰이드에서 너무 탁해질 수 있다.

```typescript
// index.ts:148 — 단일 비율
const satRatio = refSat > 0 ? inputSat / refSat : 1;

// index.ts:157-158 — 모든 셰이드에 동일 적용
const shadeSat = getHslChannel(shade.hexcode, 's');
let hex = setHslChannel(shade.hexcode, 's', shadeSat * satRatio);
```

### 잘 작동하는 입력 vs 약한 입력

| 잘 작동 | 약한 입력 |
|---|---|
| Tailwind 팔레트와 유사한 색상 (파랑, 빨강, 초록) | 갈색, 코럴, 올리브 (Tailwind에 대응 없음) |
| 중간 밝기, 중간 채도 | 매우 밝거나 매우 어두운 입력 |

---

## 2. 색상 공간 선택 — 7/10

### HSL 기반 조작의 한계

셰이드 생성과 보정 로직은 여전히 HSL 공간에서 동작한다. `setHslChannel`, `getHslChannel`을 통한 조작이 세 모드 모두에서 사용된다.

#### HSL의 근본적 문제

- **지각적 비균일성**: HSL lightness 50%인 `#0000FF`(파랑)과 `#FFFF00`(노랑)은 지각적 밝기가 완전히 다르다. HSL lightness는 지각적 밝기와 괴리가 있다.
- **채도 왜곡**: HSL saturation 100%인 색상도 밝기에 따라 지각적 채도가 크게 다르다. HSL 채도 비율이 OKLCH chroma 비율과 일치하지 않는다.

### OKLCH/OKLab 활용 현황

#### ✅ 적용 완료: 기준 셰이드 매칭 (OKLCH L)

`findClosestFamily`에서 기준 셰이드를 찾을 때 **OKLCH lightness**를 사용한다. HSL lightness 대비 지각적으로 더 정확한 매칭이 이루어진다.

```typescript
// index.ts:97-101 — OKLCH lightness로 기준 셰이드 매칭
const inputL = getOklchChannel(inputHex, 'L');
for (const shade of closest.shades) {
  shade.lightnessDiff = Math.abs(getOklchChannel(shade.hexcode, 'L') - inputL);
}
```

예: `#f30efe`(밝은 마젠타)의 경우 HSL L=0.53이지만 OKLCH L≈0.59로, OKLCH 기준으로는 500번 셰이드에 더 가깝다고 판단한다. 이는 인간 시각의 밝기 인지와 더 일치한다.

#### 표시용 OKLCH

`buildShade`에서 OKLCH 값을 기록하여 UI에서 활용할 수 있도록 한다.

```typescript
// index.ts:111-128 — buildShade에서 OKLCH 값 기록
function buildShade(hexcode: string, number: number, isLocked: boolean): Shade {
  const hsl = hexToHsl(hexcode);
  const oklch = hexToOklch(hexcode);
  return {
    // ...
    oklch: {
      lightness: Math.round(oklch.L * 100),
      chroma: Number((oklch.C * 100).toFixed(1)),
      hue: Math.round(oklch.H) || 0,
    },
  };
}
```

#### 추가 적용 가능 지점

| 위치 | 현재 | 개선안 |
|---|---|---|
| `findLightnessForApca` 탐색 축 | HSL lightness 1~99 | OKLCH L (색조 안정성) |
| `generateWithLockedShade` 보간 | HSL 공간 | OKLCH 공간 (채도 왜곡 감소) |

### deltaE: CIE76 사용의 적절성

CIE76은 L\*a\*b\* 공간에서의 유클리드 거리로, 구현이 단순하고 빠르다.

```typescript
// utils.ts:131-142
export function deltaE(hex1: string, hex2: string): number {
  // ...
  return Math.sqrt(
    (lab1.L - lab2.L) ** 2 +
    (lab1.a - lab2.a) ** 2 +
    (lab1.b - lab2.b) ** 2
  );
}
```

이 용도(22개 패밀리 중 가장 가까운 것 찾기)에서는 **충분히 적절**하다. CIE2000은 블루-퍼플 영역에서 더 정확하지만, "대략적 매칭" 목적에는 CIE76이면 충분하고, CIE2000 구현의 복잡도(~40줄 추가)를 고려하면 현재 선택이 실용적이다.

---

## 3. 엣지 케이스 — 5/10

### 순백/순흑 입력

- **순백 `#ffffff`**: HSL = (0, 0, 1). saturation이 0이므로 gray 패밀리로 분류. `satRatio = 0 / refSat`이므로 모든 셰이드 채도가 0으로 수렴 → 순수 그레이스케일이 됨. "약간 따뜻한 흰색" 같은 뉘앙스 대응 불가.
- **순흑 `#000000`**: HSL = (0, 0, 0). 동일하게 gray 패밀리. 참조 패밀리의 어두운 셰이드와 거의 동일한 결과.

### saturation 경계값 (hard cutoff)

```typescript
// index.ts:72 — 0.15를 기준으로 이분법 분류
.filter(f => (saturation > 0.15 ? !isGrayFamily(f.name) : isGrayFamily(f.name)))
```

| HSL Saturation | 분류 |
|---|---|
| 0.14 | gray 패밀리 (Slate, Gray, Zinc, Stone) |
| 0.16 | 일반 색상 패밀리 (Red, Blue, ...) |

**문제**: 경계 근처 색상에서 결과가 급변한다. saturation 0.14의 연한 파란 회색은 Slate/Gray로 매핑되지만, 0.16이 되면 갑자기 Blue/Indigo로 매핑되어 결과 팔레트가 크게 달라진다. soft threshold나 선형 보간이 없다.

### hueOffset === 0 분기

```typescript
// index.ts:159-166
if (hueOffset === 0) {
  hex = setHslChannel(hex, 'h', inputHue);  // 절대값 설정
} else {
  const currentHue = getHslChannel(hex, 'h');
  hex = setHslChannel(hex, 'h', currentHue + hueOffset);  // 상대 오프셋
}
```

이 분기는 논리적으로 동치가 아니다:
- `hueOffset === 0` → 모든 셰이드를 입력 hue 절대값으로 통일
- `hueOffset !== 0` → 각 셰이드의 기존 hue에 상대 오프셋 적용

오프셋이 매우 작은 값(예: 0.5)일 때는 상대 적용이 되어, 정확히 0일 때와 미묘한 불연속이 발생할 수 있다.

> 이 분기는 원본 uicolors.app의 chroma.js `set("hsl.h", "+N")` (상대) vs `set("hsl.h", "N")` (절대) 동작을 재현한 것이므로, 원본과의 호환성을 위해 유지되고 있다.

### saturation 클램핑 부재

`satRatio`가 2 이상이 될 수 있다. HSL saturation에 상한 클램핑이 없으므로 s > 1인 값이 `hslToRgb`에 전달될 수 있다.

```typescript
// index.ts:157-158 — satRatio 적용 시 클램핑 없음
const shadeSat = getHslChannel(shade.hexcode, 's');
let hex = setHslChannel(shade.hexcode, 's', shadeSat * satRatio);
// shadeSat * satRatio가 1을 초과할 수 있음
```

---

## 4. 성능 — 7/10

### Brute Force APCA 탐색

```typescript
// index.ts:277-286 — lightness 1~99 순차 탐색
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
```

셰이드 하나당 99회 반복 × 11개 셰이드 = ~1,089회. 각 반복에서 HSL→RGB→Hex→RGB 변환 + APCA 계산. Figma 플러그인에서 버튼 클릭 시 1회 실행이므로 **실용적으로 문제없다**.

binary search로 99회 → ~7회로 줄일 수 있지만, APCA 함수가 극단적 케이스에서 단조가 아닐 수 있으므로 brute force가 더 안전하다. **현재 선택이 합리적.**

### 반복 변환 비효율

`generateFromHex` 내부 루프에서 `getHslChannel`/`setHslChannel`을 반복 호출한다.

```typescript
// 현재: 셰이드 하나당 hex 파싱 5~6회
const shadeSat = getHslChannel(shade.hexcode, 's');  // hex→rgb→hsl
let hex = setHslChannel(shade.hexcode, 's', ...);    // hex→rgb→hsl→수정→rgb→hex
hex = setHslChannel(hex, 'h', ...);                  // hex→rgb→hsl→수정→rgb→hex

// 개선안: 1회로 축소
const hsl = hexToHsl(shade.hexcode);
hsl.s *= satRatio;
hsl.h = hueOffset === 0 ? inputHue : hsl.h + hueOffset;
const hex = hslToHex(hsl.h, hsl.s, hsl.l);
```

`findClosestFamily`에서도 입력색의 Lab을 캐싱하면 deltaE 계산 횟수를 절반으로 줄일 수 있다. 다만 11~22개 셰이드 규모에서는 체감 차이가 없다.

---

## 5. 개선 제안

### 우선순위별 정리

| 순위 | 제안 | 난이도 | 효과 | 상태 |
|---|---|---|---|---|
| ~~1~~ | ~~lightness 비교를 OKLCH L로 전환~~ | ~~낮음~~ | ~~중간~~ | ✅ 적용 완료 |
| 2 | saturation 경계 soft transition | 낮음 | 중간 | 미적용 |
| 3 | setHslChannel 반복 호출 제거 | 낮음 | 낮음 | 미적용 |
| 4 | APCA 탐색에서 OKLCH L 사용 | 중간 | 중간 | 미적용 |
| 5 | satRatio 클램핑 추가 | 낮음 | 낮음 | 미적용 |

### 추천하지 않는 개선

- **CIE2000으로 교체**: 22개 패밀리 매칭 용도에는 과잉. 구현 복잡도 대비 효과 미미.
- **전체 알고리즘을 순수 OKLCH 곡선 기반으로 재작성**: Tailwind 참조 기반이 실용적으로 더 나은 결과를 주는 색상 영역이 많다. 검증된 디자인 감각을 버리는 리스크가 크다.

### ✅ 적용 완료: lightness 비교를 OKLCH L로 전환

`findClosestFamily`의 기준 셰이드 매칭에 OKLCH L을 사용하도록 변경 완료. 예: `#f30efe`가 HSL 기준 600번 대신 OKLCH 기준 500번에 매칭되어 더 자연스러운 팔레트를 생성한다.

### 다음 추천 개선

**saturation 경계 soft transition** — 0.10~0.20 구간에서 gray/chromatic 결과를 블렌딩하여 경계 근처 색상의 급격한 결과 변화를 방지한다.

---

## 6. 결론

현재 구현은 uicolors.app 알고리즘을 기반으로 하되, **기준 셰이드 매칭에 OKLCH lightness를 적용**하여 지각적 정확도를 개선한 버전이다. Tailwind 참조 팔레트 기반 접근법은 순수 수학적 생성보다 디자인 품질 면에서 안정적이며, 3가지 모드(default, lockInputColor, apca)가 깔끔하게 분리되어 있다.

OKLCH L 전환 이후 남은 개선 여지는 saturation 경계 soft transition, APCA 탐색의 OKLCH L 전환 등이며, 필요 시 점진적으로 적용할 수 있다.
