// The PowerPoint button: real objects instead of pictures, right to left, equations intact, edits included.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const dir = mkdtempSync(join(tmpdir(), 'nm-pptx-'));
const READ = 'import sys,zipfile,json,xml.dom.minidom as d\nz=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None\nr={n:z.read(n).decode() for n in z.namelist() if n.endswith((".xml",".rels"))}\n[d.parseString(v.encode()) for v in r.values()]\nr["names"]=z.namelist();print(json.dumps(r))';
const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const build = (name, html) => {
  const file = join(dir, name);
  writeFileSync(file, html);
  execFileSync('python3', [join(root, 'scripts', 'build.py'), file], { stdio: 'pipe' });
  return file;
};
const open = async (t, file) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  await page.goto(pathToFileURL(file).href + '?nm-speed=0');
  await page.waitForFunction(() => document.body.classList.contains('nm-ready'));
  return page;
};
const save = async (page) => {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => document.getElementById('nmPptxBtn').click())]);
  assert.match(dl.suggestedFilename(), /\.pptx$/);
  return JSON.parse(execFileSync('python3', ['-c', READ, await dl.path()], { maxBuffer: 1 << 28 }).toString());
};
const count = (s, re) => (s.match(re) || []).length;

const exam = build('exam.html', readFileSync(join(root, 'assets', 'example-exam.html'), 'utf8'));
const deck = build('deck.html', readFileSync(join(root, 'assets', 'deck-template.html'), 'utf8').replace(/<section[\s\S]*<\/section>/, `
<section class="slide"><h1 data-morph="t">عنوان أول</h1><img src="p.png" style="position:absolute;left:100px;top:300px;width:400px;height:200px;object-fit:cover" alt="صورة"></section>
<section class="slide"><h1 data-morph="t">عنوان ثان</h1>
<table style="width:900px;border-collapse:collapse"><tr><th>يمين</th><th>وسط</th><th>يسار</th></tr><tr><td colspan="2">مدموج</td><td>آخر</td></tr></table>
<p data-step="1" style="background:#2f6f8f;color:#fff;border-radius:20px;padding:20px">خطوة</p></section>`).replace('</head>', () => { writeFileSync(join(dir, 'p.png'), Buffer.from(PIXEL, 'base64')); return '</head>'; }));

test('an exam becomes editable A4 pages with real equations', async (t) => {
  const z = await save(await open(t, exam));
  const s1 = z['ppt/slides/slide1.xml'], s2 = z['ppt/slides/slide2.xml'];
  assert.match(z['ppt/presentation.xml'], /sldSz cx="7560000" cy="10692000"/);
  assert.equal(count(s1 + s2, /<p:pic>/g), 0, 'nothing is a picture');
  assert.equal(count(s2, /<m:rad>/g), 2, 'roots survive, also when an option is only an equation');
  assert.equal(count(s2, /<m:f>/g), 5);
  assert.equal(count(s1 + s2, /<mc:Choice/g), count(s1 + s2, /<mc:Fallback>/g));
  assert.match(s1, /algn="r" rtl="1"/);
  assert.match(s1, /<m:bar>/, 'a bar over letters stays inside its sentence');
  assert.ok(z.names.some((n) => /fonts\/font1\.fntdata$/.test(n)));
});

test('left-to-right parts keep their order, and a margin keeps a full stop off a number', async (t) => {
  const line = (x) => `<div class="q"><div class="q-head"><span class="num">1</span><div class="q-text">${x}</div></div></div>`;
  const html = readFileSync(join(root, 'assets', 'template.html'), 'utf8').replace('<div class="pageno">', line('إذا كان <span class="ltr"><span class="seg">GJ</span> <math><mo>≅</mo></math> <span class="seg">HJ</span></span> فما')
    + line('طول <math><mn>9</mn></math><span style="margin-inline-start:4mm">.</span>') + line('المدى <span class="ltr">5 - 3</span> فقط') + '<div class="pageno">');
  const s = (await save(await open(t, build('ltr.html', html))))['ppt/slides/slide1.xml'];
  const eq = s.match(/<m:oMath[^>]*>.*?<\/m:oMath>/g).map((e) => [...e.matchAll(/<m:t[^>]*>([^<]*)/g)].map((m) => m[1]).join('').replace(/\s/g, ''));
  assert.equal(eq[0], 'GJ≅HJ');
  assert.match(s, /<\/a14:m><a:r>(?:(?!<a:t>).)*<a:t>\u00a0+<\/a:t>/);
  assert.match(s, /\u202a[\s\S]*?5 - 3[\s\S]*?\u202c/);
});

test('text edited in the page is in the file', async (t) => {
  const page = await open(t, exam);
  await page.keyboard.press('e');
  await page.evaluate(() => { document.querySelector('.slide.active .q-text').textContent = 'سؤال معدّل الآن'; });
  const z = await save(page);
  assert.match(z['ppt/slides/slide1.xml'], /<a:t>سؤال معدّل الآن<\/a:t>/);
  assert.equal(await page.evaluate(() => document.querySelectorAll('.nm-pptx-host').length), 0, 'nothing is left behind');
});

test('a deck keeps its title, picture, table, steps and Morph', async (t) => {
  const z = await save(await open(t, deck));
  const s1 = z['ppt/slides/slide1.xml'], s2 = z['ppt/slides/slide2.xml'];
  assert.match(z['ppt/presentation.xml'], /sldSz cx="12192000" cy="6858000"/);
  assert.match(s1, /name="!!t"[\s\S]*?<p:ph type="title"\/>/);
  assert.match(s1, /<p:pic>/);
  assert.match(s1, /srcRect l="0" t="25000" r="0" b="25000"/);
  assert.match(s2, /p159:morph option="byObject"/);
  const cells = [...s2.matchAll(/<a:tc([^>]*)>.*?<\/a:tc>/g)].map((m) => [m[1].trim(), (m[0].match(/<a:t>([^<]*)/) || [])[1] || '']);
  assert.deepEqual(cells, [['', 'يسار'], ['', 'وسط'], ['', 'يمين'], ['', 'آخر'], ['gridSpan="2"', 'مدموج'], ['hMerge="1"', '']]);
  const step = /<p:cNvPr id="(\d+)" name="Shape \d+"\/>(?:(?!<\/p:sp>)[\s\S])*خطوة/.exec(s2);
  assert.ok(step, 'a filled paragraph is one shape with its text inside');
  assert.match(s2, new RegExp(`<p:spTgt spid="${step[1]}"/>`));
});

const deckHtml = (body, style = '', size = '1920x1080') => readFileSync(join(root, 'assets', 'deck-template.html'), 'utf8').replace(/<section[\s\S]*<\/section>/, body).replace('</head>', `<style>${style}</style></head>`).replace('content="1920x1080"', `content="${size}"`);

test('a deck with a linked engine is packed as one file, and its spotlight and pins become slides', async (t) => {
  const nm = join(root, 'resources', 'engine', 'nm-runtime'), src = join(dir, 'linked.html'), out = join(dir, 'packed.html');
  mkdirSync(join(dir, 'assets', 'nm'), { recursive: true });
  const css = ['nm-deck.css', 'nm-focus.css', 'nm-diagram.css'], js = ['nm-deck.js', 'nm-focus.js', 'nm-diagram.js'];
  css.concat(js).forEach((f) => copyFileSync(join(nm, f), join(dir, 'assets', 'nm', f)));
  writeFileSync(src, `<!DOCTYPE html><html lang="en" dir="ltr"><head><meta charset="utf-8"><meta name="nm-runtime" content="2"><title>Linked</title>${css.map((f) => `<link rel="stylesheet" href="assets/nm/${f}">`).join('')}</head><body><div class="deck-viewport"><main class="deck-stage" id="deckStage">
<section class="slide"><h2>One</h2><p data-step="1">first</p><div data-step="2" data-act="focus" style="position:absolute;left:400px;top:400px;width:300px;height:200px;background:#cde">Target</div></section>
<section class="slide"><h2>Two</h2><figure class="nm-diagram" data-type="flow" data-id="f" style="width:1200px;height:300px"><script type="text/nm-diagram">a[Alpha] -> b[Beta]</script></figure><span style="position:absolute;left:100px;top:800px;width:400px;height:60px;border-radius:999px;background:#ddd">Pill</span></section>
</main></div>${js.map((f) => `<script src="assets/nm/${f}"></script>`).join('')}</body></html>`);
  const before = readFileSync(src, 'utf8');
  execFileSync('python3', [join(root, 'scripts', 'build.py'), src, '--pack', out], { stdio: 'pipe' });
  assert.equal(readFileSync(src, 'utf8'), before, 'the original is not changed');
  const page = await open(t, out);
  await page.keyboard.press('ArrowRight');
  const at = await page.evaluate(() => location.hash);
  const z = await save(page), slide = (n) => z[`ppt/slides/slide${n}.xml`];
  assert.ok(slide(3) && !slide(4), 'two slides and one spotlight');
  assert.match(slide(2), /name="!!spotlight"/);
  assert.match(slide(2), /p159:morph/);
  assert.equal(count(slide(2), /<p:cond evt="onNext"/g), 0, 'a spotlight slide has no click steps of its own');
  assert.match(slide(3), /Alpha/);
  assert.match(slide(3), /Beta/);
  assert.match(slide(3), /roundRect"><a:avLst><a:gd name="adj" fmla="val 50000"/);
  assert.equal(count(slide(3), /prst="ellipse"/g), 0, 'a pill is not an oval');
  assert.deepEqual(await page.evaluate(() => [location.hash, !!document.querySelector('.nm-export-cover'), NM.speed]), [at, false, 0], 'the deck is back where it was');
  const [pdf] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => document.getElementById('nmPdfBtn').click())]);
  assert.match(pdf.suggestedFilename(), /\.pdf$/, 'playing the deck does not make its PDF out of date');
  const same = await page.evaluate(() => NM.stageHash());
  await page.keyboard.press('e');
  await page.evaluate(() => { document.querySelector('.slide.active h2').textContent = 'Changed'; });
  await page.evaluate(() => document.getElementById('nmEditBtn').click());
  assert.notEqual(await page.evaluate(() => NM.stageHash()), same, 'an edit does');
});

test('every page size reaches the file: A4 landscape, story, square', async (t) => {
  const sheet = build('wide.html', readFileSync(join(root, 'assets', 'template.html'), 'utf8').replace('content="A4"', 'content="A4 landscape"'));
  const page = await open(t, sheet);
  assert.match((await save(page))['ppt/presentation.xml'], /sldSz cx="10692000" cy="7560000"/);
  assert.match(await page.evaluate(() => document.getElementById('nmPageSize').textContent), /A4 landscape/);
  for (const [size, cy] of [['1080x1920', 21674667], ['1080x1080', 12192000]]) {
    const z = await save(await open(t, build(size + '.html', deckHtml('<section class="slide"><h2>Title</h2></section>', '', size))));
    assert.match(z['ppt/presentation.xml'], new RegExp(`sldSz cx="12192000" cy="${cy}"`));
  }
});

test('the author links are in the bar, fit every width, and can be turned off', async (t) => {
  const page = await open(t, deck);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.nm-author')].map((a) => [a.href, a.target, a.nextElementSibling.id])),
    [['https://www.linkedin.com/in/aboalrejal/', '_blank', ''], ['https://aboalrejal.com/', '_blank', 'nmHelpBtn']]);
  for (const f of [deck, exam]) {
    const p = await open(t, f);
    for (const width of [1440, 1024, 768, 375]) {
      await p.setViewportSize({ width, height: 800 });
      const r = await p.evaluate(() => { const b = document.querySelector('.deck-controls').getBoundingClientRect(); return [b.left, b.right]; });
      const spare = width === 375 ? 8 : 0; // fonts differ between systems: keep room on a phone
      assert.ok(r[0] >= spare && r[1] <= width - spare, `${width}: ${r}`);
    }
  }
  const off = await open(t, build('off.html', deckHtml('<section class="slide"><h1>س</h1></section>').replace('</head>', '<meta name="nm-credits" content="off"></head>')));
  assert.equal(await off.locator('.nm-author').count(), 0);
});

test('a deck that does not link nm-pptx.js still has the button and loads it on click', async (t) => {
  const nm = join(root, 'resources', 'engine', 'nm-runtime'), file = join(dir, 'plain.html');
  mkdirSync(join(dir, 'assets', 'nm'), { recursive: true });
  for (const f of ['nm-deck.css', 'nm-deck.js', 'nm-pptx.js']) copyFileSync(join(nm, f), join(dir, 'assets', 'nm', f));
  writeFileSync(file, '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><link rel="stylesheet" href="assets/nm/nm-deck.css"></head><body dir="rtl"><div class="deck-viewport"><main class="deck-stage" id="deckStage"><section class="slide"><h1>عنوان</h1></section></main></div><script src="assets/nm/nm-deck.js"></script></body></html>');
  const z = await save(await open(t, file));
  assert.match(z['ppt/slides/slide1.xml'], /عنوان/);
});

test('a drawing is cut at the edge of a box that hides its overflow', async (t) => {
  const html = readFileSync(join(root, 'assets', 'deck-template.html'), 'utf8').replace(/<section[\s\S]*<\/section>/, `<section class="slide"><h1>عنوان</h1>
    <div style="position:absolute;left:600px;top:400px;width:200px;height:200px;overflow:hidden"><svg viewBox="0 0 400 400" width="400" height="400" style="position:absolute;left:-100px;top:-100px"><circle cx="200" cy="200" r="180" fill="#f00"/><path d="M0 150H400" stroke="#00f" stroke-width="4" fill="none"/></svg></div></section>`);
  const s = (await save(await open(t, build('cut.html', html))))['ppt/slides/slide1.xml'], px = 6350;
  const boxes = [...s.matchAll(/<p:sp>(?:(?!<\/p:sp>)[\s\S])*?<a:off x="(-?\d+)" y="(-?\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"\/>(?:(?!<\/p:sp>)[\s\S])*?custGeom/g)].map((m) => m.slice(1, 5).map((v) => v / px));
  assert.equal(boxes.length, 2);
  for (const [x, y, w, h] of boxes) assert.ok(x >= 599 && y >= 399 && x + w <= 801 && y + h <= 601, [x, y, w, h].join(' '));
});

test('switching fonts in the bar updates stageHash, print mode and the downloaded PowerPoint', async (t) => {
  const nm = join(root, 'resources', 'engine', 'nm-runtime');
  const fontsDir = join(root, 'resources', 'fonts');
  const src = join(dir, 'font-switch.html'), out = join(dir, 'font-switch-packed.html');
  mkdirSync(join(dir, 'assets', 'nm'), { recursive: true });
  mkdirSync(join(dir, 'assets', 'fonts'), { recursive: true });
  for (const f of ['nm-deck.css', 'nm-deck.js', 'nm-pptx.js']) copyFileSync(join(nm, f), join(dir, 'assets', 'nm', f));
  for (const f of ['Cairo-Regular.ttf', 'Cairo-Bold.ttf', 'Almarai-Regular.ttf', 'Almarai-Bold.ttf']) {
    copyFileSync(join(fontsDir, f), join(dir, 'assets', 'fonts', f));
  }
  writeFileSync(src, `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="nm-runtime" content="2"><meta name="nm-stage" content="1920x1080"><title>Fonts</title>
<link rel="stylesheet" href="assets/nm/nm-deck.css"><style>
@font-face { font-family: 'Cairo'; src: url('assets/fonts/Cairo-Regular.ttf') format('truetype'); font-weight: 400 500; }
@font-face { font-family: 'Cairo'; src: url('assets/fonts/Cairo-Bold.ttf') format('truetype'); font-weight: 600 900; }
@font-face { font-family: 'Almarai'; src: url('assets/fonts/Almarai-Regular.ttf') format('truetype'); font-weight: 400 500; }
@font-face { font-family: 'Almarai'; src: url('assets/fonts/Almarai-Bold.ttf') format('truetype'); font-weight: 600 900; }
:root { --nm-font-display: 'Almarai', sans-serif; --nm-font-body: 'Almarai', sans-serif; }
body.font-mode-almarai { --nm-font-display: 'Almarai', sans-serif; --nm-font-body: 'Almarai', sans-serif; }
body.font-mode-cairo { --nm-font-display: 'Cairo', sans-serif; --nm-font-body: 'Cairo', sans-serif; }
body { font-family: var(--nm-font-body); } h1 { font-family: var(--nm-font-display); font-weight: 700; }
</style></head><body dir="rtl" class="font-mode-almarai"><script>window.NM_CONFIG={fontModes:[{className:'font-mode-cairo',label:'Cairo'},{className:'font-mode-almarai',label:'Almarai'}]};</script>
<div class="deck-viewport"><main class="deck-stage" id="deckStage"><section class="slide"><h1>عنوان تجريبي</h1><p>نص الفقرة</p></section></main></div>
<script src="assets/nm/nm-pptx.js"></script><script src="assets/nm/nm-deck.js"></script></body></html>`);
  execFileSync('python3', [join(root, 'scripts', 'build.py'), src, '--pack', out], { stdio: 'pipe' });
  const page = await open(t, out);
  assert.equal(await page.evaluate(() => document.getElementById('fontModeLabel').textContent), 'Almarai', 'label starts on the active body class');
  const hashBefore = await page.evaluate(() => NM.stageHash());
  await page.evaluate(() => document.getElementById('fontToggleBtn').click());
  assert.equal(await page.evaluate(() => document.getElementById('fontModeLabel').textContent), 'Cairo');
  assert.notEqual(await page.evaluate(() => NM.stageHash()), hashBefore, 'switching font invalidates cached PDF snapshot');
  const z = await save(page);
  assert.match(z['ppt/slides/slide1.xml'], /typeface="Cairo"/, 'PowerPoint text uses switched Cairo font');
  assert.doesNotMatch(z['ppt/slides/slide1.xml'], /typeface="Almarai"/, 'original Almarai font is replaced');
  assert.match(z['ppt/theme/theme1.xml'], /typeface="Cairo"/, 'theme font scheme follows switched font');
  assert.match(z['ppt/presentation.xml'], /typeface="Cairo"/, 'switched Cairo TTF is embedded');
  await page.goto(pathToFileURL(out).href + '?nm-print&nm-font=font-mode-cairo');
  await page.waitForFunction(() => document.body.classList.contains('nm-ready'));
  assert.equal(await page.evaluate(() => document.body.classList.contains('font-mode-cairo')), true, 'nm-font applies in print mode');
});
