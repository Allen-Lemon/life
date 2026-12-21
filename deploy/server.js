/* ==========================================================================
   LI SHIYAN · 敦煌神女 — Zero-dependency Node static server (port 8099)
   Usage:  node deploy/server.js          (PORT / HOST env optional)
   Serves the project root with correct MIME types and cache headers; hides
   dotfiles plus the image/, deploy/ and tools/ folders.
   ========================================================================== */
'use strict';

var http = require('http');
var fs = require('fs');
var path = require('path');

var ROOT = path.resolve(__dirname, '..');
var PORT = Number(process.env.PORT) || 8099;
var HOST = process.env.HOST || '0.0.0.0';

var MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff'
};

var BLOCKED_TOP = { image: 1, deploy: 1, tools: 1 };

function sendText(res, code, text) {
  res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
  res.end(text);
}

var server = http.createServer(function (req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendText(res, 405, 'Method Not Allowed');
  }

  var urlPath;
  try {
    urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch (e) {
    return sendText(res, 400, 'Bad Request');
  }
  if (urlPath.endsWith('/')) urlPath += 'index.html';

  var filePath = path.normalize(path.join(ROOT, urlPath));
  if (filePath !== ROOT && filePath.indexOf(ROOT + path.sep) !== 0) {
    return sendText(res, 403, 'Forbidden');
  }

  var rel = path.relative(ROOT, filePath);
  var top = rel.split(path.sep)[0];
  if (top.charAt(0) === '.' || BLOCKED_TOP[top]) {
    return sendText(res, 404, 'Not Found');
  }

  fs.stat(filePath, function (err, st) {
    if (err || !st.isFile()) return sendText(res, 404, 'Not Found');

    var ext = path.extname(filePath).toLowerCase();
    var type = MIME[ext] || 'application/octet-stream';
    var cache = ext === '.html' ? 'no-cache' : 'public, max-age=2592000';

    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': st.size,
      'Cache-Control': cache,
      'X-Content-Type-Options': 'nosniff'
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(filePath).on('error', function () { res.destroy(); }).pipe(res);
  });
});

server.on('error', function (err) {
  if (err && err.code === 'EADDRINUSE') {
    console.error('[server] port ' + PORT + ' is already in use.');
  } else {
    console.error('[server] ' + (err && err.message ? err.message : err));
  }
  process.exit(1);
});

server.listen(PORT, HOST, function () {
  console.log('LI SHIYAN · Dunhuang Celestial  ->  http://localhost:' + PORT + '  (root: ' + ROOT + ')');
});
