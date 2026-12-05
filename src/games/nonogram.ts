import { h } from '../core/dom';
import type { GameDef } from '../core/types';

const clues = (line: boolean[]) => {
  const out: number[] = [];
  let run = 0;
  for (const v of line) {
    if (v) run++;
    else if (run) { out.push(run); run = 0; }
  }
  if (run) out.push(run);
  return out.length ? out : [0];
};

const game: GameDef = {
  id: 'nonogram',
  icon: '🖼️',
  category: 'numbers',
  mode: 'levels',
  strings: {
    en: { name: 'Nonogram', desc: 'Paint squares from number clues to reveal a picture', help: 'The numbers on each row and column tell you the lengths of the painted blocks, in order, with at least one empty square between blocks.\nTap or drag to paint. Switch to ✕ mode to mark squares you know are empty. Match every clue to win.', paint: 'Paint', mark: 'Mark ✕' },
    es: { name: 'Nonograma', desc: 'Pinta casillas según las pistas y descubre un dibujo', help: 'Los números de cada fila y columna indican la longitud de los bloques pintados, en orden, con al menos una casilla vacía entre bloques.\nToca o arrastra para pintar. Cambia al modo ✕ para marcar casillas que sabes que están vacías. Cumple todas las pistas para ganar.', paint: 'Pintar', mark: 'Marcar ✕' },
    fr: { name: 'Nonogramme', desc: 'Coloriez les cases selon les indices pour révéler une image', help: "Les nombres de chaque ligne et colonne donnent la longueur des blocs coloriés, dans l'ordre, séparés par au moins une case vide.\nTouchez ou faites glisser pour colorier. Passez en mode ✕ pour marquer les cases vides. Respectez tous les indices pour gagner.", paint: 'Colorier', mark: 'Marquer ✕' },
    pt: { name: 'Nonograma', desc: 'Pinte casas pelas pistas e revele um desenho', help: 'Os números de cada linha e coluna indicam o tamanho dos blocos pintados, em ordem, com pelo menos uma casa vazia entre blocos.\nToque ou arraste para pintar. Mude para o modo ✕ para marcar casas que você sabe que estão vazias. Cumpra todas as pistas para vencer.', paint: 'Pintar', mark: 'Marcar ✕' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const n = d < 0.15 ? 5 : d < 0.4 ? 7 : d < 0.65 ? 10 : 12;
    // Random picture with a little smoothing so it has shapes rather than noise.
    let pic = Array.from({ length: n * n }, () => ctx.rng.chance(0.58));
    pic = pic.map((v, i) => {
      const x = i % n, y = Math.floor(i / n);
      let around = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (pic[(y + dy) * n + x + dx] && x + dx >= 0 && x + dx < n) around++;
      return around >= 3 ? true : around === 0 ? false : v;
    });
    const rowClues = Array.from({ length: n }, (_, y) => clues(pic.slice(y * n, y * n + n)));
    const colClues = Array.from({ length: n }, (_, x) => clues(Array.from({ length: n }, (_, y) => pic[y * n + x])));
    const maxRow = Math.max(...rowClues.map((c) => c.length));
    const maxCol = Math.max(...colClues.map((c) => c.length));

    const state = new Array(n * n).fill(0); // 0 empty, 1 filled, 2 marked
    const saved = ctx.saved<number[]>();
    if (saved?.length === state.length) saved.forEach((v, i) => (state[i] = v));
    ctx.autosave(() => (state.some(Boolean) ? state : undefined));
    let markMode = false;

    const W = (ctx.root.clientWidth || 360) - 10;
    const H = (ctx.root.clientHeight || 560) - 10;
    const cs = Math.floor(Math.min(W / (n + maxRow * 0.55), H / (n + maxCol * 0.6), 52));
    const clueW = Math.ceil(maxRow * cs * 0.55);
    const clueH = Math.ceil(maxCol * cs * 0.6);
    const grid = h('div', { class: 'nono' });
    grid.style.gridTemplateColumns = `${clueW}px repeat(${n}, ${cs}px)`;
    grid.style.gridTemplateRows = `${clueH}px repeat(${n}, ${cs}px)`;
    grid.style.fontSize = Math.max(10, cs * 0.42) + 'px';
    grid.append(h('div', {}));
    const colEls = colClues.map((c) => {
      const el = h('div', { class: 'nono-col' }, c.map((v) => h('span', {}, v)));
      grid.append(el);
      return el;
    });
    const rowEls: HTMLElement[] = [];
    const cells: HTMLElement[] = [];
    for (let y = 0; y < n; y++) {
      const r = h('div', { class: 'nono-row' }, rowClues[y].map((v) => h('span', {}, v)));
      rowEls.push(r);
      grid.append(r);
      for (let x = 0; x < n; x++) {
        const c = h('div', { class: 'nono-cell', 'data-i': y * n + x });
        if (x % 5 === 4 && x < n - 1) c.style.borderRight = '2px solid var(--muted)';
        if (y % 5 === 4 && y < n - 1) c.style.borderBottom = '2px solid var(--muted)';
        cells.push(c);
        grid.append(c);
      }
    }
    ctx.root.append(grid);

    let paintValue: number | null = null;
    const apply = (i: number) => {
      if (paintValue === null || state[i] === paintValue) return;
      state[i] = paintValue;
      render();
    };
    const cellFrom = (ev: PointerEvent) => {
      const el = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null;
      const i = el?.dataset.i;
      return i === undefined ? -1 : Number(i);
    };
    grid.style.touchAction = 'none';
    ctx.listen(grid, 'pointerdown', (ev: PointerEvent) => {
      const i = cellFrom(ev);
      if (i < 0) return;
      const want = markMode ? 2 : 1;
      paintValue = state[i] === want ? 0 : want;
      ctx.sfx('tap');
      apply(i);
    });
    ctx.listen(grid, 'pointermove', (ev: PointerEvent) => {
      if (paintValue === null) return;
      const i = cellFrom(ev);
      if (i >= 0) apply(i);
    });
    ctx.listen(window, 'pointerup', () => {
      if (paintValue === null) return;
      paintValue = null;
      check();
    });

    ctx.addTool('⬛ ' + ctx.t('paint'), (b) => { markMode = false; b.classList.add('active'); markBtn.classList.remove('active'); }, { active: true });
    const markBtn = ctx.addTool(ctx.t('mark'), (b) => { markMode = true; b.classList.add('active'); (b.previousElementSibling as HTMLElement).classList.remove('active'); });

    const same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);
    function render() {
      cells.forEach((c, i) => {
        c.classList.toggle('on', state[i] === 1);
        c.classList.toggle('x', state[i] === 2);
      });
      const filled = state.map((v) => v === 1);
      rowEls.forEach((el, y) => el.classList.toggle('ok', same(clues(filled.slice(y * n, y * n + n)), rowClues[y])));
      colEls.forEach((el, x) => el.classList.toggle('ok', same(clues(Array.from({ length: n }, (_, y) => filled[y * n + x])), colClues[x])));
    }
    function check() {
      if (rowEls.every((e) => e.classList.contains('ok')) && colEls.every((e) => e.classList.contains('ok'))) {
        cells.forEach((c, i) => c.classList.toggle('x', false) || c.classList.toggle('on', state[i] === 1));
        ctx.win();
      }
    }
    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      // Clear a wrongly filled square, otherwise fill one from the picture.
      const wrong = state.findIndex((v, i) => v === 1 && !pic[i]);
      const i = wrong >= 0 ? wrong : state.findIndex((v, k) => v !== 1 && pic[k]);
      if (i < 0) return;
      state[i] = wrong >= 0 ? 2 : 1;
      ctx.sfx('pop');
      render();
      check();
    });
    render();
  },
};

export default game;
