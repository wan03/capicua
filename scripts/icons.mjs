/** Draws the PNG icons from icon.svg:  node scripts/icons.mjs */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch } from '../e2e/browser.mjs';

const dir = join(import.meta.dirname, '../apps/web/public');
const svg = readFileSync(join(dir, 'icon.svg'), 'utf8');
const browser = await launch();
for (const n of [192, 512]) {
  const page = await browser.newPage({ viewport: { width: n, height: n } });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${n}px}</style>${svg}`);
  await page.screenshot({ path: join(dir, `icon-${n}.png`) });
}
await browser.close();
