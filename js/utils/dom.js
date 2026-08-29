export function getElement(id) {
  return document.getElementById(id);
}

export function getElements(selector) {
  return document.querySelectorAll(selector);
}

export function createElement(tag, options = {}) {
  const el = document.createElement(tag);
  if (options.className) el.className = options.className;
  if (options.id) el.id = options.id;
  if (options.style) Object.assign(el.style, options.style);
  if (options.textContent) el.textContent = options.textContent;
  if (options.innerHTML) el.innerHTML = options.innerHTML;
  if (options.srcdoc) el.srcdoc = options.srcdoc;
  if (options.sandbox) el.sandbox = options.sandbox;
  return el;
}

export function showElement(el) {
  if (el) el.style.display = '';
}

export function hideElement(el) {
  if (el) el.style.display = 'none';
}

export function addClass(el, className) {
  if (el) el.classList.add(className);
}

export function removeClass(el, className) {
  if (el) el.classList.remove(className);
}

export function toggleClass(el, className, force) {
  if (el) el.classList.toggle(className, force);
}

export function hasClass(el, className) {
  return el ? el.classList.contains(className) : false;
}

export function setStyle(el, styles) {
  if (el && styles) Object.assign(el.style, styles);
}

export function createBlobURL(content, type = 'text/html') {
  const blob = new Blob([content], { type: `${type};charset=utf-8` });
  return URL.createObjectURL(blob);
}

export function revokeBlobURL(url) {
  URL.revokeObjectURL(url);
}
