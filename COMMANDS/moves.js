const spells = require('../lib/spells');
const guild = require('../lib/guild');

const TECHS = ['quick slash', 'cross cut', 'moon fang', 'dragon cleave', 'void edge', 'heaven splitter'];

module.exports = [
  {
    name: 'move', aliases: ['moves', 'skills'], category: 'ECONOMY', menu: ['move'],
    run: (ctx) => {
      const level = guild.upgradeLevel(ctx.senderNum, 'sword');
      const swords = TECHS.slice(0, level + 1)
        .map((name, i) => `⚔️ .tech ${name} (+${i * 20})`);
      const magic = spells.unlocked(ctx.senderNum)
        .map((s) => `✨ .magic ${s.name} (+${spells.power(s)})`);
      return ctx.reply(
        `📜 *YOUR MOVES*\n\n` +
        `🗡️ *Sword* (level ${level})\n${swords.join('\n')}\n\n` +
        `🔮 *Magic*\n${magic.join('\n') || 'No spells yet. See .shop learn'}\n\n` +
        `Quest: .attack .magic .defend .flee\n` +
        `Duel: .strike .magic .forfeit\n` +
        `Dungeon: .hit .cast\n` +
        `Arena: .tech .spell`);
    },
  },
];