// The stage of the open document, in CSS pixels. 1920x1080 slides unless <meta name="nm-stage"> says otherwise:
// "A4" is a portrait exam sheet (210 x 297 mm), "WxH" any other size. One Studio process serves one document.
export interface Stage { w: number; h: number; sheet: boolean }

export const SLIDE_STAGE: Readonly<Stage> = { w: 1920, h: 1080, sheet: false };
const MM = 96 / 25.4;

export function parseStage(value: string | null | undefined): Stage {
  const v = (value ?? '').trim();
  if (/^a4$/i.test(v)) return { w: 210 * MM, h: 297 * MM, sheet: true };
  const m = /^(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)$/i.exec(v);
  return m ? { w: Number(m[1]), h: Number(m[2]), sheet: false } : { ...SLIDE_STAGE };
}

export function stageOf(html: string): Stage {
  const tag = /<meta\b[^>]*\bname\s*=\s*["']nm-stage["'][^>]*>/i.exec(html)?.[0] ?? '';
  return parseStage(/\bcontent\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1]);
}

/** The current stage. The server sets it from the document; the UI reads it from the shell page. */
export const STAGE: Stage = { ...SLIDE_STAGE };
export const setStage = (stage: Stage): void => { Object.assign(STAGE, stage); };
