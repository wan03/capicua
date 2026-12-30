/** Plays one whole match of every game against bots, at phone size, in parallel tabs. */
import { autoplay, launch, matchOver, PHONE, serveBuild, SHOTS, watch } from './browser.mjs';

const server = await serveBuild();
const SITE = server.url;
const browser = await launch();
const errors = [];
const results = [];
const only = process.argv.slice(2);

async function playMatch(game, index) {
  const context = await browser.newContext({ ...PHONE, locale: index % 2 ? 'es-DO' : 'en-US' });
  const page = await context.newPage();
  watch(page, errors, game);
  await page.goto(`${SITE}/?speed=2000`);
  await page.click(`[data-game=${game}]`);
  await page.click('.setup .main');
  await page.waitForSelector('.hand-tile');
  await autoplay(page);
  if (SHOTS) {
    await page.waitForFunction(() => document.querySelectorAll('.placed').length > 14, null, { polling: 5, timeout: 4_000 })
      .then(() => page.screenshot({ path: `${SHOTS}/${game}.png` }), () => undefined);
  }
  // A long match on a busy computer is fine; one where nothing has moved for ten seconds is not.
  await (async () => {
    for (let taps = -1; ;) {
      if (await matchOver(page, 10_000).then(() => true, () => false)) return;
      const now = await page.evaluate(() => window.taps);
      if (now === taps || now > 5000) throw new Error('stuck');
      taps = now;
    }
  })().catch(async () => {
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${game}-stuck.png` });
    throw new Error(`${game}: match stopped or never ends`);
  });
  const { taps, wide } = await page.evaluate(() => ({ taps: window.taps, wide: window.wide }));
  if (wide) throw new Error(`${game}: the page is wider than the phone`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${game}-end.png` });
  results.push(`${game} ${taps}`);
  await context.close();
}

try {
  const home = await (await browser.newContext(PHONE)).newPage();
  await home.goto(SITE);
  if (SHOTS) await home.screenshot({ path: `${SHOTS}/home.png`, fullPage: true });
  const games = await home.$$eval('[data-game]', (els) => els.map((e) => e.dataset.game));
  if (games.length !== 17) throw new Error(`expected 17 games, saw ${games.length}`);
  await Promise.all(games.filter((g) => !only.length || only.includes(g)).map(playMatch));
} finally {
  await browser.close();
  server.stop();
}
if (errors.length) {
  console.error([...new Set(errors)].join('\n'));
  process.exit(1);
}
console.log(`${results.length} full matches played by tapping, no page errors. Taps: ${results.join(', ')}`);
