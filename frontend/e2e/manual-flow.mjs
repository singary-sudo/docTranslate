/**
 * End-to-end click-through: upload a receipt → local Tesseract OCR → review page.
 *
 * Prereqs: frontend dev server on :4200 (npm start) and backend on :8080.
 * Run:    npm run test:e2e
 *
 * Env overrides:
 *   APP_URL=http://localhost:4200
 *   CHROME_PATH=/Applications/Google Chrome.app/Contents/MacOS/Google Chrome
 *   SAMPLE=../samples/receipt-sample.png
 *   SHOT=/tmp/docbridge-e2e.png
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const CHROME =
  process.env.CHROME_PATH ||
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE = process.env.APP_URL || 'http://localhost:4200';
const SAMPLE = path.resolve(here, process.env.SAMPLE || '../../samples/receipt-sample.png');
const SHOT = process.env.SHOT || '/tmp/docbridge-e2e.png';
const TIMEOUT = Number(process.env.OCR_TIMEOUT_MS || 240_000);

if (!fs.existsSync(SAMPLE)) {
  console.error(`Sample image not found: ${SAMPLE}`);
  process.exit(1);
}

const log = (msg) => console.log(`  ${msg}`);

async function clickByText(page, selector, text) {
  const clicked = await page.evaluate(
    (sel, txt) => {
      const node = [...document.querySelectorAll(sel)].find((n) =>
        (n.textContent || '').includes(txt),
      );
      if (!node) return false;
      const inner =
        node.shadowRoot?.querySelector('button') ??
        node.shadowRoot?.querySelector('a');
      (inner ?? node).click();
      return true;
    },
    selector,
    text,
  );
  if (!clicked) throw new Error(`Could not click ${selector} containing "${text}"`);
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--window-size=460,1040'],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 440, height: 1000, deviceScaleFactor: 2 });

  console.log('1) open home');
  await page.goto(`${BASE}/tabs/home`, { waitUntil: 'networkidle2' });
  await page.waitForSelector('input[type=file]', { timeout: 20_000 });
  log('home rendered');

  console.log('2) upload sample receipt');
  const input = await page.$('input[type=file]');
  await input.uploadFile(SAMPLE);
  await page.waitForFunction(
    () => !!document.querySelector('.preview img'),
    { timeout: 20_000 },
  );
  log('preview visible');

  console.log('3) pick local engine (template stays on 商業收據 default)');
  await clickByText(page, 'ion-segment-button', '本地');
  await new Promise((r) => setTimeout(r, 300));
  const engine = await page.evaluate(() => {
    const seg = document.querySelector('ion-segment');
    return seg?.value;
  });
  log(`engine = ${engine}`);

  console.log('4) recognize (first run downloads language packs)');
  const started = Date.now();
  await clickByText(page, 'ion-button', '開始識別');

  await page.waitForFunction(() => location.pathname === '/review', {
    timeout: TIMEOUT,
  });
  log(`navigated to /review in ${((Date.now() - started) / 1000).toFixed(1)}s`);

  console.log('5) read result');
  await page.waitForSelector('.result-meta', { timeout: 20_000 });
  await new Promise((r) => setTimeout(r, 500));

  const readEditor = () =>
    page.evaluate(() => {
      const ta = document.querySelector('ion-textarea');
      if (!ta) return '';
      const inner =
        ta.querySelector('textarea') ?? ta.shadowRoot?.querySelector('textarea');
      const value = inner?.value ?? ta.value ?? '';
      return String(value ?? '');
    });

  let text = '';
  for (let i = 0; i < 20 && text.trim().length < 10; i++) {
    text = await readEditor();
    if (text.trim().length < 10) await new Promise((r) => setTimeout(r, 500));
  }
  const meta = await page.evaluate(() => {
    const chips = [...document.querySelectorAll('.result-meta .meta-item')].map((n) =>
      n.textContent.trim().replace(/\s+/g, ' '),
    );
    return { meta: chips, rows: document.querySelectorAll('.schema-table tr').length };
  });

  await page.screenshot({ path: SHOT, fullPage: true });

  console.log('\n--- OCR text ---');
  console.log(text.trim());
  console.log('--- meta ---');
  console.log(meta);

  const expected = ['總計', '682', '2026-12-07'];
  const found = expected.filter((token) => text.includes(token));
  console.log(`\nmatched tokens: ${found.join(', ') || '(none)'}`);

  if (found.length < 2) {
    console.error('FAIL: OCR output did not contain the expected receipt values');
    process.exit(1);
  }

  console.log(`PASS  screenshot → ${SHOT}`);
} finally {
  await browser.close();
}
