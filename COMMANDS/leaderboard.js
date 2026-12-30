const settings = require('../lib/settings');
const { numberOf } = require('../lib/jid');

module.exports = [
  {
    name: 'top', aliases: ['leaderboard'], category: 'GAMES', menu: ['top'],
    run: async (ctx) => {
      const top = settings.topCards(10);
      if (!top.length) return ctx.reply('Nobody has any cards yet.');

      let members = [];
      if (ctx.isGroup) {
        try { members = (await ctx.sock.groupMetadata(ctx.jid)).participants; } catch (e) {}
      }

      const mentions = [];
      const medals = ['🥇', '🥈', '🥉'];
      const lines = top.map((p, i) => {
        const member = members.find((m) =>
          [m.id, m.lid, m.phoneNumber].filter(Boolean).some((j) => numberOf(j) === p.num));
        let who = `Player ••${p.num.slice(-4)}`;
        if (member) {
          mentions.push(member.id);
          who = `@${member.id.split('@')[0]}`;
        }
        return `${medals[i] || `${i + 1}.`} ${who}: ${p.count} card${p.count === 1 ? '' : 's'}`;
      });

      return ctx.reply(`🏆 *Card Leaderboard*\n\n${lines.join('\n')}`, { mentions });
    },
  },
];