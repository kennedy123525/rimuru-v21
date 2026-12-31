const { onSpawnStart } = require('../lib/quest-runner');

module.exports = [
  {
    name: 'questspawn', category: 'GAMES', menu: ['questspawn'],
    run: async (ctx) => {
      if (!ctx.isGroup) return ctx.reply('Groups only.');
      if (!ctx.isOwner) return ctx.reply('Owner only.');
      await onSpawnStart(ctx.sock, ctx.jid);
    },
  },
];