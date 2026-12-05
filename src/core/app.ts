import { h } from './dom';
import { LANG_NAMES, translate, t } from './i18n';
import { createRng } from './rng';
import { playSfx, vibrate } from './sound';
import { activeLang, applyTheme, detectLang, getSettings, updateSettings } from './settings';
import { clearAll, createStore } from './storage';
import { CATEGORIES, LANGS, type Category, type Dir, type GameContext, type GameDef } from './types';

let games: GameDef[] = [];
let appRoot: HTMLElement;
let teardown: (() => void) | null = null;
let modalClose: (() => void) | null = null;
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
}

/** Handles the hardware back button (Android). Returns false when the app should exit. */
export function handleBack(): boolean {
  if (modalClose) {
    modalClose();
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
          renderSettings();
        })),
        row(t('theme'), select(s.theme, [['auto', t('auto')], ['dark', t('dark')], ['light', t('light')]], (v) => updateSettings({ theme: v as any }))),
        row(t('sound'), toggle(s.sound, (v) => updateSettings({ sound: v }))),
        row(t('vibration'), toggle(s.vibration, (v) => updateSettings({ vibration: v }))),
        h('button', { class: 'btn', onclick: showAbout }, `ℹ️ ${t('about')}`),
        deleteDataControl(),
        h('p', { class: 'version' }, `MultiGame · ${t('version', { v: __APP_VERSION__ })}`),
      ),
    ),
  );
}


const PAGES_URL = 'https://frealgagu.github.io/MultiGame/';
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

/* ----------------------------------------------------------------- modal */

function closeModal(): void {
  modalClose?.();
}

function showModal(content: HTMLElement, onClose?: () => void, dismissable = true): () => void {
  closeModal();
  const backdrop = h('div', { class: 'modal-backdrop' }, h('div', { class: 'modal' }, content));
  if (dismissable) backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  document.body.append(backdrop);
  requestAnimationFrame(() => backdrop.classList.add('show'));
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    if (modalClose === close) modalClose = null;
    backdrop.classList.remove('show');
    setTimeout(() => backdrop.remove(), 200);
    onClose?.();
  }
  modalClose = close;
  return close;
}

/* ------------------------------------------------------------ game screen */

function renderGame(game: GameDef): void {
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

  const showHelp = (onClose?: () => void) => {
    let close = () => {};
    const body = h('div', { class: 'help' },
      h('div', { class: 'help-icon' }, game.icon),
      h('h2', {}, gameName(game)),
      ...tg('help').split('\n').map((p) => h('p', {}, p)),
      h('button', { class: 'btn primary', onclick: () => close() }, t('gotIt')),
    );
    close = showModal(body, onClose);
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
  appRoot.replaceChildren(screen);

  let level = Math.max(1, store.get('level', 1));
  let cleanups: (() => void)[] = [];
  let alive = false;
  let paused = false;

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
  prevBtn.onclick = () => { if (level > 1) { level--; store.set('level', level); mount(); } };
  nextBtn.onclick = () => { if (level < store.get('unlocked', 1)) { level++; store.set('level', level); mount(); } };

  function mount(retry = true): void {
    unmount();
    closeModal();
    play.replaceChildren();
    tools.replaceChildren();
    const reserved = toolbarHeight.get(game.id) ?? 0;
    tools.style.minHeight = reserved + 'px';
    info.textContent = '';
    alive = true;
    paused = false;
    updateLevelBar();
    let finished = false;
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
        if (finished || !alive) return;
        finished = true;
        paused = true;
        const unlocked = store.get('unlocked', 1);
        if (level + 1 > unlocked) store.set('unlocked', level + 1);
        playSfx('win');
        vibrate(40);
        const goNext = () => { level++; store.set('level', level); mount(); };
        setTimeout(() => {
          if (!alive) return;
          let close = () => {};
          close = showModal(
            h('div', { class: 'result' },
              h('div', { class: 'result-icon' }, '🏆'),
              h('h2', {}, t('levelComplete')),
              opts.text ? h('p', {}, opts.text) : null,
              h('div', { class: 'result-buttons' },
                h('button', { class: 'btn primary', onclick: () => { close(); goNext(); } }, t('next')),
                h('button', { class: 'btn', onclick: () => { close(); mount(); } }, t('replay')),
                h('button', { class: 'btn ghost', onclick: () => { close(); goMenu(); } }, t('menu')),
              ),
            ),
            undefined,
            false,
          );
        }, 450);
      },
      gameOver: (opts = {}) => {
        if (finished || !alive) return;
        finished = true;
        paused = true;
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
          if (!alive) return;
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
        const id = window.setTimeout(() => { if (alive && myCleanups === cleanups) fn(); }, ms);
        myCleanups.push(() => clearTimeout(id));
      },
      every: (ms, fn) => {
        const id = window.setInterval(() => { if (!paused && !document.hidden) fn(); }, ms);
        myCleanups.push(() => clearInterval(id));
      },
      loop: (fn) => {
        let last = performance.now();
        let id = 0;
        const frame = (now: number) => {
          const dt = Math.min(0.05, (now - last) / 1000);
          last = now;
          if (!paused) fn(dt, now);
          id = requestAnimationFrame(frame);
        };
        id = requestAnimationFrame(frame);
        myCleanups.push(() => cancelAnimationFrame(id));
      },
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
          if (paused || modalClose) return;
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
    if (retry && Math.abs(used - reserved) > 1) mount(false);
    else tools.style.minHeight = '';
  }

  const onVisibility = () => { if (document.hidden) paused = true; else if (!modalClose) paused = false; };
  document.addEventListener('visibilitychange', onVisibility);

  teardown = () => {
    unmount();
    document.removeEventListener('visibilitychange', onVisibility);
  };

  if (!store.get('helpSeen', false)) {
    store.set('helpSeen', true);
    mount();
    paused = true;
    showHelp(() => { paused = false; });
  } else {
    mount();
  }
}
