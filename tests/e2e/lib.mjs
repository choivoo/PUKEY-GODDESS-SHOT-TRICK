import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url); export const { chromium, devices, webkit } = (() => { try { return require('playwright'); } catch { return require(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim() + '/playwright'); } })();
export const BASE = process.env.BASE_URL ?? 'http://localhost:4173', SHOTS = process.env.SHOTS ?? '/tmp/kdub-shots'; mkdirSync(SHOTS, { recursive: true });
export const launch = () => chromium.launch({ env: { ...process.env, LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' }, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=user-gesture-required'], ...(process.env.HTTPS_PROXY && BASE.startsWith('https') ? { proxy: { server: process.env.HTTPS_PROXY } } : {}) });
const t0 = Date.now(); export const step = (m) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ✓ ${m}`);
export const errors = [];
export async function person(b, name, device, extra = {}) { const c = await b.newContext({ ...device, locale: 'ko-KR', permissions: ['microphone', 'clipboard-read', 'clipboard-write'], acceptDownloads: true, ...extra }), p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', (e) => errors.push(`${name} pageerror: ${e.message}`)); p.on('response', (r) => { if (r.status() >= 400) errors.push(`${name} ${r.status()} ${r.request().method()} ${r.url().slice(0, 200)}`); }); p.on('console', (m) => { if (m.type() === 'error') errors.push(`${name} console: ${m.text()}`); }); p.name = name; return p; }
export async function nickname(p) { await p.getByLabel('닉네임').fill(p.name); for (const c of await p.locator('dialog, [role=dialog]').getByRole('checkbox').all()) await c.check(); await p.locator('[role=dialog]').getByRole('button', { name: /시작|만들|계속/ }).click(); }
export const shot = (p, n) => p.screenshot({ path: `${SHOTS}/${n}.png` });
export async function recordAll(p, onFirst) { let first = true; await p.locator('.segs button').first().waitFor(); const n = await p.locator('.segs button').count();
  for (let i = 0; i < n; i++) { await p.locator('.segs button').nth(i).click(); await p.locator('.rec-btn').click(); if (first) { const ok = p.getByRole('button', { name: '동의하고 마이크 켜기' }); if (await ok.isVisible({ timeout: 1500 }).catch(() => false) || await ok.waitFor({ timeout: 2500 }).then(() => true, () => false)) await ok.click(); await p.locator('.rec-btn.on').waitFor(); await onFirst?.(); first = false; } await p.locator('.segs button').nth(i).and(p.locator('.ok, .up')).waitFor({ timeout: 40000 }); }
  await p.getByRole('button', { name: '녹음 완료' }).click({ timeout: 30000 }); }
