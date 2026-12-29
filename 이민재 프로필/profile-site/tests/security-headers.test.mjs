import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import core from '../api/_core.js';
import page from '../api/admin-page.mjs';

const routes = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')).routes;
const headerRoute = routes.find(rule => rule.headers?.['Content-Security-Policy']);

test('public CSP targets only the intended HTML routes and retains legacy admin denial', () => {
  const re = new RegExp(headerRoute.src, 'i');
  for (const pathname of ['/', '/index.html', '/draft-v2.html']) assert.equal(re.test(pathname), true);
  for (const pathname of ['/admin', '/api/admin', '/api/admin-page', '/admin.html', '/uploads/file.png']) assert.equal(re.test(pathname), false);
  assert.match(headerRoute.headers['Content-Security-Policy'], /script-src 'self';/);
  assert.match(headerRoute.headers['Content-Security-Policy'], /object-src 'none'/);
  assert.equal(headerRoute.continue, true);
  assert.ok(routes.some(rule => rule.src === '/admin\\.html' && rule.status === 403));
});

test('admin login retains nonce CSP and authenticated page has strict self-only scripts', async () => {
  process.env.ADMIN_PASSWORD = 'synthetic-test-password';
  process.env.ADMIN_SESSION_SECRET = 'synthetic-test-session-secret';
  process.env.GITHUB_ADMIN_TOKEN = 'synthetic-test-token';
  const anon = await page.fetch(new Request('https://example.test/admin'));
  assert.equal(anon.status, 401);
  const loginCsp = anon.headers.get('content-security-policy');
  assert.match(loginCsp, /script-src 'nonce-[^']+'/);
  const nonce = loginCsp.match(/nonce-([^']+)/)[1];
  assert.match(await anon.text(), new RegExp('nonce="' + nonce.replace(/[.*+?^\${}()|[\]\\]/g, '\\$&') + '"'));
  const token = core.makeSession(process.env.ADMIN_SESSION_SECRET);
  const auth = await page.fetch(new Request('https://example.test/admin',{headers:{cookie:core.SESSION_COOKIE+'='+encodeURIComponent(token)}}));
  assert.equal(auth.status, 200);
  const authenticatedCsp = auth.headers.get('content-security-policy');
  assert.match(authenticatedCsp, /script-src 'self';/);
  assert.match(authenticatedCsp, /frame-ancestors 'none'/);
  assert.equal(auth.headers.get('cache-control'), 'no-store');
  assert.match(await auth.text(), /id="publishProfile"/);
});
