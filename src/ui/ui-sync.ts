import {
  hexToOklch, oklchToHex, isValidHex, normalizeHex,
  generateDerivedColors, rgbaToCSS, compositeOverWhite, colorToHexStr,
  type DerivedColors,
} from './colors';

// ========== DOM References ==========

const colorNameInput = document.getElementById('colorName') as HTMLInputElement;
const basePicker = document.getElementById('basePicker') as HTMLInputElement;
const basePickerOklch = document.getElementById('basePickerOklch') as HTMLInputElement;
const baseHexInput = document.getElementById('baseHex') as HTMLInputElement;
const baseLInput = document.getElementById('baseL') as HTMLInputElement;
const baseCInput = document.getElementById('baseC') as HTMLInputElement;
const baseHInput = document.getElementById('baseH') as HTMLInputElement;
const baseHexRow = document.getElementById('baseHexRow') as HTMLElement;
const baseOklchRow = document.getElementById('baseOklchRow') as HTMLElement;
const baseModeToggle = document.getElementById('baseModeToggle') as HTMLButtonElement;

const fgPicker = document.getElementById('fgPicker') as HTMLInputElement;
const fgPickerOklch = document.getElementById('fgPickerOklch') as HTMLInputElement;
const fgHexInput = document.getElementById('fgHex') as HTMLInputElement;
const fgLInput = document.getElementById('fgL') as HTMLInputElement;
const fgCInput = document.getElementById('fgC') as HTMLInputElement;
const fgHInput = document.getElementById('fgH') as HTMLInputElement;
const fgHexRow = document.getElementById('fgHexRow') as HTMLElement;
const fgOklchRow = document.getElementById('fgOklchRow') as HTMLElement;
const fgModeToggle = document.getElementById('fgModeToggle') as HTMLButtonElement;

const btnPrimary = document.getElementById('btnPrimary') as HTMLElement;
const btnHover = document.getElementById('btnHover') as HTMLElement;
const btnSoft = document.getElementById('btnSoft') as HTMLElement;
const btnSoftHover = document.getElementById('btnSoftHover') as HTMLElement;
const swatchesContainer = document.getElementById('swatches') as HTMLElement;

// ========== State ==========

let baseMode: 'hex' | 'oklch' = 'hex';
let fgMode: 'hex' | 'oklch' = 'hex';
let updatingBase = false;
let updatingFg = false;
let currentDerived: DerivedColors | null = null;

export function getCurrentDerived(): DerivedColors | null {
  return currentDerived;
}

// ========== Getters ==========

function getBaseHex(): string {
  if (baseMode === 'hex') return basePicker.value;
  const L = parseFloat(baseLInput.value) || 0;
  const C = parseFloat(baseCInput.value) || 0;
  const H = parseFloat(baseHInput.value) || 0;
  return oklchToHex(L, C, H);
}

function getFgHex(): string {
  if (fgMode === 'hex') return fgPicker.value;
  const L = parseFloat(fgLInput.value) || 0;
  const C = parseFloat(fgCInput.value) || 0;
  const H = parseFloat(fgHInput.value) || 0;
  return oklchToHex(L, C, H);
}

// ========== Preview ==========

export function updatePreview(): void {
  const baseHex = getBaseHex();
  const fgHex = getFgHex();
  const derived = generateDerivedColors(baseHex, fgHex);
  currentDerived = derived;

  btnPrimary.style.background = rgbaToCSS(derived.base);
  btnPrimary.style.color = rgbaToCSS(derived.foreground);

  btnHover.style.background = rgbaToCSS(derived.hover);
  btnHover.style.color = rgbaToCSS(derived.foreground);

  const softComposited = compositeOverWhite(derived.soft);
  btnSoft.style.background = rgbaToCSS(softComposited);
  btnSoft.style.color = rgbaToCSS(derived.softForeground);

  const softHoverComposited = compositeOverWhite(derived.softHover);
  btnSoftHover.style.background = rgbaToCSS(softHoverComposited);
  btnSoftHover.style.color = rgbaToCSS(derived.softForeground);

  const colorName = colorNameInput.value || 'accent';
  const swatchData = [
    { name: '--' + colorName, color: derived.base, hasAlpha: false },
    { name: '--' + colorName + '-foreground', color: derived.foreground, hasAlpha: false },
    { name: '--' + colorName + '-hover', color: derived.hover, hasAlpha: false },
    { name: '--' + colorName + '-soft', color: derived.soft, hasAlpha: true },
    { name: '--' + colorName + '-soft-foreground', color: derived.softForeground, hasAlpha: false },
    { name: '--' + colorName + '-soft-hover', color: derived.softHover, hasAlpha: true },
  ];

  swatchesContainer.innerHTML = swatchData.map(s => {
    const hex = colorToHexStr(s.color);
    const alphaStr = (s.color.a !== undefined && s.color.a < 1)
      ? ` / ${Math.round(s.color.a * 100)}%`
      : '';
    if (s.hasAlpha && s.color.a !== undefined && s.color.a < 1) {
      return `<div class="swatch-row">
        <div class="swatch-color has-alpha">
          <div class="swatch-overlay" style="background: ${rgbaToCSS(s.color)}"></div>
        </div>
        <div class="swatch-info">
          <div class="swatch-name">${s.name}</div>
          <div class="swatch-hex">${hex}${alphaStr}</div>
        </div>
      </div>`;
    }
    return `<div class="swatch-row">
      <div class="swatch-color" style="background: ${rgbaToCSS(s.color)}"></div>
      <div class="swatch-info">
        <div class="swatch-name">${s.name}</div>
        <div class="swatch-hex">${hex}</div>
      </div>
    </div>`;
  }).join('');
}

// ========== Toggle ==========

function toggleBaseMode(): void {
  if (baseMode === 'hex') {
    baseMode = 'oklch';
    baseModeToggle.textContent = 'HEX';
    baseHexRow.classList.add('hidden');
    baseOklchRow.classList.remove('hidden');
    const lch = hexToOklch(basePicker.value);
    baseLInput.value = lch.L.toFixed(4);
    baseCInput.value = lch.C.toFixed(4);
    baseHInput.value = lch.H.toFixed(2);
    basePickerOklch.value = basePicker.value;
  } else {
    baseMode = 'hex';
    baseModeToggle.textContent = 'OKLCH';
    baseHexRow.classList.remove('hidden');
    baseOklchRow.classList.add('hidden');
    const L = parseFloat(baseLInput.value) || 0;
    const C = parseFloat(baseCInput.value) || 0;
    const H = parseFloat(baseHInput.value) || 0;
    const hex = oklchToHex(L, C, H);
    baseHexInput.value = hex.toUpperCase();
    basePicker.value = hex;
  }
}

function toggleFgMode(): void {
  if (fgMode === 'hex') {
    fgMode = 'oklch';
    fgModeToggle.textContent = 'HEX';
    fgHexRow.classList.add('hidden');
    fgOklchRow.classList.remove('hidden');
    const lch = hexToOklch(fgPicker.value);
    fgLInput.value = lch.L.toFixed(4);
    fgCInput.value = lch.C.toFixed(4);
    fgHInput.value = lch.H.toFixed(2);
    fgPickerOklch.value = fgPicker.value;
  } else {
    fgMode = 'hex';
    fgModeToggle.textContent = 'OKLCH';
    fgHexRow.classList.remove('hidden');
    fgOklchRow.classList.add('hidden');
    const L = parseFloat(fgLInput.value) || 0;
    const C = parseFloat(fgCInput.value) || 0;
    const H = parseFloat(fgHInput.value) || 0;
    const hex = oklchToHex(L, C, H);
    fgHexInput.value = hex.toUpperCase();
    fgPicker.value = hex;
  }
}

// ========== Base Sync ==========

export function syncBaseFromPicker(): void {
  if (updatingBase) return;
  updatingBase = true;
  baseHexInput.value = basePicker.value.toUpperCase();
  updatingBase = false;
  updatePreview();
}

function syncBaseFromHex(): void {
  if (updatingBase) return;
  updatingBase = true;
  const hex = baseHexInput.value.trim();
  if (isValidHex(hex)) {
    basePicker.value = normalizeHex(hex);
  }
  updatingBase = false;
  updatePreview();
}

function syncBaseFromOklchFields(): void {
  if (updatingBase) return;
  updatingBase = true;
  const L = parseFloat(baseLInput.value) || 0;
  const C = parseFloat(baseCInput.value) || 0;
  const H = parseFloat(baseHInput.value) || 0;
  const hex = oklchToHex(L, C, H);
  basePickerOklch.value = hex;
  baseHexInput.value = hex.toUpperCase();
  basePicker.value = hex;
  updatingBase = false;
  updatePreview();
}

function syncBaseFromPickerOklch(): void {
  if (updatingBase) return;
  updatingBase = true;
  const hex = basePickerOklch.value;
  const lch = hexToOklch(hex);
  baseLInput.value = lch.L.toFixed(4);
  baseCInput.value = lch.C.toFixed(4);
  baseHInput.value = lch.H.toFixed(2);
  baseHexInput.value = hex.toUpperCase();
  basePicker.value = hex;
  updatingBase = false;
  updatePreview();
}

// ========== Fg Sync ==========

export function syncFgFromPicker(): void {
  if (updatingFg) return;
  updatingFg = true;
  fgHexInput.value = fgPicker.value.toUpperCase();
  updatingFg = false;
  updatePreview();
}

function syncFgFromHex(): void {
  if (updatingFg) return;
  updatingFg = true;
  const hex = fgHexInput.value.trim();
  if (isValidHex(hex)) {
    fgPicker.value = normalizeHex(hex);
  }
  updatingFg = false;
  updatePreview();
}

function syncFgFromOklchFields(): void {
  if (updatingFg) return;
  updatingFg = true;
  const L = parseFloat(fgLInput.value) || 0;
  const C = parseFloat(fgCInput.value) || 0;
  const H = parseFloat(fgHInput.value) || 0;
  const hex = oklchToHex(L, C, H);
  fgPickerOklch.value = hex;
  fgHexInput.value = hex.toUpperCase();
  fgPicker.value = hex;
  updatingFg = false;
  updatePreview();
}

function syncFgFromPickerOklch(): void {
  if (updatingFg) return;
  updatingFg = true;
  const hex = fgPickerOklch.value;
  const lch = hexToOklch(hex);
  fgLInput.value = lch.L.toFixed(4);
  fgCInput.value = lch.C.toFixed(4);
  fgHInput.value = lch.H.toFixed(2);
  fgHexInput.value = hex.toUpperCase();
  fgPicker.value = hex;
  updatingFg = false;
  updatePreview();
}

// ========== Event Listeners ==========

baseModeToggle.addEventListener('click', toggleBaseMode);
fgModeToggle.addEventListener('click', toggleFgMode);

basePicker.addEventListener('input', syncBaseFromPicker);
baseHexInput.addEventListener('input', syncBaseFromHex);
basePickerOklch.addEventListener('input', syncBaseFromPickerOklch);
baseLInput.addEventListener('input', syncBaseFromOklchFields);
baseCInput.addEventListener('input', syncBaseFromOklchFields);
baseHInput.addEventListener('input', syncBaseFromOklchFields);

fgPicker.addEventListener('input', syncFgFromPicker);
fgHexInput.addEventListener('input', syncFgFromHex);
fgPickerOklch.addEventListener('input', syncFgFromPickerOklch);
fgLInput.addEventListener('input', syncFgFromOklchFields);
fgCInput.addEventListener('input', syncFgFromOklchFields);
fgHInput.addEventListener('input', syncFgFromOklchFields);

colorNameInput.addEventListener('input', () => {
  colorNameInput.style.borderColor = '';
  updatePreview();
});

btnPrimary.addEventListener('mouseover', () => {
  if (currentDerived) {
    btnPrimary.style.background = rgbaToCSS(currentDerived.hover);
  }
});
btnPrimary.addEventListener('mouseout', () => {
  if (currentDerived) {
    btnPrimary.style.background = rgbaToCSS(currentDerived.base);
  }
});
