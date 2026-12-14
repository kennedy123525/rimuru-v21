const economy = require('../lib/economy');

function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

function checkFunds(ctx, amount) {
  const penalty = Math.ceil(amount * 1.5);
  if (economy.totalFunds(ctx.senderNum) < penalty) {
    ctx.reply(`¥${penalty} needed (wallet + bank combined) to place this bet.`);
    return null;
  }
  return penalty;
}

module.exports = [
  {
    name: 'coinflip', aliases: ['flip'], category: 'ECONOMY', menu: ['coinflip <amount> <heads/tails>'],
    run: (ctx) => {
      const [amtStr, guess] = ctx.argText.trim().split(/\s+/);
      const amount = parseInt(amtStr, 10);
      if (!amount || amount <= 0) return ctx.reply('Usage: .coinflip <amount> heads/tails');
      const g = (guess || '').toLowerCase();
      if (!['heads', 'tails'].includes(g)) return ctx.reply('Usage: .coinflip <amount> heads/tails');

      const penalty = checkFunds(ctx, amount);
      if (penalty === null) return;

      const result = pick(['heads', 'tails']);
      if (result === g) {
        economy.removeCombined(ctx.senderNum, amount);
        economy.addMoney(ctx.senderNum, amount * 2);
        return ctx.reply(`🪙 It's *${result}*! You won ¥${amount * 2}!`);
      }
      economy.removeCombined(ctx.senderNum, penalty);
      return ctx.reply(`🪙 It's *${result}*. You lost ¥${penalty}.`);
    },
  },
  {
    name: 'slots', category: 'ECONOMY', menu: ['slots <amount>'],
    run: (ctx) => {
      const amount = parseInt(ctx.argText, 10);
      if (!amount || amount <= 0) return ctx.reply('Usage: .slots <amount>');

      const penalty = checkFunds(ctx, amount);
      if (penalty === null) return;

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
        economy.removeCombined(ctx.senderNum, amount);
        economy.addMoney(ctx.senderNum, winnings);
        return ctx.reply(`🎰 [ ${line} ]\n\nYou won ¥${winnings}!`);
      }
      economy.removeCombined(ctx.senderNum, penalty);
      return ctx.reply(`🎰 [ ${line} ]\n\nNo match. You lost ¥${penalty}.`);
    },
  },
  {
    name: 'lottery', category: 'ECONOMY', menu: ['lottery <amount>'],
    run: (ctx) => {
      const amount = parseInt(ctx.argText, 10);
      if (!amount || amount <= 0) return ctx.reply('Usage: .lottery <amount> (your ticket price)');

      const penalty = checkFunds(ctx, amount);
      if (penalty === null) return;

      const win = Math.random() < 0.1; // 10% chance
      if (win) {
        economy.removeCombined(ctx.senderNum, amount);
        const prize = amount * 8;
        economy.addMoney(ctx.senderNum, prize);
        return ctx.reply(`🎟️ *WINNER!* Your ticket hit! You won ¥${prize}!`);
      }
      economy.removeCombined(ctx.senderNum, penalty);
      return ctx.reply(`🎟️ No luck this time. Your ¥${penalty} ticket didn't win.`);
    },
  },
];