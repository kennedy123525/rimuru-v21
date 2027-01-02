// dungeon update
const { createStore } = require('../lib/jsonStore');
const store = createStore('dungeon', { chats: [] });
const guild = require('../lib/guild');
const economy = require('../lib/economy');
const spells = require('../lib/spells');

const HOURS_UTC = [7, 11, 15, 19];
const MONSTERS = ['Skeleton Guard', 'Cave Ogre', 'Shadow Knight', 'Bone Dragon', 'Dungeon Lord'];
const runs = new Map(); // one dungeon per chat
let lastKey = '';

const say = (sock, chat, text) => sock.sendMessage(chat, { text }).catch(() => {});
const alive = (n) => (guild.getMember(n)?.hp || 0) > 0;
const rand = (n) => Math.floor(Math.random() * n);

function arm(run, ms, fn) {
  clearTimeout(run.timer);
  run.timer = setTimeout(fn, ms);
}

function end(chat, run) {
  clearTimeout(run.timer);
  runs.delete(chat);
}

function startBoss(sock, chat, run) {
  run.started = true;
  run.boss = MONSTERS[rand(MONSTERS.length)];
  run.max = 600 * run.party.size;
  run.hp = run.max;
  arm(run, 5 * 60 * 1000, () => {
    runs.delete(chat);
    say(sock, chat, '⏱️ The boss got away.');
  });
  say(sock, chat, `👹 *BOSS:* ${run.boss} (${run.hp} HP)\nEveryone use .hit or .cast <spell>`);
}

function open(sock, chat) {
  if (runs.has(chat)) return false;
  const run = { party: new Set(), damage: {}, started: false };
  runs.set(chat, run);
  say(sock, chat, '🏚️ *A DUNGEON has opened!*\nReply .enter within 2 minutes (max 5).');
  arm(run, 2 * 60 * 1000, () => {
    if (!run.party.size) {
      runs.delete(chat);
      return say(sock, chat, '🏚️ Nobody entered. The dungeon closed.');
    }
    startBoss(sock, chat, run);
  });
  return true;
}

function fight(ctx, magic) {
  const run = runs.get(ctx.jid);
  const me = ctx.senderNum;
  if (!run || !run.started || !run.party.has(me)) return ctx.reply("You're not in a dungeon fight.");
  const m = guild.getMember(me);
  if (!m || m.hp <= 0) return ctx.reply("You're down. Use .rest.");

  let dmg;
  let move = 'attack';
  if (magic) {
    const words = (ctx.argText || '').trim().toLowerCase();
    const spell = spells.pick(me, words);
    if (words && !spell) return ctx.reply("You haven't unlocked that. Check .move");
    if (!spell && !m.gear.magic) return ctx.reply('Learn a spell or buy a staff first.');
    if (m.mana < 15) return ctx.reply('Not enough mana (15).');
    guild.setMana(me, m.mana - 15);
    dmg = 25 + rand(15) + (m.gear.magic ? 15 : 0) + spells.power(spell);
    move = spell ? spell.name : 'magic';
  } else {
    dmg = (m.gear.weapon ? 25 : 12) + rand(10) + guild.upgradeLevel(me, 'sword') * 20;
  }

  run.damage[me] = (run.damage[me] || 0) + Math.min(dmg, run.hp);
  run.hp -= dmg;
  let text = `${magic ? '✨' : '⚔️'} ${ctx.pushName || 'You'} used ${move}: ${dmg} damage!`;

  if (run.hp <= 0) {
    const pay = [[5000, 150], [3500, 120], [2500, 100]];
    const ranks = Object.entries(run.damage).sort((a, b) => b[1] - a[1]);
    const lines = ranks.map(([n, done], i) => {
      const [money, ep] = pay[i] || [1500, 70];
      economy.addMoney(n, money);
      economy.addEp(n, ep);
      return `${i + 1}. ••${n.slice(-4)}: ${done} damage, ¥${money} + ${ep} EP`;
    });
    end(ctx.jid, run);
    return ctx.reply(`${text}\n💀 The boss is dead!\n\n${lines.join('\n')}`);
  }

  const taken = 30 + rand(20);
  guild.damage(me, taken);
  text += `\nMonster HP: ${run.hp}/${run.max}\nIt hit back for ${taken}. Your HP: ${guild.getMember(me).hp}`;
  if (![...run.party].some(alive)) {
    end(ctx.jid, run);
    text += '\n☠️ The whole party fell. The dungeon wins.';
  }
  return ctx.reply(text);
}

const commands = [
  {
    name: 'dungeon', category: 'GAMES', menu: ['dungeon on', 'dungeon off'],
    run: (ctx) => {
      if (!ctx.isGroup || !ctx.isOwner) return ctx.reply('Owner only, in a group.');
      const arg = (ctx.argText || '').trim().toLowerCase();
      if (arg !== 'on' && arg !== 'off') return ctx.reply('Use .dungeon on or .dungeon off');
      store.data.chats = store.data.chats.filter((c) => c !== ctx.jid);
      if (arg === 'on') store.data.chats.push(ctx.jid);
      store.save();
      return ctx.reply(`Dungeons are ${arg} in this group.`);
    },
  },
  {
    name: 'enter', category: 'GAMES', menu: ['enter'],
    run: (ctx) => {
      const run = runs.get(ctx.jid);
      if (!run || run.started) return ctx.reply('No dungeon is open to enter.');
      if (!alive(ctx.senderNum)) return ctx.reply('Join a guild or .rest first.');
      if (run.party.has(ctx.senderNum)) return ctx.reply("You're already in.");
      if (run.party.size >= 5) return ctx.reply('The party is full.');
      run.party.add(ctx.senderNum);
      return ctx.reply(`🚪 You entered the dungeon (${run.party.size}/5).`);
    },
  },
  { name: 'hit', category: 'GAMES', menu: ['hit'], run: (ctx) => fight(ctx, false) },
  { name: 'cast', category: 'GAMES', menu: ['cast <spell>'], run: (ctx) => fight(ctx, true) },
  {
    name: 'dungeonspawn', category: 'GAMES', menu: ['dungeonspawn'],
    run: (ctx) => {
      if (!ctx.isGroup || !ctx.isOwner) return ctx.reply('Owner only, in a group.');
      if (!open(ctx.sock, ctx.jid)) return ctx.reply('A dungeon is already open.');
    },
  },
];

commands.start = (getSock) => {
  store.load().catch(() => {});
  setInterval(() => {
    const now = new Date();
    if (!HOURS_UTC.includes(now.getUTCHours()) || now.getUTCMinutes() !== 0) return;
    const key = now.toISOString().slice(0, 13);
    if (key === lastKey) return;
    lastKey = key;
    const sock = getSock();
    if (sock) store.data.chats.forEach((chat) => open(sock, chat));
  }, 30 * 1000);
};

module.exports = commands;