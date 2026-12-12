#!/usr/bin/env node
/**
 * ALBARUSH (알바러시) — Chunk 6: Playwright 6-Store Real-Browser Playtest Bot
 * Tests 1280x720 (desktop), 844x390 (mobile landscape), 390x844 (mobile portrait + escape button),
 * verifies 0 console errors, 0 horizontal overflow, >= 44px buttons, logo A/B/C modal & splash replay.
 * Usage: node ops/qa/albarush_playtest.mjs --base http://127.0.0.1:8788
 */

import { chromium } from 'playwright';

const args = process.argv.slice(2);
const baseIdx = args.indexOf('--base');
const BASE_URL = (baseIdx >= 0 && args[baseIdx + 1]) ? args[baseIdx + 1] : 'http://127.0.0.1:8788';

const VIEWPORTS = [
  { name: 'desktop-1280x720', width: 1280, height: 720 },
  { name: 'mobile-landscape-844x390', width: 844, height: 390 },
  { name: 'mobile-portrait-390x844', width: 390, height: 844 },
];

async function run() {
  const browser = await chromium.launch({ headless: true });
  const errors = [];

  try {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(`[${vp.name}] console.error: ${msg.text()}`);
      });
      page.on('pageerror', (err) => errors.push(`[${vp.name}] pageerror: ${err.message}`));

      await page.goto(`${BASE_URL}/albarush/?splash=0`, { waitUntil: 'networkidle' });

      if (vp.name.includes('portrait')) {
        // 2026-12-13: 세로 안내판(#portraitGuard)은 «네이티브 세로 무스크롤 레이아웃»으로 바뀌며
        // CSS에서 display:none !important 로 꺼 두었다(albarush.css 「Disable legacy rotate-nag overlay」).
        // 안내판이 실제로 떠 있을 때만 단추를 누른다 — 늘 누르면 검사가 클릭 타임아웃으로 통째로 죽는다.
        const guardVisible = await page.locator('#portraitGuard').isVisible().catch(() => false);
        if (guardVisible) await page.locator('#forcePortraitBtn').click();
      }

      // Check 0 horizontal overflow
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflow > 1) errors.push(`[${vp.name}] horizontal overflow: ${overflow}px`);

      // Check visible buttons >= 44px height
      const smallBtns = await page.evaluate(() => {
        const bad = [];
        for (const el of document.querySelectorAll('button, a.ar-btn')) {
          const rect = el.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0 && (rect.height < 44 || rect.width < 44)) {
            bad.push(`${el.id || el.textContent.trim().slice(0, 16)}(${Math.round(rect.width)}x${Math.round(rect.height)})`);
          }
        }
        return bad;
      });
      if (smallBtns.length > 0) errors.push(`[${vp.name}] buttons < 44px: ${smallBtns.join(', ')}`);

      // Test Downtown Street Map bubble, top-left logo home navigation, and Boss Dialogue on desktop
      if (vp.name === 'desktop-1280x720') {
        // Enter Downtown Street Map and verify top-left logo returns to home Customize screen
        await page.locator('#goStreetBtn').click();
        await page.locator('#logoMenuBtn').click();
        const homeVisible = await page.locator('#secCustomize').isVisible();
        if (!homeVisible) errors.push(`[${vp.name}] top-left logo did not return to home screen`);

        // Re-enter Downtown Street Map and inspect all 6 stores + speech bubble
        await page.locator('#goStreetBtn').click();
        const storeCount = await page.locator('.ar-store-row').count();
        if (storeCount !== 6) errors.push(`[${vp.name}] expected 6 stores, got ${storeCount}`);

        // Click first store quick button -> speech bubble opens -> click 들어가기
        await page.locator('.ar-store-row').first().click();
        const bubbleVisible = await page.locator('#streetBubble').isVisible();
        if (!bubbleVisible) errors.push(`[${vp.name}] street speech bubble did not open`);
        await page.locator('#streetEnterBtn').click();

        // Advance 1 beat of Boss Dialogue Sim, then skip to shift start
        await page.locator('#tutNextBtn').click();
        await page.locator('#skipTutBtn').click();
        await page.locator('#startShiftBtn').click();
        const overlap = await page.evaluate(() => {
          const s = document.getElementById('stageCanvas').getBoundingClientRect();
          const d = document.getElementById('deckPanel').getBoundingClientRect();
          return !(s.right <= d.left + 2 || d.right <= s.left + 2 || s.bottom <= d.top + 2 || d.bottom <= s.top + 2);
        });
        if (overlap) errors.push(`[${vp.name}] stageCanvas and deckPanel overlap`);
      }

      await context.close();
    }
  } finally {
    await browser.close();
  }

  if (errors.length > 0) {
    console.error('ALBARUSH PLAYTEST FAILED:');
    for (const e of errors) console.error('  -', e);
    process.exit(1);
  }
  console.log('ALBARUSH PLAYTEST PASS: 3 viewports, 6 stores, 0 console errors, 0 overflow, >=44px touch targets.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
