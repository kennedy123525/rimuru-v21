const settings = require('../lib/settings');
const { numberOf } = require('../lib/jid');

// True if the sender is a group admin or an owner.
async function canUse(ctx) {
  if (ctx.isOwner) return true;
  if (!ctx.isGroup) return false;
  try {
    const meta = await ctx.sock.groupMetadata(ctx.jid);
    return meta.participants.some(
      (p) =>
        p.admin &&
        [p.id, p.lid, p.phoneNumber].filter(Boolean).map(numberOf).includes(ctx.senderNum)
    );
  } catch {
    return false;
  }
}

function targetsOf(ctx) {
  return [...new Set([ctx.ctxInfo?.participant, ...(ctx.mentioned || [])].filter(Boolean).map(numberOf))];
}

module.exports = [
  {
    name: 'jail', category: 'ADMIN', menu: ['jail'],
    run: async (ctx) => {
      if (!ctx.isGroup) return ctx.reply('Groups only.');
      if (!(await canUse(ctx))) return ctx.reply('Admins only.');

      const targets = targetsOf(ctx);
      if (!targets.length) return ctx.reply('Quote or tag the person you want jailed.');

      const safe = targets.filter((n) => !settings.isOwner(n));
      if (!safe.length) return ctx.reply("I'm not jailing an owner.");

      settings.addJailed(ctx.jid, safe);
      return ctx.reply("Jailed. I'll delete everything they send here until you say .unjail. I need to be a group admin for that.");
    },
  },
  {
    name: 'unjail', category: 'ADMIN', menu: ['unjail'],
    run: async (ctx) => {
      if (!ctx.isGroup) return ctx.reply('Groups only.');
      if (!(await canUse(ctx))) return ctx.reply('Admins only.');

      const targets = targetsOf(ctx);
      if (!targets.length) return ctx.reply('Quote or tag the person you want freed.');

      settings.removeJailed(ctx.jid, targets);
      return ctx.reply('Freed. They can talk again.');
    },
  },
];