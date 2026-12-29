/** A small kit for the guide's flowcharts: boxes are HTML, so words wrap, and arrows are SVG. */

/** What a shape means. The guide explains these on its second page. A ghost is only a place for arrows to point. */
export type Kind = 'ghost' | 'you' | 'does' | 'keep' | 'ask' | 'stop' | 'net' | 'plain';
type Side = 't' | 'r' | 'b' | 'l';

export interface Node {
  id: string;
  kind: Kind;
  at: [x: number, y: number, width: number, height: number];
  title: string;
  text?: string;
  icon?: IconName;
}

export interface Edge {
  from: string;
  to: string;
  /** Leaving and arriving side, such as 'rl'. Worked out from the positions if missing. */
  sides?: `${Side}${Side}`;
  label?: string;
  dashed?: boolean;
  /** Where the middle stretch runs: an x for sideways arrows, a y for upright ones. */
  bend?: number;
  both?: boolean;
}

const ICONS = {
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.6-4.4 3.8-7 8-7s7.400 2.600 8 7"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v14M16 5v14M3 9.700h5M3 14.300h5M16 9.700h5M16 14.300h5"/>',
  cut: '<circle cx="6" cy="6.500" r="2.500"/><circle cx="6" cy="17.500" r="2.500"/><path d="M8 8l12 9M8 16L20 7"/>',
  sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.700 7.700 0 0 1 0 11"/>',
  words: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 11h4M14 11h3M7 15h7"/>',
  brush: '<path d="M20 4L10.500 13.500M8 13c2 0 3.500 1.400 3.500 3.300C11.500 19 9 20.500 4 20c1.500-1 1.400-2.200 1.500-4C5.600 14.200 6.500 13 8 13z"/>',
  disk: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.700 3.600 3 8 3s8-1.300 8-3V6M4 12c0 1.700 3.600 3 8 3s8-1.300 8-3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3.700 6 3.700 9S15 18 12 21c-3-3-3.700-6-3.700-9S9 6 12 3z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.300l3.500 2"/>',
  check: '<path d="M4.500 12.500l5 5L19.500 7"/>',
  cross: '<path d="M6 6l12 12M18 6L6 18"/>',
  save: '<path d="M12 3.500v11M7.500 10.500L12 15l4.500-4.500M4.500 19.500h15"/>',
  list: '<rect x="4.500" y="3.500" width="15" height="17" rx="2"/><path d="M8.500 8.500h7M8.500 12h7M8.500 15.500h4"/>',
  screen: '<rect x="3" y="4" width="18" height="12.500" rx="2"/><path d="M9 20.500h6M12 16.500v4"/>',
  shield: '<path d="M12 3l7.500 3v5.500c0 4.500-3 7.800-7.500 9.500-4.500-1.700-7.500-5-7.500-9.500V6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/>',
  code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.500 5l-3 14"/>',
  play: '<path d="M7 4.500v15l12-7.500z"/>',
  bin: '<path d="M4 6.500h16M9.500 6V4h5v2M6 6.500l1 13.500h10l1-13.500M10 10.500v6M14 10.500v6"/>',
  brain: '<path d="M12 5v14M12 6.500C12 4.600 10.600 3.500 9 3.500S6.200 4.800 6.200 6.400C4.500 6.800 3.500 8.200 3.500 10c0 1 .4 1.900 1 2.600-.7 2.400.7 4.700 3 5 .5 1.700 1.700 2.900 3 2.900 1 0 1.500-.7 1.500-1.500M12 6.500c0-1.900 1.400-3 3-3s2.800 1.300 2.800 2.900c1.700.4 2.700 1.800 2.700 3.600 0 1-.4 1.900-1 2.600.7 2.400-.7 4.700-3 5-.5 1.700-1.700 2.900-3 2.900-1 0-1.500-.7-1.500-1.500"/>',
  box: '<path d="M4 8l8-4.500L20 8v8.500L12 21l-8-4.500zM4 8l8 4.500L20 8M12 12.500V21"/>',
} as const;
export type IconName = keyof typeof ICONS;
export const icon = (name: IconName, size = 20) =>
  `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

type Point = [number, number];

function port({ at: [x, y, w, h] }: Node, side: Side): Point {
  return { t: [x + w / 2, y], b: [x + w / 2, y + h], l: [x, y + h / 2], r: [x + w, y + h / 2] }[side] as Point;
}

function guessSides(a: Node, b: Node): `${Side}${Side}` {
  const [ax, ay, aw, ah] = a.at;
  const [bx, by, bw] = b.at;
  if (bx >= ax + aw) return 'rl';
  if (bx + bw <= ax) return 'lr';
  return by >= ay + ah ? 'bt' : 'tb';
}

function route(p: Point, q: Point, sides: string, bend?: number): Point[] {
  const [out, into] = sides as unknown as [Side, Side];
  const flat = (side: Side) => side === 'l' || side === 'r';
  if (flat(out) && flat(into)) {
    const x = bend ?? (out !== into ? (p[0] + q[0]) / 2 : out === 'r' ? Math.max(p[0], q[0]) + 26 : Math.min(p[0], q[0]) - 26);
    return p[1] === q[1] && bend === undefined ? [p, q] : [p, [x, p[1]], [x, q[1]], q];
  }
  if (!flat(out) && !flat(into)) {
    const y = bend ?? (out !== into ? (p[1] + q[1]) / 2 : out === 'b' ? Math.max(p[1], q[1]) + 26 : Math.min(p[1], q[1]) - 26);
    return p[0] === q[0] && bend === undefined ? [p, q] : [p, [p[0], y], [q[0], y], q];
  }
  return [p, flat(out) ? [q[0], p[1]] : [p[0], q[1]], q];
}

/** Rounds the corners of a path of straight lines. */
function toPath(points: Point[]): string {
  let d = `M${points[0]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1]!, points[i]!, points[i + 1]!];
    const step = (to: Point): Point => {
      const length = Math.hypot(to[0] - b[0], to[1] - b[1]);
      const r = Math.min(10, length / 2);
      return length ? [b[0] + ((to[0] - b[0]) * r) / length, b[1] + ((to[1] - b[1]) * r) / length] : b;
    };
    d += `L${step(a)}Q${b} ${step(c)}`;
  }
  return `${d}L${points.at(-1)}`;
}

function longest(points: Point[]): Point {
  let best: Point = points[0]!;
  let most = -1;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length > most) [most, best] = [length, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]];
  }
  return best;
}

export const place = ([x, y, w, h]: Node['at']) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;

function drawNode({ id, kind, at, title, text, icon: name }: Node) {
  if (kind === 'ghost') return '';
  const [, , w, h] = at;
  const shape = kind === 'ask'
    ? `<svg class="shape" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="M20 1H${w - 20}L${w - 1} ${h / 2}L${w - 20} ${h - 1}H20L1 ${h / 2}z"/></svg>` : '';
  return `<div class="node ${kind}" data-id="${id}" style="${place(at)}">${shape}${name ? icon(name) : ''}<div><b>${title}</b>${text ? `<span>${text}</span>` : ''}</div></div>`;
}

let drawings = 0;

/** `behind` is extra HTML under the boxes, such as a labelled area. */
export function flow(width: number, height: number, label: string, nodes: Node[], edges: Edge[], behind = '') {
  const tip = `tip${++drawings}`;
  const find = (id: string) => {
    const node = nodes.find((n) => n.id === id);
    if (!node) throw new Error(`No box called ${id} in “${label}”`);
    return node;
  };
  const labels: string[] = [];
  const paths = edges.map(({ from, to, sides, label: words, dashed, bend, both }) => {
    const [a, b] = [find(from), find(to)];
    const way = sides ?? guessSides(a, b);
    const points = route(port(a, way[0] as Side), port(b, way[1] as Side), way, bend);
    if (words) {
      const [x, y] = longest(points);
      labels.push(`<div class="edge-label" style="left:${x}px;top:${y}px">${words}</div>`);
    }
    return `<path data-from="${from}" data-to="${to}" d="${toPath(points)}"${dashed ? ' stroke-dasharray="5 5"' : ''} marker-end="url(#${tip})"${both ? ` marker-start="url(#${tip})"` : ''}/>`;
  });
  return `<div class="flow" role="img" aria-label="${label}" style="width:${width}px;height:${height}px">${behind}
    <svg class="arrows" viewBox="0 0 ${width} ${height}" aria-hidden="true"><defs><marker id="${tip}" viewBox="0 0 10 10" refX="8.500" refY="5" markerWidth="6.500" markerHeight="6.500" orient="auto-start-reverse"><path d="M1 1L9 5L1 9z"/></marker></defs>${paths.join('')}</svg>
    ${nodes.map(drawNode).join('')}${labels.join('')}</div>`;
}

/** A labelled area behind boxes, such as “your computer”. */
export const area = (at: Node['at'], title: string, tone = '') => `<div class="area ${tone}" style="${place(at)}"><i>${title}</i></div>`;
