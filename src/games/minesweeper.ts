import { h } from '../core/dom';
import type { GameDef } from '../core/types';
import { makeBoard } from './shared';

const NUM_COLORS = ['', '#48b5ff', '#3ddc97', '#ff5c6c', '#b06cff', '#ff9f43', '#2ec4b6', '#f5f5f5', '#9aa0b5'];

const game: GameDef = {
  id: 'minesweeper',
  icon: '💣',
  category: 'numbers',
  mode: 'levels',
  strings: {
    en: { name: 'Minesweeper', desc: 'Clear the field without hitting a mine', help: 'Tap a square to reveal it. Numbers tell how many mines touch that square (including diagonals).\nLong-press, or switch to 🚩 mode, to place a flag where you think a mine is. Reveal every safe square to win. Your first tap is always safe.', mines: 'Mines: {n}', boom: 'Boom! You hit a mine.' },
    es: { name: 'Buscaminas', desc: 'Despeja el campo sin pisar una mina', help: 'Toca una casilla para descubrirla. Los números indican cuántas minas tocan esa casilla (incluidas las diagonales).\nMantén pulsado, o cambia al modo 🚩, para poner una bandera donde creas que hay una mina. Descubre todas las casillas seguras para ganar. El primer toque siempre es seguro.', mines: 'Minas: {n}', boom: '¡Bum! Has pisado una mina.' },
    fr: { name: 'Démineur', desc: 'Déminez le terrain sans toucher une mine', help: "Touchez une case pour la révéler. Les nombres indiquent combien de mines touchent cette case (diagonales comprises).\nAppuyez longuement, ou passez en mode 🚩, pour poser un drapeau là où vous pensez qu'il y a une mine. Révélez toutes les cases sûres pour gagner. Le premier coup est toujours sûr.", mines: 'Mines : {n}', boom: 'Boum ! Vous avez touché une mine.' },
    pt: { name: 'Campo minado', desc: 'Limpe o campo sem pisar em uma mina', help: 'Toque em uma casa para revelá-la. Os números indicam quantas minas tocam essa casa (incluindo diagonais).\nPressione e segure, ou mude para o modo 🚩, para pôr uma bandeira onde acha que há uma mina. Revele todas as casas seguras para vencer. O primeiro toque é sempre seguro.', mines: 'Minas: {n}', boom: 'Bum! Você pisou em uma mina.' },
  },
  start(ctx) {
    const W = ctx.scale(6, 10);
    const H = W + ctx.scale(2, 4);
    const mines = Math.round(W * H * (0.11 + 0.09 * ctx.difficulty.d));
    const mine = new Array(W * H).fill(false);
    const open = new Array(W * H).fill(false);
    const flag = new Array(W * H).fill(false);
    let started = false, over = false, flagMode = false;

    const around = (i: number) => {
      const x = i % W, y = Math.floor(i / W), out: number[] = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < W && ny < H) out.push(ny * W + nx);
      }
      return out;
    };
    const count = (i: number) => around(i).filter((j) => mine[j]).length;

    const { board, cs } = makeBoard(ctx.root, W, H, { gap: 2, max: 48 });
    const cells = mine.map((_, i) => {
      const c = h('button', { class: 'cell ms-cell' });
      c.style.fontSize = cs * 0.55 + 'px';
      let timer = 0, longPressed = false;
      c.addEventListener('pointerdown', () => {
        longPressed = false;
        timer = window.setTimeout(() => { longPressed = true; toggleFlag(i); }, 380);
      });
      const cancel = () => clearTimeout(timer);
      c.addEventListener('pointerup', cancel);
      c.addEventListener('pointerleave', cancel);
      c.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!longPressed) toggleFlag(i); longPressed = true; });
      c.addEventListener('click', () => { if (longPressed) return; flagMode ? toggleFlag(i) : reveal(i); });
      board.append(c);
      return c;
    });
    ctx.root.append(board);
    const saved = ctx.saved<{ mine: boolean[]; open: boolean[]; flag: boolean[] }>();
    if (saved && saved.mine.length === mine.length) {
      started = true;
      saved.mine.forEach((v, i) => { mine[i] = v; open[i] = saved.open[i]; flag[i] = saved.flag[i]; });
    }
    ctx.autosave(() => (started && !over ? { mine, open, flag } : undefined));
    ctx.addTool('🚩', (b) => { flagMode = b.classList.contains('active'); }, { toggle: true });

    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      if (!started || over) return;
      // Remove a wrong flag, otherwise open a safe square next to the open area.
      const wrongFlag = flag.findIndex((f, i) => f && !mine[i]);
      if (wrongFlag >= 0) { flag[wrongFlag] = false; reveal(wrongFlag); return; }
      const safe = mine.map((m, i) => (!m && !open[i] ? i : -1)).filter((i) => i >= 0);
      const i = safe.find((k) => around(k).some((j) => open[j])) ?? safe[0];
      if (i !== undefined) reveal(i);
    });

    function place(safe: number) {
      const banned = new Set([safe, ...around(safe)]);
      const spots = ctx.rng.shuffle([...mine.keys()].filter((i) => !banned.has(i)));
      spots.slice(0, mines).forEach((i) => (mine[i] = true));
    }

    function toggleFlag(i: number) {
      if (open[i] || over) return;
      flag[i] = !flag[i];
      ctx.vibrate(20);
      ctx.sfx('tap');
      render();
    }

    function reveal(i: number) {
      if (over || flag[i]) return;
      if (!started) { started = true; place(i); }
      if (open[i]) {
        // Chord: tapping a satisfied number opens its neighbours.
        const n = around(i);
        if (count(i) && n.filter((j) => flag[j]).length === count(i)) n.forEach((j) => { if (!open[j] && !flag[j]) flood(j); });
      } else flood(i);
      if (mine.some((m, k) => m && open[k])) {
        over = true;
        mine.forEach((m, k) => { if (m) open[k] = true; });
        render();
        ctx.gameOver({ text: ctx.t('boom') });
        return;
      }
      ctx.sfx('tap');
      render();
      if (open.every((o, k) => o || mine[k])) {
        over = true;
        ctx.win();
      }
    }

    function flood(start: number) {
      const stack = [start];
      while (stack.length) {
        const i = stack.pop()!;
        if (open[i] || flag[i]) continue;
        open[i] = true;
        if (!mine[i] && count(i) === 0) stack.push(...around(i));
      }
    }

    function render() {
      cells.forEach((c, i) => {
        c.classList.toggle('open', open[i]);
        c.classList.toggle('boom', open[i] && mine[i]);
        if (open[i]) {
          const n = mine[i] ? 0 : count(i);
          c.textContent = mine[i] ? '💣' : n ? String(n) : '';
          c.style.color = NUM_COLORS[n];
        } else c.textContent = flag[i] ? '🚩' : '';
      });
      ctx.setInfo(ctx.t('mines', { n: mines - flag.filter(Boolean).length }));
    }
    render();
  },
};

export default game;
