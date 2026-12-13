// A4 exam sheets (<meta name="nm-stage" content="A4">): fit, controls, one-click PDF, edits, zoom, print size.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const dir = mkdtempSync(join(tmpdir(), 'nm-sheet-'));
const exam = join(dir, 'exam.html');
copyFileSync(join(root, 'assets', 'example-exam.html'), exam);
execFileSync('python3', [join(root, 'scripts', 'build.py'), exam], { stdio: 'pipe' });

const open = async (t, viewport) => {
  const browser = await chromium.launch();
  t.after(() => browser.close()); // also when an assertion fails
  const page = await browser.newPage({ viewport, acceptDownloads: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => { window.printed = 0; window.print = () => { window.printed += 1; }; });
  await page.goto(pathToFileURL(exam).href);
  await page.waitForFunction(() => document.body.classList.contains('nm-ready'));
  return { page, errors };
};

test('the page fits above a control bar that is always visible', async (t) => {
  const { page, errors } = await open(t, { width: 1440, height: 900 });
  const g = await page.evaluate(() => {
    const s = document.querySelector('.deck-stage').getBoundingClientRect(), b = document.querySelector('.deck-controls').getBoundingClientRect();
    return { bottom: s.bottom, ratio: s.height / s.width, bar: b.top, opacity: getComputedStyle(document.querySelector('.deck-controls')).opacity };
  });
  assert.ok(g.bottom <= g.bar, `page bottom ${g.bottom} is under the bar at ${g.bar}`);
  assert.ok(Math.abs(g.ratio - 297 / 210) < 0.005);
  assert.equal(g.opacity, '1');
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(() => NM.deck.index === 1);
  assert.equal(await page.textContent('#slideCounter'), '02 / 02');
  assert.deepEqual(errors, []);
});

test('save PDF downloads the embedded file, and prints the live page after an edit', async (t) => {
  const { page } = await open(t, { width: 1440, height: 900 });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#nmPdfBtn')]);
  assert.match(dl.suggestedFilename(), /\.pdf$/);
  assert.equal(readFileSync(await dl.path()).subarray(0, 5).toString(), '%PDF-');
  await page.keyboard.press('e');
  await page.evaluate(() => { document.querySelector('.slide.active .q-text').textContent = 'سؤال معدّل'; });
  await page.click('#nmPdfBtn');
  assert.equal(await page.evaluate(() => window.printed), 1);
});

test('turning pages or leaving edit mode untouched keeps the one-click PDF', async (t) => {
  const { page } = await open(t, { width: 1024, height: 768 });
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(1200);
  await page.keyboard.press('e');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#nmPdfBtn')]);
  assert.ok(dl);
});

test('enlarge makes the page bigger and scrollable, and fits back', async (t) => {
  const { page } = await open(t, { width: 1440, height: 900 });
  const w = () => page.evaluate(() => document.querySelector('.deck-stage').getBoundingClientRect().width);
  const small = await w();
  await page.click('#sheetZoomBtn');
  assert.ok(await w() > small * 1.5);
  assert.ok(await page.evaluate(() => { const v = document.querySelector('.deck-viewport'); return v.scrollHeight > v.clientHeight; }));
  await page.keyboard.press('z');
  assert.ok(Math.abs(await w() - small) < 1);
});

test('the bar fits a phone', async (t) => {
  const { page } = await open(t, { width: 375, height: 812 });
  const r = await page.evaluate(() => { const b = document.querySelector('.deck-controls').getBoundingClientRect(); return [b.left, b.right]; });
  assert.ok(r[0] >= 0 && r[1] <= 375, r.join(' '));
});

test('prints one A4 page per sheet', async (t) => {
  const { page } = await open(t, { width: 1440, height: 900 });
  const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString('latin1');
  assert.equal((pdf.match(/\/Type\s*\/Page[^s]/g) || []).length, 2);
  const box = /\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf);
  assert.ok(Math.abs(box[1] - 595) < 1.5 && Math.abs(box[2] - 842) < 1.5, box[0]);
});
