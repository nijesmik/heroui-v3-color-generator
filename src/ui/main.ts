import './style.css';
import { syncBaseFromPicker, syncFgFromPicker, getCurrentDerived } from './ui-sync';

// ========== DOM References ==========

const colorNameInput = document.getElementById('colorName') as HTMLInputElement;
const collectionSelect = document.getElementById('collectionSelect') as HTMLSelectElement;
const collectionNewRow = document.getElementById('collectionNewRow') as HTMLElement;
const newCollectionName = document.getElementById('newCollectionName') as HTMLInputElement;
const collectionCancelBtn = document.getElementById('collectionCancelBtn') as HTMLButtonElement;
const generateBtn = document.getElementById('generateBtn') as HTMLButtonElement;

// ========== Collection Dropdown ==========

function showNewCollectionInput() {
  collectionSelect.classList.add('hidden');
  collectionNewRow.classList.remove('hidden');
  collectionCancelBtn.classList.remove('hidden');
  newCollectionName.value = '';
  newCollectionName.focus();
}

function showCollectionSelect() {
  collectionNewRow.classList.add('hidden');
  collectionSelect.classList.remove('hidden');
  collectionSelect.value = collectionSelect.options.length > 1 ? collectionSelect.options[0].value : '__new__';
}

collectionSelect.addEventListener('change', () => {
  if (collectionSelect.value === '__new__') {
    showNewCollectionInput();
  }
});

collectionCancelBtn.addEventListener('click', showCollectionSelect);

newCollectionName.addEventListener('input', () => {
  newCollectionName.style.borderColor = '';
});

// ========== Generate Button ==========

generateBtn.addEventListener('click', () => {
  const derived = getCurrentDerived();
  if (!derived) return;

  const colorName = (colorNameInput.value || '').trim();
  if (!colorName) {
    colorNameInput.style.borderColor = '#ef4444';
    colorNameInput.focus();
    return;
  }

  let collectionName: string;
  const isNewMode = !collectionNewRow.classList.contains('hidden');
  if (isNewMode) {
    collectionName = (newCollectionName.value || '').trim();
    if (!collectionName) {
      newCollectionName.style.borderColor = '#ef4444';
      newCollectionName.focus();
      return;
    }
  } else {
    collectionName = collectionSelect.value;
  }

  generateBtn.disabled = true;
  generateBtn.textContent = 'Generating...';
  parent.postMessage({
    pluginMessage: {
      type: 'generate-variables',
      colorName: colorName,
      collectionName: collectionName,
      colors: {
        base: derived.base,
        foreground: derived.foreground,
        hover: derived.hover,
        soft: derived.soft,
        softForeground: derived.softForeground,
        softHover: derived.softHover
      }
    }
  }, '*');
});

// ========== Plugin Messages ==========

parent.postMessage({ pluginMessage: { type: 'get-collections' } }, '*');

window.onmessage = (event) => {
  const msg = event.data.pluginMessage;
  if (!msg) return;

  if (msg.type === 'collections-list') {
    const prev = collectionSelect.value;
    collectionSelect.innerHTML = '';
    msg.collections.forEach((c: { name: string }) => {
      const opt = document.createElement('option');
      opt.value = c.name;
      opt.textContent = c.name;
      collectionSelect.appendChild(opt);
    });
    const newOpt = document.createElement('option');
    newOpt.value = '__new__';
    newOpt.textContent = '+ New Collection';
    collectionSelect.appendChild(newOpt);
    if (msg.collections.length === 0) {
      showNewCollectionInput();
      collectionCancelBtn.classList.add('hidden');
    } else if (prev && prev !== '__new__' && [...collectionSelect.options].some(o => o.value === prev)) {
      collectionSelect.value = prev;
    }
  } else if (msg.type === 'generate-success') {
    generateBtn.disabled = false;
    generateBtn.textContent = 'Generated!';
    setTimeout(() => { generateBtn.textContent = 'Generate Variables'; }, 2000);
    parent.postMessage({ pluginMessage: { type: 'get-collections' } }, '*');
  } else if (msg.type === 'generate-error') {
    generateBtn.disabled = false;
    generateBtn.textContent = 'Generate Variables';
  }
};

// ========== Initialize ==========

syncBaseFromPicker();
syncFgFromPicker();
