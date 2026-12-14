import { readFileSync, readdirSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../', import.meta.url));
const files = new Set();
function list(dir) {
  for (const item of readdirSync(join(root, dir), {withFileTypes:true})) {
    if (item.name === '.git' || item.name === 'node_modules') continue;
    const name = posix.join(dir, item.name);
    if (item.isDirectory()) list(name);
    else files.add(name);
  }
}
list('');
function read(name) {
  assert(files.has(name), `资源不存在或大小写不同：${name}`);
  return readFileSync(join(root, name));
}
function text(name) { return read(name).toString('utf8'); }
function reference(from, value) {
  if (value.startsWith('data:') || value.startsWith('#')) return;
  assert(/^\.\.?\//.test(value), `站内路径应为相对地址：${from} => ${value}`);
  const name = posix.join(posix.dirname(from), value.split(/[?#]/)[0]);
  assert(files.has(name), `引用不存在：${from} => ${name}`);
}
const index = text('index.html');
read('.nojekyll');
for (const link of index.matchAll(/\b(?:src|href)="([^"]+)"/g)) reference('index.html', link[1]);
for (const file of files) {
  if (file.endsWith('.css')) {
    for (const m of text(file).matchAll(/url\(\s*['"]?([^'"\s)]+)/g)) reference(file, m[1]);
  }
  if (file.endsWith('.js')) {
    const source = text(file);
    if (file.startsWith('vendor/ba-fx/') || file === 'vendor/click-effects.js') {
      for (const m of source.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*)['"]([^'"]+)['"]/g)) reference(file, m[1]);
    } else new Script(source, {filename:file});
  }
}
for (const file of ['licenses/three.txt', 'licenses/ui.txt', 'assets/city/sky.webp']) read(file);
const actors = [...text('src/profiles.js').matchAll(/\{key:'(\w+)',short:/g)].map(m => m[1]);
assert.equal(new Set(actors).size, 11);
const subs = JSON.parse(index.match(/id="student-subs">([\s\S]*?)<\/script>/)[1]);
for (const key of actors) {
  assert(subs[key], `缺少字幕：${key}`);
  const glb = gunzipSync(read(`assets/models/${key}.glb.gz`));
  assert.equal(glb.subarray(0,4).toString(), 'glTF', key);
  assert.equal(glb.readUInt32LE(8), glb.length, key);
  for (const group of ['face', 'art']) {
    const art = read(`assets/${group}/${key}.webp`);
    assert.equal(art.subarray(8,12).toString(), 'WEBP', key);
  }
  for (const lang of ['zh','ja']) for (const event of ['select','deploy','shoot','win']) {
    const voice = read(`assets/voice/${lang}/${key}/${event}.ogg`);
    assert.equal(voice.subarray(0,4).toString(), 'OggS', key);
  }
}
console.log(`静态站点检查通过：${actors.length} 名角色，${actors.length*8} 条语音。`);
