const economy = require('../lib/economy');

function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

module.exports = [
  {
    name: 'coinflip', aliases: ['flip'], category: 'ECONOMY', menu: ['coinflip <amount> <heads/tails>'],
    run: (ctx) => {
      const [amtStr, guess] = ctx.argText.trim().split(/\s+/);
      const amount = parseInt(amtStr, 10);
      if (!amount || amount <= 0) return ctx.reply('Usage: .coinflip <amount> heads/tails');
      const g = (guess || '').toLowerCase();
      if (!['heads', 'tails'].includes(g)) return ctx.reply('Usage: .coinflip <amount> heads/tails');

      const taken = economy.removeMoney(ctx.senderNum, amount);
      if (taken < amount) { if (taken) economy.addMoney(ctx.senderNum, taken); return ctx.reply(`You only have ¥${taken}.`); }

      const result = pick(['heads', 'tails']);
      if (result === g) {
        economy.addMoney(ctx.senderNum, amount * 2);
        return ctx.reply(`🪙 It's *${result}*! You won ¥${amount * 2}!`);
      }
      return ctx.reply(`🪙 It's *${result}*. You lost ¥${amount}.`);
    },
  },
  {
    name: 'slots', category: 'ECONOMY', menu: ['slots <amount>'],
    run: (ctx) => {
      const amount = parseInt(ctx.argText, 10);
      if (!amount || amount <= 0) return ctx.reply('Usage: .slots <amount>');

      const taken = economy.removeMoney(ctx.senderNum, amount);
      if (taken < amount) { if (taken) economy.addMoney(ctx.senderNum, taken); return ctx.reply(`You only have ¥${taken}.`); }

      const symbols = ['🍒', '🍋', '🍇', '💎', '7️⃣'];
      const roll = [pick(symbols), pick(symbols), pick(symbols)];
      const line = roll.join(' | ');

      let winnings = 0;
      if (roll[0] === roll[1] && roll[1] === roll[2]) {
        winnings = roll[0] === '7️⃣' ? amount * 10 : amount * 5;
      } else if (roll[0] === roll[1] || roll[1] === roll[2] || roll[0] === roll[2]) {
        winnings = Math.floor(amount * 1.5);
      }

      if (winnings > 0) {
        economy.addMoney(ctx.senderNum, winnings);
        return ctx.reply(`🎰 [ ${line} ]\n\nYou won ¥${winnings}!`);
      }
      return ctx.reply(`🎰 [ ${line} ]\n\nNo match. You lost ¥${amount}.`);
    },
  },
  {
    name: 'lottery', category: 'ECONOMY', menu: ['lottery <amount>'],
    run: (ctx) => {
      const amount = parseInt(ctx.argText, 10);
      if (!amount || amount <= 0) return ctx.reply('Usage: .lottery <amount> (your ticket price)');

      const taken = economy.removeMoney(ctx.senderNum, amount);
      if (taken < amount) { if (taken) economy.addMoney(ctx.senderNum, taken); return ctx.reply(`You only have ¥${taken}.`); }

      const win = Math.random() < 0.1; // 10% chance
      if (win) {
        const prize = amount * 8;
        economy.addMoney(ctx.senderNum, prize);
        return ctx.reply(`🎟️ *WINNER!* Your ticket hit! You won ¥${prize}!`);
      }
      return ctx.reply(`🎟️ No luck this time. Your ¥${amount} ticket didn't win.`);
    },
  },
];