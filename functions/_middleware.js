// Password gate for the private case study at /work/private/.
// It runs on EVERY request (root middleware) and normalizes the path first, because the
// static file server also answers tricks like /work//private/ or /work/%70rivate/.
// The page and its images are not in this repository; they are uploaded with each
// Cloudflare Pages deploy (see tools/deploy.sh). The password lives only in the
// Pages project's secret PRIVATE_CASE_PASSWORD. Changing it signs everyone out.
// Unlocking lasts only while the page is open: the cookie is a browser-session cookie
// holding a signed expiry (IDLE seconds). The open page refreshes it every minute,
// clears it when the page is closed or left, and reloads itself if the browser
// shows it again from the back/forward cache, so returning asks for the password.

const COOKIE = 'dx_pass';
const IDLE = 5 * 60; // unlock expires 5 minutes after the page was last open
const BASE = '/work/private/';

async function sign(secret, msg) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function same(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function readCookie(req, name) {
  const all = req.headers.get('Cookie') || '';
  const m = all.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  return m ? m[1] : '';
}

// Added to every private HTML page. Only the top-level page acts (not the prototype iframe).
const KEEPALIVE = `<script>(function(){if(window.top!==window)return;var B='${BASE}';
var ping=function(){fetch(B+'ping',{method:'POST',credentials:'same-origin',cache:'no-store'}).then(function(r){if(r.status===401)location.reload()}).catch(function(){})};
var t=setInterval(ping,60000);
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')ping()});
addEventListener('pagehide',function(){clearInterval(t);try{fetch(B+'lock',{method:'POST',keepalive:true,credentials:'same-origin'})}catch(e){}});
addEventListener('pageshow',function(e){if(e.persisted)location.reload()});})();</script>`;
const PRIVATE = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Referrer-Policy': 'no-referrer',
};

function lockPage(error) {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<title>Private case study · Masudul Haque</title>
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500&family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap">
<script>(function(){var t='dark';try{t=localStorage.getItem('theme')||'dark'}catch(e){}document.documentElement.setAttribute('data-theme',t)})();</script>
<style>
:root{--bg:#f5f6f4;--surface:#fff;--fg:#141613;--muted:#62675f;--line:#dfe2dc;--accent:#f25a1d;--select:#2f6bff;--err:#d92d20}
:root[data-theme="dark"]{--bg:#0f110f;--surface:#171a17;--fg:#ecefe9;--muted:#9aa096;--line:#2a2e29;--accent:#ff7a45;--select:#5b8cff;--err:#ff6b5e;color-scheme:dark}
*{box-sizing:border-box}html,body{margin:0;min-height:100%}
body{background:var(--bg);color:var(--fg);font:16px/1.6 Geist,"Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased;display:grid;place-items:center;min-height:100svh;padding:24px}
.card{width:100%;max-width:440px;background:var(--surface);border:1px solid var(--line);border-radius:20px;padding:36px 32px 30px;position:relative}
.card::before{content:"";position:absolute;inset:-1px;border-radius:inherit;padding:1px;background:linear-gradient(140deg,var(--accent),transparent 40%);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none}
.lk{width:52px;height:52px;border-radius:14px;display:grid;place-items:center;background:color-mix(in srgb,var(--accent) 14%,transparent);color:var(--accent);margin-bottom:22px}
.label{font-family:"Geist Mono",ui-monospace,monospace;font-size:.72rem;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
h1{font-family:"Bricolage Grotesque","Helvetica Neue",Arial,sans-serif;font-weight:500;letter-spacing:-.02em;font-size:1.75rem;line-height:1.15;margin:.4rem 0 .6rem}
p{margin:0;color:var(--muted)}
form{margin-top:24px;display:grid;gap:10px}
label{font-size:.85rem;font-weight:500}
.f{display:flex;gap:8px}
input{flex:1;min-width:0;font:inherit;color:inherit;background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:12px 14px;min-height:48px}
input:focus{outline:none;border-color:var(--select);box-shadow:0 0 0 3px color-mix(in srgb,var(--select) 25%,transparent)}
input[aria-invalid="true"]{border-color:var(--err)}
button{font:inherit;font-weight:600;border:0;border-radius:12px;padding:0 18px;min-height:48px;background:var(--fg);color:var(--bg);cursor:pointer}
button:hover{background:var(--accent);color:#fff}
.err{color:var(--err);font-size:.88rem}
.foot{margin-top:26px;padding-top:18px;border-top:1px solid var(--line);display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:.9rem}
.foot a{color:var(--fg)}
:focus-visible{outline:2px solid var(--select);outline-offset:3px}
</style>
</head>
<body>
<main class="card">
  <div class="lk" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></div>
  <span class="label">Private case study</span>
  <h1>This project is private</h1>
  <p>It's Private. Enter the password Masudul sent you to read it.</p>
  <form method="post" action="${BASE}unlock">
    <label for="pw">Password</label>
    <div class="f"><input id="pw" name="password" type="password" autocomplete="current-password" required autofocus${error ? ' aria-invalid="true" aria-describedby="e"' : ''}><button type="submit">Unlock</button></div>
    ${error ? '<p class="err" id="e" role="alert">That password didn\'t work. Check it and try again.</p>' : ''}
  </form>
  <div class="foot"><a href="/">← Back to portfolio</a><a href="mailto:masudul.ux@gmail.com?subject=Access%20to%20your%20private%20case%20study&amp;body=Hi%20Masudul%2C%0A%0AI%20saw%20your%20portfolio%20and%20would%20like%20to%20read%20your%20private%20case%20study.%20Could%20you%20share%20the%20password%3F%0A%0AName%3A%0ACompany%20and%20role%3A%0A%0AThanks%21">Ask for access</a></div>
</main>
</body>
</html>`;
  return new Response(html, { status: 401, headers: { 'Content-Type': 'text/html; charset=utf-8', ...PRIVATE } });
}

function normalize(pathname) {
  let p = pathname;
  for (let i = 0; i < 4; i++) { let d; try { d = decodeURIComponent(p); } catch (e) { d = unescape(p); } if (d === p) break; p = d; }
  p = p.replace(/\\/g, '/').replace(/[\u0000-\u001f]/g, '').toLowerCase();
  const out = [];
  for (const seg of p.split('/')) { if (seg === '' || seg === '.') continue; if (seg === '..') out.pop(); else out.push(seg); }
  return '/' + out.join('/') + (p.endsWith('/') && out.length ? '/' : '');
}

export async function onRequest({ request, env, next }) {
  const path = normalize(new URL(request.url).pathname);
  if (!(path === '/work/private' || path.startsWith('/work/private/') || path.startsWith('/work/private.'))) return next();
  const secret = env.PRIVATE_CASE_PASSWORD;
  if (!secret) return new Response('This page is not available right now.', { status: 503, headers: PRIVATE });
  const url = new URL(request.url);
  const now = Math.floor(Date.now() / 1000);
  const issue = async () => { const exp = now + IDLE; return `${exp}.${await sign(secret, 'private-case-v2.' + exp)}`; };
  const setCookie = (v) => `${COOKIE}=${v}; Path=${BASE}; HttpOnly; Secure; SameSite=Strict`;
  const clearCookie = `${COOKIE}=; Path=${BASE}; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
  const valid = async (v) => {
    const m = /^(\d{10})\.([0-9a-f]{64})$/.exec(v || '');
    if (!m || Number(m[1]) < now || Number(m[1]) > now + IDLE + 60) return false;
    return same(m[2], await sign(secret, 'private-case-v2.' + m[1]));
  };

  if (path === BASE + 'unlock') {
    if (request.method !== 'POST') return Response.redirect(url.origin + BASE, 303);
    let given = '';
    try { given = String((await request.formData()).get('password') || ''); } catch (e) {}
    if (same(await sign(secret, given.trim()), await sign(secret, secret))) {
      return new Response(null, {
        status: 303,
        headers: { Location: BASE, 'Set-Cookie': setCookie(await issue()), ...PRIVATE },
      });
    }
    await new Promise((r) => setTimeout(r, 700)); // slow down guessing
    return lockPage(true);
  }

  if (path === BASE + 'lock') {
    if (request.method === 'POST') return new Response(null, { status: 204, headers: { 'Set-Cookie': clearCookie, ...PRIVATE } });
    return new Response(null, { status: 303, headers: { Location: '/', 'Set-Cookie': clearCookie, ...PRIVATE } });
  }

  if (!(await valid(readCookie(request, COOKIE)))) {
    const wantsPage = (request.headers.get('Accept') || '').includes('text/html');
    return wantsPage ? lockPage(false) : new Response('Unauthorized', { status: 401, headers: PRIVATE });
  }
  if (path === BASE + 'ping') {
    return new Response(null, { status: 204, headers: { 'Set-Cookie': setCookie(await issue()), ...PRIVATE } });
  }

  const res = await next();
  let out = new Response(res.body, res);
  for (const [k, v] of Object.entries(PRIVATE)) out.headers.set(k, v);
  if ((out.headers.get('Content-Type') || '').includes('text/html')) {
    out = new HTMLRewriter().on('body', { element(el) { el.append(KEEPALIVE, { html: true }); } }).transform(out);
  }
  return out;
}
