type Attrs = Record<string, string | number | boolean | ((ev: any) => void) | undefined | null>;
type Child = Node | string | number | null | undefined | false;

/** Tiny element builder: h('div', { class: 'x', onclick: fn }, 'text', otherNode). */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: (Child | Child[])[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') {
      el.addEventListener(k.slice(2), v as EventListener);
    } else if (k === 'style' && typeof v === 'string') {
      el.style.cssText = v;
    } else if (v === true) {
      el.setAttribute(k, '');
    } else {
      el.setAttribute(k, String(v));
    }
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : String(c));
  }
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number | undefined> = {},
  ...children: SVGElement[]
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined) el.setAttribute(k, String(v));
  children.forEach((c) => el.append(c));
  return el;
}

/** Converts a pointer event to coordinates in an SVG's viewBox space. */
export function svgPoint(el: SVGSVGElement, ev: { clientX: number; clientY: number }): { x: number; y: number } {
  const pt = el.createSVGPoint();
  pt.x = ev.clientX;
  pt.y = ev.clientY;
  const m = el.getScreenCTM();
  if (!m) return { x: 0, y: 0 };
  const p = pt.matrixTransform(m.inverse());
  return { x: p.x, y: p.y };
}

/** Creates a canvas that fills its parent and keeps a device-pixel-ratio aware 2D context. */
export function fitCanvas(parent: HTMLElement, aspect: number): {
  canvas: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  /** Logical width/height (constant game units). */
  W: number;
  H: number;
  resize: () => void;
} {
  const W = 400;
  const H = Math.round(W / aspect);
  const canvas = h('canvas', { class: 'game-canvas' });
  parent.append(canvas);
  const g = canvas.getContext('2d')!;
  const resize = () => {
    const pw = parent.clientWidth || 360;
    const ph = parent.clientHeight || 600;
    const scale = Math.min(pw / W, ph / H);
    const cssW = Math.floor(W * scale);
    const cssH = Math.floor(H * scale);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    g.setTransform((cssW * dpr) / W, 0, 0, (cssH * dpr) / H, 0, 0);
  };
  resize();
  return { canvas, g, W, H, resize };
}

/** Maps a pointer event to the logical coordinates of a canvas made by fitCanvas. */
export function canvasPoint(canvas: HTMLCanvasElement, W: number, H: number, ev: { clientX: number; clientY: number }) {
  const r = canvas.getBoundingClientRect();
  return { x: ((ev.clientX - r.left) / r.width) * W, y: ((ev.clientY - r.top) / r.height) * H };
}

export function toast(text: string, ms = 1600): void {
  const el = h('div', { class: 'toast' }, text);
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 300);
  }, ms);
}
