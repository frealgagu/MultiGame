// Update check for the test APK (downloaded from the website): it does not update itself, so on launch and
// when it returns to the foreground (at most every few hours) it reads version.json from the published site
// and, when there is a newer version, shows its release notes and offers the new APK. The web always loads
// the live site and the Google Play build is updated by the store, so neither needs this.
import { h, toast } from './dom';
import { t } from './i18n';
import { showModal } from './modal';
import { activeLang } from './settings';
import { isNewer } from '../../tools/release-notes.mjs';

export const SITE = 'https://frealgagu.github.io/MultiGame/';
const RECHECK_MS = 6 * 3600 * 1000;
let lastCheck = 0;

interface Published {
  version: string;
  notesByLang?: Record<string, { version: string; title: string; items: string[] }[]>;
}

/** The latest published version, or null when offline. */
async function published(): Promise<Published | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(`${SITE}version.json?t=${Date.now()}`, { cache: 'no-store', signal: ctrl.signal });
    return res.ok ? ((await res.json()) as Published) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function offer(info: Published): void {
  const notes = (info.notesByLang?.[activeLang()] ?? info.notesByLang?.en ?? [])
    .filter((n) => isNewer(n.version, __APP_VERSION__))
    .slice(0, 3);
  let close = () => {};
  close = showModal(
    h('div', { class: 'release-notes' },
      h('div', { class: 'help-icon' }, '🆕'),
      h('h2', {}, t('updateTitle', { v: info.version })),
      h('p', { class: 'muted' }, t('updateText', { v: __APP_VERSION__ })),
      ...notes.map(noteBlock),
      h('div', { class: 'result-buttons' },
        h('button', { class: 'btn primary', onclick: () => { close(); location.href = `${SITE}multigame.apk`; } }, `⬇️ ${t('updateDownload')}`),
        h('button', { class: 'btn ghost', onclick: () => close() }, t('later')),
      ),
    ),
  );
}

/** One version of the release notes: its title and items. */
export function noteBlock(n: { version: string; title: string; items: string[] }): HTMLElement {
  return h('section', { class: 'note' },
    h('h3', {}, `v${n.version} · ${n.title}`),
    h('ul', {}, n.items.map((i) => h('li', {}, i))),
  );
}

/** manual: from Settings, which also reports "up to date" and "offline". */
export async function checkForUpdate(manual = false): Promise<void> {
  if (!manual && Date.now() - lastCheck < RECHECK_MS) return;
  lastCheck = Date.now();
  const info = await published();
  if (!info) {
    if (manual) toast(`📶 ${t('updateOffline')}`);
    return;
  }
  if (isNewer(info.version, __APP_VERSION__)) offer(info);
  else if (manual) toast(`✅ ${t('upToDate', { v: __APP_VERSION__ })}`);
}
