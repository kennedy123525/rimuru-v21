const settings = require('../lib/settings');
const { numberOf } = require('../lib/jid');

module.exports = [
  {
    name: 'ignore', category: 'OWNER', menu: ['ignore', 'ignore off'],
    run: (ctx) => {
      if (!ctx.isOwner) return ctx.reply('Owner only.');

      const targets = [
        ...new Set([ctx.ctxInfo?.participant, ...(ctx.mentioned || [])].filter(Boolean).map(numberOf)),
      ];

      if (!targets.length) {
        return ctx.reply('Quote or tag the person.\n\n.ignore = ignore them\n.ignore off = stop ignoring them');
      }

      if ((ctx.argText || '').trim().toLowerCase() === 'off') {
        settings.removeIgnored(targets);
        return ctx.reply("Fine. I'll talk to them again.");
      }

      const safe = targets.filter((n) => !settings.isOwner(n));
      if (!safe.length) return ctx.reply("I'm not ignoring an owner.");
      settings.addIgnored(safe);
      return ctx.reply("Done. I'll ignore them until you say .ignore off.");
    },
  },
];