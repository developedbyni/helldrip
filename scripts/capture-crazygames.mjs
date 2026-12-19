// Produce separate listing assets from the game's own art and renderer.
// This script never runs inside either shipped game build.
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import assert from 'node:assert/strict';

const out = 'build/listing';
const frames = 'build/frames';
mkdirSync(out, { recursive: true });
mkdirSync(frames, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const server = await createServer({ server: { host: '127.0.0.1' } });
await server.listen();
const png = data => Buffer.from(data.split(',')[1], 'base64');
const formats = [['landscape', 1920, 1080], ['portrait', 800, 1200], ['square', 800, 800]];

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector('.class-pick', { state: 'attached' });
  for (const [name, width, height] of formats) {
    const cover = await page.evaluate(([width, height]) => {
      const canvas = Object.assign(document.createElement('canvas'), { width, height });
      const c = canvas.getContext('2d');
      const scene = document.getElementById('titleScene');
      const hero = document.getElementById('menuDemonCanvas');
      const title = document.getElementById('titleWord');
      const wide = width > height;
      const square = width === height;
      const cx = width * (wide ? 0.72 : 0.5);
      const size = Math.max(width, height * scene.width / scene.height);
      c.imageSmoothingEnabled = false;
      c.drawImage(scene, (width - size) / 2, (height - size * scene.height / scene.width) / 2,
        size, size * scene.height / scene.width);
      const shade = c.createLinearGradient(0, 0, wide ? width : 0, wide ? 0 : height);
      shade.addColorStop(0, '#100b10f5');
      shade.addColorStop(wide ? 0.42 : 0.24, '#190d14b0');
      shade.addColorStop(0.7, '#21070a30');
      shade.addColorStop(1, '#11090b80');
      c.fillStyle = shade;
      c.fillRect(0, 0, width, height);
      const h = height * (wide ? 1.65 : square ? 1.35 : 1.07);
      const y = height * (wide ? -0.07 : square ? 0.19 : 0.16);
      const sun = height * (wide ? 0.36 : 0.285);
      c.fillStyle = '#ee522e';
      c.beginPath();
      c.arc(cx, y + h * 0.31, sun, 0, Math.PI * 2);
      c.fill();
      c.drawImage(hero, cx - h / 3, y, h * 2 / 3, h);
      const w = width * (wide ? 0.485 : 0.875);
      c.shadowColor = '#100a0c';
      c.shadowBlur = height * 0.025;
      c.shadowOffsetY = height * 0.008;
      c.drawImage(title, width * (wide ? 0.045 : 0.0625), height * (wide ? 0.36 : 0.045),
        w, w * title.height / title.width);
      return canvas.toDataURL();
    }, [width, height]);
    writeFileSync(out + '/' + name + '.png', png(cover));
  }

  // Stage three combat encounters. Advance the normal game loop by exactly
  // 1/30 s per output frame so capture speed cannot change gameplay speed.
  await page.evaluate(async () => {
    const { rt, session, settings } = await import('/src/game/state.ts');
    const { gameLoop, startGame, spawnAngel } = await import('/src/game/engine/simulation.ts');
    const { switchWeapon, useClassAbility } = await import('/src/game/engine/combat.ts');
    const { choosing, takePact } = await import('/src/game/engine/pacts.ts');
    const { reap } = await import('/src/game/engine/rites.ts');
    const { castRay } = await import('/src/game/world/level.ts');
    let seed = 1207;
    Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
    settings.resIdx = 2;
    settings.musVol = settings.sfxVol = 0;
    const canvas = document.getElementById('gameCanvas');
    window.capture = (scene, frame) => {
      if (frame === 0) {
        session.selectedMode = ['escort', 'protect', 'survival'][scene];
        startGame();
        cancelAnimationFrame(rt.frameTicket);
        rt.wave = [1, 3, 4][scene];
        const weapon = [2, 1, 4][scene];
        rt.ownedWeps[weapon] = true;
        switchWeapon(weapon);
        if (scene === 0) {
          spawnAngel('lancer', { x: 7.5, y: 13.3 });
          spawnAngel('cherub', { x: 8, y: 15.4 });
        } else {
          rt.player.angle = Math.PI / 2;
          spawnAngel(scene === 1 ? 'inquisitor' : 'boss', { x: 18.3, y: 21.8 });
          spawnAngel('lancer', { x: 16.8, y: 20.8 });
          spawnAngel('cherub', { x: 19.3, y: 19.5 });
          spawnAngel('ophanim', { x: 17.4, y: 22.8 });
        }
      }
      if (choosing()) takePact(0);
      if (frame === 63 || frame === 126) reap();
      const p = rt.player;
      const visible = [];
      for (const enemy of rt.enemies) {
        const angle = Math.atan2(enemy.y - p.y, enemy.x - p.x);
        const delta = Math.atan2(Math.sin(angle - p.angle), Math.cos(angle - p.angle));
        const d = Math.hypot(enemy.y - p.y, enemy.x - p.x);
        if (castRay(p.x, p.y, angle).dist >= d && enemy.hp > 0) {
          visible.push({ delta, score: d + 6 * Math.abs(delta) });
        }
      }
      const target = visible.sort((a, b) => a.score - b.score)[0];
      const turn = target?.delta ?? 0.012;
      p.angle += Math.max(-0.078, Math.min(0.078, turn * 0.36));
      rt.keys.KeyW = scene === 0 && frame < 110;
      rt.keys.KeyA = scene !== 0 && frame % 90 < 19;
      rt.keys.KeyD = scene !== 0 && frame % 90 >= 45 && frame % 90 < 64;
      rt.fireHeld = frame > 7 && !!target && Math.abs(turn) < 0.12;
      if (frame === 53 && scene === 1) useClassAbility();
      gameLoop(rt.lastTime + 1000 / 30);
      cancelAnimationFrame(rt.frameTicket);
      if (!rt.gameRunning) throw Error('Encounter ended early');
      return canvas.toDataURL();
    };
  });
  for (let i = 0; i < 480; i++) {
    const data = await page.evaluate(i => window.capture(Math.floor(i / 160), i % 160), i);
    writeFileSync(frames + '/' + i + '.png', png(data));
  }
} finally {
  await server.close();
  await browser.close();
}

for (const [name, width, height] of [['landscape', 1920, 1080], ['portrait', 1080, 1620]]) {
  const path = out + '/' + name + '.mp4';
  const scale = 'scale=' + width + ':' + height + ':flags=neighbor,setsar=1,format=yuv420p';
  const crop = name === 'portrait' ? 'crop=240:360:200:0,' : '';
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-loop', '1', '-framerate', '30',
    '-t', '0.3', '-i', out + '/' + name + '.png', '-framerate', '30', '-i', frames + '/%d.png',
    '-filter_complex', '[0:v]' + scale + '[cover];[1:v]' + crop + scale + '[play];' +
      '[cover][play]concat=n=2:v=1:a=0[v]', '-map', '[v]', '-an', '-c:v', 'libx264',
    '-preset', 'veryfast', '-crf', '19', '-movflags', '+faststart', path]);
  const { streams } = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', path]));
  const bytes = statSync(path).size;
  assert.equal(streams.length, 1);
  const video = streams[0];
  assert(video.width === width && video.height === height && video.codec_type === 'video');
  assert(video.duration >= 15 && video.duration <= 20 && bytes < 50_000_000);
  console.log(path, video.width, video.height, video.duration, bytes);
}
