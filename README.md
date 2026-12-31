# Capicúa

Free dominoes for everyone, with no account and no ads. Play against bots, even offline, or send friends a link and play together.

**[Play now](https://capicua.detodos.workers.dev)** · **[Español más abajo](#en-español)**

<p>
<img src="docs/home.png" width="260" alt="The start page, with the name spelled out in seven dominoes">
<img src="docs/table.png" width="260" alt="A Dominican game on a table painted with a sea turtle over a reef">
<img src="docs/lobby.png" width="260" alt="Inviting friends to a table with a code and a link">
</p>

- **17 games**, from Dominicano, Boricua 200 and 500, Cubano, Jamaican and Haitian to All Fives and Fives and Threes. [All the rules](docs/RULES.md).
- **House rules.** Each table chooses its target, bonuses and what happens in a blocked game.
- **Decorated tables.** Fifteen painted scenes, from a coquí in the rainforest to Havana at sunset, plus flags and maps: 34 to choose from, with your family's name painted on. [See them all](docs/tables.png).
- **Slam it.** Put a tile down quietly, or make the whole table jump.
- **Say it with a flip-flop.** There is no chat. There are 23 reactions that act themselves out on the table: throw a chancleta, play a tiny violin, send a snail across. Eight are just for your partner, from a fist bump to "you sleep on the couch", and none of them can hint at a tile. Anyone can turn them off.
- **English and Spanish.**
- **Small.** About 61 KB of JavaScript, and playable by keyboard and screen reader.
- **No tracking.** There is no analytics and there are no accounts. A table keeps the names people type and is deleted a day after everyone leaves.

## Run it

You need Node 22 or newer.

```sh
npm install
npm run dev
```

That is enough for games against bots. For online tables, build once and start the server in a second terminal:

```sh
npm run build
npm run dev:server
```

## Host your own

Capicúa runs on Cloudflare's free plan.

```sh
npx wrangler login
npm run deploy
```

The free plan has daily limits. When they run out, online tables close until midnight UTC and the bot games keep working. In our tests a four-player match uses about 200 incoming messages and 11 database rows. How many matches fit in a day depends on how Cloudflare counts those messages: somewhere between 500 and 7,000. `npm run load` measures it.

Change the source link in `apps/web/src/app.tsx` if you change the code: the licence asks you to offer your version's source to the people who play it.

## How it is built

| Folder | What it is |
| --- | --- |
| `packages/engine` | The rules, in TypeScript with no dependencies. Each game is a set of values, not separate code. |
| `apps/web` | The page, in Preact. Bot games run entirely in the browser. |
| `apps/server` | One Cloudflare Worker and one Durable Object per table. |
| `e2e` | Tests that play through real browsers and sockets. |

Other players' tiles never reach your browser, and bots see only what a player in their seat would see.

[How to help](CONTRIBUTING.md) · [Report a security problem](SECURITY.md)

## Licence

Code: [AGPL-3.0](LICENSE). The tiles, icon and sounds were made for this project and have the same licence. The painted scenes and the reaction stickers were generated for it with Meta's Muse. The map outlines come from [Natural Earth](https://www.naturalearthdata.com), in the public domain. The font is [Bricolage Grotesque](https://github.com/ateliertriay/bricolage), under the SIL Open Font License. Licences for everything that ships in the page are in [`THIRD-PARTY.txt`](apps/web/public/THIRD-PARTY.txt).

## En español

Dominó gratis para todo el mundo, sin cuenta y sin anuncios. Juega contra bots, aunque no tengas internet, o mándale un enlace a tu gente y jueguen juntos. **[Jugar ahora](https://capicua.detodos.workers.dev)**

Trae 17 juegos, entre ellos el dominicano, el boricua a 200 y a 500, el venezolano, el mexicano, el colombiano y el cubano. Cada mesa escoge sus reglas de la casa. [Aquí están todas las reglas](docs/REGLAS.md).

Escoge tu mesa entre 31 pintadas, con banderas, mapas, ron con limón o el coquí, y ponle el nombre de tu familia. Y si la ficha lo merece, dale duro.

¿En tu casa se juega distinto? [Cuéntanos cómo](https://github.com/wan03/capicua/issues/new/choose). Puedes escribir en español.
