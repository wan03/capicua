/** Writes docs/RULES.md and docs/REGLAS.md from the data the engine plays by, so they cannot drift apart. */
import { writeFileSync } from 'node:fs';
import { buildRules, GAME_IDS, GAMES, optionsFor, type GameId, type Rules } from '@capicua/engine';
import { describeRules, TEXT, type Lang } from '../apps/web/src/i18n.ts';

const PAGAT = 'https://www.pagat.com/domino/';
const partnership = `${PAGAT}line/partnership.html`;
const caribbean = `${PAGAT}line/caribbean.html`;

/** Where each game's rules come from, and what those sources (or tables) do differently. */
const NOTES: Record<GameId, { from: string[]; en?: string; es?: string }> = {
  dominicano: {
    from: ['https://rdomino.com/como-jugar', 'https://fichaflow.com/es/learn/domino-puertorriqueno-vs-dominicano'],
    en: 'Our two sources disagree on which tiles count: one says every tile left, the other only the losers\'. Bonuses are 10, 25 or 30 depending on who you ask. At some tables a bonus cannot win the match, or a blocked hand is settled by comparing teams. We found no rulebook from the national federation.',
    es: 'Las dos fuentes no coinciden en qué fichas cuentan: una dice que todas las que quedan y la otra que solo las de los perdedores. Los premios son de 10, 25 o 30 según a quién le preguntes. En algunas mesas no se puede ganar la partida con un premio, o el tranque se decide comparando parejas. No encontramos un reglamento de la federación nacional.',
  },
  boricua200: {
    from: [`${partnership}#200`, 'https://fichaflow.com/es/learn/domino-puertorriqueno-vs-dominicano'],
    en: 'One source pays for passes: 20 for the first one you cause and 10 for each one after, counting in tens. The other says the game to 200 has no bonuses. We start without them. A tied block may score nothing, or go to the team that led or the team that closed it.',
    es: 'Una fuente paga los pases: 20 por el primero que provocas y 10 por cada uno después, contando de diez en diez. La otra dice que a 200 no hay premios. Empezamos sin ellos. Un tranque empatado puede no valer nada, o ser de la pareja que salió o de la que trancó.',
  },
  boricua500: { from: [partnership] },
  venezolano: {
    from: [partnership],
    en: 'In another Venezuelan version, whoever wins a hand leads the next one.',
    es: 'En otra versión venezolana, quien gana la mano sale en la siguiente.',
  },
  mexicano: { from: [partnership] },
  colombiano: { from: [partnership] },
  internacional: { from: [partnership] },
  cubano: {
    from: [`${PAGAT}line/cuban.html`, 'https://www.ludoteka.com/games/domino/rules'],
    en: 'Some count every tile left and play to 300. One source pays for capicúa and the other does not mention it, so it starts at zero.',
    es: 'Hay quien cuenta todas las fichas que quedan y juega a 300. Una fuente paga la capicúa y la otra no la menciona, así que empieza en cero.',
  },
  jamaican: { from: [caribbean] },
  haitian: { from: [caribbean] },
  batida: {
    from: ['https://pt.wikipedia.org/wiki/Domin%C3%B3', 'https://selminha.com/pt-br/jogos/domino/regras/', 'https://domino-esje.blogspot.com/2008/01/regras.html'],
    en: 'Going out with a double that fits both ends is worth 4 here. One of our sources says 6.',
    es: 'Irse con un doble que sirve por las dos puntas aquí vale 4. Una de las fuentes dice 6.',
  },
  ponta5: {
    from: ['https://www.manaus.am.gov.br/semed/wp-content/uploads/sites/3/2024/10/10-Regulamento-JISS-Domino-2024.docx.pdf', 'https://www.megajogos.com.br/domino-ponta-de-5-online/regras'],
    en: 'We follow the Manaus school games rulebook from 2024. It also makes you lead a double after winning a hand, and we allow any tile. Other places play to 100.',
    es: 'Seguimos el reglamento de los juegos escolares de Manaus de 2024. Ese reglamento también obliga a salir con un doble después de ganar una mano; aquí se puede salir con cualquier ficha. En otros lugares se juega a 100.',
  },
  block: { from: [`${PAGAT}line/block.html`] },
  draw: { from: [`${PAGAT}line/draw.html`] },
  allFives: { from: [`${PAGAT}cross/all_fives.html`] },
  sniff: {
    from: [`${PAGAT}cross/sniff.html`],
    en: 'There are several ways to count the first double. We use the American one, where its tips count until they are covered.',
    es: 'Hay varias maneras de contar el primer doble. Usamos la estadounidense, donde sus cabezas cuentan hasta que se tapan.',
  },
  fivesThrees: {
    from: [`${PAGAT}line/fives_and_threes.html`],
    en: 'Championships deal more tiles, and in some pubs a score that goes past the target bounces back.',
    es: 'En los campeonatos se reparten más fichas, y en algunos pubs los puntos que se pasan de la meta rebotan hacia atrás.',
  },
};

const WORDS = {
  en: {
    title: '# Rules', other: '[Español](REGLAS.md)', players: 'Players', options: 'What each table can change', usual: 'usual', from: 'Sources', differ: 'Where people disagree', by: 'With', only: 'what changes',
    intro: 'Dominoes is played differently in every country, and often in every house. These are the rules Capicúa starts with and what each table can change. This page is generated from the game\'s own data by `npm run rules`.\n\nIs your version missing or wrong? [Tell us how you play it](https://github.com/wan03/capicua/issues/new/choose).',
  },
  es: {
    title: '# Reglas', other: '[English](RULES.md)', players: 'Jugadores', options: 'Lo que cada mesa puede cambiar', usual: 'lo usual', from: 'Fuentes', differ: 'Donde no hay acuerdo', by: 'Con', only: 'lo que cambia',
    intro: 'El dominó se juega distinto en cada país, y muchas veces en cada casa. Estas son las reglas con las que empieza Capicúa y lo que cada mesa puede cambiar. Esta página se genera con `npm run rules` a partir de los datos del propio juego.\n\n¿Falta tu versión o está mal? [Cuéntanos cómo la juegas](https://github.com/wan03/capicua/issues/new/choose).',
  },
};

function page(lang: Lang): string {
  const t = TEXT[lang];
  const w = WORDS[lang];
  const show = (key: keyof Rules, v: string | number | boolean): string =>
    t.optionValues[key]?.[String(v)] ?? (typeof v === 'boolean' ? (v ? t.on : t.off) : v === 0 ? t.none : String(v));
  const out = [w.title, w.other, w.intro, GAME_IDS.map((id) => `- [${t.games[id][0]}](#${id})`).join('\n')];
  for (const id of GAME_IDS) {
    const [name, place, line] = t.games[id];
    const { counts } = GAMES[id];
    const most = counts.at(-1)!;
    const rules = buildRules(id, most);
    const note = NOTES[id];
    out.push(`<a id="${id}"></a>\n\n## ${name}`, `${place}. ${line} ${w.players}: ${counts.join(', ')}.`);
    out.push((counts.length > 1 ? `${w.by} ${most}:\n\n` : '') + describeRules(rules, lang).map((s) => `- ${s}`).join('\n'));
    // Fewer players change some of the lines: hand size, target, who counts.
    for (const n of counts.filter((c) => c !== most)) {
      const usual = describeRules(rules, lang);
      out.push(`${w.by} ${n}, ${w.only}:\n\n` + describeRules(buildRules(id, n), lang).filter((s) => !usual.includes(s)).map((s) => `- ${s}`).join('\n'));
    }
    const options = Object.entries(optionsFor(id, most)) as [keyof Rules, readonly (string | number | boolean)[]][];
    out.push(`**${w.options}**`, options.filter(([, v]) => v.length > 1).map(([key, values]) =>
      `- ${t.optionNames[key]}: ${values.map((v) => (v === rules[key] ? `**${show(key, v)}** (${w.usual})` : show(key, v))).join(', ')}`).join('\n'));
    const differ = note[lang];
    if (differ) out.push(`**${w.differ}.** ${differ}`);
    out.push(`${w.from}: ${note.from.map((u) => `<${u}>`).join(', ')}`);
  }
  return `${out.join('\n\n')}\n`;
}

writeFileSync('docs/RULES.md', page('en'));
writeFileSync('docs/REGLAS.md', page('es'));
