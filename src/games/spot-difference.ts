import { clock } from '../core/i18n';
import { h, svg, svgPoint } from '../core/dom';
import type { GameDef } from '../core/types';
import { EMOJIS } from './shared';

interface Obj { e: string; x: number; y: number; s: number; r: number; flip: boolean }

const W = 100, H = 62;

const game: GameDef = {
  id: 'spot-difference',
  icon: '🔍',
  category: 'memory',
  mode: 'levels',
  strings: {
    en: { name: 'Spot the Difference', desc: 'Find what changed between the two pictures', help: 'The two pictures look the same, but a few things are different: something missing, swapped, resized, turned or mirrored.\nTap the differences on either picture. Find them all to win.', status: 'Found: {a}/{b} · Time: {t}' },
    es: { name: 'Encuentra las diferencias', desc: 'Descubre qué cambió entre los dos dibujos', help: 'Los dos dibujos parecen iguales, pero hay algunas diferencias: algo que falta, que se cambió, que tiene otro tamaño, que está girado o reflejado.\nToca las diferencias en cualquiera de los dos dibujos. Encuéntralas todas para ganar.', status: 'Encontradas: {a}/{b} · Tiempo: {t}' },
    fr: { name: 'Jeu des différences', desc: 'Trouvez ce qui a changé entre les deux images', help: "Les deux images se ressemblent, mais quelques détails diffèrent : un objet manquant, échangé, redimensionné, tourné ou inversé.\nTouchez les différences sur l'une ou l'autre image. Trouvez-les toutes pour gagner.", status: 'Trouvées : {a}/{b} · Temps : {t}' },
    pt: { name: 'Jogo dos erros', desc: 'Descubra o que mudou entre as duas imagens', help: 'As duas imagens parecem iguais, mas algumas coisas mudaram: algo que falta, foi trocado, mudou de tamanho, girou ou foi espelhado.\nToque nas diferenças em qualquer uma das imagens. Encontre todas para vencer.', status: 'Encontradas: {a}/{b} · Tempo: {t}' },
  },
  start(ctx) {
    const rng = ctx.rng;
    const count = ctx.scale(13, 26);
    const diffs = ctx.scale(3, 7);
    const objs: Obj[] = [];
    for (let tries = 0; tries < 2000 && objs.length < count; tries++) {
      const s = rng.int(7, 12);
      const o = { e: rng.pick(EMOJIS), x: rng.int(6, W - 6), y: rng.int(6, H - 6), s, r: rng.pick([0, 0, 0, -20, 20, 45]), flip: false };
      if (objs.some((p) => Math.hypot(p.x - o.x, p.y - o.y) < (p.s + o.s) / 2 + 1)) continue;
      objs.push(o);
    }
    const changed = objs.map((o) => ({ ...o }));
    const missing = new Set<number>();
    const diffIdx = rng.shuffle([...objs.keys()]).slice(0, diffs);
    for (const i of diffIdx) {
      const kind = rng.int(0, 3);
      const c = changed[i];
      if (kind === 0) missing.add(i);
      else if (kind === 1) c.e = rng.pick(EMOJIS.filter((e) => e !== c.e));
      else if (kind === 2) c.s = c.s >= 10 ? c.s - 4 : c.s + 4;
      else { c.r += 90; c.flip = true; }
    }
    const found = new Set<number>();
    const t0 = ctx.now();

    const panel = (list: Obj[], hide: Set<number>) => {
      const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'svg-board sd-panel' });
      root.append(svg('rect', { width: W, height: H, rx: 3, fill: 'var(--panel)' }));
      list.forEach((o, i) => {
        if (hide.has(i)) return;
        const t = svg('text', {
          x: 0, y: 0, 'font-size': o.s, 'text-anchor': 'middle', 'dominant-baseline': 'central',
          transform: `translate(${o.x},${o.y}) rotate(${o.r}) scale(${o.flip ? -1 : 1},1)`,
        });
        t.textContent = o.e;
        root.append(t);
      });
      const marks = svg('g');
      root.append(marks);
      root.addEventListener('click', (ev) => tap(svgPoint(root, ev)));
      return { root, marks };
    };
    const a = panel(objs, new Set()), b = panel(changed, missing);
    ctx.root.append(h('div', { class: 'stack sd-stack' }, a.root, b.root));

    function tap(p: { x: number; y: number }) {
      const hit = diffIdx.find((i) => !found.has(i) && Math.hypot(objs[i].x - p.x, objs[i].y - p.y) < Math.max(objs[i].s, changed[i].s) * 0.75);
      if (hit === undefined) {
        ctx.sfx('bad');
        ctx.vibrate();
        return;
      }
      found.add(hit);
      ctx.sfx('good');
      for (const panelEl of [a, b]) {
        panelEl.marks.append(svg('circle', { cx: objs[hit].x, cy: objs[hit].y, r: Math.max(objs[hit].s, changed[hit].s) * 0.7, fill: 'none', stroke: '#3ddc97', 'stroke-width': 1.2 }));
      }
      status();
      if (found.size === diffs) ctx.win({ text: clock((ctx.now() - t0) / 1000) });
    }
    const status = () => ctx.setInfo(ctx.t('status', { a: found.size, b: diffs, t: clock((ctx.now() - t0) / 1000) }));
    for (const i of ctx.saved<number[]>() ?? []) {
      if (!diffIdx.includes(i) || found.has(i)) continue;
      found.add(i);
      for (const panelEl of [a, b]) {
        panelEl.marks.append(svg('circle', { cx: objs[i].x, cy: objs[i].y, r: Math.max(objs[i].s, changed[i].s) * 0.7, fill: 'none', stroke: '#3ddc97', 'stroke-width': 1.2 }));
      }
    }
    ctx.autosave(() => [...found]);
    ctx.every(1000, status);
    status();
  },
};

export default game;
