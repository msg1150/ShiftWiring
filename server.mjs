import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const host = '127.0.0.1';
const defaultPort = 4173;
const modules = ['app', 'view', 'rules', 'levels', 'level-data'];
const files = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/styles.css', ['styles.css', 'text/css']],
  ...modules.map((name) => [`/game/${name}.mjs`, [`game/${name}.mjs`, 'text/javascript']]),
]);

// 로컬 브라우저에 게임 파일만 제공한다.
const server = createServer(async (request, response) => {
  const route = files.get(request.url.split('?')[0]);
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  if (!route) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Page not found');
    return;
  }
  const [file, type] = route;
  try {
    const data = await readFile(new URL(file, import.meta.url));
    response.writeHead(200, {
      'Content-Type': `${type}; charset=utf-8`,
      'Content-Length': data.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    }).end(request.method === 'HEAD' ? undefined : data);
  } catch (error) {
    console.error(error.message);
    response.writeHead(500).end('Could not read the game file');
  }
});

let port = defaultPort;
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE' && port !== 0) {
    port = 0;
    server.listen(port, host);
    return;
  }
  console.error(error.message);
  process.exitCode = 1;
});

server.on('listening', () => {
  const address = `http://${host}:${server.address().port}/`;
  console.log(`Shift Wiring is running at ${address}`);
  console.log('Press Ctrl+C to stop.');
  if (process.argv.includes('--open') && process.platform === 'win32') {
    const browser = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', address], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    browser.on('error', () => console.log(`Open this address in your browser: ${address}`));
    browser.unref();
  }
});

server.listen(port, host);
