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
    // Now and then the hand is blocked before the turn comes back: then play the next one.
    for (let over = true; over;) {
      await page.waitForSelector('.hand-tile.can');
      await playOne(page);
      await page.waitForSelector('.is-turn .status, .summary');
      over = !!(await page.$('.summary'));
      if (over) await page.click('.summary .main');
    }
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
  async 'a visit in the middle of a release leaves no broken copy on the phone'() {
    let mixed = true;
    const site = await serveBuild((path, dest) => (mixed && dest === 'empty' && /sticker-risa/.test(path) ? '/gone' : undefined));
    const context = await browser.newContext({ ...PHONE, reducedMotion: 'reduce', locale: 'en-US' });
    const page = await context.newPage();
    await page.goto(site.url);
    const kept = () => page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('capicua-')).length);
    await page.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration(); return !r || !(r.installing || r.waiting || r.active); });
    expect((await kept()) === 0, 'a wrong file was saved');
    mixed = false;
    await page.reload();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await start(page, 'block');
    site.stop();
  },
  async 'a chosen painting stays with no network, and others show their small copy'() {
    const { context, page } = await open('painting');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    const paint = (id) => page.evaluate((x) => localStorage.setItem('capicua.table', x), id);
    await paint('ron');
    await start(page, 'block');
    await page.waitForSelector('.painting.full[data-ready=true]');
    await page.waitForFunction(async () => (await (await caches.open('mesas')).keys()).length === 1);
    await context.setOffline(true);
    await page.reload();
    await page.click('.continue');
    await page.waitForSelector('.painting.full[data-ready=true]');
    await paint('garita');
    await page.reload();
    await page.click('.continue');
    await page.waitForFunction(() => { const i = document.querySelector('.felt img.painting'); return i?.complete && i.naturalWidth > 0; });
    expect((await page.getAttribute('.painting.full', 'data-ready')) !== 'true', 'an unseen painting claims to be ready offline');
    // The browser reports the picture it could not fetch; that is the point of this check.
    for (let i = errors.length; i--;) if (errors[i].startsWith('painting: Failed to load resource')) errors.splice(i, 1);
  },
  async 'tiles never follow a pointer that let go'() {
    const { page } = await open('stray', { hasTouch: false, isMobile: false });
    await start(page, 'internacional');
    const moved = () => page.$$eval('.hand-tile', (all) => all.filter((x) => x.style.transform).length);
    const sweep = async () => {
      for (const tile of await page.$$('.hand-tile')) {
        const at = await tile.boundingBox();
        if (!at) continue;
        await page.mouse.move(at.x + 8, at.y + 30);
        await page.mouse.move(at.x + at.width - 8, at.y + 60, { steps: 3 });
      }
    };
    const middle = async (tile) => { const at = await tile.boundingBox(); return [at.x + at.width / 2, at.y + at.height / 2]; };

    // Let go outside the tile, before the drag had begun.
    await page.mouse.move(...(await middle(await page.waitForSelector('.hand-tile.can'))));
    await page.mouse.down();
    await page.mouse.move(190, 20);
    await page.mouse.up();
    await sweep();
    expect((await moved()) === 0, `${await moved()} tiles followed the mouse after it let go outside`);

    // The turn ends while a tile is in the air.
    const tile = await page.waitForSelector('.hand-tile.can');
    const [x, y] = await middle(tile);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 10, y - 40, { steps: 4 });
    expect((await moved()) === 1, 'the tile does not follow the finger');
    await playOne(page);
    await page.waitForTimeout(100);
    await sweep();
    await page.mouse.up();
    expect((await moved()) === 0, `${await moved()} tiles were left out of place after the turn ended`);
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
  async 'everyone sits in their place, and the table remembers who played what'() {
    const { page } = await open('seats');
    await start(page, 'internacional');
    await page.waitForSelector('.hand-tile.can');
    const tone = (at) => page.$eval(`.seat.at-${at}`, (e) => e.dataset.tone);
    expect((await tone('top')) === 'us' && (await tone('left')) === 'them' && (await tone('right')) === 'them', 'partners and rivals are not told apart');
    expect((await page.textContent('.seat.at-top')).includes('your partner'), 'the partner is not named');
    await playOne(page);
    await page.waitForSelector('.is-turn .status, .summary');
    const onTable = (await page.$$('.placed')).length;
    let told = 0;
    for (const who of ['.at-left .who', '.at-top .who', '.at-right .who', '.mine .who']) {
      await page.click(who);
      told += (await page.$$('.played .mini .tile')).length;
      expect((await page.$$('.theirs')).length === (await page.$$('.played .mini .tile')).length, 'the lit tiles are not the ones listed');
    }
    expect(told === onTable, `${told} tiles have an owner, ${onTable} are on the table`);
  },
  async 'drag a tile to the table'() {
    const { page } = await open('drag', { hasTouch: false, isMobile: false });
    await start(page, 'internacional');
    const tile = await page.waitForSelector('.hand-tile.can');
    const [id, before] = [await tile.getAttribute('data-tile'), (await page.$$('.hand-tile')).length];
    const a = await tile.boundingBox();
    const felt = await (await page.$('.felt')).boundingBox();
    const drag = async (x, y) => {
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.mouse.move(a.x + 40, a.y - 60, { steps: 4 });
      await page.mouse.move(x, y, { steps: 4 });
      await page.mouse.up();
    };
    await drag(a.x + 60, a.y + 20);
    expect((await page.$$('.hand-tile')).length === before, 'a tile dropped back in the hand was played');
    await drag(felt.x + felt.width / 2, felt.y + felt.height / 2);
    await page.waitForSelector(`[data-placed="${id}"]`, { timeout: 5000 });
  },
  async 'slam a tile, and only when asked'() {
    const { page } = await open('slam');
    await start(page, 'internacional');
    await page.waitForSelector('.hand-tile.can');
    await page.click('.slam');
    expect((await page.getAttribute('.slam', 'aria-pressed')) === 'true', 'the slam button does not stay down');
    await page.evaluate(() => { window.slams = 0; new MutationObserver(() => { if (document.querySelector('.burst')) window.slams++; }).observe(document.querySelector('.felt'), { subtree: true, childList: true }); });
    await playOne(page);
    await page.waitForFunction(() => window.slams > 0);
    expect((await page.getAttribute('.slam', 'aria-pressed').catch(() => 'false')) === 'false', 'one tap slams every tile after it');
  },
  async 'choose a table and paint a name on it'() {
    const { page } = await open('tables');
    await page.click('[data-game=dominicano]');
    await page.click('.table-now');
    const cards = await page.$$('.table-card');
    expect(cards.length >= 30, `only ${cards.length} tables`);
    expect((await page.evaluate(() => document.activeElement.tagName)) !== 'INPUT', 'the keyboard opens over the tables');
    await audit(page, 'table picker');
    await page.fill('[name=family]', 'Familia <b>Pérez');
    await page.click('[data-table=map-dominicana]');
    await page.click('.tables .main');
    await page.reload();
    await start(page, 'dominicano');
    expect((await page.getAttribute('.felt', 'data-paint')) === 'map-dominicana', 'the table was not kept');
    expect((await page.textContent('.cloth')).includes('Familia <b>Pérez'), 'the name is not on the table');
  },
  async 'the table keeps its size while people play'() {
    const { page } = await open('steady');
    await start(page, 'internacional');
    const sizes = new Set();
    for (let i = 0; i < 60 && !(await page.$('.summary')); i++) {
      sizes.add(await page.$eval('.felt', (e) => e.clientHeight));
      if (await page.$('.hand-tile.can')) await playOne(page).catch(() => undefined);
      await page.waitForTimeout(15);
    }
    expect(sizes.size === 1, `the table had ${sizes.size} heights: ${[...sizes]}`);
  },
  async 'reactions: every one plays, one at a time, and they can be turned off'() {
    const { page } = await open('say', { reducedMotion: 'no-preference' });
    await page.goto(`${SITE}/?speed=20`);
    await start(page, 'dominicano');
    await page.waitForSelector('.hand-tile.can', { timeout: 15000 });
    const width = await page.$eval('.felt', (e) => e.clientWidth);
    await page.click('.say');
    await audit(page, 'reactions');
    const ids = await page.$$eval('[data-say]', (all) => all.map((x) => x.dataset.say));
    // Only the player's own: bots answer with the same ones. Noted by the page as each scene appears: at this speed it may be over before a question gets there.
    await page.evaluate(() => {
      window.seen = {};
      new MutationObserver(() => document.querySelectorAll('.act[data-by="0"]').forEach((act) => {
        if (act.querySelector('.sticker')) window.seen[act.dataset.act] ??= { busy: document.querySelector('.say').disabled, width: document.querySelector('.felt').clientWidth };
      })).observe(document.body, { childList: true, subtree: true });
    });
    expect(ids.length === 23, `${ids.length} reactions`);
    for (const id of ids) {
      if (!(await page.$('.sayings'))) await page.click('.say');
      await page.click(`[data-say=${id}]`);
      if (await page.$('.aim')) await page.click('.aim [data-to="2"]');
      const seen = await (await page.waitForFunction((id) => window.seen[id], id)).jsonValue();
      expect(seen.busy, 'a second reaction can start over the first');
      expect(seen.width === width, `${id} moves the table`);
      await page.waitForSelector('.act[data-by="0"]', { state: 'detached' });
    }
    await page.waitForFunction(() => !document.querySelector('.act'));
    await page.click('.icon');
    await page.locator('.menu .choice').filter({ hasText: 'Reactions' }).locator('button').last().click();
    await page.click('.menu .main');
    // A bot may have been halfway through its answer.
    await page.waitForFunction(() => !document.querySelector('.act'));
    await page.click('.say');
    await page.click('[data-say=risa]');
    await page.waitForTimeout(60);
    expect(!(await page.$('.act')), 'a reaction shows after they were turned off');
  },
  async 'the reactions tray can be closed without saying anything, and partners only have theirs in teams'() {
    const { page } = await open('tray');
    await page.setViewportSize({ width: 360, height: 640 });
    await start(page, 'dominicano');
    await page.waitForSelector('.say:enabled');
    const gone = () => page.waitForSelector('.sayings', { state: 'detached' });
    const close = page.locator('.sheet-top .icon');
    await page.click('.say');
    await page.waitForSelector('[data-say=choque]');
    await page.$eval('.sayings', (e) => e.scrollTo(0, e.scrollHeight));
    const [x, tray] = [await close.boundingBox(), await page.locator('.sayings').boundingBox()];
    expect(x.width >= 44 && x.height >= 44, `the close button is ${x.width} × ${x.height}`);
    expect(x.y >= tray.y && x.y < tray.y + 30, 'the close button scrolls away');
    await close.click();
    await gone();
    // The same while choosing who gets it.
    await page.click('.say');
    await page.click('[data-say=tomate]');
    await page.waitForSelector('.aim');
    await audit(page, 'who gets a reaction');
    await close.click();
    await gone();
    expect(!(await page.$('.act[data-by="0"]')), 'closing the tray said something');

    const { page: alone } = await open('tray-block');
    await start(alone, 'block');
    await alone.click('.say');
    await alone.waitForSelector('[data-say=risa]');
    expect(!(await alone.$('[data-say=choque]')), 'partner reactions with no partner');
  },
  async 'a painting gets sharp even when the picture for the other shape arrives last'() {
    const { page } = await open('late-painting', { serviceWorkers: 'block' });
    await page.addInitScript(() => localStorage.setItem('capicua.table', 'habana'));
    let late;
    const asked = new Promise((r) => { late = r; });
    await page.route(/habana-(?!small|wide)[^/]*\.webp/, async (route) => { late(); await new Promise((r) => setTimeout(r, 1500)); await route.continue().catch(() => {}); });
    await page.goto(`${SITE}/?speed=1`);
    await start(page, 'dominicano');
    await asked;
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForSelector('.painting.full[src*=wide][data-ready=true]', { timeout: 8000 });
    await page.waitForTimeout(2200);
    expect(await page.$('.painting.full[data-ready=true]'), 'the sharp painting went away');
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
await Promise.all(Object.entries(checks).filter(([name]) => name.includes(process.argv[2] ?? '')).map(async ([name, run]) => {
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
