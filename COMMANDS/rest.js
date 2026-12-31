const guild = require('../lib/guild');

const resting = new Set();

module.exports = [
  {
    name: 'rest', category: 'GAMES', menu: ['rest'],
    run: (ctx) => {
      const num = ctx.senderNum;
      const m = guild.getMember(num);
      if (!m) return ctx.reply('Join a guild first.');

      if (m.hp >= m.maxHp) {
        const r = guild.rest(num);
        return ctx.reply(r.ok ? `😴 Mana restored to ${r.mana}.` : r.reason);
      }

      if (resting.has(num)) return ctx.reply("You're already resting.");
      resting.add(num);
      guild.rest(num); // mana too, if its cooldown is over

      setTimeout(() => {
        resting.delete(num);
        const now = guild.getMember(num);
        if (!now) return;
        guild.setHp(num, now.maxHp);
        ctx.reply(`❤️ Rest complete! HP: ${now.maxHp}/${now.maxHp}`).catch(() => {});
      }, 2 * 60 * 1000);

      return ctx.reply('😴 Resting... your HP will be full in 2 minutes.');
    },
  },
];