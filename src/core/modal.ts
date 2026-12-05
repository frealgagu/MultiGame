import { h } from './dom';

/** Closes the open dialog, if any. */
let current: (() => void) | null = null;

export function isModalOpen(): boolean {
  return current !== null;
}

export function closeModal(): void {
  current?.();
}

/**
 * Shows a dialog (only one at a time) and returns the function that closes it.
 * A dismissable dialog also closes when tapping outside it.
 */
export function showModal(content: HTMLElement, onClose?: () => void, dismissable = true): () => void {
  closeModal();
  const backdrop = h('div', { class: 'modal-backdrop' }, h('div', { class: 'modal' }, content));
  if (dismissable) backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  document.body.append(backdrop);
  requestAnimationFrame(() => backdrop.classList.add('show'));
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    if (current === close) current = null;
    backdrop.classList.remove('show');
    setTimeout(() => backdrop.remove(), 200);
    onClose?.();
  }
  current = close;
  return close;
}
