const guild = require('../lib/guild');
const economy = require('../lib/economy');

module.exports = [
  {
    name: 'guild', category: 'GUILD', menu: ['guild', 'guild <1-5>'],
    run: (ctx) => {
      const arg = (ctx.argText || '').trim();

      if (!arg) {
        const m = guild.getMember(ctx.senderNum);
        if (!m) {
          const list = Object.entries(guild.BRACKETS)
            .map(([id, [min, max]]) => `Guild ${id}: level ${min}-${max}`)
            .join('\n');
          return ctx.reply(`You're not in a guild yet.\n\n${list}\n\nJoin with .guild <number>`);
        }
        const s = guild.getStats(ctx.senderNum);
        const level = economy.getUser(ctx.senderNum).level;
        return ctx.reply(
          `🏰 Guild ${m.guildId}\nLevel: ${level}\n✅ Quests completed: ${s.questsDone}\n❌ Quests failed: ${s.questsFailed}`
        );
      }

      const guildId = parseInt(arg, 10);
      if (!guildId || !guild.BRACKETS[guildId]) return ctx.reply('Usage: .guild <1-5>');

      const res = guild.joinGuild(ctx.senderNum, guildId);
      if (!res.ok) return ctx.reply(res.reason);
      return ctx.reply(`🏰 Welcome to Guild ${guildId}! HP and mana are full. Wait for a quest to spawn here, then .accept or .join.`);
    },
  },
  {
    name: 'leaveguild', category: 'GUILD', menu: ['leaveguild'],
    run: (ctx) => {
      if (!guild.getMember(ctx.senderNum)) return ctx.reply("You're not in a guild.");
      guild.leaveGuild(ctx.senderNum);
      return ctx.reply('You left your guild.');
    },
  },
];