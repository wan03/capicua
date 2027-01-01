import type { GameId, Rules, ScoreKind } from '@capicua/engine';
import type { TableId } from '../../server/src/protocol.ts';

export type Lang = 'en' | 'es';

const en = {
  tagline: 'Free dominoes for everyone. No account, no ads.',
  hero: 'A capicúa is a last tile that fits both ends. It is the prettiest way to win a hand, and in many houses it pays extra.',
  heroTitle: 'What is a capicúa?',
  playNow: 'Play now',
  playNowNote: (game: string) => `${game}, you and a partner against two rivals`,
  partner: 'your partner',
  rival: 'rival',
  dealing: 'Washing the tiles',
  slam: 'Slam it!',
  yourTable: 'Your table',
  changeTable: 'Change the table',
  pickTable: 'Pick your table',
  houseTable: 'The one for this game',
  hostTable: 'The one this table opened with',
  family: 'Name painted on the table',
  familyHint: 'The Martínez family',
  done: 'Done',
  tableKinds: { scenes: 'Painted scenes', flags: 'Flags', maps: 'Maps' },
  tables: {
    clasica: 'Painted classic', ron: 'Rum and lime', garita: 'Sentry box at sunset', playa: 'Beach day',
    casitas: 'Colonial street', carnaval: 'Carnival mask', coqui: 'Coquí', gallo: 'Rooster',
    flamboyan: 'Flame tree', papel: 'Papel picado', calzada: 'Copacabana', caoba: 'Inlaid mahogany',
    neon: 'Neon Miami', musica: 'Merengue band', habana: 'Old Havana', tortuga: 'Turtle reef', 'flag-dominicana': 'Dominican Republic', 'flag-boricua': 'Puerto Rico', 'flag-cubana': 'Cuba',
    'flag-haitiana': 'Haiti', 'flag-jamaicana': 'Jamaica', 'flag-colombiana': 'Colombia', 'flag-venezolana': 'Venezuela',
    'flag-panamena': 'Panama', 'map-dominicana': 'Dominican Republic', 'map-boricua': 'Puerto Rico', 'map-cubana': 'Cuba',
    'map-haitiana': 'Haiti', 'map-jamaicana': 'Jamaica', 'map-colombiana': 'Colombia', 'map-venezolana': 'Venezuela',
    'map-panamena': 'Panama', 'map-mexicana': 'Mexico', 'map-brasilena': 'Brazil',
  } satisfies Record<TableId, string> as Record<TableId, string>,
  bang: 'BAM!',
  skip: 'Skip the deal',
  whatPlayed: (n: string) => `What ${n} has played`,
  played: (n: string) => `${n} played`,
  youPlayed: 'You played',
  nothingYet: 'Nothing yet',
  lacks: (list: string) => `Passed on: ${list}`,
  finale: { capicua: 'Capicúa!', blocked: 'Blocked!', out: 'Domino!' },
  tempo: 'Table speed',
  tempos: { calm: 'Calm', normal: 'Normal', fast: 'Fast' },
  pickGame: 'Pick a game',
  continueMatch: 'Continue your match',
  joinTitle: 'Have a table code?',
  joinCode: 'Table code',
  join: 'Join',
  back: 'Back',
  players: 'Players',
  bots: 'Bots',
  easy: 'Easy',
  normal: 'Normal',
  playBots: 'Play against bots',
  playOnline: 'Create an online table',
  options: 'House rules',
  reset: 'Reset to the usual rules',
  howItWorks: 'How this game works',
  on: 'Yes',
  off: 'No',
  you: 'You',
  us: 'Us',
  them: 'Them',
  target: (n: number) => `to ${n}`,
  yourTurn: 'Your turn',
  turnOf: (n: string) => `${n} is thinking`,
  chooseEnd: 'Tap the end where it goes',
  mustPlay: 'This tile opens the hand',
  leads: (n: string) => `${n} leads`,
  pass: 'Pass',
  draw: 'Draw a tile',
  drew: (n: number) => (n === 1 ? 'Drew 1' : `Drew ${n}`),
  boneyard: (n: number) => `Boneyard: ${n}`,
  cede: 'Let my partner lead',
  ceded: 'You lead',
  redeal: 'Too many doubles in one hand, so the tiles were dealt again.',
  tilesLeft: (n: number) => (n === 1 ? '1 tile' : `${n} tiles`),
  hand: (n: number) => `Hand ${n}`,
  nextHand: 'Next hand',
  waitingNext: 'Waiting for the next hand',
  playAgain: 'Play again',
  leave: 'Leave table',
  leaveOnline: 'If you leave, a bot takes your seat.',
  leaveAsk: 'Your match is saved. You can continue it from the start page.',
  stay: 'Keep playing',
  menu: 'Menu',
  sound: 'Sound',
  language: 'Language',
  rulesOf: 'Rules',
  close: 'Close',
  wonHand: (n: string) => `${n} won the hand`,
  youWonHand: 'You won the hand',
  weWonHand: 'Your team won the hand',
  theyWonHand: 'The other team won the hand',
  tie: 'Nobody won this hand',
  blocked: 'Blocked: nobody could play.',
  reachedTarget: 'The target was reached in play.',
  matchWon: 'You won the match',
  matchWonTeam: 'Your team won the match',
  matchLost: (n: string) => `${n} won the match`,
  matchLostTeam: 'The other team won the match',
  shutout: 'Shutout: the other side never scored.',
  notPaid: 'not counted',
  noPoints: 'No points this hand.',
  left: 'Tiles left',
  total: 'Total',
  tileName: (a: number, b: number) => `${a}-${b}`,
  playTile: (t: string) => `Play ${t}`,
  cannotPlay: (t: string) => `${t}, does not fit now`,
  endOption: (n: number) => `Play on the end showing ${n}`,
  board: (ends: string) => `Table. Open ends: ${ends}`,
  emptyBoard: 'Table. No tiles played yet',
  saidPlay: (n: string, t: string) => `${n}: ${t}`,
  saidPass: (n: string) => `${n} passes`,
  openEnds: (n: number) => `Ends add up to ${n}`,
  source: 'Source code',
  licence: 'Free software, AGPL-3.0',
  groups: { latin: 'Latin and Caribbean', brazil: 'Brazil', classic: 'Classic', points: 'Points while you play' },
  seat: (n: number) => `Player ${n}`,
  // Online
  nickname: 'Your name',
  createTable: 'Create table',
  invite: 'Invite your friends',
  copyLink: 'Copy the link',
  copied: 'Copied',
  share: 'Share',
  code: 'Code',
  seats: 'Seats',
  emptySeat: 'Empty. A bot plays here',
  host: 'host',
  start: 'Start',
  waitingHost: 'Waiting for the host to start',
  sitDown: 'Sit down',
  timer: 'Time per turn',
  seconds: (n: number) => `${n} s`,
  connecting: 'Connecting',
  reconnecting: 'Connection lost. Trying again',
  away: 'away',
  playedForYou: 'Time ran out, so a tile was played for you.',
  react: 'Say something',
  toWhom: 'Who gets it?',
  toSomeone: 'For someone special',
  toPartner: 'For your partner',
  toTable: 'For the whole table',
  showReactions: 'Reactions',
  ha: 'HA',
  tableFull: 'This table is full.',
  tableMissing: 'This table does not exist, or it has closed.',
  brokenTable: 'Something went wrong at this table.',
  playedFor: (n: string) => `Time ran out, so a tile was played for ${n}.`,
  takeSeat: 'Sit here',
  joinNextHand: 'They are in the middle of a hand. You play from the next one.',
  otherTab: 'You opened this table somewhere else.',
  quotaTitle: 'Online tables are full for today',
  quotaBody: (time: string) => `Capicúa runs on a free server with a daily limit. At ${time}, tables open again. You can play against bots now.`,
  offlineTitle: 'Cannot reach the server',
  offlineBody: 'Check your connection. You can play against bots without one.',
  tryAgain: 'Try again',
  startPage: 'Start page',
  reactions: {
    chancleta: 'Flip-flop justice!', tomate: 'Boooo!', violin: 'How very sad…', beso: 'No hard feelings', cafe: 'Here, wake up', curita: 'There, there…', ojos: 'I’m watching you',
    choque: 'That’s my partner!', abrazo: 'Come here, you', vela: 'I lit a candle for you', medalla: 'You earned this', lentes: 'Here, try looking', sofa: 'You sleep on the couch', burro: 'My back hurts from carrying you', perdon: 'My bad…',
    candela: 'I’m on fire!', risa: 'Ha ha ha!', lagrimas: 'This is abuse!', palomitas: 'Now it’s getting good', caracol: 'Sometime today?', abanico: 'That’s how it’s done, darling', gallo: 'I run this yard', corona: 'You may bow',
  },
  kinds: {
    hand: 'Hand', ends: 'Ends', out: 'Went out', capicua: 'Capicúa', chuchazo: 'Chuchazo (went out with 0-0)',
    doubleOut: 'Went out with a double', paseCorrido: 'Everyone passed', paseSalida: 'Pass on the opening tile',
    pass: 'Made them pass', firstHand: 'First hands bonus', penalty: 'Own tiles left',
  } satisfies Record<ScoreKind, string>,
  games: {
    dominicano: ['Dominicano', 'Dominican Republic', 'Teams to 200, with capicúa and pass bonuses.'],
    boricua200: ['Boricua 200', 'Puerto Rico', 'Teams to 200. Every tile left counts.'],
    boricua500: ['Boricua 500', 'Puerto Rico', 'Teams to 500, with big bonuses for the first hands.'],
    venezolano: ['Venezolano', 'Venezuela', 'Teams to 100. The lead goes around the table.'],
    mexicano: ['Mexicano', 'Mexico', 'Teams to 100. A tied block goes to whoever led.'],
    colombiano: ['Colombiano', 'Colombia', 'Teams to 100. A tied block goes to whoever closed it.'],
    internacional: ['Internacional', 'Federation and Spain', 'Teams to 200. The lead goes around the table.'],
    cubano: ['Cubano', 'Cuba and Miami', 'Double-nine set, ten tiles each, fifteen left out.'],
    jamaican: ['Jamaican', 'Jamaica', 'Win six hands in a row. One loss and you start over.'],
    haitian: ['Haitian', 'Haiti', 'First to four. A dekabès counts double.'],
    batida: ['Batida', 'Brazil', 'First to six. How you go out decides the points.'],
    ponta5: ['Ponta de 5', 'Amazonas, Brazil', 'Score when the open ends add up to a multiple of five.'],
    block: ['Block', 'Everywhere', 'The simple one. If you cannot play, you pass.'],
    draw: ['Draw', 'Everywhere', 'If you cannot play, draw until you can.'],
    allFives: ['All Fives', 'United States', 'Also called Muggins. Score multiples of five on four ends.'],
    sniff: ['Sniff', 'United States', 'Like All Fives, and the first double keeps counting.'],
    fivesThrees: ['Fives and Threes', 'British pubs', 'Score fives and threes, and land exactly on 61.'],
  } satisfies Record<GameId, [string, string, string]>,
  optionNames: {
    teams: 'Play in teams', target: 'Play to', handScore: 'Tiles that count', winLead: 'Who leads the next hand',
    firstLead: 'Who leads the first hand', blockedBy: 'Who wins a blocked hand', blockedTie: 'Tied blocked hand',
    capicua: 'Capicúa', capicuaSameEnds: 'Capicúa also when both ends match', chuchazo: 'Chuchazo (going out with 0-0)',
    doubleOut: 'Going out with a double', paseCorrido: 'Everyone passes and you play again',
    paseSalida: 'Opening tile makes the next player pass', passFirst: 'Making the next player pass',
    bonusCanWin: 'A bonus can win the match', redealDoubles: 'Deal again with this many doubles',
    draw: 'Drawing', reserve: 'Tiles that stay in the boneyard', exact: 'Land exactly on the target',
    outBonus: 'Point for going out', keyBone: 'Extra point for the key tile', cedeLead: 'You may let your partner lead',
    tieStake: 'Hand after a tie',
  } as Partial<Record<keyof Rules, string>>,
  optionValues: {
    redealDoubles: { 0: 'Never' },
    handScore: { all: 'All four hands', losers: "Only the losers'" },
    winLead: { winner: 'The winner', rotate: 'The next player' },
    firstLead: { random: 'By lot', highestDouble: 'Highest double' },
    blockedBy: { team: 'Team with fewer pips', player: 'Player with fewest pips', blocker: 'Closer against the next player' },
    blockedTie: { none: 'Nobody', starter: 'Team that led', blocker: 'Team that closed it', nonBlocker: 'Team that did not close it' },
    draw: { forced: 'Only when you cannot play', optional: 'Whenever you like' },
    tieStake: { 1: 'Worth the same', 2: 'Worth double' },
  } as Partial<Record<keyof Rules, Record<string, string>>>,
  none: 'None',
  points: (n: number) => (n === 1 ? '1 point' : `${n} points`),
};

type Text = typeof en;

const es: Text = {
  tagline: 'Dominó gratis para todo el mundo. Sin cuenta y sin anuncios.',
  hero: 'Capicúa es cuando la última ficha pega por las dos puntas. Es la forma más bonita de ganar una mano, y en muchas casas vale más.',
  heroTitle: '¿Qué es una capicúa?',
  playNow: 'Jugar ahora',
  playNowNote: (game) => `${game}, tú y tu compañero contra dos rivales`,
  partner: 'tu compañero',
  rival: 'rival',
  dealing: 'Dando agua',
  slam: '¡Dale duro!',
  yourTable: 'Tu mesa',
  changeTable: 'Cambiar la mesa',
  pickTable: 'Elige tu mesa',
  houseTable: 'La de este juego',
  hostTable: 'La que se puso al abrir la mesa',
  family: 'Nombre pintado en la mesa',
  familyHint: 'Familia Martínez',
  done: 'Listo',
  tableKinds: { scenes: 'Pintadas', flags: 'Banderas', maps: 'Mapas' },
  tables: {
    clasica: 'Clásica pintada', ron: 'Ron con limón', garita: 'La garita', playa: 'Día de playa',
    casitas: 'Casitas de colores', carnaval: 'Máscara de carnaval', coqui: 'El coquí', gallo: 'El gallo',
    flamboyan: 'Flamboyán', papel: 'Papel picado', calzada: 'Copacabana', caoba: 'Caoba con taracea',
    neon: 'Miami de noche', musica: 'Perico ripiao', habana: 'La Habana', tortuga: 'La tortuga', 'flag-dominicana': 'República Dominicana', 'flag-boricua': 'Puerto Rico', 'flag-cubana': 'Cuba',
    'flag-haitiana': 'Haití', 'flag-jamaicana': 'Jamaica', 'flag-colombiana': 'Colombia', 'flag-venezolana': 'Venezuela',
    'flag-panamena': 'Panamá', 'map-dominicana': 'República Dominicana', 'map-boricua': 'Puerto Rico', 'map-cubana': 'Cuba',
    'map-haitiana': 'Haití', 'map-jamaicana': 'Jamaica', 'map-colombiana': 'Colombia', 'map-venezolana': 'Venezuela',
    'map-panamena': 'Panamá', 'map-mexicana': 'México', 'map-brasilena': 'Brasil',
  },
  bang: '¡PLAF!',
  skip: 'Saltar el reparto',
  whatPlayed: (n) => `Lo que ha jugado ${n}`,
  played: (n) => `${n} jugó`,
  youPlayed: 'Tú jugaste',
  nothingYet: 'Todavía nada',
  lacks: (list) => `Pasó a: ${list}`,
  finale: { capicua: '¡Capicúa!', blocked: '¡Tranque!', out: '¡Dominó!' },
  tempo: 'Ritmo de la mesa',
  tempos: { calm: 'Tranquilo', normal: 'Normal', fast: 'Rápido' },
  pickGame: 'Elige un juego',
  continueMatch: 'Seguir tu partida',
  joinTitle: '¿Tienes un código de mesa?',
  joinCode: 'Código de la mesa',
  join: 'Entrar',
  back: 'Volver',
  players: 'Jugadores',
  bots: 'Bots',
  easy: 'Fácil',
  normal: 'Normal',
  playBots: 'Jugar contra bots',
  playOnline: 'Crear una mesa en línea',
  options: 'Reglas de la casa',
  reset: 'Volver a las reglas de siempre',
  howItWorks: 'Cómo se juega',
  on: 'Sí',
  off: 'No',
  you: 'Tú',
  us: 'Nosotros',
  them: 'Ellos',
  target: (n) => `a ${n}`,
  yourTurn: 'Te toca',
  turnOf: (n) => `${n} está pensando`,
  chooseEnd: 'Toca la punta donde va',
  mustPlay: 'Esta ficha abre la mano',
  leads: (n) => `Sale ${n}`,
  pass: 'Paso',
  draw: 'Robar una ficha',
  drew: (n) => `Robó ${n}`,
  boneyard: (n) => `Pozo: ${n}`,
  cede: 'Que salga mi compañero',
  ceded: 'Sal tú',
  redeal: 'Había demasiados dobles en una mano y se repartió de nuevo.',
  tilesLeft: (n) => (n === 1 ? '1 ficha' : `${n} fichas`),
  hand: (n) => `Mano ${n}`,
  nextHand: 'Siguiente mano',
  waitingNext: 'Esperando la siguiente mano',
  playAgain: 'Jugar otra vez',
  leave: 'Dejar la mesa',
  leaveOnline: 'Si te vas, un bot toma tu puesto.',
  leaveAsk: 'Tu partida queda guardada. Puedes seguirla desde el inicio.',
  stay: 'Seguir jugando',
  menu: 'Menú',
  sound: 'Sonido',
  language: 'Idioma',
  rulesOf: 'Reglas',
  close: 'Cerrar',
  wonHand: (n) => `${n} ganó la mano`,
  youWonHand: 'Ganaste la mano',
  weWonHand: 'Tu equipo ganó la mano',
  theyWonHand: 'El otro equipo ganó la mano',
  tie: 'Nadie ganó esta mano',
  blocked: 'Tranque: nadie podía jugar.',
  reachedTarget: 'Se llegó a la meta durante la mano.',
  matchWon: 'Ganaste la partida',
  matchWonTeam: 'Tu equipo ganó la partida',
  matchLost: (n) => `${n} ganó la partida`,
  matchLostTeam: 'El otro equipo ganó la partida',
  shutout: 'Lisa: el otro lado no hizo ni un punto.',
  notPaid: 'no cuenta',
  noPoints: 'Sin puntos en esta mano.',
  left: 'Fichas que quedaron',
  total: 'Total',
  tileName: (a, b) => `${a}-${b}`,
  playTile: (t) => `Jugar ${t}`,
  cannotPlay: (t) => `${t}, ahora no se puede jugar`,
  endOption: (n) => `Jugar en la punta del ${n}`,
  board: (ends) => `Mesa. Puntas abiertas: ${ends}`,
  emptyBoard: 'Mesa. Todavía no hay fichas',
  saidPlay: (n, t) => `${n}: ${t}`,
  saidPass: (n) => `${n} pasa`,
  openEnds: (n) => `Las puntas suman ${n}`,
  source: 'Código fuente',
  licence: 'Software libre, AGPL-3.0',
  groups: { latin: 'América Latina y el Caribe', brazil: 'Brasil', classic: 'Clásicos', points: 'Puntos mientras juegas' },
  seat: (n) => `Jugador ${n}`,
  nickname: 'Tu nombre',
  createTable: 'Crear la mesa',
  invite: 'Invita a tu gente',
  copyLink: 'Copiar el enlace',
  copied: 'Copiado',
  share: 'Compartir',
  code: 'Código',
  seats: 'Puestos',
  emptySeat: 'Libre. Aquí juega un bot',
  host: 'anfitrión',
  start: 'Empezar',
  waitingHost: 'Esperando a que empiece el anfitrión',
  sitDown: 'Sentarme',
  timer: 'Tiempo por turno',
  seconds: (n) => `${n} s`,
  connecting: 'Conectando',
  reconnecting: 'Se perdió la conexión. Intentando de nuevo',
  away: 'ausente',
  playedForYou: 'Se acabó el tiempo y se jugó una ficha por ti.',
  react: 'Decir algo',
  toWhom: '¿Para quién?',
  toSomeone: 'Con cariño, para alguien',
  toPartner: 'Para tu compañero',
  toTable: 'Para toda la mesa',
  showReactions: 'Reacciones',
  ha: 'JA',
  tableFull: 'Esta mesa está llena.',
  tableMissing: 'Esta mesa no existe o ya cerró.',
  brokenTable: 'Algo salió mal en esta mesa.',
  playedFor: (n) => `Se acabó el tiempo y se jugó una ficha por ${n}.`,
  takeSeat: 'Sentarme aquí',
  joinNextHand: 'Están en medio de una mano. Tú entras en la próxima.',
  otherTab: 'Abriste esta mesa en otro lugar.',
  quotaTitle: 'Las mesas en línea se llenaron por hoy',
  quotaBody: (time) => `Capicúa usa un servidor gratis con un límite diario. A las ${time} las mesas abren de nuevo. Mientras tanto puedes jugar contra bots.`,
  offlineTitle: 'No hay conexión con el servidor',
  offlineBody: 'Revisa tu conexión. Contra bots puedes jugar sin internet.',
  tryAgain: 'Intentar de nuevo',
  startPage: 'Inicio',
  reactions: {
    chancleta: '¡Chancletazo!', tomate: '¡Buuuu!', violin: 'Ay, qué pena…', beso: 'Sin rencor, mi amor', cafe: 'Toma, pa’ que despiertes', curita: 'Sana, sana…', ojos: 'Te estoy velando',
    choque: '¡Ese es mi compañero!', abrazo: 'Ven acá, un abrazo', vela: 'Te prendí una velita', medalla: 'Te la ganaste', lentes: 'Toma, pa’ que veas', sofa: 'Hoy duermes en el sofá', burro: 'Me duele la espalda de cargarte', perdon: 'Perdón, fue sin querer…',
    candela: '¡Estoy que ardo!', risa: '¡Ja, ja, ja!', lagrimas: '¡Esto es un abuso!', palomitas: 'Se puso bueno esto', caracol: '¿Pa’ hoy o pa’ mañana?', abanico: 'Así se juega, mi amor', gallo: 'Aquí canto yo', corona: 'Saluden a la realeza',
  },
  kinds: {
    hand: 'Mano', ends: 'Puntas', out: 'Terminó', capicua: 'Capicúa', chuchazo: 'Chuchazo (terminó con el 0-0)',
    doubleOut: 'Terminó con un doble', paseCorrido: 'Pase corrido', paseSalida: 'Pase de salida',
    pass: 'Los hizo pasar', firstHand: 'Premio de primeras manos', penalty: 'Fichas propias',
  },
  games: {
    dominicano: ['Dominicano', 'República Dominicana', 'Parejas a 200, con capicúa y premios por pase.'],
    boricua200: ['Boricua 200', 'Puerto Rico', 'Parejas a 200. Cuentan todas las fichas que quedan.'],
    boricua500: ['Boricua 500', 'Puerto Rico', 'Parejas a 500, con premios grandes en las primeras manos.'],
    venezolano: ['Venezolano', 'Venezuela', 'Parejas a 100. La salida va rotando.'],
    mexicano: ['Mexicano', 'México', 'Parejas a 100. El tranque empatado es de quien salió.'],
    colombiano: ['Colombiano', 'Colombia', 'Parejas a 100. El tranque empatado es de quien trancó.'],
    internacional: ['Internacional', 'Federación y España', 'Parejas a 200. La salida va rotando.'],
    cubano: ['Cubano', 'Cuba y Miami', 'Doble nueve, diez fichas cada uno, quince fuera.'],
    jamaican: ['Jamaiquino', 'Jamaica', 'Gana seis manos seguidas. Si pierdes una, empiezas de cero.'],
    haitian: ['Haitiano', 'Haití', 'El primero que llegue a cuatro. El dekabès vale doble.'],
    batida: ['Batida', 'Brasil', 'El primero que llegue a seis. Los puntos dependen de cómo termines.'],
    ponta5: ['Ponta de 5', 'Amazonas, Brasil', 'Puntos cuando las puntas suman un múltiplo de cinco.'],
    block: ['Bloqueo', 'En todas partes', 'El más sencillo. Si no puedes jugar, pasas.'],
    draw: ['Robar', 'En todas partes', 'Si no puedes jugar, robas hasta poder.'],
    allFives: ['All Fives', 'Estados Unidos', 'También llamado Muggins. Múltiplos de cinco en cuatro puntas.'],
    sniff: ['Sniff', 'Estados Unidos', 'Como All Fives, y el primer doble sigue contando.'],
    fivesThrees: ['Cincos y treses', 'Pubs británicos', 'Suma cincos y treses, y cae justo en 61.'],
  },
  optionNames: {
    teams: 'Jugar en parejas', target: 'Se juega a', handScore: 'Fichas que cuentan', winLead: 'Quién sale en la siguiente mano',
    firstLead: 'Quién sale en la primera mano', blockedBy: 'Quién gana un tranque', blockedTie: 'Tranque empatado',
    capicua: 'Capicúa', capicuaSameEnds: 'Capicúa también con las dos puntas iguales', chuchazo: 'Chuchazo (terminar con el 0-0)',
    doubleOut: 'Terminar con un doble', paseCorrido: 'Pase corrido', paseSalida: 'Pase de salida',
    passFirst: 'Hacer pasar al siguiente', bonusCanWin: 'Se puede ganar con un premio',
    redealDoubles: 'Repartir de nuevo con estos dobles', draw: 'Robar', reserve: 'Fichas que se quedan en el pozo',
    exact: 'Caer justo en la meta', outBonus: 'Punto por terminar', keyBone: 'Punto extra por la ficha clave',
    cedeLead: 'Puedes dejar salir a tu compañero', tieStake: 'Mano después de un empate',
  },
  optionValues: {
    redealDoubles: { 0: 'Nunca' },
    reserve: { 0: 'Ninguna' },
    handScore: { all: 'Las de los cuatro', losers: 'Solo las de los perdedores' },
    winLead: { winner: 'Quien ganó', rotate: 'El siguiente jugador' },
    firstLead: { random: 'Al azar', highestDouble: 'El doble más alto' },
    blockedBy: { team: 'La pareja con menos puntos', player: 'El jugador con menos puntos', blocker: 'Quien trancó contra el siguiente' },
    blockedTie: { none: 'Nadie', starter: 'La pareja que salió', blocker: 'La pareja que trancó', nonBlocker: 'La pareja que no trancó' },
    draw: { forced: 'Solo si no puedes jugar', optional: 'Cuando quieras' },
    tieStake: { 1: 'Vale igual', 2: 'Vale doble' },
  },
  none: 'Nada',
  points: (n) => (n === 1 ? '1 punto' : `${n} puntos`),
};

export const TEXT: Record<Lang, Text> = { en, es };
export type { Text };

export function detectLang(): Lang {
  const saved = localStorage.getItem('capicua.lang');
  if (saved === 'en' || saved === 'es') return saved;
  return navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en';
}

const list = (n: number[], and: string): string => `${n.slice(0, -1).join(', ')} ${and} ${n.at(-1)}`;

/** Writes the rules of a table as short sentences, from the same data the engine plays by. */
export function describeRules(r: Rules, lang: Lang): string[] {
  const es = lang === 'es';
  const say = (e: string, s: string) => (es ? s : e);
  const out: string[] = [];
  const who = r.teams ? say('Four players in two teams; partners sit opposite.', 'Cuatro jugadores en dos parejas; los compañeros se sientan de frente.')
    : say(`${r.players} players, each on their own.`, `${r.players} jugadores, cada uno por su cuenta.`);
  out.push(who);
  const set = r.maxPip === 9 ? 55 : 28;
  const spare = set - r.players * r.handSize;
  out.push(say(`Double-${r.maxPip === 9 ? 'nine' : 'six'} set, ${r.handSize} tiles each.`, `Juego de doble ${r.maxPip === 9 ? 'nueve' : 'seis'}, ${r.handSize} fichas cada uno.`)
    + (spare === 0 ? '' : r.draw === 'none' ? say(` The other ${spare} stay face down.`, ` Las otras ${spare} quedan boca abajo.`) : say(` The other ${spare} are the boneyard.`, ` Las otras ${spare} forman el pozo.`)));
  out.push(r.direction === 'ccw' ? say('Play goes to the right.', 'Se juega hacia la derecha.') : say('Play goes to the left.', 'Se juega hacia la izquierda.'));
  if (r.redealDoubles) out.push(say(`If someone is dealt ${r.redealDoubles} doubles, the tiles are dealt again.`, `Si a alguien le tocan ${r.redealDoubles} dobles, se reparte de nuevo.`));

  const later = r.winLead === 'winner'
    ? say('After that, whoever won the last hand leads any tile.', 'Después sale quien ganó la última mano, con cualquier ficha.')
    : say('After that, the lead passes to the next player.', 'Después la salida pasa al siguiente jugador.');
  out.push((r.firstLead === 'highestDouble'
    ? say('The highest double opens the first hand.', 'El doble más alto abre la primera mano.')
    : say('The first lead is drawn by lot.', 'La primera salida es al azar.')) + ' ' + later);
  if (r.blockedLead !== r.winLead) out.push(r.blockedLead === 'random'
    ? say('After a blocked hand, the lead is drawn by lot again.', 'Después de un tranque, la salida vuelve a ser al azar.')
    : say('After a blocked hand, the highest double leads.', 'Después de un tranque sale el doble más alto.'));
  if (r.goal === 'streak' && r.streakReset === 'both') out.push(say('When a loss wipes out the score, the highest double leads.', 'Cuando una derrota borra los puntos, sale el doble más alto.'));
  if ((r.blockedTie === 'none' || r.blockedTie === 'split') && r.tieLead !== r.blockedLead) out.push({
    rotate: say('After a tie, the next player leads.', 'Después de un empate sale el siguiente jugador.'),
    same: say('After a tie, the same player leads again.', 'Después de un empate vuelve a salir el mismo jugador.'),
    highestDouble: say('After a tie, the highest double leads.', 'Después de un empate sale el doble más alto.'),
    random: say('After a tie, the lead is drawn by lot.', 'Después de un empate, la salida es al azar.'),
    otherTeam: say('After a tie, the team that did not lead opens, with its lightest hand.', 'Después de un empate sale la pareja que no había salido, con el jugador que tenga menos puntos.'),
    winner: '',
  }[r.tieLead]);
  if (r.cedeLead) out.push(say('The winner may let their partner lead instead.', 'Quien ganó puede dejar que salga su compañero.'));

  if (r.draw === 'none') out.push(say('If you have a tile that fits, you must play it. If not, you pass.', 'Si tienes una ficha que sirve, tienes que jugarla. Si no, pasas.'));
  else {
    out.push(say('If nothing fits, you draw until something does.', 'Si no te sirve ninguna, robas hasta que te sirva una.')
      + (r.reserve ? say(` The last ${r.reserve === 1 ? 'tile stays' : '2 tiles stay'} in the boneyard.`, ` ${r.reserve === 1 ? 'La última ficha se queda' : 'Las últimas 2 se quedan'} en el pozo.`) : ''));
    if (r.draw === 'optional') out.push(say('You may also draw when you could play.', 'También puedes robar aunque puedas jugar.'));
  }
  if (r.layout !== 'line') out.push(say('The first double opens four ways: first its two sides, then its two tips.', 'El primer doble se abre en cuatro: primero los dos lados y después las dos cabezas.'));
  if (r.layout === 'sniff') out.push(say('The tips of that double keep counting until they are covered.', 'Las cabezas de ese doble siguen contando hasta que se tapan.'));
  if (r.inPlay === 'fives') out.push(say('After each play, add up the open ends. A multiple of five scores that many points. Doubles count both halves.', 'Después de cada jugada se suman las puntas. Si dan un múltiplo de cinco, esos son tus puntos. Los dobles cuentan por las dos mitades.'));
  if (r.inPlay === 'fivesThrees') out.push(say('After each play, add up the two ends. You score one point for every five and every three that divide the total exactly, so 15 scores 8. Doubles count both halves.', 'Después de cada jugada se suman las dos puntas. Ganas un punto por cada cinco y cada tres que caben justos en el total, así que 15 vale 8. Los dobles cuentan por las dos mitades.'));

  if (r.handEnd === 'teamOut' && r.teams) out.push(say('The hand ends when both partners of a team are out, or nobody can play.', 'La mano termina cuando los dos de una pareja se quedan sin fichas, o cuando nadie puede jugar.'));
  else out.push(say('The hand ends when someone plays their last tile, or nobody can play.', 'La mano termina cuando alguien juega su última ficha, o cuando nadie puede jugar.'));

  const scores: Record<Rules['handScore'], string> = {
    all: say('The winners score the pips on every tile left, their own included.', 'Los ganadores suman los puntos de todas las fichas que quedan, también las suyas.'),
    losers: say('The winners score the pips left in the other hands.', 'Los ganadores suman los puntos que les quedan a los demás.'),
    losersMinusOwn: say('The winner scores the pips left in the other hands, minus their own, and never less than zero.', 'El ganador suma los puntos que les quedan a los demás, menos los suyos, y nunca menos de cero.'),
    units: r.keyBone ? say('Winning a hand is worth 1.', 'Ganar una mano vale 1.')
      : say(`Going out is worth ${r.units[0]}; with a double, ${r.units[1]}; with a tile that fits both ends, ${r.units[2]}; with a double that fits both ends, ${r.units[3]}. A blocked hand is worth 1.`,
        `Terminar vale ${r.units[0]}; con un doble, ${r.units[1]}; con una ficha que pega por las dos puntas, ${r.units[2]}; con un doble que pega por las dos puntas, ${r.units[3]}. Un tranque vale 1.`),
    ownPenalty: say('When the hand ends, everyone loses the pips left in their own hand.', 'Al terminar la mano, cada uno pierde los puntos que le quedan.'),
    none: say('Tiles left in hand are worth nothing.', 'Las fichas que quedan no valen nada.'),
  };
  out.push(scores[r.handScore]);
  if (r.keyBone) out.push(say('It is worth 2 if your last tile was the only one left that could be played, fits both ends and is not a double.', 'Vale 2 si tu última ficha era la única que todavía se podía jugar, pega por las dos puntas y no es doble.'));
  if (r.tieStake === 2) out.push(say('The hand after a tied hand is worth double.', 'La mano después de un empate vale doble.'));
  if (r.rounding === 'nearest5') out.push(say('Pips are rounded to the nearest five.', 'Los puntos se redondean al cinco más cercano.'));
  if (r.rounding === 'down5') out.push(say('Pips are rounded down to a multiple of five.', 'Los puntos se redondean hacia abajo a un múltiplo de cinco.'));
  if (r.rounding === 'down10') out.push(say('Pips are rounded down to a multiple of ten.', 'Los puntos se redondean hacia abajo a un múltiplo de diez.'));

  if (r.handScore !== 'none' && r.handScore !== 'ownPenalty') {
    const by = !r.teams ? say('A blocked hand goes to the player with the fewest pips.', 'Un tranque lo gana quien tenga menos puntos.')
      : { team: say('A blocked hand goes to the team with fewer pips.', 'Un tranque lo gana la pareja con menos puntos.'),
          player: say('A blocked hand goes to the team of the player with the fewest pips.', 'Un tranque lo gana la pareja del jugador con menos puntos.'),
          blocker: say('In a blocked hand, whoever closed it is compared with the next player: fewer pips wins for the team.', 'En un tranque se compara a quien trancó con el siguiente jugador: gana la pareja del que tenga menos puntos.') }[r.blockedBy];
    const tie = { none: say('A tie scores nothing.', 'Si empatan, no hay puntos.'), starter: say('A tie goes to the team that led.', 'El empate es de la pareja que salió.'),
      blocker: say('A tie goes to the team that closed it.', 'El empate es de la pareja que trancó.'), nonBlocker: say('A tie goes to the team that did not close it.', 'El empate es de la pareja que no trancó.'),
      split: say('Two tied players share the third one\'s pips.', 'Si dos empatan, se reparten los puntos del tercero.') }[r.blockedTie];
    out.push(`${by} ${tie}`);
  }

  const bonus = (n: number, e: string, s: string) => n && out.push(say(`${e}: ${n}.`, `${s}: ${n}.`));
  bonus(r.outBonus, r.teams ? 'Point when both partners are out' : 'Point for going out', r.teams ? 'Punto cuando los dos compañeros se quedan sin fichas' : 'Punto por terminar');
  bonus(r.capicua, r.capicuaSameEnds ? 'Capicúa, a last tile (not a double) that fits both ends' : 'Capicúa, a last tile (not a double) that fits two different ends',
    r.capicuaSameEnds ? 'Capicúa, una última ficha (que no sea doble) que pega por las dos puntas' : 'Capicúa, una última ficha (que no sea doble) que pega por dos puntas distintas');
  bonus(r.chuchazo, 'Chuchazo, going out with 0-0', 'Chuchazo, terminar con el 0-0');
  bonus(r.doubleOut, 'Going out with a double', 'Terminar con un doble');
  bonus(r.paseCorrido, 'Pase corrido, when the other three pass and you play again', 'Pase corrido, cuando los otros tres pasan y juegas otra vez');
  bonus(r.paseSalida, 'Pase de salida, when the opening tile makes the next player pass but not your partner', 'Pase de salida, cuando la primera ficha hace pasar al siguiente pero no a tu compañero');
  if (r.passFirst) out.push(r.passFirst === r.passNext
    ? say(`Making the next player pass: ${r.passFirst}.`, `Hacer pasar al siguiente: ${r.passFirst}.`)
    : say(`Making the next player pass: ${r.passFirst} the first time in the match, then ${r.passNext}.`, `Hacer pasar al siguiente: ${r.passFirst} la primera vez en la partida y después ${r.passNext}.`));
  if (r.passFirst && r.paseCorrido) out.push(say('Making all three pass pays only the pase corrido.', 'Si pasan los tres, solo se paga el pase corrido.'));
  if (r.firstHands.length) out.push(say(`Winning hands 1 to 4 pays ${list(r.firstHands, 'and')} extra, unless the hand is blocked.`, `Ganar las manos 1 a 4 paga ${list(r.firstHands, 'y')} más, si no hay tranque.`));
  const hasBonus = r.capicua || r.chuchazo || r.paseCorrido || r.paseSalida || r.passFirst || r.doubleOut;
  if (hasBonus && !r.bonusCanWin) out.push(say('A bonus that would reach the target is not counted.', 'Un premio que haría llegar a la meta no cuenta.'));

  if (r.goal === 'streak') out.push(r.streakReset === 'both'
    ? say(`Win ${r.target} points in a row to win the match. Lose a hand and both sides go back to zero.`, `Gana ${r.target} puntos seguidos para ganar la partida. Si pierdes una mano, las dos parejas vuelven a cero.`)
    : say(`First to ${r.target} wins the match. Whoever loses a hand goes back to zero.`, `Gana la partida quien llegue a ${r.target}. Quien pierde una mano vuelve a cero.`));
  else out.push(r.exact
    ? say(`First to land exactly on ${r.target} wins. Points that would go over are not counted.`, `Gana quien caiga justo en ${r.target}. Los puntos que se pasan no cuentan.`)
    : r.winCheck === 'immediate'
      ? say(`First to ${r.target} wins the match, even in the middle of a hand.`, `Gana la partida quien llegue a ${r.target}, aunque sea en medio de una mano.`)
      : say(`The match ends after a hand that leaves someone with ${r.target} or more. The higher score wins.`, `La partida termina después de una mano en la que alguien tenga ${r.target} o más. Gana quien tenga más puntos.`));
  return out;
}
