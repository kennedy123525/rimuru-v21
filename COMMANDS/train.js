const economy = require('../lib/economy');

// [EP, chance out of 100]
const REWARDS = [[20, 35], [60, 28], [80, 18], [100, 12], [150, 5], [200, 2]];

function rollEp() {
  let roll = Math.random() * 100;
  return REWARDS.find(([, chance]) => (roll -= chance) < 0)[0];
}

module.exports = [
  {
    name: 'train', category: 'ECONOMY', menu: ['train'],
    run: (ctx) => {
      const left = economy.cooldownLeft(ctx.senderNum, 'train', 20 * 60 * 1000);
      if (left) return ctx.reply(`You're worn out. Train again in ${economy.fmtMs(left)}.`);
      const ep = rollEp();
      economy.addEp(ctx.senderNum, ep);
      economy.setCooldown(ctx.senderNum, 'train');
      const rare = ep === 200 ? '\n🌟 *VERY RARE!*' : '';
      return ctx.reply(`🏋️ Training complete! +${ep} EP${rare}`);
    },
  },
];