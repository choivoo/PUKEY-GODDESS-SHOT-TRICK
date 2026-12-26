// 8개의 독립 브라우저 세션이 한 방에서 한 캐릭터씩 맡아 끝까지 진행한다.
import assert from 'node:assert/strict';
import { BASE, devices, errors, launch, nickname, person, recordAll, shot, step } from './lib.mjs';
const bs = await Promise.all([launch(), launch()]), P = await Promise.all(Array.from({ length: 8 }, (_, i) => person(bs[i % 2], `친구${i + 1}`, i % 2 ? devices['Pixel 7'] : { viewport: { width: 1280, height: 800 } }))), A = P[0];
try {
  await A.goto(BASE); await A.getByRole('button', { name: '방 만들기' }).click(); await nickname(A); const code = await A.locator('.code').innerText();
  await Promise.all(P.slice(1).map(async (p) => { await p.goto(`${BASE}/join/${code}`); await p.getByRole('button', { name: '입장' }).click(); await nickname(p); await p.locator('.code').waitFor(); })); await A.getByText('참가자 8/8').waitFor(); step('8명 입장');
  await A.getByRole('button', { name: '장면 고르기' }).click(); await A.getByPlaceholder(/검색|찾/).first().fill('우주 반상회'); await A.waitForTimeout(900); await A.locator('[role=dialog] .card').first().click(); await P[7].locator('.char').first().waitFor(); await Promise.all(P.map((p, i) => p.locator('.char').nth(i).click())); for (const [i, p] of P.entries()) await p.locator('.char').nth(i).and(p.locator('.mine')).waitFor(); step('8명이 동시에 캐릭터 선택');
  await Promise.all(P.slice(1).map((p) => p.getByRole('button', { name: '준비 완료' }).click())); await A.getByRole('button', { name: '더빙 시작' }).click(); await shot(A, '40-eight'); await Promise.all(P.map((p) => recordAll(p))); step('8명 녹음 완료'); await Promise.all(P.map((p) => p.getByTestId('result').waitFor({ timeout: 120000 }))); assert.ok(await P[5].getByTestId('result').isVisible()); step('8명 모두 결과 화면'); await shot(A, '41-eight-result');
} catch (e) { for (const [i, p] of P.entries()) await shot(p, 'fail-8-' + i); console.error(e); process.exitCode = 1; } finally { console.log('브라우저 오류', errors.length, errors.slice(0, 6)); await Promise.all(bs.map((b) => b.close())); }
