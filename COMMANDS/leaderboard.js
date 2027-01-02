const settings = require('../lib/settings');
const economy = require('../lib/economy');
const { numberOf } = require('../lib/jid');

const LINE = '━━━━━━━━━━━━━━';
const MEDALS = ['🥇', '🥈', '🥉'];

async function board(ctx, title, players, detail, footer) {
  let members = [];
  if (ctx.isGroup) {
    try { members = (await ctx.sock.groupMetadata(ctx.jid)).participants; } catch (e) {}
  }
  const mentions = [];
  const rows = players.map((p, i) => {
    const member = members.find((m) =>
      [m.id, m.lid, m.phoneNumber].filter(Boolean).some((j) => numberOf(j) === p.num));
    let who = `Player ••${p.num.slice(-4)}`;
    if (member) {
      mentions.push(member.id);
      who = `@${member.id.split('@')[0]}`;
    }
    return `${MEDALS[i] || `*${i + 1}.*`} ${who}\n┗ ${detail(p)}`;
  });
  return ctx.reply(`👑 ✦ *${title}* ✦ 👑\n${LINE}\n${rows.join('\n')}\n${LINE}\n${footer}`, { mentions });
}

module.exports = [
  {
    name: 'top', aliases: ['leaderboard'], category: 'ECONOMY', menu: ['top', 'top player'],
    run: (ctx) => {
      if ((ctx.argText || '').trim().toLowerCase().startsWith('player')) {
        const players = economy.allUsers()
          .filter((p) => p.level > 1 || p.ep > 0)
          .sort((a, b) => b.level - a.level || b.ep - a.ep)
          .slice(0, 10);
        if (!players.length) return ctx.reply('No players yet.');
        return board(ctx, 'TOP PLAYERS', players,
          (p) => `⚡ Lvl ${p.level} | ✨ ${p.ep} EP`, '🔥 *Keep grinding!* 🔥');
      }
      const top = settings.topCards(10);
      if (!top.length) return ctx.reply('Nobody has any cards yet.');
      return board(ctx, 'TOP COLLECTORS', top, (p) => `🃏 ${p.count} cards`, '✨ *Grab them all!* ✨');
    },
  },
  {
    name: 'rich', category: 'ECONOMY', menu: ['rich'],
    run: (ctx) => {
      const players = economy.allUsers()
        .map((p) => ({ ...p, total: p.money + (p.bank || 0) }))
        .filter((p) => p.total > 0)
        .sort((a, b) => b.total - a.total);
      if (!players.length) return ctx.reply('Everyone is broke.');
      return board(ctx, 'RICH LIST', players,
        (p) => `💰 ¥${p.total.toLocaleString('en-US')}  (👛 ${p.money.toLocaleString('en-US')} | 🏦 ${(p.bank || 0).toLocaleString('en-US')})`,
        '💸 *Richest to poorest* 💸');
    },
  },
];