// Noor Dashboard — office server (no dependencies).
// Serves the dashboard behind a password and keeps one shared copy of the project data in
// data/dashboard.json, so everyone who opens it sees and edits the same stages and milestones.
//   node server.js                 → this computer only (http://localhost:4790); Tailscale Funnel
//                                    publishes it as an https web link from here
//   HOST=0.0.0.0 node server.js    → also the office network directly (needs a firewall rule)
// Set the password first with Set-Password.bat.
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 4790);
const HOST = process.env.HOST || '127.0.0.1';
const PAGE = path.join(__dirname, 'index.html');
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'dashboard.json');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const AUTH_FILE = path.join(DATA_DIR, 'password.json');
const COOKIE = 'noor_session';
const SESSION_MS = 30 * 24 * 3600 * 1000;
const MAX_BODY = 2 * 1024 * 1024;
const HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' };

// ---- Shared data ----

function readData() {
  try {
    const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (Number.isSafeInteger(data.version) && Array.isArray(data.stages)) return data;
  } catch {}
  return { version: 0, stages: null, updatedAt: null };
}

// Keeps the first copy of each day before it is overwritten, so a bad edit can be undone.
function backUpToday() {
  if (!fs.existsSync(DATA_FILE)) return;
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const copy = path.join(BACKUP_DIR, 'dashboard-' + new Date().toISOString().slice(0, 10) + '.json');
  if (!fs.existsSync(copy)) fs.copyFileSync(DATA_FILE, copy);
}

function writeData(data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  backUpToday();
  const temp = DATA_FILE + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(data, null, 2));
  fs.renameSync(temp, DATA_FILE);
}

function validStages(stages) {
  return Array.isArray(stages) && stages.length > 0 && stages.length <= 200 &&
    stages.every(stage => stage && typeof stage === 'object' && typeof stage.name === 'string' && stage.name.trim());
}

// ---- Password and sign-in ----

function readAuth() {
  try {
    const auth = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8'));
    if (auth.salt && auth.hash && auth.secret) return auth;
  } catch {}
  return null;
}

function passwordMatches(auth, password) {
  const hash = crypto.scryptSync(password, Buffer.from(auth.salt, 'hex'), 64);
  return crypto.timingSafeEqual(hash, Buffer.from(auth.hash, 'hex'));
}

function signature(auth, expires) {
  return crypto.createHmac('sha256', Buffer.from(auth.secret, 'hex')).update(String(expires)).digest('base64url');
}

function cookies(req) {
  const result = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const at = part.indexOf('=');
    if (at > 0) result[part.slice(0, at).trim()] = part.slice(at + 1).trim();
  }
  return result;
}

function signedIn(req, auth) {
  if (!auth) return false;
  const [expires, mac] = (cookies(req)[COOKIE] || '').split('.');
  if (!/^\d+$/.test(expires || '') || Number(expires) < Date.now() || !mac) return false;
  const expected = signature(auth, expires);
  return mac.length === expected.length && crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected));
}

function sessionCookie(req, auth) {
  const expires = Date.now() + SESSION_MS;
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return COOKIE + '=' + expires + '.' + signature(auth, expires) + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + SESSION_MS / 1000 + secure;
}

// Slows down password guessing: 5 wrong tries from one address, or 30 from everyone together,
// lock sign-in for 15 minutes.
const WINDOW_MS = 15 * 60 * 1000;
const failures = new Map();
let allFailures = [];

function clientAddress(req) {
  const forwarded = (req.headers['x-forwarded-for'] || '').split(',').map(part => part.trim()).filter(Boolean);
  return forwarded.at(-1) || req.socket.remoteAddress || 'unknown';
}

function locked(address) {
  const now = Date.now();
  allFailures = allFailures.filter(time => now - time < WINDOW_MS);
  const mine = (failures.get(address) || []).filter(time => now - time < WINDOW_MS);
  if (mine.length) failures.set(address, mine); else failures.delete(address);
  return mine.length >= 5 || allFailures.length >= 30;
}

function noteFailure(address) {
  const now = Date.now();
  failures.set(address, [...(failures.get(address) || []), now]);
  allFailures.push(now);
}

function signInPage(message) {
  const note = message ? '<p class="note" role="alert">' + message + '</p>' : '';
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sign in · Noor Dashboard</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f3f5fa;color:#18243a;font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
main{width:min(360px,calc(100% - 32px));background:#fff;border-radius:14px;padding:28px;box-shadow:0 10px 30px #18243a1f}
small{color:#5b6576}h1{margin:4px 0 18px;font-size:26px}
label{display:block;font-weight:600;margin-bottom:6px}
input{box-sizing:border-box;width:100%;padding:10px 12px;border:1px solid #b9c3d3;border-radius:8px;font:inherit}
button{margin-top:14px;width:100%;padding:10px;border:0;border-radius:8px;background:#244cce;color:#fff;font:inherit;font-weight:600;cursor:pointer}
.note{background:#fdecee;color:#a52334;border-radius:8px;padding:8px 10px;margin:0 0 14px}
</style>
<main><small>Noor Dashboard · Oysta By Richmind</small><h1>Sign in</h1>${note}
<form method="post" action="login"><label for="password">Dashboard password</label>
<input id="password" name="password" type="password" autocomplete="current-password" required autofocus>
<button type="submit">Sign in</button></form></main></html>`;
}

const NO_PASSWORD = 'No password has been set yet. On the office PC, double-click Set-Password.bat in the Noor Dashboard folder.';

// ---- Requests ----

function send(res, status, type, body, extra = {}) {
  res.writeHead(status, { ...HEADERS, 'Content-Type': type, ...extra }).end(body);
}

function sendJson(res, status, body) {
  send(res, status, 'application/json; charset=utf-8', JSON.stringify(body));
}

function readBody(req, done) {
  const chunks = [];
  let size = 0;
  req.on('data', chunk => {
    size += chunk.length;
    if (size > MAX_BODY) { req.destroy(); return; }
    chunks.push(chunk);
  });
  req.on('end', () => done(Buffer.concat(chunks).toString('utf8')));
}

function signIn(req, res) {
  const auth = readAuth();
  if (!auth) { send(res, 503, 'text/html; charset=utf-8', signInPage(NO_PASSWORD)); return; }
  const address = clientAddress(req);
  if (locked(address)) {
    send(res, 429, 'text/html; charset=utf-8', signInPage('Too many wrong passwords. Wait 15 minutes and try again.'));
    return;
  }
  readBody(req, text => {
    const password = new URLSearchParams(text).get('password') || '';
    if (password && password.length <= 200 && passwordMatches(auth, password)) {
      res.writeHead(303, { ...HEADERS, Location: './', 'Set-Cookie': sessionCookie(req, auth) }).end();
      return;
    }
    noteFailure(address);
    // A short pause makes guessing slower without bothering someone who mistyped.
    setTimeout(() => send(res, 401, 'text/html; charset=utf-8', signInPage('That password is not right. Try again.')), 800);
  });
}

function saveStages(req, res) {
  // A JSON content type makes browsers ask first before another website can send this request.
  if (!(req.headers['content-type'] || '').startsWith('application/json')) {
    sendJson(res, 415, { error: 'Send JSON.' });
    return;
  }
  readBody(req, text => {
    let body;
    try { body = JSON.parse(text); } catch { sendJson(res, 400, { error: 'Not valid JSON.' }); return; }
    if (!validStages(body?.stages) || !Number.isSafeInteger(body?.baseVersion)) {
      sendJson(res, 400, { error: 'Not a valid dashboard.' });
      return;
    }
    const current = readData();
    if (body.baseVersion !== current.version) {
      // Someone else saved first: send back their version instead of overwriting it.
      sendJson(res, 409, current);
      return;
    }
    const next = { version: current.version + 1, updatedAt: new Date().toISOString(), stages: body.stages };
    try { writeData(next); } catch (error) {
      console.error('Could not save the dashboard:', error.message);
      sendJson(res, 500, { error: 'The office PC could not save the dashboard.' });
      return;
    }
    sendJson(res, 200, { version: next.version, updatedAt: next.updatedAt });
  });
}

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  const auth = readAuth();

  if (url === '/login' && req.method === 'POST') { signIn(req, res); return; }
  if (url === '/logout') {
    res.writeHead(303, { ...HEADERS, Location: './', 'Set-Cookie': COOKIE + '=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' }).end();
    return;
  }

  const page = url === '/' || url === '/index.html' || url === '/login';
  if (!signedIn(req, auth)) {
    if (page && (req.method === 'GET' || req.method === 'HEAD')) {
      send(res, auth ? 200 : 503, 'text/html; charset=utf-8', signInPage(auth ? '' : NO_PASSWORD));
    } else if (url === '/api/stages') {
      sendJson(res, 401, { error: 'Sign in first.' });
    } else {
      send(res, 404, 'text/plain; charset=utf-8', 'Not found');
    }
    return;
  }

  if (url === '/api/stages') {
    if (req.method === 'GET') { sendJson(res, 200, readData()); return; }
    if (req.method === 'PUT') { saveStages(req, res); return; }
    res.writeHead(405, { ...HEADERS, Allow: 'GET, PUT' }).end();
    return;
  }
  if (url === '/login') { res.writeHead(303, { ...HEADERS, Location: './' }).end(); return; }
  if (page && (req.method === 'GET' || req.method === 'HEAD')) {
    fs.readFile(PAGE, (err, html) => {
      if (err) { send(res, 500, 'text/plain; charset=utf-8', 'The dashboard page is missing.'); return; }
      // Each visit keeps the sign-in going for another 30 days.
      send(res, 200, 'text/html; charset=utf-8', req.method === 'HEAD' ? undefined : html, { 'Set-Cookie': sessionCookie(req, auth) });
    });
    return;
  }
  send(res, 404, 'text/plain; charset=utf-8', 'Not found');
});

server.on('error', error => {
  if (error.code === 'EADDRINUSE') {
    console.log('Noor Dashboard is already running on port ' + PORT + '. You can close this window.');
  } else {
    console.error('Noor Dashboard could not start:', error.message);
  }
  setTimeout(() => process.exit(1), 5000);
});

server.listen(PORT, HOST, () => {
  console.log('Noor Dashboard is running. Keep this window open; closing it stops the dashboard.');
  console.log('  On this computer: http://localhost:' + PORT);
  if (!readAuth()) console.log('  No password yet: double-click Set-Password.bat first.');
});
