/* 序屿手机版 · 零依赖静态服务器 + AI 代理
   用法： node serve.js [端口]
   手机与电脑连同一个 Wi-Fi，打开终端打印的局域网地址即可。
   AI 请求走本机 /api/ai 代理，避免浏览器跨域（CORS）限制。 */
'use strict';

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { URL } = require('url');

const ROOT = __dirname;
const PORT = Number(process.argv[2] || process.env.PORT || 8090);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg'
};

/* ---------------- AI 代理 ---------------- */

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 2 * 1024 * 1024) { reject(new Error('body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function proxyAI(req, res) {
  readBody(req).then((raw) => {
    let body;
    try { body = JSON.parse(raw || '{}'); } catch (e) {
      res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: '请求体不是合法 JSON' }));
      return;
    }

    const base = String(body.base || '').trim();
    const key = String(body.apiKey || '').trim();
    const model = String(body.model || '').trim();
    if (!/^https?:\/\//.test(base)) {
      res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: '缺少合法的接口地址' }));
      return;
    }
    if (!key) {
      res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: '缺少 API Key' }));
      return;
    }

    const payload = JSON.stringify({
      model,
      messages: Array.isArray(body.messages) ? body.messages : [],
      temperature: typeof body.temperature === 'number' ? body.temperature : 0.7,
      stream: body.stream !== false
    });

    let target;
    try { target = new URL(base); } catch (e) {
      res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: '接口地址格式不对' }));
      return;
    }

    const mod = target.protocol === 'http:' ? http : https;
    const upstream = mod.request({
      protocol: target.protocol,
      hostname: target.hostname,
      port: target.port || (target.protocol === 'http:' ? 80 : 443),
      path: target.pathname + (target.search || ''),
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
        Accept: body.stream !== false ? 'text/event-stream' : 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        'User-Agent': 'XUYU-Mobile/1.0'
      },
      timeout: 180000
    }, (up) => {
      res.writeHead(up.statusCode || 502, {
        'Content-Type': up.headers['content-type'] || 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Accel-Buffering': 'no'
      });
      up.pipe(res);
    });

    upstream.on('timeout', () => { upstream.destroy(new Error('上游超时')); });
    upstream.on('error', (err) => {
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      }
      res.end(JSON.stringify({ error: '连接模型服务失败：' + err.message }));
    });

    upstream.write(payload);
    upstream.end();
  }).catch((err) => {
    if (!res.headersSent) res.writeHead(413, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err.message }));
  });
}

/* ---------------- 静态文件 ---------------- */

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);

  if (urlPath === '/api/ai' && req.method === 'POST') {
    proxyAI(req, res);
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end();
    return;
  }

  let filePath = urlPath === '/' ? '/index.html' : urlPath;
  const target = path.join(ROOT, path.normalize(filePath).replace(/^(\.\.[/\\])+/, ''));
  if (!target.startsWith(ROOT)) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  fs.stat(target, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('404 Not Found');
      return;
    }
    const ext = path.extname(target).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Content-Length': st.size
    });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(target).pipe(res);
  });
});

function lanAddresses() {
  const out = [];
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const info of ifaces[name] || []) {
      if (info.family === 'IPv4' && !info.internal) out.push(info.address);
    }
  }
  return out;
}

server.listen(PORT, '0.0.0.0', () => {
  const lines = [];
  lines.push('');
  lines.push('  XUYU Mobile is running');
  lines.push('  ------------------------------');
  lines.push(`  Local   http://localhost:${PORT}`);
  const lan = lanAddresses();
  if (lan.length) {
    lines.push('  Phone   (same Wi-Fi as this PC)');
    lan.forEach((ip) => lines.push(`          http://${ip}:${PORT}`));
  } else {
    lines.push('  Phone   no LAN address detected');
  }
  lines.push('');
  lines.push('  AI proxy is on: POST /api/ai');
  lines.push('  iPhone: Safari -> Share -> Add to Home Screen');
  lines.push('  Android: Chrome -> menu -> Add to Home screen');
  lines.push('');
  console.log(lines.join('\n'));
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`\n  Port ${PORT} is in use, try: node serve.js 8091\n`);
  } else {
    console.error(e);
  }
  process.exit(1);
});
