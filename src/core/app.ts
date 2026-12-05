import { h, toast } from './dom';
import { backupName, exportBackup, importBackup, pickBackupFile, saveBackupFile } from './backup';
import { closeModal, isModalOpen, showModal } from './modal';
import { isNative, isPlayStore } from './native';
import { showTip, tipMode } from './tip';
import { checkForUpdate, noteBlock, SITE } from './update';
import { isNewer } from '../../tools/release-notes.mjs';
import { LANG_NAMES, translate, t } from './i18n';
import { createRng } from './rng';
import { playSfx, vibrate } from './sound';
import { activeLang, applyTheme, detectLang, getSettings, updateSettings } from './settings';
import { allEntries, clearAll, createStore, readJSON, writeJSON } from './storage';
import { CATEGORIES, LANGS, type Category, type Dir, type GameContext, type GameDef } from './types';

let games: GameDef[] = [];
let appRoot: HTMLElement;
let teardown: (() => void) | null = null;
let menuFilter: Category | 'all' = 'all';
let menuQuery = '';
let navigatedInApp = false;

const gameStore = (id: string) => createStore(`game:${id}`);
/** Toolbar height per game, so boards are sized knowing the space the tools will take. */
const toolbarHeight = new Map<string, number>();
const gameName = (g: GameDef) => translate('name', undefined, g.strings);

export function startApp(root: HTMLElement, list: GameDef[]): void {
  appRoot = root;
  games = list;
  applyTheme();
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme);
  window.addEventListener('hashchange', route);
  route();
  announceUpdate();
}

/** Handles the hardware back button (Android). Returns false when the app should exit. */
export function handleBack(): boolean {
  if (isModalOpen()) {
    closeModal();
    return true;
  }
  if (location.hash && location.hash !== '#/') {
    goMenu();
    return true;
  }
  return false;
}

function goMenu(): void {
  if (navigatedInApp) history.back();
  else location.hash = '#/';
}

function navigate(hash: string): void {
  navigatedInApp = true;
  location.hash = hash;
}

function route(): void {
  teardown?.();
  teardown = null;
  closeModal();
  const hash = location.hash.replace(/^#\/?/, '');
  const [page, id] = hash.split('/');
  if (page === 'play') {
    const game = games.find((g) => g.id === id);
    if (game) return renderGame(game);
  }
  if (page === 'settings') return renderSettings();
  navigatedInApp = false;
  renderMenu();
}

/* ------------------------------------------------------------------ menu */

function progressLabel(g: GameDef): string {
  const store = gameStore(g.id);
  if (g.mode === 'levels') {
    const unlocked = store.get('unlocked', 1);
    return unlocked > 1 ? t('levelShort', { n: unlocked }) : '';
  }
  const best = store.get<number | null>('best', null);
  return best !== null ? t('best', { n: best }) : '';
}

function renderMenu(): void {
  const grid = h('div', { class: 'menu-sections' });

  const draw = () => {
    grid.replaceChildren();
    const q = menuQuery.trim().toLowerCase();
    const cats = menuFilter === 'all' ? CATEGORIES : [menuFilter];
    let count = 0;
    for (const cat of cats) {
      const list = games.filter(
        (g) =>
          g.category === cat &&
          (!q || gameName(g).toLowerCase().includes(q) || translate('desc', undefined, g.strings).toLowerCase().includes(q)),
      );
      if (!list.length) continue;
      count += list.length;
      grid.append(
        h('section', { class: 'menu-section' },
          h('h2', {}, t(`cat.${cat}`)),
          h('div', { class: 'cards' },
            list.map((g) =>
              h('button', { class: `card cat-${g.category}`, onclick: () => { playSfx('tap'); navigate(`#/play/${g.id}`); } },
                h('span', { class: 'card-icon' }, g.icon),
                h('span', { class: 'card-name' }, gameName(g)),
                h('span', { class: 'card-desc' }, translate('desc', undefined, g.strings)),
                h('span', { class: 'card-progress' }, progressLabel(g)),
              ),
            ),
          ),
        ),
      );
    }
    if (!count) grid.append(h('p', { class: 'empty' }, t('noResults')));
  };

  const chips = h('div', { class: 'chips' });
  const drawChips = () => {
    chips.replaceChildren(
      ...(['all', ...CATEGORIES] as const).map((c) =>
        h('button', {
          class: 'chip' + (menuFilter === c ? ' active' : ''),
          onclick: () => { menuFilter = c; drawChips(); draw(); },
        }, c === 'all' ? t('all') : t(`cat.${c}`)),
      ),
    );
  };
  drawChips();

  const search = h('input', {
    class: 'search', type: 'search', placeholder: t('search'), value: menuQuery,
    oninput: (e: Event) => { menuQuery = (e.target as HTMLInputElement).value; draw(); },
  });

  appRoot.replaceChildren(
    h('div', { class: 'screen menu' },
      h('header', { class: 'menu-header' },
        h('div', {},
          h('h1', { class: 'logo' }, 'Multi', h('span', {}, 'Game')),
          h('p', { class: 'tagline' }, t('tagline')),
        ),
        h('button', { class: 'icon-btn', 'aria-label': t('settings'), onclick: () => navigate('#/settings') }, '⚙️'),
      ),
      search,
      chips,
      grid,
    ),
  );
  draw();
}

/* -------------------------------------------------------------- settings */

function renderSettings(): void {
  const s = getSettings();
  const row = (label: string, control: HTMLElement) => h('label', { class: 'setting' }, h('span', {}, label), control);
  const select = (value: string, options: [string, string][], onChange: (v: string) => void) => {
    const el = h('select', { onchange: (e: Event) => onChange((e.target as HTMLSelectElement).value) },
      options.map(([v, label]) => h('option', { value: v, selected: v === value }, label)));
    return el;
  };
  const toggle = (value: boolean, onChange: (v: boolean) => void) =>
    h('input', { type: 'checkbox', class: 'switch', checked: value, onchange: (e: Event) => onChange((e.target as HTMLInputElement).checked) });

  appRoot.replaceChildren(
    h('div', { class: 'screen settings' },
      h('header', { class: 'topbar' },
        h('button', { class: 'icon-btn', 'aria-label': t('back'), onclick: goMenu }, '←'),
        h('h1', {}, t('settings')),
        h('span', { class: 'icon-btn ghost' }),
      ),
      h('div', { class: 'settings-list' },
        row(t('language'), select(s.lang, [['auto', `${t('auto')} (${LANG_NAMES[detectLang()]})`], ...LANGS.map((l) => [l, LANG_NAMES[l]] as [string, string])], (v) => {
          updateSettings({ lang: v as any });
          dropSessions();
          renderSettings();
        })),
        row(t('theme'), select(s.theme, [['auto', t('auto')], ['dark', t('dark')], ['light', t('light')]], (v) => { updateSettings({ theme: v as any }); dropSessions(); })),
        row(t('sound'), toggle(s.sound, (v) => updateSettings({ sound: v }))),
        row(t('vibration'), toggle(s.vibration, (v) => updateSettings({ vibration: v }))),
        tipMode() ? h('button', { class: 'btn tip-btn', onclick: () => showTip(tipMode()) }, `☕ ${t('tip')}`) : null,
        h('button', { class: 'btn', onclick: showBackup }, `💾 ${t('backup')}`),
        h('button', { class: 'btn', onclick: () => showWhatsNew() }, `🆕 ${t('whatsNew')}`),
        selfUpdating() ? h('button', { class: 'btn', onclick: () => void checkForUpdate(true) }, `🔄 ${t('checkUpdates')}`) : null,
        !isNative() && import.meta.env.PROD
          ? h('a', { class: 'btn', href: 'multigame.apk', download: 'MultiGame.apk' }, `📱 ${t('androidApp')}`)
          : null,
        h('button', { class: 'btn', onclick: showAbout }, `ℹ️ ${t('about')}`),
        deleteDataControl(),
        h('p', { class: 'version' }, `MultiGame · ${t('version', { v: __APP_VERSION__ })}`),
      ),
    ),
  );
}


const PAGES_URL = SITE;

/** The test APK checks the website for new versions; the Google Play build is updated by the store. */
export const selfUpdating = (): boolean => isNative() && !isPlayStore();

/** Backup dialog: save or open a file, or copy and paste the backup as text. */
function showBackup(): void {
  const msg = h('p', { class: 'tip-msg' });
  const text = h('textarea', { class: 'backup-text', rows: 4, placeholder: t('backupPlaceholder'), spellcheck: 'false' });
  const restore = (content: string) => {
    const result = importBackup(content);
    if (!result.ok) {
      msg.textContent = t(result.reason === 'tooNew' ? 'backupTooNew' : 'backupInvalid');
      return;
    }
    dropSessions();
    toast(t('backupRestored'));
    setTimeout(() => location.reload(), 600);
  };
  let close = () => {};
  close = showModal(
    h('div', { class: 'backup' },
      h('div', { class: 'help-icon' }, '💾'),
      h('h2', {}, t('backup')),
      h('p', { class: 'muted' }, t('backupText')),
      h('div', { class: 'backup-buttons' },
        h('button', { class: 'btn primary', onclick: async () => {
          try {
            const how = await saveBackupFile(exportBackup());
            msg.textContent = how === 'downloaded' ? t('backupSaved', { name: backupName() }) : how === 'shared' ? t('backupShared') : '';
          } catch (e) {
            console.error(e);
            msg.textContent = t('backupFailed');
          }
        } }, `💾 ${t('saveFile')}`),
        h('button', { class: 'btn', onclick: async () => {
          const content = await pickBackupFile();
          if (content !== null) restore(content);
        } }, `📂 ${t('openFile')}`),
        h('button', { class: 'btn', onclick: async () => {
          text.value = exportBackup();
          text.select();
          try {
            await navigator.clipboard.writeText(text.value);
            msg.textContent = t('backupCopied');
          } catch {
            msg.textContent = t('backupCopyManual');
          }
        } }, `📋 ${t('copyText')}`),
      ),
      text,
      h('button', { class: 'btn', onclick: () => restore(text.value) }, `⬆️ ${t('loadText')}`),
      msg,
      h('button', { class: 'btn ghost', onclick: () => close() }, t('close')),
    ),
  );
}

/** Release notes of the latest versions, in the player's language. */
function showWhatsNew(onlyNewerThan?: string): void {
  const all = __RELEASE_NOTES__[activeLang()] ?? __RELEASE_NOTES__.en ?? [];
  const notes = onlyNewerThan ? all.filter((n) => isNewer(n.version, onlyNewerThan)) : all;
  if (!notes.length) return;
  let close = () => {};
  close = showModal(
    h('div', { class: 'release-notes' },
      h('div', { class: 'help-icon' }, '🆕'),
      h('h2', {}, t('whatsNew')),
      ...notes.map(noteBlock),
      h('button', { class: 'btn primary', onclick: () => close() }, t('gotIt')),
    ),
  );
}

/** After an update, show once what changed since the version the player had. */
function announceUpdate(): void {
  // v1.0.0 did not record the version: a player with progress but no record comes from it.
  const hasProgress = Object.keys(allEntries()).some((k) => k.startsWith('game:'));
  const seen = readJSON<string | null>('seenVersion', null) ?? (hasProgress ? '1.0.0' : null);
  writeJSON('seenVersion', __APP_VERSION__);
  // A first install has nothing to compare with.
  if (seen && isNewer(__APP_VERSION__, seen)) showWhatsNew(seen);
}
const PRIVACY_PAGES: Record<string, string> = {
  en: 'privacy.html',
  es: 'privacidad.html',
  fr: 'confidentialite.html',
  pt: 'privacidade.html',
};

/** About dialog: app info, author, contact and privacy links. */
function showAbout(): void {
  let close = () => {};
  const item = (icon: string, html: string) => {
    const li = h('li', {}, h('span', { class: 'about-ico' }, icon));
    const text = h('span', {});
    text.innerHTML = html;
    li.append(text);
    return li;
  };
  const link = (href: string, label: string) => `<a href="${href}" target="_blank" rel="noopener">${label}</a>`;
  const privacy = PAGES_URL + PRIVACY_PAGES[activeLang()];
  const body = h('div', { class: 'about' },
    h('div', { class: 'about-head' },
      h('img', { src: 'icon.svg', alt: '', width: 64, height: 64 }),
      h('div', {}, h('strong', {}, 'MultiGame'), h('span', { class: 'muted' }, t('version', { v: __APP_VERSION__ }))),
    ),
    h('p', {}, t('aboutText')),
    h('ul', { class: 'about-list' },
      item('👤', t('aboutAuthor')),
      item('✉️', link('mailto:frealgagu@gmail.com', t('aboutContact'))),
      item('🌐', link(PAGES_URL, t('aboutWeb'))),
      item('🔒', `${t('aboutPrivacy')} ${link(privacy, t('privacyPolicy'))}`),
      item('🎨', t('aboutCredits')),
      item('📜', link('https://github.com/frealgagu/MultiGame', t('aboutLicense'))),
    ),
    h('button', { class: 'btn primary', onclick: () => close() }, t('gotIt')),
  );
  close = showModal(body);
}

/** Two-step delete: a button that turns into a slider which must be dragged to the end. */
function deleteDataControl(): HTMLElement {
  const wrap = h('div', { class: 'delete-data' });
  const button = h('button', { class: 'btn danger' }, `🗑️ ${t('deleteData')}`);
  const label = h('span', { class: 'slide-label' }, t('slideToDelete'));
  const knob = h('button', { class: 'slide-knob', 'aria-label': t('slideToDelete') }, '🗑️');
  const slide = h('div', { class: 'slide-confirm', hidden: true }, label, knob);
  wrap.append(button, slide);

  let timer = 0;
  let done = false;
  const maxX = () => slide.clientWidth - knob.offsetWidth - 8;
  const place = (x: number) => {
    knob.style.transform = `translateX(${x}px)`;
    slide.style.setProperty('--slide', String(maxX() > 0 ? x / maxX() : 0));
  };
  const showButton = () => {
    clearTimeout(timer);
    if (done) return;
    place(0);
    slide.hidden = true;
    button.hidden = false;
  };
  const armBack = () => {
    clearTimeout(timer);
    timer = window.setTimeout(showButton, 8000);
  };
  button.addEventListener('click', () => {
    playSfx('tap');
    button.hidden = true;
    slide.hidden = false;
    place(0);
    armBack();
  });
  knob.addEventListener('pointerdown', (ev: PointerEvent) => {
    if (done) return;
    clearTimeout(timer);
    knob.setPointerCapture(ev.pointerId);
    slide.classList.add('dragging');
    const startX = ev.clientX;
    let x = 0;
    const move = (e: PointerEvent) => {
      x = Math.max(0, Math.min(maxX(), e.clientX - startX));
      place(x);
    };
    const up = () => {
      knob.removeEventListener('pointermove', move);
      knob.removeEventListener('pointerup', up);
      knob.removeEventListener('pointercancel', up);
      slide.classList.remove('dragging');
      if (x >= maxX() - 2) {
        done = true;
        place(maxX());
        slide.classList.add('done');
        label.textContent = t('deleting');
        const keep = getSettings();
        clearAll();
        updateSettings(keep);
        vibrate(40);
        setTimeout(() => location.reload(), 250);
      } else {
        place(0);
        armBack();
      }
    };
    knob.addEventListener('pointermove', move);
    knob.addEventListener('pointerup', up);
    knob.addEventListener('pointercancel', up);
  });
  return wrap;
}

/* ------------------------------------------------------------ game screen */

/**
 * A game screen kept alive while the player is elsewhere, so leaving a game pauses it
 * instead of throwing it away. Sessions live until the app closes, the language changes
 * or the game ends.
 */
interface Session {
  screen: HTMLElement;
  /** Shows the screen again; the game resumes (real-time games wait for a tap). */
  show(): void;
  /** The player left the screen: pause the game and keep it. */
  hide(): void;
  destroy(): void;
  /** True once the round ended (won or lost): such a session is not kept. */
  ended(): boolean;
}

const sessions = new Map<string, Session>();

/** Drops every kept game (e.g. when the language changes). */
function dropSessions(): void {
  sessions.forEach((s) => s.destroy());
  sessions.clear();
}

function renderGame(game: GameDef): void {
  let session = sessions.get(game.id);
  if (!session) {
    session = createSession(game);
    sessions.set(game.id, session);
  }
  appRoot.replaceChildren(session.screen);
  session.show();
  const current = session;
  teardown = () => {
    current.hide();
    if (current.ended()) {
      current.destroy();
      sessions.delete(game.id);
    }
  };
}

function createSession(game: GameDef): Session {
  const store = gameStore(game.id);
  const tg = (key: string, params?: Record<string, string | number>) => translate(key, params, game.strings);

  const title = h('h1', {}, gameName(game));
  const levelLabel = h('span', { class: 'level-label' });
  const prevBtn = h('button', { class: 'icon-btn small', 'aria-label': '-' }, '◀');
  const nextBtn = h('button', { class: 'icon-btn small', 'aria-label': '+' }, '▶');
  const levelBar = h('div', { class: 'levelbar' }, prevBtn, levelLabel, nextBtn);
  const info = h('div', { class: 'info' });
  const play = h('div', { class: 'play' });
  const tools = h('div', { class: 'toolbar' });

  let helpOpen = false;
  const showHelp = (onClose?: () => void) => {
    let close = () => {};
    helpOpen = true;
    const body = h('div', { class: 'help' },
      h('div', { class: 'help-icon' }, game.icon),
      h('h2', {}, gameName(game)),
      ...tg('help').split('\n').map((p) => h('p', {}, p)),
      h('button', { class: 'btn primary', onclick: () => close() }, t('gotIt')),
    );
    close = showModal(body, () => { helpOpen = false; onClose?.(); });
  };

  const screen = h('div', { class: `screen game cat-${game.category}` },
    h('header', { class: 'topbar' },
      h('button', { class: 'icon-btn', 'aria-label': t('back'), onclick: goMenu }, '←'),
      title,
      h('button', { class: 'icon-btn', 'aria-label': t('help'), onclick: () => showHelp() }, '?'),
      h('button', { class: 'icon-btn', 'aria-label': t('restart'), onclick: () => mount() }, '↻'),
    ),
    levelBar,
    info,
    play,
    tools,
  );

  let level = Math.max(1, store.get('level', 1));
  let cleanups: (() => void)[] = [];
  let alive = false;
  /** The round ended (win or game over). */
  let stopped = false;
  /** The player is on another screen. */
  let away = false;
  /** Real-time games wait behind a "tap to start / continue" overlay. */
  let held = false;
  /** The game uses a real-time loop, so it must not run while nobody is looking. */
  let realtime = false;
  /** Pausable clock for ctx.now(). */
  let clockBase = 0;
  let clockFrom = performance.now();
  let clockRunning = true;

  const isPaused = () => stopped || away || held || helpOpen || document.hidden;
  const syncClock = () => {
    const run = !isPaused();
    if (run === clockRunning) return;
    if (run) clockFrom = performance.now();
    else clockBase += performance.now() - clockFrom;
    clockRunning = run;
  };
  const elapsed = () => clockBase + (clockRunning ? performance.now() - clockFrom : 0);

  const overlay = h('button', { class: 'resume-overlay' });
  const hold = (key: 'tapToStart' | 'tapToContinue') => {
    held = true;
    overlay.replaceChildren(h('span', { class: 'resume-icon' }, '▶'), h('span', {}, t(key)));
    play.append(overlay);
    syncClock();
  };
  overlay.addEventListener('click', (e) => {
    e.stopPropagation();
    held = false;
    overlay.remove();
    playSfx('tap');
    syncClock();
  });

  const unmount = () => {
    alive = false;
    cleanups.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    cleanups = [];
  };

  const updateLevelBar = () => {
    if (game.mode !== 'levels') {
      const best = store.get<number | null>('best', null);
      levelLabel.textContent = best !== null ? t('best', { n: best }) : '';
      prevBtn.style.visibility = nextBtn.style.visibility = 'hidden';
      return;
    }
    const unlocked = store.get('unlocked', 1);
    levelLabel.textContent = t('level', { n: level });
    prevBtn.disabled = level <= 1;
    nextBtn.disabled = level >= unlocked;
  };
  const setLevel = (n: number) => { level = n; store.set('level', level); };
  prevBtn.onclick = () => { if (level > 1) { setLevel(level - 1); mount(); } };
  nextBtn.onclick = () => { if (level < store.get('unlocked', 1)) { setLevel(level + 1); mount(); } };

  function mount(retry = true): void {
    unmount();
    closeModal();
    play.replaceChildren();
    tools.replaceChildren();
    const reserved = toolbarHeight.get(game.id) ?? 0;
    tools.style.minHeight = reserved + 'px';
    info.textContent = '';
    alive = true;
    stopped = false;
    held = false;
    realtime = false;
    clockBase = 0;
    clockFrom = performance.now();
    clockRunning = true;
    updateLevelBar();
    const myCleanups = cleanups;
    const ctx: GameContext = {
      game,
      root: play,
      lang: activeLang(),
      level: game.mode === 'levels' ? level : 1,
      rng: game.mode === 'levels' ? createRng(`${game.id}#${level}`) : createRng(),
      store,
      get best() { return store.get<number>('best', 0); },
      t: tg,
      setInfo: (text) => { info.textContent = text; },
      addTool: (label, onClick, opts = {}) => {
        const btn = h('button', { class: 'tool' + (opts.toggle ? ' toggle' : '') + (opts.active ? ' active' : '') }, label);
        btn.addEventListener('click', () => {
          if (opts.toggle) btn.classList.toggle('active');
          playSfx('tap');
          onClick(btn);
        });
        tools.append(btn);
        return btn;
      },
      win: (opts = {}) => {
        if (stopped || !alive) return;
        stopped = true;
        syncClock();
        const unlocked = store.get('unlocked', 1);
        if (level + 1 > unlocked) store.set('unlocked', level + 1);
        // Coming back from the menu after a win starts the next level.
        const won = level;
        store.set('level', level + 1);
        playSfx('win');
        vibrate(40);
        setTimeout(() => {
          if (!alive || away) return;
          let close = () => {};
          close = showModal(
            h('div', { class: 'result' },
              h('div', { class: 'result-icon' }, '🏆'),
              h('h2', {}, t('levelComplete')),
              opts.text ? h('p', {}, opts.text) : null,
              h('div', { class: 'result-buttons' },
                h('button', { class: 'btn primary', onclick: () => { close(); setLevel(won + 1); mount(); } }, t('next')),
                h('button', { class: 'btn', onclick: () => { close(); setLevel(won); mount(); } }, t('replay')),
                h('button', { class: 'btn ghost', onclick: () => { close(); goMenu(); } }, t('menu')),
              ),
            ),
            undefined,
            false,
          );
        }, 450);
      },
      gameOver: (opts = {}) => {
        if (stopped || !alive) return;
        stopped = true;
        syncClock();
        const score = opts.score;
        let isBest = false;
        if (score !== undefined) {
          const prev = store.get<number | null>('best', null);
          isBest = prev === null || (game.lowerIsBetter ? score < prev : score > prev);
          if (isBest && (score > 0 || game.lowerIsBetter)) store.set('best', score);
          else isBest = false;
        }
        playSfx(opts.won || isBest ? 'win' : 'lose');
        vibrate(opts.won ? 40 : 80);
        updateLevelBar();
        setTimeout(() => {
          if (!alive || away) return;
          let close = () => {};
          close = showModal(
            h('div', { class: 'result' },
              h('div', { class: 'result-icon' }, opts.won ? '🏆' : isBest ? '🌟' : '🎮'),
              h('h2', {}, opts.won ? t('youWin') : t('gameOver')),
              opts.text ? h('p', {}, opts.text) : null,
              score !== undefined ? h('p', { class: 'big' }, String(score)) : null,
              isBest ? h('p', { class: 'badge' }, t('newBest')) : score !== undefined ? h('p', {}, t('best', { n: store.get('best', score) })) : null,
              h('div', { class: 'result-buttons' },
                h('button', { class: 'btn primary', onclick: () => { close(); mount(); } }, t('playAgain')),
                h('button', { class: 'btn ghost', onclick: () => { close(); goMenu(); } }, t('menu')),
              ),
            ),
            undefined,
            false,
          );
        }, 450);
      },
      restart: () => mount(),
      sfx: playSfx,
      vibrate,
      onCleanup: (fn) => { myCleanups.push(fn); },
      listen: (target, type, fn, opts) => {
        target.addEventListener(type, fn, opts);
        myCleanups.push(() => target.removeEventListener(type, fn, opts));
      },
      timeout: (ms, fn) => {
        // While the game is away or waiting for a tap, the callback waits too.
        let id = 0;
        const run = () => {
          if (!alive || myCleanups !== cleanups) return;
          if (away || held || document.hidden) { id = window.setTimeout(run, 150); return; }
          fn();
        };
        id = window.setTimeout(run, ms);
        myCleanups.push(() => clearTimeout(id));
      },
      every: (ms, fn) => {
        const id = window.setInterval(() => { if (!isPaused()) fn(); }, ms);
        myCleanups.push(() => clearInterval(id));
      },
      loop: (fn) => {
        realtime = true;
        let last = performance.now();
        let id = 0;
        const frame = (now: number) => {
          const dt = Math.min(0.05, (now - last) / 1000);
          last = now;
          if (!isPaused()) fn(dt, now);
          id = requestAnimationFrame(frame);
        };
        id = requestAnimationFrame(frame);
        myCleanups.push(() => cancelAnimationFrame(id));
      },
      now: elapsed,
      onDirection: (el, fn) => {
        let sx = 0, sy = 0, tracking = false;
        const down = (e: any) => { sx = e.clientX; sy = e.clientY; tracking = true; };
        const up = (e: any) => {
          if (!tracking) return;
          tracking = false;
          const dx = e.clientX - sx, dy = e.clientY - sy;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
          fn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
        };
        const keys: Record<string, Dir> = {
          ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
          w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right',
        };
        const key = (e: KeyboardEvent) => {
          if (isPaused() || isModalOpen()) return;
          const d = keys[e.key];
          if (d) { e.preventDefault(); fn(d); }
        };
        (el as HTMLElement).style.touchAction = 'none';
        el.addEventListener('pointerdown', down);
        el.addEventListener('pointerup', up);
        window.addEventListener('keydown', key);
        myCleanups.push(() => {
          el.removeEventListener('pointerdown', down);
          el.removeEventListener('pointerup', up);
          window.removeEventListener('keydown', key);
        });
      },
      alive: () => alive && myCleanups === cleanups,
    };
    try {
      game.start(ctx);
    } catch (e) {
      console.error(e);
      play.append(h('p', { class: 'empty' }, String(e)));
    }
    // Games size their boards from the play area, which shrinks once tools are added:
    // the first time a game adds tools, start it again with that space reserved.
    tools.style.minHeight = '';
    const used = tools.offsetHeight;
    toolbarHeight.set(game.id, used);
    if (retry && Math.abs(used - reserved) > 1) return mount(false);
    // Real-time games wait for a tap, so nothing happens before the player is ready.
    if (realtime) hold('tapToStart');
  }

  // Leaving the app (or locking the phone) pauses; real-time games then wait for a tap.
  const onVisibility = () => {
    if (document.hidden && realtime && !stopped && !away && !held) hold('tapToContinue');
    syncClock();
  };
  document.addEventListener('visibilitychange', onVisibility);

  let started = false;
  return {
    screen,
    show() {
      away = false;
      if (!started) {
        started = true;
        mount();
        if (!store.get('helpSeen', false)) {
          store.set('helpSeen', true);
          showHelp(() => syncClock());
        }
      } else if (realtime && !stopped && !held) {
        hold('tapToContinue');
      }
      syncClock();
    },
    hide() {
      away = true;
      syncClock();
    },
    destroy() {
      unmount();
      document.removeEventListener('visibilitychange', onVisibility);
    },
    ended: () => stopped,
  };
}
