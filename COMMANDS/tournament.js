const guild = require('../lib/guild');
const economy = require('../lib/economy');
const spells = require('../lib/spells');

const PRIZE = { 4: 10000, 8: 25000 };
const games = new Map(); // one tournament per chat

const tag = (p) => `@${p.jid.split('@')[0]}`;
const rand = (n) => Math.floor(Math.random() * n);
const say = (g, text, players = []) =>
  g.sock.sendMessage(g.chat, { text, mentions: players.map((p) => p.jid) }).catch(() => {});

function arm(g, ms, fn) {
  clearTimeout(g.timer);
  g.timer = setTimeout(fn, ms);
}

function turnTimer(g) {
  arm(g, 2 * 60 * 1000, () => {
    const m = g.match;
    win(g, m.players[1 - m.turn], `⏱️ ${tag(m.players[m.turn])} took too long.`);
  });
}

function nextMatch(g) {
  if (g.queue.length < 2) {
    if (g.winners.length === 1) {
      const champ = g.winners[0];
      clearTimeout(g.timer);
      games.delete(g.chat);
      economy.addMoney(champ.num, PRIZE[g.size]);
      return say(g, `👑 *CHAMPION:* ${tag(champ)}\nPrize: ¥${PRIZE[g.size]}`, [champ]);
    }
    g.queue = g.winners;
    g.winners = [];
  }
  const players = g.queue.splice(0, 2);
  const hp = players.map((p) => guild.getMember(p.num)?.maxHp || 100);
  g.match = { players, hp, turn: 0, charges: [5, 5] };
  turnTimer(g);
  return say(g, `⚔️ ${tag(players[0])} vs ${tag(players[1])}\n${tag(players[0])} goes first: .tslash or .tmagic <spell>`, players);
}

function win(g, winner, text) {
  g.winners.push(winner);
  g.match = null;
  say(g, `${text}\n🏆 ${tag(winner)} advances!`, [winner]);
  nextMatch(g);
}

function attack(ctx, magic) {
  const g = games.get(ctx.jid);
  const match = g?.match;
  if (!match) return ctx.reply('No tournament match right now.');
  const i = match.turn;
  const me = match.players[i];
  if (me.num !== ctx.senderNum) return ctx.reply("It's not your turn.");
  const m = guild.getMember(me.num);

  let dmg = (m?.gear.weapon ? 25 : 12) + rand(10) + guild.upgradeLevel(me.num, 'sword') * 20;
  let move = 'slash';
  if (magic) {
    const words = (ctx.argText || '').trim().toLowerCase();
    const spell = spells.pick(me.num, words);
    if (!spell) return ctx.reply('Check .move for your spells.');
    if (!match.charges[i]) return ctx.reply('No spells left this match. Use .tslash');
    match.charges[i] -= 1;
    dmg = 25 + rand(15) + spells.power(spell);
    move = spell.name;
  }

  const j = 1 - i;
  const foe = match.players[j];
  match.hp[j] = Math.max(0, match.hp[j] - dmg);
  const text = `${tag(me)} used *${move}*: ${dmg} damage!`;
  if (!match.hp[j]) return win(g, me, text);
  match.turn = j;
  turnTimer(g);
  return say(g, `${text}\n❤️ ${tag(foe)}: ${match.hp[j]} HP\nYour turn!`, [me, foe]);
}

module.exports = [
  {
    name: 'tournament', category: 'GAMES', menu: ['tournament 4|8', 'tournament cancel'],
    run: (ctx) => {
      if (!ctx.isGroup || !ctx.isOwner) return ctx.reply('Only an owner can host, in a group.');
      const arg = (ctx.argText || '').trim().toLowerCase();
      if (arg === 'cancel') {
        clearTimeout(games.get(ctx.jid)?.timer);
        games.delete(ctx.jid);
        return ctx.reply('Tournament cancelled.');
      }
      const size = Number(arg);
      if (!PRIZE[size]) return ctx.reply('Use .tournament 4 or .tournament 8');
      if (games.has(ctx.jid)) return ctx.reply('A tournament is already running.');
      const g = { sock: ctx.sock, chat: ctx.jid, size, queue: [], winners: [], match: null, started: false };
      games.set(ctx.jid, g);
      arm(g, 5 * 60 * 1000, () => {
        games.delete(ctx.jid);
        say(g, 'Not enough players. Tournament cancelled.');
      });
      return ctx.reply(`🏟️ *TOURNAMENT* (${size} players)\nPrize: ¥${PRIZE[size]}\nSend .signup within 5 minutes!`);
    },
  },
  {
    name: 'signup', category: 'GAMES', menu: ['signup'],
    run: async (ctx) => {
      const g = games.get(ctx.jid);
      if (!g || g.started) return ctx.reply('No tournament is open.');
      if (!guild.getMember(ctx.senderNum)) return ctx.reply('Join a guild first.');
      if (g.queue.some((p) => p.num === ctx.senderNum)) return ctx.reply("You're already in.");
      g.queue.push({ num: ctx.senderNum, jid: ctx.sender });
      await ctx.reply(`✅ Signed up (${g.queue.length}/${g.size})`);
      if (g.queue.length === g.size && !g.started) {
        g.started = true;
        g.queue.sort(() => Math.random() - 0.5);
        nextMatch(g);
      }
    },
  },
  { name: 'tslash', category: 'GAMES', menu: ['tslash'], run: (ctx) => attack(ctx, false) },
  { name: 'tmagic', category: 'GAMES', menu: ['tmagic <spell>'], run: (ctx) => attack(ctx, true) },
];