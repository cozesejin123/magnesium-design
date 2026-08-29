import { getElement, getElements, hideElement, showElement, addClass, removeClass } from '../utils/dom.js';

const STEP_KEYS = ['input', 'directions', 'context', 'outline', 'result'];
const STEP_ORDER = Object.fromEntries(STEP_KEYS.map((key, index) => [key, index]));

const steps = STEP_KEYS.reduce((acc, id) => {
  acc[id] = getElement('step-' + id);
  return acc;
}, {});

const errorArea = getElement('errorArea');
let lastStep = STEP_KEYS[0];

export function getSteps() {
  return steps;
}

export function getLastStep() {
  return lastStep;
}

export function getStepOrder(name) {
  return STEP_ORDER[name] ?? -1;
}

export function getStepKeys() {
  return STEP_KEYS;
}

export function goStep(name, opts = {}) {
  const { noStepper } = opts;
  lastStep = name;

  Object.values(steps).forEach(s => hideElement(s));
  if (steps[name]) showElement(steps[name]);

  hideElement(errorArea);

  if (!noStepper) {
    const currentOrder = getStepOrder(name);
    getElements('.step-dot').forEach(dot => {
      const dotOrder = getStepOrder(dot.dataset.step);
      removeClass(dot, 'done');
      removeClass(dot, 'active');
      const item = dot.closest('.step-item');
      if (item) removeClass(item, 'active');
      if (dotOrder < currentOrder) {
        addClass(dot, 'done');
      }
      if (dotOrder === currentOrder) {
        addClass(dot, 'active');
        if (item) addClass(item, 'active');
      }
    });
    getElements('.step-line').forEach((line, i) => {
      if (i < currentOrder) addClass(line, 'done');
      else removeClass(line, 'done');
    });
  }
}

export function showError(message) {
  if (errorArea) {
    errorArea.innerHTML = '';
    const icon = document.createElement('span');
    icon.className = 'error-icon';
    errorArea.appendChild(icon);
    errorArea.appendChild(document.createTextNode(message));
    showElement(errorArea);
  }
}

export function hideError() {
  hideElement(errorArea);
}
