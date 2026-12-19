import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const browser = await chromium.launch({ channel: 'chrome' });
const server = await preview({
  base: '/upload/',
  build: { outDir: 'build/crazygames' },
  preview: { host: '127.0.0.1', port: 4173 },
});
const url = server.resolvedUrls.local[0] + 'index.html';
const errors = [];

async function check(mode, width, height, device) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true });
  page.setDefaultTimeout(8000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', r => { if (!r.ok()) errors.push(r.status() + ' ' + r.url()); });
  await page.route('https://sdk.crazygames.com/crazygames-sdk-v3.js', route => {
    if (!device) return route.abort();
    return route.fulfill({ contentType: 'application/javascript', body: `
      window.calls = [];
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (node, ...ports) {
        if (node === this.context.destination) window.output = this;
        return connect.call(this, node, ...ports);
      };
      window.CrazyGames = { SDK: {
        async init() { calls.push('init'); },
        user: { systemInfo: { device: { type: "${device}" } } },
        game: {
          settings: { muteAudio: true },
          addSettingsChangeListener(fn) { window.mute = fn; },
          gameplayStart() { calls.push('play'); },
          gameplayStop() { calls.push('stop'); }
        }
      }};
    ` });
  });
  await page.setContent('<style>body{margin:0}</style><iframe style="border:0" sandbox="allow-scripts allow-same-origin allow-pointer-lock" width="' +
    width + '" height="' + height + '" src="' + url + '"></iframe>');
  const frame = page.frames()[1];
  await frame.waitForSelector('#classGrid .class-pick', { state: 'attached' });
  if (device) {
    await frame.waitForFunction(() => window.mute !== undefined);
    assert.deepEqual(await frame.evaluate(() => calls), ['init']);
  }
  const shot=async label=>console.log('Screen '+label+' '+(await page.screenshot({type:'jpeg',quality:67})).toString('base64'));
  if(device==='desktop') await shot('menu'+width);
  const play = frame.locator('#deployBtn');
  const box = await play.boundingBox();
  assert(box && box.y >= 0 && box.y + box.height <= height + 1, 'Play outside iframe: ' + JSON.stringify(box));
  await frame.click('[data-mode="' + mode + '"]');
  if (device === 'mobile') await play.tap();
  else await play.click();
  await frame.waitForSelector('#gameScreen.active');
  await frame.waitForFunction(() => {
    const canvas = document.getElementById('gameCanvas');
    return canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3] > 0;
  });
  if (device) {
    assert.equal(await frame.isVisible('#touchLayer'), device === 'mobile');
    assert.equal(await frame.evaluate(() => window.output?.gain.value), 0);
    await frame.evaluate(() => mute({ muteAudio: false }));
    assert.equal(await frame.evaluate(() => window.output?.gain.value), 1);
    assert.deepEqual(await frame.evaluate(() => calls), ['init', 'play']);
  }
  if(device) await shot('run'+width);
  if (device === 'mobile') {
    await frame.tap('#tReap');
    await frame.tap('#tSlide');
    await frame.tap('#tFire');
    await frame.tap('#pauseHudBtn');
  } else {
    await page.keyboard.press('p');
  }
  if (mode === 'escort') {
    await frame.click('#restartBtn');
    await frame.waitForSelector('#settingsModal', { state: 'hidden' });
  } else {
    await frame.click('#resumeBtn');
  }
  await frame.evaluate(() => window.dispatchEvent(new Event('blur')));
  await frame.click('#quitToMenuBtn');
  await frame.waitForSelector('#menuScreen.active');
  if (device) assert.deepEqual(await frame.evaluate(() => calls), ['init', 'play', 'stop', 'play', 'stop']);
  assert.deepEqual(errors, []);
  console.log('Passed:', mode, width, height, device || 'SDK offline');
  await page.close();
}

try {
  await check('survival', 907, 510, 'desktop');
  await check('protect', 800, 450, 'mobile');
  await check('escort', 1216, 684, 'desktop');
  await check('survival', 821, 462, null);
} finally {
  if (errors.length) console.error(errors);
  await browser.close();
  await server.close();
}
