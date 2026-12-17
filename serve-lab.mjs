#!/usr/bin/env node
/**
 * 课堂版「光学实验室」本地启动器
 * 用法（二选一）：
 *   - 双击同目录的 start-optics-lab.bat
 *   - 命令行执行：node serve-lab.mjs
 * 它会用本地静态服务器托管 dist/ 目录并自动打开浏览器；
 * 该应用需要 http:// 才能加载语言包与资源，直接双击 dist/simulator/index.html 无法正常运行。
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, 'dist');
const HOST = '127.0.0.1';
const BASE_PORT = Number(process.env.PORT || 8123);
const APP_PATH = '/simulator/index.html?zh-CN';
const NO_OPEN = process.argv.includes('--no-open');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

function openBrowser(url) {
  if (NO_OPEN) return;
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {
    /* 打开浏览器失败不影响服务 */
  }
}

function createServer() {
  return http.createServer((req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://localhost');
      let pathname = decodeURIComponent(reqUrl.pathname);
      if (pathname === '/' || pathname === '') pathname = '/simulator/index.html';
      const target = path.normalize(path.join(ROOT, pathname));
      if (target !== ROOT && !target.startsWith(ROOT + path.sep)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('403 Forbidden');
        return;
      }
      let filePath = target;
      let stat = null;
      try {
        stat = fs.statSync(filePath);
        if (stat.isDirectory()) {
          filePath = path.join(filePath, 'index.html');
          stat = fs.statSync(filePath);
        }
      } catch {
        stat = null;
      }
      if (!stat || !stat.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 Not Found: ' + pathname);
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Content-Length': stat.size,
        'Cache-Control': 'no-cache',
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(filePath).pipe(res);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('500 ' + String(err && err.message));
    }
  });
}

function listen(port, attempt = 0) {
  const server = createServer();
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE' && attempt < 20) {
      // 端口被占用：如果是上次启动的本应用，直接打开；否则换下一个端口
      listen(port + 1, attempt + 1);
      return;
    }
    console.error('[错误] 本地服务启动失败：', err.message);
    process.exit(1);
  });
  server.listen(port, HOST, () => {
    const url = `http://localhost:${port}${APP_PATH}`;
    console.log('');
    console.log('  光学实验室（课堂版）已启动');
    console.log('  本地地址: ' + url);
    console.log('  关闭本窗口即可停止服务');
    console.log('');
    openBrowser(url);
  });
}

if (!fs.existsSync(path.join(ROOT, 'simulator', 'index.html'))) {
  console.error('[错误] 未找到 dist/simulator/index.html，请先在 ray-optics 目录执行：npm run build-app');
  process.exit(1);
}

listen(BASE_PORT);
