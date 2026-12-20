// A deck in two languages (data-l): one language on the page, the switch in the control bar, the same slide after it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const engine = pathToFileURL(join(resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'), 'resources/engine/nm-runtime/nm-deck')).href;
const slide = (n, en) => `<section class="slide" data-title="شريحة ${n}"${en ? ` data-title-en="Slide ${n}"` : ''}><div class="camera-rig"><h2 data-l="ar">عنوان ${n}</h2>${en ? `<h2 data-l="en">Title ${n}</h2>` : ''}</div></section>`;
const deck = (en) => `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="nm-runtime" content="2">
<meta name="nm-title" lang="en" content="English title"><title>عنوان</title><link rel="stylesheet" href="${engine}.css"></head>
<body dir="rtl"><div class="deck-viewport"><main class="deck-stage" id="deckStage">${slide(1, en)}${slide(2, en)}</main></div><script src="${engine}.js"></script></body></html>`;

const open = async (t, en, query = '') => {
  const dir = mkdtempSync(join(tmpdir(), 'nm-lang-')), file = join(dir, 'deck.html');
  writeFileSync(file, deck(en));
  const browser = await chromium.launch();
  t.after(async () => { await browser.close(); rmSync(dir, { recursive: true, force: true }); });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(pathToFileURL(file).href + query);
  await page.waitForFunction(() => document.body.classList.contains('nm-ready'));
  return page;
};
const state = (page) => page.evaluate(() => ({
  lang: document.documentElement.lang, dir: document.body.dir, slide: NM.deck.index + 1, title: document.title,
  name: NM.deck.slides[1].dataset.title, text: document.querySelector('#deckStage').textContent, button: document.getElementById('nmLangBtn')?.getAttribute('aria-label') ?? null,
}));
const reloaded = (page, lang) => page.waitForFunction((l) => document.documentElement.lang === l && document.body.classList.contains('nm-ready'), lang);

test('the button opens the same slide in the other language and back', async (t) => {
  const page = await open(t, true, '?nm-speed=0#/2');
  assert.deepEqual(await state(page), { lang: 'ar', dir: 'rtl', slide: 2, title: 'عنوان', name: 'شريحة 2', text: 'عنوان 1عنوان 2', button: 'English' });
  await page.mouse.move(600, 400);
  await page.click('#nmLangBtn');
  await reloaded(page, 'en');
  assert.deepEqual(await state(page), { lang: 'en', dir: 'ltr', slide: 2, title: 'English title', name: 'Slide 2', text: 'Title 1Title 2', button: 'العربية' });
  await page.keyboard.press('l');
  await reloaded(page, 'ar');
  assert.equal((await state(page)).slide, 2);
});

test('the button sits between edit and full screen, and the bar fits a phone', async (t) => {
  const page = await open(t, true);
  assert.deepEqual(await page.evaluate(() => ['previousElementSibling', 'nextElementSibling'].map((k) => document.getElementById('nmLangBtn')[k].id)), ['nmEditBtn', 'nmFullBtn']);
  for (const width of [1280, 820, 390, 360]) {
    await page.setViewportSize({ width, height: 720 });
    const box = await page.locator('#deckControls').boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width, `bar at ${width}: ${box.x} + ${box.width}`);
    assert.ok(await page.locator('#nmLangBtn').isVisible());
  }
});

test('a deck in one language has no button', async (t) => {
  assert.equal((await state(await open(t, false))).button, null);
});
