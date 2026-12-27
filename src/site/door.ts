// The picture on the home page: a blue studded door in a stone arch, like those of Sidi Bou Saïd.

const dot = (x: number, y: number, r = 3.6) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}"/>`;
const arc = (cx: number, cy: number, radius: number, from: number, to: number, count: number, r?: number) =>
  Array.from({ length: count }, (_, i) => {
    const angle = ((from + ((to - from) * i) / (count - 1)) * Math.PI) / 180;
    return dot(cx + radius * Math.cos(angle), cy - radius * Math.sin(angle), r);
  }).join('');
const line = (x1: number, y1: number, x2: number, y2: number, count: number) =>
  Array.from({ length: count }, (_, i) => dot(x1 + ((x2 - x1) * i) / (count - 1), y1 + ((y2 - y1) * i) / (count - 1))).join('');

/** An eight-point star: two squares, one turned. */
const star = (cx: number, cy: number, size: number) =>
  [0, 45].map((turn) =>
    [0, 90, 180, 270].map((side) => {
      const at = (degrees: number) => [cx + size * Math.cos((degrees * Math.PI) / 180), cy + size * Math.sin((degrees * Math.PI) / 180)] as const;
      const [a, b] = [at(turn + side), at(turn + side + 90)];
      return line(a[0], a[1], b[0] + (a[0] - b[0]) / 6, b[1] + (a[1] - b[1]) / 6, 6);
    }).join(''),
  ).join('');

const flower = (x: number, y: number, size: number, turn: number) => `<use href="#bract" transform="translate(${x} ${y}) rotate(${turn}) scale(${size})"/>`;
const flowers = [
  [512, 38, 1.5, 10], [470, 22, 1.2, 70], [548, 78, 1.6, 40], [430, 30, 1, 20], [500, 82, 1.2, 95], [552, 130, 1.3, 5], [520, 122, 1, 60], [396, 18, .85, 45],
  [556, 184, 1.1, 80], [526, 166, .8, 20], [468, 62, .9, 50], [546, 232, .85, 30], [557, 272, .7, 70], [366, 26, .6, 10], [440, 62, .65, 85],
] as const;
const leaves = [[452, 44, 30], [534, 100, 70], [484, 50, 120], [414, 26, 10], [540, 154, 100], [510, 100, 160], [548, 210, 60], [380, 20, 40], [552, 252, 110]] as const;

const half = [
  arc(280, 262, 188, 94, 180, 24),
  line(92, 276, 92, 1380, 90),
  line(268, 80, 268, 1380, 106),
  star(180, 226, 62), arc(180, 226, 20, 0, 330, 12, 2.6), dot(180, 226, 6),
  arc(180, 360, 74, 0, 180, 17), arc(180, 360, 48, 0, 180, 12), line(106, 372, 254, 372, 13),
].join('');

export const door = `<svg class="door" viewBox="0 0 560 1400" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
<defs><g id="bract"><path d="M0 0C-16-6-15-24 0-30 15-24 16-6 0 0z"/><path d="M0 0C-16-6-15-24 0-30 15-24 16-6 0 0z" transform="rotate(120)"/><path d="M0 0C-16-6-15-24 0-30 15-24 16-6 0 0z" transform="rotate(240)"/><circle r="4" class="eye"/></g></defs>
<path class="stone" d="M22 1400V262a258 258 0 0 1 516 0V1400z"/>
<path class="joint" d="M22 262h48M490 262h48M280 4v48M98 79l34 34M462 79l-34 34M41 163l45 18M519 163l-45 18M181 23l18 45M379 23l-18 45M22 420h48M490 420h48M22 580h48M490 580h48M22 740h48M490 740h48M22 900h48M490 900h48"/>
<path class="leaf" d="M70 1400V262a210 210 0 0 1 420 0V1400z"/>
<path class="shade" d="M70 1400V262A210 210 0 0 1 280 52v14A196 196 0 0 0 84 262V1400z"/>
<g class="studs">${half}<g transform="matrix(-1 0 0 1 560 0)">${half}</g></g>
<path class="gap" d="M280 52V1400"/>
<g class="rings"><circle cx="238" cy="312" r="17"/><circle cx="322" cy="312" r="17"/></g>
<g class="green">${leaves.map(([x, y, turn]) => `<path d="M0 0C10-14 30-14 40 0 30 12 10 12 0 0z" transform="translate(${x} ${y}) rotate(${turn})"/>`).join('')}</g>
<g class="bloom">${flowers.map(([x, y, size, turn]) => flower(x, y, size, turn)).join('')}</g>
</svg>`;
