import { canvasPoint, fitCanvas } from '../core/dom';
import type { GameDef } from '../core/types';
import { COLORS, cssVar } from './shared';

const CAP = 4;
const SPEED = 170;
const GAP = 44;

interface RoadCar { color: number; s: number }

/** A bay takes a car when it has room and is empty or has the same color at the front. */
export const accepts = (bay: number[], color: number) => bay.length < CAP && (!bay.length || bay[bay.length - 1] === color);
export const sorted = (bays: number[][]) => bays.every((b) => !b.length || (b.length === CAP && b.every((c) => c === b[0])));

const game: GameDef = {
  id: 'parking',
  icon: '🅿️',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Parking Sort', desc: 'Send the cars around until each one parks with its color', help: 'Tap a parking bay to send its front car out to the road around the lot. Cars drive around until they pass a bay where they fit: an empty one, or one with a car of the same color at the front.\nFill every bay with four cars of the same color. Only a few cars fit on the road at once: if it fills up and nobody can park, there is a traffic jam and you lose.', status: 'On the road: {a}/{b}', jam: 'Traffic jam!' },
    es: { name: 'Parqueadero de colores', desc: 'Haz circular los carros hasta que se parqueen con su color', help: 'Toca un parqueadero para sacar su primer carro a la vía que rodea el lote. Los carros dan vueltas hasta pasar por un parqueadero donde quepan: uno vacío o uno con un carro de su mismo color adelante.\nLlena cada parqueadero con cuatro carros del mismo color. En la vía caben pocos carros a la vez: si se llena y nadie puede parquear, hay trancón y pierdes.', status: 'En la vía: {a}/{b}', jam: '¡Trancón!' },
    fr: { name: 'Parking des couleurs', desc: 'Faites tourner les voitures jusqu’à leur place de la bonne couleur', help: 'Touchez une place de parking pour envoyer sa première voiture sur la route autour du parking. Les voitures tournent jusqu’à passer devant une place où elles rentrent : une place vide, ou une avec une voiture de la même couleur devant.\nRemplissez chaque place avec quatre voitures de la même couleur. Peu de voitures tiennent sur la route : si elle est pleine et que personne ne peut se garer, c’est l’embouteillage et vous perdez.', status: 'Sur la route : {a}/{b}', jam: 'Embouteillage !' },
    pt: { name: 'Estacionamento de cores', desc: 'Faça os carros rodarem até estacionarem com a sua cor', help: 'Toque em uma vaga para mandar o primeiro carro para a pista em volta do estacionamento. Os carros dão voltas até passar por uma vaga onde caibam: uma vazia ou uma com um carro da mesma cor na frente.\nEncha cada vaga com quatro carros da mesma cor. Poucos carros cabem na pista ao mesmo tempo: se ela encher e ninguém puder estacionar, há um engarrafamento e você perde.', status: 'Na pista: {a}/{b}', jam: 'Engarrafamento!' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const B = ctx.scale(4, 8);
    const empty = d < 0.5 ? 2 : 1;
    const colors = B - empty;
    const maxRoad = d < 0.35 ? 6 : d < 0.7 ? 5 : 4;
    let bays: number[][] = [];
    do {
      const cars = ctx.rng.shuffle(Array.from({ length: colors * CAP }, (_, k) => k % colors));
      bays = Array.from({ length: B }, (_, b) => (b < colors ? cars.slice(b * CAP, b * CAP + CAP) : []));
    } while (sorted(bays));
    bays = ctx.rng.shuffle(bays);
    let road: RoadCar[] = [];
    const saved = ctx.saved<{ bays: number[][]; road: RoadCar[] }>();
    if (saved?.bays.length === B) ({ bays, road } = saved);
    ctx.autosave(() => ({ bays, road }));
    const palette = COLORS.slice(0, 9);

    const { canvas, g, W, H } = fitCanvas(ctx.root, 0.62);
    // The road runs around the lot; bays sit inside, half along the top and half along the bottom.
    const R0 = 38, RW = 36;
    const left = R0, right = W - R0, top = R0, bottom = H - R0;
    const L = 2 * (right - left) + 2 * (bottom - top);
    const inX0 = left + RW / 2 + 6, inX1 = right - RW / 2 - 6, inY0 = top + RW / 2 + 6, inY1 = bottom - RW / 2 - 6;
    const topCount = Math.ceil(B / 2), bottomCount = B - topCount;
    const rowH = (inY1 - inY0) / 2 - 8;
    const bayRect = (b: number) => {
      const isTop = b < topCount;
      const count = isTop ? topCount : bottomCount;
      const k = isTop ? b : b - topCount;
      const bw = (inX1 - inX0) / count;
      return { x: inX0 + k * bw + 3, y: isTop ? inY0 : inY1 - rowH, w: bw - 6, h: rowH, isTop };
    };
    /** Position on the road of the entrance of bay `b`. */
    const entrance = (b: number) => {
      const r = bayRect(b);
      const cx = r.x + r.w / 2;
      return r.isTop ? cx - left : (right - left) + (bottom - top) + (right - cx);
    };
    const point = (s: number) => {
      s = ((s % L) + L) % L;
      const wTop = right - left, hSide = bottom - top;
      if (s < wTop) return { x: left + s, y: top, a: 0 };
      s -= wTop;
      if (s < hSide) return { x: right, y: top + s, a: Math.PI / 2 };
      s -= hSide;
      if (s < wTop) return { x: right - s, y: bottom, a: Math.PI };
      s -= wTop;
      return { x: left, y: bottom - s, a: -Math.PI / 2 };
    };
    const dist = (a: number, b: number) => { const x = Math.abs(a - b) % L; return Math.min(x, L - x); };

    let over = false;
    const status = () => ctx.setInfo(ctx.t('status', { a: road.length, b: maxRoad }));

    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => {
      if (over) return;
      const p = canvasPoint(canvas, W, H, e);
      const b = bays.findIndex((_, k) => { const r = bayRect(k); return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y - 10 && p.y <= r.y + r.h + 10; });
      if (b < 0 || !bays[b].length) return;
      const s = entrance(b);
      if (road.length >= maxRoad || road.some((c) => dist(c.s, s) < GAP)) { ctx.sfx('bad'); ctx.vibrate(); return; }
      road.push({ color: bays[b].pop()!, s });
      ctx.sfx('move');
      status();
    });

    const drawCar = (x: number, y: number, a: number, color: string, len = 30, wid = 18) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = color;
      g.beginPath(); g.roundRect(-len / 2, -wid / 2, len, wid, 5); g.fill();
      g.fillStyle = 'rgba(20,20,40,0.55)';
      g.fillRect(len * 0.05, -wid / 2 + 3, len * 0.22, wid - 6);
      g.fillRect(-len * 0.38, -wid / 2 + 3, len * 0.14, wid - 6);
      g.restore();
    };

    ctx.loop((dt) => {
      if (!over) {
        const entries = bays.map((_, b) => entrance(b));
        for (const car of road.slice()) {
          const before = car.s;
          car.s = (car.s + SPEED * dt) % L;
          // Did the car pass in front of a bay where it fits?
          const b = entries.findIndex((e, k) => {
            const passed = before <= car.s ? e > before && e <= car.s : e > before || e <= car.s;
            return passed && accepts(bays[k], car.color);
          });
          if (b >= 0) {
            bays[b].push(car.color);
            road.splice(road.indexOf(car), 1);
            ctx.sfx('pop');
            status();
          }
        }
        if (!road.length && sorted(bays)) { over = true; ctx.win(); }
        else if (road.length >= maxRoad && road.every((c) => !bays.some((bay) => accepts(bay, c.color)))) {
          over = true;
          ctx.sfx('lose');
          ctx.gameOver({ text: ctx.t('jam') });
        }
      }

      g.clearRect(0, 0, W, H);
      g.strokeStyle = cssVar('--panel2');
      g.lineWidth = RW;
      g.lineJoin = 'round';
      g.strokeRect(left, top, right - left, bottom - top);
      g.strokeStyle = cssVar('--muted');
      g.lineWidth = 1.5;
      g.setLineDash([10, 12]);
      g.strokeRect(left, top, right - left, bottom - top);
      g.setLineDash([]);
      bays.forEach((bay, k) => {
        const r = bayRect(k);
        const done = bay.length === CAP && bay.every((c) => c === bay[0]);
        g.fillStyle = done ? 'rgba(61,220,151,0.18)' : cssVar('--panel');
        g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, 8); g.fill();
        g.strokeStyle = cssVar('--line');
        g.lineWidth = 1;
        const slotH = r.h / CAP;
        for (let i = 1; i < CAP; i++) {
          const y = r.y + i * slotH;
          g.beginPath(); g.moveTo(r.x + 6, y); g.lineTo(r.x + r.w - 6, y); g.stroke();
        }
        // The deepest car is the first one parked; the front one is next to the road.
        bay.forEach((color, j) => {
          const fromRoad = CAP - 1 - j;
          const y = r.isTop ? r.y + (fromRoad + 0.5) * slotH : r.y + r.h - (fromRoad + 0.5) * slotH;
          drawCar(r.x + r.w / 2, y, r.isTop ? -Math.PI / 2 : Math.PI / 2, palette[color], Math.min(slotH - 10, 44), Math.min(r.w - 12, 26));
        });
      });
      for (const car of road) {
        const p = point(car.s);
        drawCar(p.x, p.y, p.a, palette[car.color]);
      }
    });
    status();
  },
};

export default game;
