// Dependency-free local preview. All local paths are relative to this script.
import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat, realpath } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, sep } from 'node:path';
import { spawn } from 'node:child_process';

const root = await realpath(fileURLToPath(new URL('../', import.meta.url)));
const prefix = process.argv.includes('--subpath') ? '/schale-battle/' : '/';
const media = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8', txt: 'text/plain; charset=utf-8',
  png: 'image/png', svg: 'image/svg+xml', webp: 'image/webp',
  gz: 'application/gzip', ogg: 'audio/ogg'
};
const server = http.createServer(async (req, res) => {
  const fail = code => { res.writeHead(code); res.end(http.STATUS_CODES[code]); };
  if (!['GET', 'HEAD'].includes(req.method)) return fail(405);
  try {
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
    if (!pathname.startsWith(prefix)) return fail(404);
    const file = pathname.slice(prefix.length) || 'index.html';
    if (file !== 'index.html' && !/^(assets|styles|src|vendor|licenses|story)\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+(?:\.[a-z0-9]+)+$/.test(file)) return fail(404);
    const type = media[file.split('.').at(-1)];
    if (!type) return fail(404);
    const absolute = await realpath(join(root, file));
    if (!absolute.startsWith(root + sep)) return fail(404);
    const info = await stat(absolute);
    if (!info.isFile()) return fail(404);
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': info.size, 'Cache-Control': 'no-cache' });
    if (req.method === 'HEAD') return res.end();
    createReadStream(absolute).on('error', () => res.destroy()).pipe(res);
  } catch {
    fail(404);
  }
});
server.listen(0, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${server.address().port}${prefix}`;
  console.log(`夏莱争夺战  ${url}\n保持本窗口开启。按 Ctrl+C 停止预览。`);
  if (process.platform === 'win32' && process.argv.includes('--open')) {
    const child = spawn('explorer.exe', [url], { stdio: 'ignore', windowsHide: true });
    child.on('error', () => console.log('请在浏览器打开上方地址。'));
    child.unref();
  }
});
