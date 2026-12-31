const guild = require('../lib/guild');

module.exports = [
  {
    name: 'rest', category: 'GAMES', menu: ['rest'],
    run: (ctx) => {
      const r = guild.rest(ctx.senderNum);
      return ctx.reply(r.ok ? `😴 You rested. Mana restored to ${r.mana}.` : r.reason);
    },
  },
];