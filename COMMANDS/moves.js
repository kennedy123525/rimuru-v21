const spells = require('../lib/spells');
const guild = require('../lib/guild');

module.exports = [
  {
    name: 'move', aliases: ['moves', 'skills'], category: 'GAMES', menu: ['move'],
    run: (ctx) => {
      const list = spells.unlocked(ctx.senderNum)
        .map((s) => `✨ .magic ${s.name} (+${spells.power(s)})`);
      const sword = guild.upgradeLevel(ctx.senderNum, 'sword');
      return ctx.reply(
        `📜 *Your moves*\n\nQuest: .attack .defend .flee\nDuel: .strike .blast .forfeit\n` +
        `Sword level: ${sword} (+${sword * 20})\n\n${list.join('\n') || 'No spells yet. See .shop learn.'}`);
    },
  },
];