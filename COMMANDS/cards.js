const settings = require('../lib/settings');
const cards = require('../lib/cards');
const { buildCardImage } = require('../lib/cardImage');

module.exports = [
  {
    name: 'cards', category: 'GAMES', menu: ['cards on', 'cards off'],
    run: (ctx) => {
      if (!ctx.isGroup) return ctx.reply('Groups only.');
      if (!ctx.isOwner) return ctx.reply('Owner only.');
      const arg = (ctx.argText || '').trim().toLowerCase();
      if (arg === 'on') {
        settings.setCardChat(ctx.jid, true);
        return ctx.reply('Cards are on. I will drop 3 cards a day here.');
      }
      if (arg === 'off') {
        settings.setCardChat(ctx.jid, false);
        return ctx.reply('Cards are off in this group.');
      }
      return ctx.reply('Use .cards on or .cards off');
    },
  },
  {
    name: 'grab', category: 'GAMES', menu: ['grab'],
    run: (ctx) => {
      const card = settings.getSpawn(ctx.jid);
      if (!card) return ctx.reply('No card to claim right now.');
      settings.setSpawn(ctx.jid, null);
      settings.addCard(ctx.senderNum, { name: card.name, series: card.series, rarity: card.rarity, image: card.image, bio: card.bio });
      return ctx.reply(`✅ ${ctx.pushName || 'You'} claimed *${card.name}* (${card.rarity})!`);
    },
  },
  {
    name: 'mycards', category: 'GAMES', menu: ['mycards'],
    run: (ctx) => {
      const mine = settings.getCards(ctx.senderNum);
      if (!mine.length) return ctx.reply("You haven't claimed any cards yet.");

      const bySeries = {};
      for (const c of mine) {
        bySeries[c.series] = bySeries[c.series] || [];
        bySeries[c.series].push(c);
      }

      let n = 0;
      const blocks = Object.entries(bySeries).map(([series, cards]) => {
        const lines = cards.map((c) => {
          n += 1;
          return `┣━━ 🃏 ${n}. ${c.name}\n┃   ┣━ Rarity: ${c.rarity}`;
        });
        return `╭━━━❮ 🃏 ${series.toUpperCase()} ❯━━━╮\n┃\n┃ 🃏 Cards: ${cards.length}\n┃\n${lines.join('\n')}\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯`;
      });

      return ctx.reply(`Your cards (${mine.length} total)\n\n${blocks.join('\n\n')}`);
    },
  },
  {
    name: 'spawn', category: 'GAMES', menu: ['spawn'],
    run: async (ctx) => {
      if (!ctx.isGroup) return ctx.reply('Groups only.');
      if (!ctx.isOwner) return ctx.reply('Owner only.');
      try {
        await cards.spawnIn(ctx.sock, ctx.jid);
      } catch (e) {
        return ctx.reply("Couldn't fetch a card: " + e.message);
      }
    },
  },
  {
    name: 'viewcard', category: 'GAMES', menu: ['viewcard <number>'],
    run: async (ctx) => {
      const mine = settings.getCards(ctx.senderNum);
      if (!mine.length) return ctx.reply("You haven't claimed any cards yet.");
      const n = parseInt(ctx.argText, 10);
      if (!n || n < 1 || n > mine.length) return ctx.reply(`Give a number from 1 to ${mine.length}. Check .mycards first.`);
      const card = mine[n - 1];
      const png = await buildCardImage(card);
      await ctx.sock.sendMessage(ctx.jid, { image: png, caption: `${card.name} (${card.rarity}) - ${card.series}` }, { quoted: ctx.msg });
    },
  },
  {
    name: 'givecard', category: 'GAMES', menu: ['givecard <number> (reply or tag)'],
    run: (ctx) => {
      const targetNum = [ctx.ctxInfo?.participant, ...(ctx.mentioned || [])]
        .filter(Boolean)
        .map((j) => j.split('@')[0])[0];
      if (!targetNum) return ctx.reply('Reply to or tag the person you want to give a card to.');
      if (targetNum === ctx.senderNum) return ctx.reply("You can't give a card to yourself.");

      const n = parseInt(ctx.argText, 10);
      const mine = settings.getCards(ctx.senderNum);
      if (!mine.length) return ctx.reply("You don't have any cards. Check .mycards.");
      if (!n || n < 1 || n > mine.length) return ctx.reply(`Give a number from 1 to ${mine.length}. Check .mycards first.\nUsage: .givecard <number> (reply or tag)`);

      const card = settings.removeCardAt(ctx.senderNum, n - 1);
      if (!card) return ctx.reply("Couldn't find that card. Check .mycards and try again.");
      settings.addCard(targetNum, card);

      return ctx.reply(`🎁 You gave *${card.name}* (${card.rarity}) to them!`);
    },
  },
];