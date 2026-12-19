import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import assert from 'node:assert/strict';

const cwd = resolve('build/crazygames');
const zip = resolve('build/helldrip-crazygames.zip');
const files = readdirSync(cwd, { recursive: true })
  .filter(name => statSync(join(cwd, name)).isFile())
  .map(name => name.split(sep).join('/')).sort();
const bytes = files.reduce((total, name) => total + statSync(join(cwd, name)).size, 0);

// Use the entire uncompressed game as a conservative initial download budget.
assert(bytes <= 20_000_000 && files.length <= 1500, 'CrazyGames mobile budget exceeded');
assert(files.includes('index.html'), 'Missing root index.html');
assert(files.filter(name => name.endsWith('.mp3')).length === 5, 'Expected five music tracks');
assert(files.some(name => name.endsWith('.ttf')), 'Missing display font');
for (const name of files) {
  assert(/^(index\.html|favicon\.svg|assets\/[^/]+\.(js|css|ttf)|audio\/[^/]+\.mp3)$/.test(name),
    'Unexpected upload file: ' + name);
  if (!name.endsWith('.html') && !name.endsWith('.css')) continue;
  const source = readFileSync(join(cwd, name), 'utf8');
  for (const [, ref] of source.matchAll(/(?:\b(?:src|href)=|url\()["']?([^"')\s>]+)/gi)) {
    if (ref.startsWith('data:') || ref.startsWith('#')) continue;
    assert(!/^(?:\/|\w+:)/.test(ref), 'Expected a relative asset path: ' + ref);
    const target = new URL(ref, 'https://test.invalid/upload/' + name).pathname;
    assert(target.startsWith('/upload/') && files.includes(target.slice(8)), 'Missing asset: ' + ref);
  }
}
const js = files.filter(name => name.endsWith('.js')).map(name => readFileSync(join(cwd, name), 'utf8')).join('');
assert(js.includes('https://sdk.crazygames.com/crazygames-sdk-v3.js'), 'Missing SDK loader');
assert(!js.includes('requestFullscreen'), 'The portal owns fullscreen');
for (const name of files.filter(name => name.endsWith('.mp3'))) {
  assert(js.includes(name.slice(6)), 'Unreferenced track: ' + name);
}

// A fresh archive prevents obsolete Vite hashes surviving a rebuild.
rmSync(zip, { force: true });
if (process.platform === 'win32') {
  execFileSync('tar.exe', ['-a', '-cf', zip, ...files], { cwd });
} else {
  execFileSync('zip', ['-q', '-X', zip, ...files], { cwd });
  execFileSync('unzip', ['-tq', zip]);
}
console.log('CrazyGames:', files.length, 'files,', bytes, 'bytes unpacked,', statSync(zip).size, 'bytes zipped');
