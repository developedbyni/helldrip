import { paintRecordCover } from './backdrops';

type Point2D = [number, number];

export function fillPixelShape(ctx: CanvasRenderingContext2D, points: Point2D[], color: string): void {
  ctx.fillStyle = color;
  const ys = points.map((p) => p[1]);
  for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
    const intersections: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const row = y + 0.5;
      if ((a[1] <= row && b[1] > row) || (b[1] <= row && a[1] > row)) {
        intersections.push(a[0] + ((row - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
    }
    intersections.sort((a, b) => a - b);
    for (let i = 0; i < intersections.length; i += 2) {
      const left = Math.ceil(intersections[i] - 0.5);
      ctx.fillRect(left, y, Math.ceil(intersections[i + 1] - 0.5) - left, 1);
    }
  }
}

export function drawSleeveTitle(canvas: HTMLCanvasElement | null): void {
  if (!canvas) return;
  const glyphs: Record<string, { w: number; edge: Point2D[]; cut?: Point2D[] }> = {
    H: { w: 28, edge: [[0, 0], [10, 7], [12, 12], [10, 23], [17, 20], [18, 9], [26, 4], [24, 36], [17, 44], [17, 28], [10, 31], [8, 43], [1, 52], [3, 12]] },
    E: { w: 23, edge: [[5, 8], [23, 5], [19, 13], [11, 15], [10, 21], [20, 18], [17, 25], [10, 28], [8, 34], [21, 30], [16, 38], [0, 43], [4, 15], [1, 12]] },
    L: { w: 19, edge: [[1, 11], [14, 6], [10, 16], [7, 34], [19, 30], [15, 38], [0, 41], [4, 16]] },
    D: { w: 25, edge: [[1, 11], [16, 6], [25, 14], [21, 31], [13, 37], [0, 41], [4, 15]], cut: [[11, 15], [15, 13], [18, 16], [15, 29], [8, 33]] },
    R: { w: 26, edge: [[0, 10], [17, 5], [26, 12], [23, 21], [17, 25], [24, 37], [25, 46], [11, 31], [9, 38], [1, 41], [5, 15]], cut: [[12, 14], [17, 12], [19, 14], [17, 19], [11, 21]] },
    I: { w: 15, edge: [[1, 11], [15, 6], [12, 14], [8, 36], [0, 41], [4, 16]] },
    P: { w: 28, edge: [[1, 9], [20, 3], [28, 0], [25, 12], [21, 23], [10, 29], [8, 39], [1, 52], [3, 31], [5, 15]], cut: [[13, 14], [20, 10], [17, 19], [12, 21]] },
  };
  const glyphSequence = 'HELLDRIP';
  const width = [...glyphSequence].reduce((n, k) => n + glyphs[k].w, 0) + 4;
  canvas.width = width;
  canvas.height = 54;
  const ctx = canvas.getContext('2d')!;
  const plate = document.createElement('canvas');
  plate.width = width;
  plate.height = 54;
  const ink = plate.getContext('2d')!;
  let left = 1;
  for (const ch of glyphSequence) {
    const letter = glyphs[ch];
    ink.save();
    ink.translate(left, 0);
    fillPixelShape(ink, letter.edge, '#f1e7d0');
    if (letter.cut) {
      ink.globalCompositeOperation = 'destination-out';
      fillPixelShape(ink, letter.cut, 'black');
    }
    ink.restore();
    left += letter.w;
  }
  ctx.drawImage(plate, 1, 2);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#ac4936';
  ctx.fillRect(0, 0, width, 54);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(plate, 0, 0);
}

export function drawMenuGlyph(node: HTMLCanvasElement): void {
  const ctx = node.getContext('2d');
  if (!ctx) return;
  const glyph = node.dataset.glyph;
  const bone = '#efdebf';
  const dim = '#bca68a';
  const light = '#f7d79a';
  const dark = '#16161b';
  const red = '#f26548';
  const poly = (p: Point2D[], c: string) => fillPixelShape(ctx, p, c);
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const mirror = (p: Point2D[]): Point2D[] => p.map(([x, y]) => [30 - x, y]);

  if (glyph === 'wing') {
    const wing: Point2D[] = [[0, 0], [8, 4], [14, 11], [14, 14], [8, 10], [9, 13], [4, 10], [7, 10], [3, 6], [6, 7]];
    poly(wing, red);
    poly(mirror(wing), red);
    poly([[11, 5], [15, 8], [19, 5], [18, 10], [16, 13], [16, 16], [15, 19], [13, 14], [13, 10]], red);
    return;
  }
  if (glyph === 'skull') {
    poly([[3, 1], [8, 9], [10, 8], [15, 8], [18, 9], [23, 1], [22, 10], [19, 14], [19, 18], [17, 20], [16, 23], [9, 23], [8, 19], [5, 17], [5, 13], [3, 10]], dim);
    poly([[7, 10], [12, 8], [17, 10], [17, 14], [14, 19], [10, 19], [7, 15]], bone);
    poly([[6, 12], [11, 14], [10, 17], [7, 15]], dark);
    poly([[13, 14], [18, 12], [17, 16], [14, 17]], dark);
    rect(12, 16, 1, 2, dark);
    rect(10, 20, 1, 3, dark);
    rect(14, 20, 1, 3, dark);
    rect(11, 10, 3, 1, light);
    return;
  }
  if (glyph === 'shield') {
    poly([[2, 5], [8, 4], [12, 1], [16, 4], [22, 5], [21, 13], [18, 17], [12, 23], [6, 17], [3, 13]], dim);
    poly([[5, 7], [9, 6], [12, 4], [16, 7], [20, 7], [18, 14], [12, 20], [7, 15]], dark);
    poly([[11, 6], [14, 6], [14, 10], [18, 10], [17, 13], [14, 13], [12, 18], [11, 13], [7, 13], [6, 10], [11, 10]], bone);
    return;
  }
  if (glyph === 'escort') {
    poly([[2, 3], [10, 7], [13, 12], [21, 6], [23, 3], [22, 10], [16, 16], [17, 12], [13, 16], [11, 20], [9, 23], [9, 18], [6, 16], [4, 12], [9, 14], [4, 10]], dim);
    poly([[2, 3], [9, 7], [12, 10], [11, 12], [6, 8]], bone);
    poly([[14, 12], [22, 5], [20, 10], [14, 15]], bone);
    return;
  }
  if (glyph === 'sound') {
    poly([[1, 6], [4, 6], [8, 2], [8, 14], [4, 10], [1, 10]], bone);
    rect(10, 5, 1, 6, bone);
    rect(12, 3, 1, 2, bone);
    rect(13, 5, 1, 6, bone);
    rect(12, 11, 1, 2, bone);
    return;
  }
  if (glyph === 'download') {
    rect(7, 1, 2, 7, bone);
    poly([[3, 6], [13, 6], [8, 11]], bone);
    rect(2, 11, 2, 3, bone);
    rect(12, 11, 2, 3, bone);
    rect(3, 13, 10, 2, bone);
    return;
  }
  if (glyph === 'settings') {
    for (const [x, y] of [[1, 4], [6, 9], [11, 3]]) {
      rect(x + 1, 2, 1, 12, bone);
      rect(x, y, 3, 3, bone);
    }
    return;
  }
  if (glyph === 'pose') {
    poly([[1, 7], [1, 2], [3, 4], [5, 2], [11, 2], [14, 5], [14, 7], [12, 7], [11, 5], [6, 4], [4, 6], [6, 7]], bone);
    poly([[15, 9], [15, 14], [13, 12], [11, 14], [5, 14], [2, 11], [2, 9], [4, 9], [5, 11], [10, 12], [12, 10], [10, 9]], bone);
  }
}

export function sizeRosterPreview(stage: Element | null, canvas: HTMLCanvasElement | null, inspect = false): void {
  if (!stage || !canvas) return;
  const bounds = stage.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const ratio = window.devicePixelRatio || 1;
  const width = 80;
  const height = 120;
  const frame = inspect ? { x: 22, y: 5, w: 40, h: 43 } : { x: 0, y: 0, w: width, h: height };
  const scale = Math.max(1, Math.floor(Math.min((bounds.width * ratio) / frame.w, (bounds.height * ratio) / frame.h)));
  const cssPixel = scale / ratio;
  const snap = (value: number) => Math.round(value * ratio) / ratio;
  const left = snap((bounds.width - frame.w * cssPixel) / 2 - frame.x * cssPixel);
  const top = snap((inspect ? (bounds.height - frame.h * cssPixel) / 2 : bounds.height - frame.h * cssPixel) - frame.y * cssPixel);
  canvas.style.setProperty('--raster-width', `${width * cssPixel}px`);
  canvas.style.setProperty('--raster-height', `${height * cssPixel}px`);
  canvas.style.setProperty('--raster-left', `${left}px`);
  canvas.style.setProperty('--raster-top', `${top}px`);
}

export function fitRosterPreviews(): void {
  sizeRosterPreview(
    document.getElementById('rosterStage'),
    document.getElementById('menuDemonCanvas') as HTMLCanvasElement | null,
  );
  const forge = document.getElementById('forgePreviewDock');
  if (forge) {
    sizeRosterPreview(
      forge.querySelector('.forge-stage'),
      document.getElementById('forgeDemonCanvas') as HTMLCanvasElement | null,
      forge.classList.contains('zoom-face'),
    );
  }
}

export function drawSleeveArt(): void {
  drawSleeveTitle(document.getElementById('titleWord') as HTMLCanvasElement | null);
  document.querySelectorAll<HTMLCanvasElement>('canvas[data-glyph]').forEach(drawMenuGlyph);
  paintRecordCover(document.getElementById('titleScene') as HTMLCanvasElement | null);
  fitRosterPreviews();
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(fitRosterPreviews);
    const rs = document.getElementById('rosterStage');
    const fs = document.querySelector('.forge-stage');
    if (rs) observer.observe(rs);
    if (fs) observer.observe(fs);
  }
  window.addEventListener('resize', fitRosterPreviews);
}
