/** Resume after a refresh, play with no network, house rules, both languages, small screens, and accessibility. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { launch, PHONE, serveBuild, watch } from './browser.mjs';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const server = await serveBuild();
const SITE = server.url;
const browser = await launch();
const errors = [];

const expect = (ok, what) => {
  if (!ok) throw new Error(what);
};
async function open(name, options = {}) {
  const context = await browser.newContext({ ...PHONE, reducedMotion: 'reduce', locale: 'en-US', ...options });
  const page = await context.newPage();
  watch(page, errors, name);
  await page.goto(`${SITE}/?speed=100`);
  return { context, page };
}
async function audit(page, where) {
  await page.evaluate(axe);
  const bad = await page.evaluate(async () => (await window.axe.run()).violations.map((v) => `${v.id}: ${v.nodes.length} × ${v.help} (${v.nodes[0].target})`));
  expect(bad.length === 0, `accessibility, ${where}:\n  ${bad.join('\n  ')}`);
}
const start = async (page, game) => {
  await page.click(`[data-game=${game}]`);
  await page.click('.setup .main');
  await page.waitForSelector('.hand-tile');
};
const playOne = async (page) => {
  await page.click('.hand-tile.can');
  if (await page.$('.ghost')) await page.locator('.ghost').first().dispatchEvent('click');
};
const hand = (page) => page.$$eval('.hand-tile', (els) => els.map((e) => e.dataset.tile).sort().join());

const checks = {
  async 'resume after a refresh'() {
    const { page } = await open('resume');
    await start(page, 'internacional');
    await page.waitForSelector('.hand-tile.can');
    await playOne(page);
    await page.waitForSelector('.is-turn .status');
    const before = await hand(page);
    await page.reload();
    await page.click('.continue');
    await page.waitForSelector('.hand-tile');
    expect((await hand(page)) === before, 'the hand changed after a refresh');
  },
  async 'play with no network'() {
    const { context, page } = await open('offline');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await start(page, 'block');
    await page.waitForSelector('.hand-tile.can, .summary');
    expect(await page.evaluate(() => document.fonts.check('600 16px "Bricolage Grotesque"')), 'the font is missing offline');
  },
  async 'house rules change the game'() {
    const { page } = await open('options');
    await page.click('[data-game=dominicano]');
    await page.click('summary');
    await page.selectOption('[data-option=target]', '500');
    await page.selectOption('[data-option=capicua]', '100');
    const rules = await page.textContent('.rules');
    expect(rules.includes('with 500 or more') && rules.includes(': 100.'), 'the rules text ignores the options');
    await page.click('.setup .main');
    expect((await page.textContent('.scores-title')).includes('500'), 'the table ignores the options');
  },
  async 'language switch'() {
    const { page } = await open('language', { locale: 'es-DO' });
    expect((await page.textContent('h2')) === 'Elige un juego', 'Spanish was not detected');
    await page.click('.lang button[lang=en]');
    await page.reload();
    expect((await page.textContent('h2')) === 'Pick a game', 'the language choice was not kept');
  },
  async 'back button'() {
    const { page } = await open('back');
    await start(page, 'draw');
    await page.goBack();
    await page.waitForSelector('.home');
  },
  async 'keyboard only'() {
    const { page } = await open('keyboard', { hasTouch: false, isMobile: false });
    await start(page, 'internacional');
    for (let i = 0; i < 3; i++) {
      await page.waitForSelector('.hand-tile.can, .summary');
      if (await page.$('.summary')) break;
      await page.focus('.hand-tile.can');
      await page.keyboard.press('Enter');
      if (await page.$('.ghost')) {
        await page.focus('.ghost');
        await page.keyboard.press('Enter');
      }
    }
    expect((await page.$$('.placed')).length > 0, 'no tile was played');
  },
  async 'small and sideways screens'() {
    for (const viewport of [{ width: 320, height: 568 }, { width: 667, height: 375 }, { width: 844, height: 390 }]) {
      const { context, page } = await open('small', { viewport });
      await start(page, 'cubano');
      await page.waitForSelector('.hand-tile.can, .summary');
      const out = await page.evaluate(() => [...document.querySelectorAll('.scores dd, .seat, .felt, .icon, .hand-tile')]
        .filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1; }).length);
      const covered = await page.evaluate(() => [...document.querySelectorAll('.scores dd')].filter((e) => {
        const r = e.getBoundingClientRect();
        return !e.contains(document.elementFromPoint(r.right - 3, r.top + r.height / 2));
      }).length);
      expect(out === 0 && covered === 0, `${viewport.width}x${viewport.height}: ${out} parts off screen, ${covered} scores covered`);
      await context.close();
    }
  },
  async 'accessibility'() {
    const { page } = await open('a11y');
    await audit(page, 'start page');
    await page.click('[data-game=allFives]');
    await page.click('summary');
    await audit(page, 'setup');
    await page.click('.setup .main');
    await page.waitForSelector('.hand-tile.can');
    await audit(page, 'table');
    await page.click('.icon');
    await audit(page, 'menu');
    await page.click('.menu .main');
    for (let i = 0; i < 200 && !(await page.$('.summary')); i++) {
      if (await page.$('.hand-tile.can')) await playOne(page).catch(() => undefined);
      await page.waitForTimeout(20);
    }
    await page.waitForSelector('.summary');
    await audit(page, 'hand summary');
  },
};

const failures = [];
await Promise.all(Object.entries(checks).map(async ([name, run]) => {
  try {
    await run();
    console.log(`ok    ${name}`);
  } catch (e) {
    failures.push(name);
    console.log(`FAIL  ${name}\n      ${e.message.split('\n').slice(0, 8).join('\n      ')}`);
  }
}));
await browser.close();
server.stop();
if (errors.length) console.log([...new Set(errors)].join('\n'));
process.exit(failures.length || errors.length ? 1 : 0);
