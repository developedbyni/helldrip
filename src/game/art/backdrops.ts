type Point2D = [number, number];

function createPixelSurface(canvas: HTMLCanvasElement, width: number, height: number, initialSeed: number) {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  let seed = initialSeed;

  function rect(x: number, y: number, w: number, h: number, color: string): void {
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(w), Math.ceil(h));
  }

  function random(): number {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function line(x: number, y: number, endX: number, endY: number, color: string): void {
    let x0 = Math.round(x);
    let y0 = Math.round(y);
    const x1 = Math.round(endX);
    const y1 = Math.round(endY);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let error = dx + dy;
    for (;;) {
      rect(x0, y0, 1, 1, color);
      if (x0 === x1 && y0 === y1) break;
      const twice = 2 * error;
      if (twice >= dy) {
        error += dy;
        x0 += sx;
      }
      if (twice <= dx) {
        error += dx;
        y0 += sy;
      }
    }
  }

  function poly(points: Point2D[], color: string): void {
    const min = Math.max(0, Math.floor(Math.min(...points.map((p) => p[1]))));
    const max = Math.min(height, Math.ceil(Math.max(...points.map((p) => p[1]))));
    for (let y = min; y < max; y++) {
      const scan = y + 0.5;
      const hits: number[] = [];
      for (let i = 0; i < points.length; i++) {
        const [a, b] = points[i];
        const [c, d] = points[(i + 1) % points.length];
        if ((b <= scan && d > scan) || (d <= scan && b > scan)) {
          hits.push(a + ((scan - b) * (c - a)) / (d - b));
        }
      }
      hits.sort((a, b) => a - b);
      for (let i = 0; i + 1 < hits.length; i += 2) {
        const x = Math.ceil(hits[i] - 0.5);
        const end = Math.ceil(hits[i + 1] - 0.5);
        if (end > x) rect(x, y, end - x, 1, color);
      }
    }
  }

  function disk(x: number, y: number, r: number, color: string): void {
    for (let dy = -r; dy <= r; dy++) {
      const dx = Math.floor(Math.sqrt(r * r - dy * dy));
      rect(x - dx, y + dy, dx * 2 + 1, 1, color);
    }
  }

  return { rect, line, poly, disk, random };
}

export function paintTitleScene(canvas: HTMLCanvasElement | null, variant: 'menu' | 'forge' = 'menu'): void {
  if (!canvas) return;
  const { rect, line, poly, disk, random } = createPixelSurface(canvas, 480, 240, 92483);
  const forge = variant === 'forge';
  const sky = forge
    ? ['#151722', '#221e30', '#302435', '#432a39', '#55303a', '#67353b', '#793c3e', '#8b4744', '#a15647']
    : ['#141420', '#201a2a', '#2c2031', '#382333', '#482938', '#592d3d', '#703544', '#854044', '#9e4b46'];
  const stops = [0, 24, 44, 61, 79, 96, 109, 122, 135, 158];
  for (let i = 0; i < sky.length; i++) rect(0, stops[i], 480, stops[i + 1] - stops[i], sky[i]);
  rect(0, 158, 480, 82, '#351f30');

  for (let i = 0; i < 115; i++) {
    const x = Math.floor(random() * 480);
    const y = Math.floor(random() * 99);
    rect(x, y, random() < 0.14 ? 2 : 1, 1, i % 6 === 0 ? '#ab7777' : '#665467');
  }
  for (const [x, y] of [
    [50, 29],
    [259, 22],
    [438, 21],
    [127, 65],
  ]) {
    rect(x, y - 2, 1, 5, '#8e757c');
    rect(x - 2, y, 5, 1, '#8e757c');
    rect(x, y, 1, 1, '#dfbfa1');
  }

  const mx = 338;
  const my = 59;
  disk(mx, my, 41, '#64303e');
  disk(mx, my, 39, '#9b4446');
  disk(mx, my, 37, '#ee7255');
  disk(mx, my, 35, '#ffa565');
  disk(mx - 2, my - 2, 33, '#c75a50');
  disk(mx - 3, my - 4, 32, '#7a3a47');
  disk(mx - 4, my - 5, 30, '#553343');
  for (let i = 0; i < 47; i++) {
    const angle = random() * Math.PI * 2;
    const r = 38 + random() * 5;
    const x = mx + Math.cos(angle) * r;
    const y = my + Math.sin(angle) * r;
    rect(x, y, 1 + Math.floor(random() * 3), 1, i % 4 ? '#a84b49' : '#ed735a');
  }
  [
    [-16, -11, 11],
    [-12, -10, 15],
    [-10, -9, 7],
    [2, -22, 8],
    [6, -21, 8],
    [4, 9, 10],
    [-18, 4, 8],
    [-15, 5, 12],
    [-4, 17, 6],
  ].forEach(([x, y, w]) => rect(mx + x, my + y, w, 1, '#663746'));

  function cloud(x: number, y: number, length: number, shade: string, edge: string): void {
    const blocks = Math.ceil(length / 10);
    let offset = 0;
    for (let i = 0; i < blocks; i++) {
      const w = i === blocks - 1 ? Math.max(3, length - i * 10) : 11;
      offset = Math.max(-4, Math.min(3, offset + Math.floor(random() * 3) - 1));
      const tall = Math.max(1, Math.floor(Math.sin(((i + 1) / (blocks + 1)) * Math.PI) * 4));
      rect(x + i * 10, y + offset, w, tall, shade);
      if (i > 0 && i < blocks - 1 && random() < 0.6) rect(x + i * 10 + 2, y + offset, 3 + random() * 6, 1, edge);
    }
  }
  [
    [-20, 25, 103],
    [93, 41, 90],
    [196, 40, 58],
    [273, 70, 88],
    [367, 82, 92],
    [37, 87, 143],
    [184, 100, 81],
    [398, 45, 91],
    [242, 15, 68],
    [312, 91, 93],
  ].forEach(([x, y, w]) => cloud(x, y, w, '#382634', '#633943'));
  [
    [302, 73, 42],
    [378, 94, 63],
    [209, 112, 38],
    [77, 107, 61],
  ].forEach(([x, y, w]) => cloud(x, y, w, '#804448', '#b75e52'));

  poly(
    [
      [0, 119], [17, 110], [27, 113], [41, 98], [53, 106], [75, 90], [92, 107], [103, 102],
      [117, 112], [137, 100], [150, 108], [168, 90], [182, 99], [201, 80], [220, 101], [238, 92],
      [257, 111], [271, 96], [282, 100], [291, 91], [308, 112], [322, 106], [343, 115], [355, 99],
      [372, 108], [389, 85], [412, 105], [430, 95], [450, 105], [467, 90], [480, 99], [480, 157], [0, 157],
    ],
    '#663a47',
  );
  for (let i = 0; i < 57; i++) {
    const x = i * 9 + random() * 4;
    const y = 119 + random() * 14;
    const h = 6 + random() * 14;
    rect(x, y - h, 3 + random() * 5, h, '#503141');
    if (i % 3 === 0) poly([[x - 1, y - h], [x + 2, y - h - 7], [x + 5, y - h]], '#503141');
  }
  poly(
    [
      [0, 145], [22, 136], [38, 141], [60, 125], [82, 132], [107, 120], [128, 130], [148, 112],
      [174, 127], [189, 122], [215, 132], [242, 114], [262, 125], [282, 117], [304, 133], [326, 120],
      [349, 129], [370, 115], [393, 128], [419, 119], [438, 123], [460, 110], [480, 119], [480, 163], [0, 163],
    ],
    '#4d2e3e',
  );

  function tower(x: number, base: number, w: number, h: number, tone: string, light: string, windows: string): void {
    const top = base - h;
    const m = x + Math.floor(w / 2);
    rect(x, top, w, h, tone);
    rect(x - 2, top + 3, w + 4, 3, tone);
    rect(x + 1, top + 7, 2, h - 7, light);
    rect(x + w - 4, top + 7, 1, h - 7, light);
    poly([[x - 3, top + 3], [m, top - Math.floor(h * 0.38)], [x + w + 3, top + 3]], tone);
    line(m, top - Math.floor(h * 0.38), x - 1, top + 1, light);
    rect(m, top - Math.floor(h * 0.38) - 4, 1, 5, tone);
    if (w > 12) {
      rect(x - 3, top - 5, 3, 13, tone);
      rect(x + w, top - 7, 3, 14, tone);
    }
    for (let y = top + 11; y < base - 4; y += 11) {
      for (let col = 0; col < (w > 14 ? 2 : 1); col++) {
        const xx = x + Math.floor((w * (col + 1)) / (w > 14 ? 3 : 2));
        rect(xx, y, 2, 5, windows);
        rect(xx, y - 1, 1, 1, windows);
      }
    }
  }

  const mid = '#352535';
  const stone = '#69404a';
  const glow = '#c16a54';
  const towers: [number, number, number, number][] = [
    [7, 143, 12, 24], [27, 144, 11, 38], [59, 153, 15, 47], [90, 146, 11, 26],
    [135, 148, 13, 39], [186, 150, 15, 40], [207, 150, 12, 30], [228, 150, 14, 39],
    [259, 148, 14, 34], [284, 147, 8, 17], [364, 149, 10, 26], [380, 148, 12, 32],
    [409, 147, 16, 49], [448, 148, 15, 35],
  ];
  towers.forEach(([x, base, w, h]) => tower(x, base, w, h, mid, stone, glow));

  rect(0, 145, 480, 6, '#412a39');
  rect(0, 144, 480, 1, '#a3574f');
  for (let x = -7; x < 480; x += 26) {
    poly(
      [
        [x, 149], [x + 26, 149], [x + 26, 175], [x + 21, 175], [x + 21, 160],
        [x + 18, 155], [x + 13, 152], [x + 8, 155], [x + 5, 161], [x + 5, 175], [x, 175],
      ],
      '#302332',
    );
    rect(x + 1, 151, 1, 19, '#69404a');
  }

  function belfry(x: number, y: number, w: number, h: number): void {
    const m = x + (w >> 1);
    const top = y - h;
    rect(x, top + 7, w, h - 7, '#221b28');
    poly([[x - 4, top + 8], [m - 3, top - 17], [m, top - 37], [m + 3, top - 17], [x + w + 4, top + 8]], '#251e2b');
    line(m - 1, top - 32, x - 3, top + 7, '#79454b');
    rect(x - 4, top + 7, w + 8, 3, '#56313e');
    rect(x - 2, top + 10, w + 4, 3, '#1b1723');
    for (const side of [x + 1, x + w - 5]) {
      rect(side, top + 13, 3, h - 14, '#48303c');
      poly([[side - 3, top + 4], [side + 1, top - 9], [side + 5, top + 4]], '#322232');
    }
    poly([[m - 6, top + 32], [m - 6, top + 24], [m, top + 16], [m + 6, top + 24], [m + 6, top + 32]], '#120f1c');
    poly([[m - 3, top + 31], [m - 3, top + 24], [m, top + 20], [m + 3, top + 24], [m + 3, top + 31]], '#a24c46');
    rect(m, top + 20, 1, 13, '#392330');
    rect(m - 4, top + 26, 8, 1, '#392330');
    for (let yy = top + 39; yy < y; yy += 9) {
      rect(x + 4, yy, w - 8, 1, '#382735');
      rect(x + 4 + (yy % 3) * 3, yy + 1, 1, 3, '#382735');
    }
  }
  belfry(168, 167, 20, 47);
  belfry(431, 170, 25, 73);
  belfry(462, 166, 19, 49);

  poly(
    [
      [0, 139], [14, 130], [23, 131], [32, 111], [39, 126], [49, 122], [59, 138], [71, 134],
      [85, 146], [105, 137], [128, 143], [150, 138], [169, 147], [192, 141], [217, 151], [240, 145],
      [265, 153], [290, 145], [312, 157], [334, 146], [353, 151], [373, 137], [386, 141], [411, 137],
      [432, 145], [458, 134], [480, 140], [480, 186], [0, 186],
    ],
    '#2a202e',
  );
  for (let i = 0; i < 66; i++) {
    const x = Math.floor(random() * 480);
    const y = 151 + Math.floor(random() * 20);
    rect(x, y, random() < 0.18 ? 3 : 1, 1, i % 4 ? '#75434a' : '#d57451');
  }
  rect(0, 171, 480, 14, '#372735');
  for (let x = 0; x < 480; x += 15) {
    const offset = x % 4;
    rect(x, 165 + offset, 7, 9, '#362634');
    rect(x, 165 + offset, 7, 1, '#73504e');
  }
  rect(0, 177, 480, 2, '#67444a');
  rect(0, 181, 480, 2, '#1b1924');

  poly([[0, 184], [480, 184], [480, 240], [0, 240]], '#28212c');
  for (const y of [187, 192, 200, 212, 230]) {
    rect(0, y, 480, 1, '#4e353f');
    rect(0, y + 1, 480, 1, '#171520');
  }
  for (let x = -650; x < 1100; x += 77) line(324 + (x - 324) * 0.12, 184, x, 240, '#3b2b35');
  for (let i = 0; i < 230; i++) {
    const x = random() * 480;
    const y = 185 + random() * 55;
    rect(x, y, 1 + random() * 3, 1, i % 5 ? '#332731' : '#584047');
  }

  const dais: Point2D[] = [[282, 201], [296, 196], [366, 196], [387, 201], [391, 208], [380, 214], [294, 214], [277, 209]];
  poly(dais.map(([x, y]) => [x, y + 4]), '#14141e');
  poly(dais, '#68504d');
  poly([[283, 203], [298, 198], [365, 198], [384, 203], [386, 207], [378, 211], [296, 211], [282, 207]], '#3c3039');
  poly([[292, 204], [302, 201], [362, 201], [377, 204], [377, 206], [369, 208], [301, 208]], '#685046');
  poly([[299, 204], [309, 202], [356, 202], [369, 204], [367, 206], [304, 206]], '#41323a');
  line(294, 212, 379, 212, '#9a654f');
  line(300, 215, 373, 215, '#513a3c');
  [
    [286, 205], [303, 200], [367, 200], [380, 205], [310, 210], [359, 210],
  ].forEach(([x, y]) => rect(x, y, 3, 1, '#e68c5c'));

  function brazier(x: number, y: number): void {
    rect(x - 6, y - 2, 13, 3, '#191720');
    rect(x - 2, y - 14, 4, 13, '#352934');
    rect(x - 7, y - 15, 15, 3, '#171520');
    rect(x - 8, y - 17, 17, 2, '#8c5950');
    poly(
      [
        [x - 6, y - 17], [x - 8, y - 23], [x - 5, y - 21], [x - 4, y - 29], [x - 1, y - 25],
        [x + 2, y - 34], [x + 3, y - 25], [x + 6, y - 28], [x + 5, y - 23], [x + 7, y - 21], [x + 5, y - 17],
      ],
      '#c55344',
    );
    poly(
      [
        [x - 4, y - 17], [x - 4, y - 23], [x - 1, y - 20], [x + 1, y - 29],
        [x + 2, y - 22], [x + 4, y - 23], [x + 3, y - 17],
      ],
      '#ff9558',
    );
    rect(x - 1, y - 20, 3, 3, '#ffe39a');
    rect(x + 3, y - 36, 1, 2, '#c95c4a');
  }
  brazier(253, 194);
  brazier(407, 194);

  poly([[0, 0], [12, 0], [12, 35], [9, 39], [12, 48], [9, 54], [10, 105], [13, 112], [12, 152], [18, 159], [17, 172], [27, 183], [0, 184]], '#15131e');
  poly([[480, 0], [470, 0], [470, 29], [475, 34], [471, 42], [473, 100], [467, 111], [470, 151], [465, 164], [461, 178], [480, 181]], '#1b1622');
  for (let x = 0; x < 218; x += 4) {
    const alpha = 0.55 * (1 - x / 218);
    rect(x, 0, 4, 240, `rgba(12,11,19,${alpha.toFixed(3)})`);
  }
}

export function paintRecordCover(canvas: HTMLCanvasElement | null): void {
  if (!canvas) return;
  const W = 224;
  const H = 239;
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  const ink = '#17151a';
  const tar = '#242129';
  const coal = '#35313a';
  const slate = '#47515a';
  const steel = '#657079';
  const pewter = '#8e9289';
  const clinker = '#482b2c';
  const brick = '#77382f';
  const rust = '#ab4935';
  const red = '#d83f30';
  const fire = '#f65336';
  const coral = '#fb8452';
  const hemp = '#a79275';
  const ivory = '#cfbd99';
  const bone = '#f1dfb9';

  function box(x: number, y: number, w: number, h: number, color: string): void {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function polygon(points: Point2D[], color: string): void {
    const first = Math.max(0, Math.floor(Math.min(...points.map((p) => p[1]))));
    const last = Math.min(H, Math.ceil(Math.max(...points.map((p) => p[1]))));
    for (let y = first; y < last; y++) {
      const cross: number[] = [];
      const scan = y + 0.5;
      for (let i = 0; i < points.length; i++) {
        const [x1, y1] = points[i];
        const [x2, y2] = points[(i + 1) % points.length];
        if ((y1 <= scan && y2 > scan) || (y2 <= scan && y1 > scan)) {
          cross.push(x1 + ((scan - y1) * (x2 - x1)) / (y2 - y1));
        }
      }
      cross.sort((a, b) => a - b);
      for (let i = 0; i < cross.length; i += 2) {
        const x = Math.ceil(cross[i] - 0.5);
        const end = Math.ceil(cross[i + 1] - 0.5);
        if (end > x) box(x, y, end - x, 1, color);
      }
    }
  }
  function line(x: number, y: number, u: number, v: number, color: string): void {
    let x0 = Math.round(x);
    let y0 = Math.round(y);
    const x1 = Math.round(u);
    const y1 = Math.round(v);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      box(x0, y0, 1, 1, color);
      if (x0 === x1 && y0 === y1) break;
      const e = 2 * err;
      if (e >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }
  function route(points: Point2D[], color: string): void {
    for (let i = 1; i < points.length; i++) line(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1], color);
  }
  function disc(cx: number, cy: number, rx: number, ry: number, color: string): void {
    for (let y = -ry; y <= ry; y++) {
      const span = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
      box(cx - span, cy + y, span * 2 + 1, 1, color);
    }
  }
  function mirror(side: number, points: Point2D[]): Point2D[] {
    return side ? points.map(([x, y]) => [W - 1 - x, y]) : points;
  }
  const twin = (side: number, points: Point2D[], color: string) => polygon(mirror(side, points), color);
  const rim = (side: number, points: Point2D[], color: string) => route(mirror(side, points), color);

  box(0, 0, W, H, slate);
  polygon([[0, 51], [38, 46], [69, 52], [98, 53], [129, 56], [167, 48], [224, 48], [224, 97], [0, 97]], steel);
  polygon([[0, 89], [34, 83], [74, 91], [111, 88], [144, 86], [189, 78], [224, 82], [224, 128], [0, 128]], pewter);
  box(0, 119, W, 41, hemp);
  disc(111, 79, 50, 50, brick);
  disc(111, 77, 47, 47, fire);
  disc(111, 77, 42, 42, red);
  for (const shape of [
    [[86, 47], [94, 43], [101, 42], [95, 45], [89, 48]],
    [[133, 44], [143, 49], [149, 56], [141, 50]],
    [[73, 86], [77, 96], [83, 103], [77, 99], [73, 93]],
    [[93, 113], [111, 117], [125, 115], [117, 119], [107, 119]],
  ] as Point2D[][]) {
    polygon(shape, coral);
  }
  for (const [x, y, w] of [[132, 96, 10], [129, 98, 12], [135, 102, 9], [130, 106, 8], [117, 111, 9]]) {
    box(x, y, w, 1, rust);
  }
  polygon([[29, 59], [44, 55], [66, 55], [74, 53], [87, 53], [80, 55], [69, 55], [62, 58], [48, 59], [58, 60], [47, 61], [25, 61]], coal);
  polygon([[151, 68], [165, 63], [175, 63], [187, 60], [208, 60], [198, 63], [184, 64], [181, 66], [165, 68]], coal);
  polygon([[34, 98], [49, 92], [67, 92], [75, 89], [88, 89], [83, 91], [73, 93], [57, 93], [52, 96], [62, 96], [51, 98]], steel);
  route([[156, 73], [172, 70], [186, 70]], pewter);
  route([[80, 47], [90, 38], [98, 35]], ivory);

  polygon(
    [
      [0, 109], [13, 99], [23, 104], [35, 92], [44, 103], [54, 97], [67, 107], [75, 104], [85, 116],
      [97, 110], [108, 118], [123, 110], [131, 113], [145, 103], [155, 106], [167, 93], [178, 103],
      [188, 91], [200, 99], [213, 89], [224, 98], [224, 148], [0, 148],
    ],
    slate,
  );
  function minster(x: number, y: number, w: number, h: number): void {
    const m = x + (w >> 1);
    const top = y - h;
    box(x, top, w, h, coal);
    polygon([[x - 2, top + 1], [m, top - 9], [x + w + 2, top + 1]], coal);
    box(m, top - 12, 1, 4, coal);
    box(x + 1, top + 3, 1, h - 3, steel);
    if (w > 4) {
      box(m, top + 4, 1, 4, ivory);
      box(m, top + 11, 1, 2, hemp);
    }
  }
  const minsters: [number, number, number, number][] = [
    [18, 136, 6, 23], [30, 140, 5, 20], [38, 135, 7, 20], [50, 137, 5, 16], [58, 140, 5, 20],
    [73, 140, 5, 12], [80, 142, 4, 11], [143, 141, 5, 16], [153, 140, 5, 21], [167, 136, 7, 18],
    [178, 136, 7, 24], [191, 138, 5, 17], [202, 137, 7, 26],
  ];
  for (const [x, y, w, h] of minsters) minster(x, y, w, h);

  polygon([[0, 133], [24, 124], [44, 129], [58, 125], [76, 135], [93, 130], [111, 137], [131, 129], [145, 133], [160, 124], [178, 128], [201, 118], [224, 125], [224, 153], [0, 153]], coal);
  for (let x = -6; x < W; x += 16) {
    polygon([[x, 139], [x + 16, 139], [x + 16, 155], [x + 13, 155], [x + 13, 149], [x + 11, 146], [x + 8, 143], [x + 5, 145], [x + 3, 149], [x + 3, 155], [x, 155]], tar);
  }
  box(0, 138, W, 1, hemp);
  polygon([[0, 155], [33, 148], [66, 155], [95, 149], [121, 155], [148, 149], [181, 154], [205, 146], [224, 148], [224, 239], [0, 239]], tar);

  const outer: Point2D[] = [[78, -2], [49, 9], [27, 25], [9, 45], [-4, 70], [-9, 98], [-10, 132]];
  const inner: Point2D[] = [[111, 4], [77, 17], [50, 34], [31, 55], [21, 79], [16, 106], [16, 132]];
  const reveal: Point2D[] = [[111, 8], [80, 22], [55, 39], [36, 61], [27, 83], [22, 108], [22, 133]];
  for (const side of [0, 1]) {
    twin(side, [[0, 0], [111, 0], [111, 9], [79, 22], [56, 38], [36, 59], [25, 83], [19, 111], [20, 147], [6, 162], [0, 164]], ink);
    for (let i = 0; i < outer.length - 1; i++) {
      const a = outer[i];
      const b = outer[i + 1];
      const d = inner[i];
      const e = inner[i + 1];
      twin(side, [a, b, e, d], (i + side) % 3 === 0 ? slate : coal);
      twin(side, [d, e, reveal[i + 1], reveal[i]], side ? brick : hemp);
      rim(side, [d, e], side ? hemp : bone);
      if (i) rim(side, [a, d], ink);
    }
    rim(side, [[68, 0], [45, 12], [25, 29], [11, 48], [2, 67]], steel);
    rim(side, [[83, 0], [56, 12], [32, 31], [16, 50], [6, 73]], ink);
    for (const [x, y, l] of [[41, 51, 15], [55, 37, 14], [72, 25, 12], [88, 16, 9]]) {
      twin(side, [[x, y], [x + 7, y - 5], [x + 1, y + l], [x - 1, y + 9]], ink);
      twin(side, [[x + 1, y + 1], [x + 5, y - 2], [x + 1, y + l - 3]], side ? hemp : ivory);
    }
    twin(side, [[0, 39], [9, 44], [14, 72], [21, 93], [32, 111], [42, 121], [42, 128], [34, 131], [18, 122], [7, 104], [0, 99]], ink);
    twin(side, [[0, 45], [6, 48], [12, 73], [19, 94], [32, 115], [39, 121], [36, 123], [25, 116], [12, 98], [3, 78]], slate);
    rim(side, [[5, 48], [11, 72], [18, 94], [30, 114], [39, 122]], side ? steel : ivory);
    twin(side, [[0, 75], [7, 82], [14, 105], [31, 126], [37, 130], [35, 133], [22, 126], [9, 112], [0, 111]], coal);
    rim(side, [[1, 78], [8, 99], [16, 113], [27, 125]], steel);
    twin(side, [[0, 102], [11, 110], [15, 117], [21, 120], [21, 137], [16, 142], [17, 174], [0, 181]], ink);
    twin(side, [[3, 118], [11, 121], [11, 162], [5, 167]], slate);
    twin(side, [[12, 119], [16, 123], [15, 158], [12, 163]], coal);
    rim(side, [[5, 120], [6, 157]], pewter);
    twin(side, [[24, 120], [31, 121], [37, 129], [43, 129], [43, 136], [37, 139], [37, 155], [27, 160], [24, 156]], ink);
    twin(side, [[27, 127], [34, 131], [33, 153], [28, 156]], coal);
    rim(side, [[28, 133], [28, 152]], steel);
    twin(side, [[47, 106], [52, 100], [56, 107], [56, 130], [47, 132]], coal);
    twin(side, [[50, 108], [52, 103], [54, 108], [54, 126], [50, 127]], ink);
    rim(side, [[48, 111], [48, 107], [52, 101]], pewter);
  }
  polygon([[99, 0], [124, 0], [121, 7], [116, 8], [113, 16], [109, 16], [106, 8], [102, 8]], ink);
  polygon([[104, 0], [120, 0], [118, 5], [114, 6], [112, 11], [109, 6], [106, 6]], ivory);
  polygon([[107, 2], [111, 4], [108, 5]], coal);
  polygon([[114, 4], [118, 2], [117, 5]], coal);
  box(111, 7, 2, 4, brick);

  polygon([[0, 172], [53, 156], [88, 153], [142, 153], [171, 157], [224, 171], [224, 239], [0, 239]], coal);
  polygon([[0, 181], [51, 161], [91, 155], [79, 161], [38, 171], [0, 193]], slate);
  polygon([[224, 186], [178, 165], [143, 155], [171, 159], [209, 170], [224, 174]], slate);
  for (const [x, y, v] of [[0, 198, 93], [21, 217, 98], [63, 231, 105], [158, 233, 121], [200, 216, 131], [224, 198, 139]]) {
    line(x, y, v, 155, tar);
  }
  for (const p of [
    [[10, 177], [61, 166], [89, 163]],
    [[187, 170], [219, 178]],
    [[0, 206], [42, 193]],
    [[175, 197], [221, 211]],
  ] as Point2D[][]) {
    route(p, steel);
  }

  for (const side of [0, 1]) {
    twin(side, [[3, 153], [15, 138], [26, 139], [33, 144], [43, 148], [43, 177], [35, 185], [9, 181], [3, 176]], ink);
    twin(side, [[7, 155], [17, 145], [34, 149], [36, 152], [35, 180], [10, 177]], slate);
    twin(side, [[10, 156], [17, 149], [32, 152], [32, 176], [10, 174]], tar);
    twin(side, [[36, 151], [41, 149], [40, 177], [35, 182]], clinker);
    const cx = side ? 201 : 22;
    disc(cx, 163, 8, 8, ink);
    disc(cx, 163, 6, 6, steel);
    disc(cx, 163, 4, 4, coal);
    disc(cx, 163, 2, 2, ink);
    line(cx - 4, 159, cx - 1, 158, pewter);
    line(cx + 3, 166, cx + 5, 163, ink);
    rim(side, [[11, 173], [19, 174], [23, 173], [32, 174]], steel);
    twin(side, [[14, 149], [16, 138], [19, 134], [20, 138], [24, 131], [25, 140], [28, 137], [29, 146], [24, 148]], ink);
    rim(side, [[18, 142], [20, 138], [21, 143], [24, 137]], rust);
    box(side ? 211 : 12, 156, 2, 1, ivory);
  }

  polygon([[0, 215], [29, 209], [38, 198], [65, 188], [154, 188], [185, 196], [195, 205], [224, 213], [224, 239], [0, 239]], ink);
  polygon([[23, 209], [42, 197], [68, 190], [152, 190], [181, 197], [200, 208], [191, 218], [41, 218]], slate);
  polygon([[28, 208], [47, 198], [70, 192], [151, 192], [179, 198], [194, 207], [184, 212], [47, 212]], steel);
  polygon([[32, 207], [50, 199], [73, 194], [149, 194], [175, 199], [190, 206], [182, 210], [48, 210]], coal);
  polygon([[46, 206], [74, 197], [148, 197], [175, 205], [165, 208], [59, 208]], clinker);
  route([[46, 206], [74, 197], [148, 197], [175, 205]], rust);
  route([[36, 211], [47, 214], [185, 214], [195, 210]], hemp);
  route([[48, 217], [185, 217], [193, 214]], ink);
  for (const [x, y, w] of [[55, 211, 13], [79, 211, 11], [136, 211, 11], [157, 211, 12]]) box(x, y, w, 1, ivory);
  polygon([[0, 222], [35, 216], [47, 222], [181, 222], [191, 216], [224, 222], [224, 239], [0, 239]], coal);
  route([[13, 225], [34, 221], [44, 225], [77, 225]], slate);
  route([[143, 227], [183, 227], [194, 222], [214, 226]], slate);
  for (const x of [44, 66, 96, 151, 179]) line(x, 220, x - 4, 225, tar);

  function chain(points: Point2D[]): void {
    route(points, ink);
    let ordinal = 0;
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1];
      const [u, v] = points[i];
      const dx = u - x;
      const dy = v - y;
      const count = Math.max(1, Math.round(Math.hypot(dx, dy) / 6));
      for (let j = 0; j < count; j++, ordinal++) {
        const tx = Math.round(x + (dx * j) / count);
        const ty = Math.round(y + (dy * j) / count);
        const ex = Math.round(x + (dx * (j + 0.93)) / count);
        const ey = Math.round(y + (dy * (j + 0.93)) / count);
        const h = ordinal % 2 ? 1 : 3;
        polygon([[tx, ty - 1], [ex, ey - 1], [ex + 1, ey + h], [tx + 1, ty + h + 1]], ink);
        line(tx + 1, ty, ex, ey, ordinal % 2 ? steel : hemp);
        if (h === 3) line(tx + 2, ty + 2, ex - 1, ey + 2, slate);
      }
    }
  }
  chain([[-2, 177], [12, 187], [29, 194], [42, 195], [49, 190]]);
  chain([[175, 190], [183, 197], [197, 196], [213, 189], [225, 178]]);
  for (const side of [0, 1]) {
    twin(side, [[46, 183], [49, 178], [52, 183], [52, 199], [46, 201]], ink);
    rim(side, [[49, 181], [49, 193]], hemp);
    twin(side, [[0, 215], [12, 209], [19, 211], [32, 218], [24, 224], [13, 224], [4, 230], [0, 229]], tar);
  }
}
