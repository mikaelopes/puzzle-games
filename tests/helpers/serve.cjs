// Tiny static server for the site (no dependencies). Used by the Playwright suites.
//   node tests/helpers/serve.cjs [port]      or      require('./serve.cjs').serve(port)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };

function serve(port = 0) {
  const srv = http.createServer((req, res) => {
    const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    const file = p.endsWith(path.sep) || p.endsWith('/') ? path.join(p, 'index.html') : p;
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); res.end(buf);
    });
  });
  return new Promise(r => srv.listen(port, '127.0.0.1', () => r(srv)));
}
module.exports = { serve };
if (require.main === module) serve(Number(process.argv[2] || 4173)).then(s => console.log(`serving on http://127.0.0.1:${s.address().port}/`));
