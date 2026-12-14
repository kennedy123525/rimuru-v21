const heist = require('../lib/heist');
const economy = require('../lib/economy');
const { numberOf } = require('../lib/jid');

function targetOf(ctx) {
  const n = [ctx.ctxInfo?.participant, ...(ctx.mentioned || [])].filter(Boolean).map(numberOf)[0];
  return n || null;
}

module.exports = [
  {
    name: 'heist', category: 'ECONOMY', menu: ['heist start (reply or tag)', 'heist join'],
    run: async (ctx) => {
      if (!ctx.isGroup) return ctx.reply('Groups only.');
      const sub = (ctx.args[0] || '').toLowerCase();

      if (sub === 'join') {
        const res = heist.join(ctx.jid, ctx.senderNum);
        if (!res.ok) return ctx.reply(res.reason);
        return ctx.reply(`🤝 You joined the heist! (${res.count} in the crew)`);
      }

      if (sub === 'start') {
        const targetNum = targetOf(ctx);
        if (!targetNum) return ctx.reply('Reply to the target or tag them: .heist start @user');

        const check = heist.canStart(ctx.senderNum, targetNum, ctx.jid);
        if (!check.ok) return ctx.reply(check.reason);

        heist.start(ctx.jid, ctx.senderNum, targetNum, async (result) => {
          if (!result.success) {
            return ctx.sock.sendMessage(ctx.jid, {
              text: `🚔 The heist failed! The crew (${result.crew.length}) got nothing this time.`,
            });
          }
          const mentions = result.crew.map((n) => `${n}@s.whatsapp.net`);
          return ctx.sock.sendMessage(ctx.jid, {
            text: `💰 *HEIST SUCCESSFUL!*\n\nThe crew hit the target's bank for ¥${result.total}!\nEach of the ${result.crew.length} members got ¥${result.each}.`,
            mentions,
          });
        });

        return ctx.reply(
          `🚨 *HEIST STARTED!*\n\nTarget's bank will be hit. Others have 2 minutes to join with *.heist join*.`
        );
      }

      return ctx.reply('Usage: .heist start (reply or tag) / .heist join');
    },
  },
];