# Capicúa build plan

The checklist is the truth. Work top to bottom, test each item, then tick it.
An item is ticked only after its check has actually been run and passed.

## Decisions
- Name Capicúa, licence AGPL-3.0, free `workers.dev` address, manual deploys, preset reactions only.
- 17 games: Dominicano, Boricua 200, Boricua 500, Venezolano, Mexicano, Colombiano, Internacional (FID),
  Cubano, Block, Draw, Fives & Threes, Jamaican, Haitian, Batida, All Fives, Sniff, Ponta de 5.
- Never: Mexican Train, Chicken Foot, Texas 42.
- Where sources disagree, the rule is a table option and `RULES.md` says so.

## Architecture
- `packages/engine`: pure TypeScript, no I/O, no dependencies. Rules are flat data; each game is a preset.
- `apps/web`: Vite + Preact. Bot games run entirely in the browser.
- `apps/server`: one Worker + one SQLite Durable Object per table. The table code is the object's name.
- Randomness is injected. Production uses `crypto`; a seed is never stored in state, because a player
  could brute-force a small seed from their own hand.
- Forced passes and forced draws are applied by the engine, so they cost no messages.
- Clients receive only `viewFor(seat)` and redacted events. Bots also see only a view, so they cannot cheat.

## Free-tier rules for the server
- No `setTimeout`/`setInterval`. No per-move SQL write; checkpoint per hand and on the last disconnect.
- Live hand kept in WebSocket attachments (16 KiB limit), so it survives hibernation.
- Bot moves happen in the same handler as the human move. Clients pace the animation.
- Turn deadlines are checked when a message arrives: when time runs out, another player's browser asks the
  table to look. The only alarm is the clean-up, a day after the last player leaves.
- Static files never invoke the Worker.

## Checklist

### 1. Engine
- [x] 1.1 Workspace, TypeScript strict, vitest
- [x] 1.2 Tiles, board (line, spinner, sniff), end totals
- [x] 1.3 Rules model, 17 presets, validated option overrides
- [x] 1.4 Dealing, leads, turns, forced pass/draw, block detection
- [x] 1.5 Hand scoring, bonuses, in-play scoring, match end (points, exact, streak)
- [x] 1.6 `viewFor` and event redaction
- [x] 1.7 Bots: easy and normal
- [x] 1.8 Unit test for every scoring rule and option, from worked examples in the sources
- [x] 1.9 Property tests: tiles conserved, legal turns, one ending, no leak, every option value of every game
- [x] 1.10 10,000 seeded bot matches, no illegal move, no crash, no endless match
- [x] 1.11 Normal bot beats easy bot clearly in every game

### 2. Web, offline
- [x] 2.1 Game picker, options, player count, rules summary per game
- [x] 2.2 Table: SVG tiles, bending line, spinner cross, hands, scoreboard, hand and match summary
- [x] 2.3 Tap to play, choose an end, optional draw, cede the lead, pass knock, mute
- [x] 2.4 English and Spanish, detected and switchable
- [x] 2.5 Accessibility: labels, focus, contrast, reduced motion, 44 px targets
- [x] 2.6 Resume an offline match after a refresh; installable and works with no network
- [x] 2.7 Playwright: a full match of every game at phone size, no console errors, screenshots reviewed

### 3. Online tables
- [x] 3.1 Create, join by link or code, seat token, nickname, host starts, bots fill seats
- [x] 3.2 Moves, redacted broadcasts, reactions, rate limits, message validation
- [x] 3.3 Reconnect, hibernation restore, deadline auto-play, disconnect alarm, cleanup after 24 h
- [x] 3.4 "Tables are full today" screen with bot mode one tap away
- [x] 3.5 Server tests: no frame leaks another hand; illegal, out-of-turn and malformed messages refused
- [x] 3.6 Playwright: 4 browsers through a match, a dropped connection, a timeout, the full screen
- [x] 3.7 Load script: 50 scripted matches; rows written per match recorded locally

### 4. Ready to give away
- [x] 4.1 README, RULES.md + REGLAS.md, CONTRIBUTING, CODE_OF_CONDUCT, issue templates, asset licence
- [x] 4.2 CI: types, tests, build
- [x] 4.3 Security and code review of the whole tree; findings fixed
- [x] 4.4 Clean clone: install, test, build, run

### The table people deserve
J: free and open source does not have to look basic. Beautiful, playful, and clear about who is who and who played what.
- [x] People sit around the table: partner across, rivals at the sides, one colour per team
- [x] Tiles fly from whoever played them, at a pace people can follow (calm, normal, fast)
- [x] Each player's last play stays beside them; tapping a player shows all their tiles and what they passed on
- [x] Washing and dealing, slams, knocks on a pass, a stamp when the hand ends; drag a tile or tap it
- [x] The player decides when to slam: press the button or hold the tile. The table shakes and the tiles jump
- [x] 34 tables (painted scenes, flags, maps), with a family name; an online table shows the one its creator picked, and each player can change their own view of it
- [x] 23 reactions that act themselves out, seven aimed at any player and eight only at a partner; a tray that closes; an off switch; bots answer back
- [x] New home page, and a cement floor pattern for each game

### Needs J
- [x] Create the public repo and push; GitHub's checks pass
- [x] First deploy; matches, seats, reactions, offline install and the rate limit checked on the live site
- [x] Compare the Durable Objects request count in the Cloudflare dashboard with the messages sent. It cannot settle whether 20:1 applies to the free daily cap: Cloudflare documents that the dashboard shows messages before the ratio. Plan for the low estimate.
- [ ] Turn on private vulnerability reporting in the repo settings (SECURITY.md relies on it)
- [x] Move to the Cloudflare account "OpenSource" (J, Dec 29: one account and quota for all open source experiments): capicua.detodos.workers.dev, linked from the README
- [ ] Play on a real phone; read the Spanish text; full online match with real people
