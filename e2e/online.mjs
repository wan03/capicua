/**
 * Four phones at one table: create, join by link and by code, play, drop out, run out of time, and the full-for-today screen.
 *   node e2e/online.mjs [url] [word]     without a url it starts a local server; a word picks the tests that contain it
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { autoplay, launch, matchOver, PHONE, serveWorker, SHOTS, watch } from './browser.mjs';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const remote = process.argv[2] || undefined;
const server = remote ? null : await serveWorker('STATS:1');
const SITE = remote ?? server.url;
const browser = await launch();
const errors = [];
const expect = (ok, what) => { if (!ok) throw new Error(what); };
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/o-${name}.png` });

// A real server refuses players who are faster than people.
async function phone(who, path = '/', speed = remote ? 8 : 2000, options = {}) {
  const context = await browser.newContext({ ...PHONE, reducedMotion: 'reduce', locale: 'es-DO', ...options });
  const page = await context.newPage();
  if (who) watch(page, errors, who);
  await page.goto(`${SITE}${path}?speed=${speed}`);
  return page;
}
async function audit(page, where) {
  await page.evaluate(axe);
  const bad = await page.evaluate(async () => (await window.axe.run()).violations.map((v) => `${v.id}: ${v.help} (${v.nodes[0].target})`));
  expect(bad.length === 0, `accessibility, ${where}: ${bad.join('; ')}`);
}
async function create(page, name, game, seconds = 30) {
  await page.click(`[data-game=${game}]`);
  await page.click('.setup .actions button:not(.main)');
  await page.fill('[name=name]', name);
  await page.locator('.panel .choice button', { hasText: `${seconds} s` }).click();
  await page.click('.panel .main');
  await page.waitForSelector('.lobby');
  return page.$eval('.code', (e) => e.lastChild.textContent);
}
async function join(page, name) {
  await page.fill('[name=name]', name);
  await page.click('.setup .main');
  await page.waitForSelector('.lobby, .hand-tile');
}
const hand = (page) => page.$$eval('.hand-tile', (els) => els.map((e) => e.dataset.tile).sort().join());

const tests = {
  async 'four phones play a whole match'() {
    const ana = await phone('ana');
    const code = await create(ana, 'Ana', 'boricua200');
    const [luis, eva, tom] = await Promise.all([phone('luis', `/t/${code}`), phone('eva', `/t/${code}`), phone('tom')]);
    await join(luis, 'Luis');
    await join(eva, 'Eva');
    await tom.fill('[name=code]', code.toLowerCase());
    await tom.click('.join button');
    await join(tom, 'Tomás');
    await ana.waitForFunction(() => document.querySelectorAll('.seats b').length === 4);
    await shot(ana, 'lobby');
    await audit(ana, 'lobby');
    expect((await luis.$$('.lobby .actions .main')).length === 0, 'a guest can start');
    await ana.click('.lobby .actions .main');
    const all = [ana, luis, eva, tom];
    await Promise.all(all.map((p) => p.waitForSelector('.hand-tile')));
    const hands = (await Promise.all(all.map(hand))).join().split(',').filter(Boolean);
    expect(new Set(hands).size === hands.length, 'two phones show the same tile');
    await Promise.all(all.map((p) => autoplay(p, remote ? 200 : 4)));
    await Promise.all(all.map((p) => matchOver(p, remote ? 100_000 : 40_000)));
    await shot(luis, 'end');
    const totals = await Promise.all(all.map((p) => p.$eval('.summary .mine-side dd', (e) => e.textContent)));
    expect(totals[0] === totals[2] || totals[0] === totals[1] || totals[0] === totals[3], 'partners disagree on the score');
  },
  async 'a refresh and a dropped connection keep the seat'() {
    const ana = await phone('ana2');
    const code = await create(ana, 'Ana', 'internacional', 120);
    const luis = await phone(null, `/t/${code}`);
    await join(luis, 'Luis');
    await ana.click('.lobby .actions .main');
    await luis.waitForSelector('.hand-tile');
    await luis.waitForTimeout(300);
    const before = await hand(luis);
    await luis.reload();
    await luis.waitForSelector('.hand-tile');
    expect((await hand(luis)) === before, 'the hand changed after a refresh');
    // Chrome does not cut open sockets when set offline, so close it from the page's side.
    await luis.close();
    await ana.waitForSelector('.seat-name em');
    await shot(ana, 'away');
    const again = await luis.context().newPage();
    await again.goto(`${SITE}/t/${code}?speed=2000`);
    await again.waitForSelector('.hand-tile');
    expect((await hand(again)) === before, 'the hand changed after coming back');
    await ana.waitForFunction(() => !document.querySelector('.seat-name em'));
    // Leaving for good hands the seat to a bot.
    await again.click('.icon');
    await again.click('.menu .actions button:not(.main)');
    await again.waitForSelector('.home');
  },
  async 'everyone sees the table its creator chose, and may change only their own'() {
    const paint = (page) => page.getAttribute('.felt', 'data-paint');
    const shows = (page, id) => page.waitForSelector(`.felt[data-paint=${id}]`, { timeout: 60_000 });
    const pick = async (page, id) => {
      await page.click('.bar .paint');
      await page.click(`[data-table=${id}]`);
      await page.click('.tables .main');
      await page.waitForSelector('.tables', { state: 'detached' });
    };
    const saved = (page) => page.evaluate(() => localStorage.getItem('capicua.table'));
    const likes = (page, id) => page.evaluate((x) => localStorage.setItem('capicua.table', x), id);

    const ana = await phone('ana5');
    await ana.click('[data-game=internacional]');
    await ana.click('.table-now');
    await ana.fill('[name=family]', 'Familia Ana');
    await ana.click('[data-table=tortuga]');
    await ana.click('.tables .main');
    await ana.click('.setup .back');
    const code = await create(ana, 'Ana', 'internacional', 120);
    const luis = await phone('luis5', `/t/${code}`);
    await likes(luis, 'flag-cubana');
    await luis.reload();
    await join(luis, 'Luis');
    await ana.click('.lobby .actions .main');
    await Promise.all([shows(ana, 'tortuga'), shows(luis, 'tortuga')]);
    expect((await ana.textContent('.cloth')).includes('Familia Ana'), 'the name is not on its own table');
    expect(!(await luis.textContent('.cloth')).includes('Familia Ana'), 'the name reached another phone');
    await audit(luis, 'online table with its paint button');

    // Someone who arrives during the hand waits in the lobby and sees the table when it ends.
    const eva = await phone('eva5', `/t/${code}`);
    await likes(eva, 'neon');
    await eva.reload();
    await join(eva, 'Eva');

    await pick(luis, 'habana');
    await shows(luis, 'habana');
    await luis.click('.bar .paint');
    await audit(luis, 'changing an online table');
    await shot(luis, 'paint-picker');
    await luis.click('.tables .main');
    await Promise.all([shot(ana, 'paint-ana'), shot(luis, 'paint-luis')]);
    expect((await paint(ana)) === 'tortuga', 'the change reached another phone');
    await Promise.all([ana, luis].map((p) => p.reload()));
    await Promise.all([shows(luis, 'habana'), shows(ana, 'tortuga')]);
    expect((await saved(luis)) === 'flag-cubana', 'the change was kept for other games');
    // The first card goes back to what everyone else sees.
    await pick(luis, 'house');
    await shows(luis, 'tortuga');
    await pick(luis, 'habana');

    await Promise.all([ana, luis].map((p) => autoplay(p, remote ? 200 : 4)));
    await shows(eva, 'tortuga');
    expect((await paint(luis)) === 'habana' && (await paint(ana)) === 'tortuga', 'the tables changed on their own');

    // Bot games still have the player's own table, and no extra button.
    await luis.goto(`${SITE}/?speed=2000`);
    await luis.click('.hero-side button:not(.join button)');
    await shows(luis, 'flag-cubana');
    expect(!(await luis.$('.bar .paint')), 'a bot game has the online button');
  },
  async 'the paint button fits beside four separate scores'() {
    const ana = await phone('ana6');
    await create(ana, 'Ana', 'block', 120);
    await ana.click('.lobby .actions .main');
    await ana.waitForSelector('.bar .paint');
    expect((await ana.$$('.bar dd')).length === 4, 'this game does not have four scores');
    for (const [width, height] of [[320, 600], [360, 640], [375, 700], [430, 900], [740, 360], [1280, 800]]) {
      await ana.setViewportSize({ width, height });
      const over = await ana.evaluate(() => {
        for (const e of document.querySelectorAll('.bar dd')) e.textContent = '188';
        const boxes = ['.bar .icon', '.scores-title', '.bar dl > :first-child', '.bar dl > :last-child', '.bar .paint', '.felt'].map((x) => {
          const range = document.createRange();
          // The words of the title, not the space kept for them.
          range.selectNodeContents(document.querySelector(x));
          const hidden = x === '.scores-title' && document.querySelector(x).clientWidth < 2;
          return { x, r: hidden ? new DOMRect() : (x === '.scores-title' ? range : document.querySelector(x)).getBoundingClientRect() };
        });
        return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.r.x < b.r.right - 1 && b.r.x < a.r.right - 1 && a.r.y < b.r.bottom - 1 && b.r.y < a.r.bottom - 1).map((b) => `${a.x} and ${b.x}`));
      });
      await shot(ana, `bar-${width}`);
      expect(over.length === 0, `at ${width}: ${over.join(', ')} overlap`);
      expect(await ana.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `at ${width}: the page is too wide`);
    }
  },
  async 'time runs out'() {
    const ana = await phone('ana3');
    const code = await create(ana, 'Ana', 'mexicano', 15);
    const luis = await phone('luis3', `/t/${code}`);
    await join(luis, 'Luis');
    await ana.click('.lobby .actions .main');
    await Promise.all([ana, luis].map((p) => p.waitForSelector('.felt-note', { timeout: 28_000 })));
    await shot(luis, 'late');
    await audit(luis, 'online table');
  },
  async 'the site installs for offline play from the real host'() {
    const page = await phone('install');
    const kept = await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      const names = await caches.keys();
      return (await (await caches.open(names[0])).keys()).length;
    });
    expect(kept > 5, `only ${kept} files kept`);
    await page.context().setOffline(true);
    await page.reload();
    await page.waitForSelector('.home');
  },
  async 'reactions reach the others'() {
    const ana = await phone('ana4');
    const code = await create(ana, 'Ana', 'batida', 120);
    const luis = await phone('luis4', `/t/${code}`);
    await join(luis, 'Luis');
    await ana.click('.lobby .actions .main');
    await luis.waitForSelector('.react');
    await luis.click('.react > button');
    await shot(luis, 'react');
    await luis.click('[data-say=chancleta]');
    if (await luis.$('.aim')) await luis.click('.aim [data-to]');
    await ana.waitForSelector('.bubble.said');
    await ana.waitForSelector('[data-act=chancleta] .sticker');
  },
  async 'full for today, unreachable, and unknown tables'() {
    const broken = `window.WebSocket = class { constructor() { setTimeout(() => this.onclose?.({ code: 1006 }), 5); } close() {} };`;
    const quota = await phone(null);
    await quota.context().addInitScript(broken);
    await quota.route('**/ws/**', (r) => r.fulfill({ status: 503, body: 'full' }));
    await quota.goto(`${SITE}/t/ABCDEF?speed=2000`);
    await quota.fill('[name=name]', 'Ana');
    await quota.click('.setup .main');
    await quota.waitForSelector('.notice');
    await shot(quota, 'quota');
    await audit(quota, 'full for today');
    await quota.click('.notice .main');
    await quota.click('.setup .main');
    await quota.waitForSelector('.hand-tile');

    const cut = await phone(null);
    await cut.context().addInitScript(broken);
    await cut.route('**/ws/**', (r) => r.abort());
    await cut.goto(`${SITE}/t/ABCDEF`);
    await cut.fill('[name=name]', 'Ana');
    await cut.click('.setup .main');
    await cut.waitForSelector('.notice', { timeout: 12_000 });

    const none = await phone(null, '/t/ZZZZZZ');
    await none.fill('[name=name]', 'Ana');
    await none.click('.setup .main');
    await none.waitForSelector('.notice');
    expect((await none.textContent('h1')).includes('no existe'), 'an unknown table is not explained');
  },
};

const failed = [];
await Promise.all(Object.entries(tests).filter(([name]) => name.includes(process.argv[3] ?? '')).map(async ([name, run]) => {
  try {
    await run();
    console.log(`ok    ${name}`);
  } catch (e) {
    failed.push(name);
    console.log(`FAIL  ${name}\n      ${e.message.split('\n').slice(0, 5).join('\n      ')}`);
  }
}));
await browser.close();
server?.stop();
if (errors.length) console.log([...new Set(errors)].join('\n'));
process.exit(failed.length || errors.length ? 1 : 0);
