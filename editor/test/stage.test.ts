import { describe, expect, it } from 'vitest';
import { captureCss } from '../src/export/page-runtime.ts';
import { chromeArgs } from '../src/export/chromium.ts';
import { parseStage, stageOf } from '../src/stage.ts';

describe('stage size', () => {
  it('defaults to 1920x1080 slides', () => {
    expect(stageOf('<html></html>')).toEqual({ w: 1920, h: 1080, sheet: false });
    expect(parseStage('1920x1080')).toEqual({ w: 1920, h: 1080, sheet: false });
  });
  it('reads an A4 exam sheet', () => {
    const s = stageOf('<meta charset="UTF-8"><meta name="nm-stage" content="A4">');
    expect(s.sheet).toBe(true);
    expect(s.w).toBeCloseTo(793.7, 1);
    expect(s.h).toBeCloseTo(1122.5, 1);
    expect(captureCss(s)).toContain('@page{size:A4 portrait;margin:0}');
    expect(chromeArgs('/p', [], 'file:///x', s)).toContain('--window-size=794,1123');
  });
  it('keeps the slide capture unchanged', () => {
    expect(captureCss()).toContain('@page{size:1920px 1080px;margin:0}');
  });
});
