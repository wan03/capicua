# Contributing

Write in English or Spanish. / Escribe en español o en inglés.

## Tell us how you play

The most useful thing you can send is a rule we got wrong or a version we are missing. Open an issue with where it is played, how it is scored and a source if you have one. "This is how my family plays" is a good source.

## Change the code

```sh
npm install
npm run dev          # the page, at localhost:5173
npm run dev:server   # online tables; run `npm run build` once first
```

Before you open a pull request:

```sh
npm run typecheck
npm test             # engine and layout
npm run build
npm run test:games   # plays every game by tapping
npm run test:app     # language, keyboard, offline, accessibility
npm run test:server  # the table server, over real sockets
npm run test:online  # four phones at one table
```

The browser tests use your installed Chrome. To use Playwright's own browser instead, run `npx playwright install chromium` and set `CI=1`.

## Where things go

- **A new game** is an entry in `packages/engine/src/rules.ts`, plus its name in both languages in `apps/web/src/i18n.ts` and its sources in `scripts/rules.ts`. Then run `npm run rules`. The tests pick it up by themselves.
- **A new rule** is a field in `Rules`, read in `game.ts`, described in `describeRules` and offered as an option where it makes sense.
- **Text** always goes in both languages.
- **The server** has to fit in a free plan: no timers, and no database write per move.

Write the rules in your own words. Do not copy text or images from rule books or other apps.

By sending a change you agree to publish it under the AGPL-3.0.
