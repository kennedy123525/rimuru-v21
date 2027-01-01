const spells = require('../lib/spells');
const economy = require('../lib/economy');
const items = require('../lib/economyItems');
const guild = require('../lib/guild');
const settings = require('../lib/settings');
const { numberOf } = require('../lib/jid');

function toolBonus(tier) { return 1 + (tier - 1) * 0.2; }

function targetOf(ctx) {
  const n = [ctx.ctxInfo?.participant, ...(ctx.mentioned || [])].filter(Boolean).map(numberOf)[0];
  return n || null;
}

module.exports = [
  {
    name: 'daily', category: 'ECONOMY', menu: ['daily'],
    run: (ctx) => {
      const left = economy.cooldownLeft(ctx.senderNum, 'daily', economy.COOLDOWN_DAILY);
      if (left) return ctx.reply(`Come back in ${economy.fmtMs(left)} for your next daily.`);
      const money = 500;
      const ep = 20;
      economy.addMoney(ctx.senderNum, money);
      economy.addEp(ctx.senderNum, ep);
      economy.setCooldown(ctx.senderNum, 'daily');
      return ctx.reply(`🎁 Daily reward claimed!\n+¥${money}\n+${ep} EP`);
    },
  },
  {
    name: 'hunt', category: 'ECONOMY', menu: ['hunt'],
    run: (ctx) => {
      const left = economy.cooldownLeft(ctx.senderNum, 'hunt', economy.COOLDOWN_SHORT);
      if (left) return ctx.reply(`You're tired. Hunt again in ${economy.fmtMs(left)}.`);
      const u = economy.getUser(ctx.senderNum);
      const catch_ = items.roll(items.ANIMALS);
      const money = Math.floor(catch_.money * toolBonus(u.tools.hunt));
      const ep = items.epFor(money);
      economy.addMoney(ctx.senderNum, money);
      economy.addEp(ctx.senderNum, ep);
      economy.setCooldown(ctx.senderNum, 'hunt');
      return ctx.reply(`🏹 You killed a ${catch_.name}!\n+¥${money}\n+${ep} EP`);
    },
  },
  {
    name: 'mine', category: 'ECONOMY', menu: ['mine'],
    run: (ctx) => {
      const left = economy.cooldownLeft(ctx.senderNum, 'mine', economy.COOLDOWN_SHORT);
      if (left) return ctx.reply(`Your pickaxe needs rest. Mine again in ${economy.fmtMs(left)}.`);
      const u = economy.getUser(ctx.senderNum);
      const find = items.roll(items.MINERALS);
      const money = Math.floor(find.money * toolBonus(u.tools.mine));
      const ep = items.epFor(money);
      economy.addMoney(ctx.senderNum, money);
      economy.addEp(ctx.senderNum, ep);
      economy.setCooldown(ctx.senderNum, 'mine');
      return ctx.reply(`⛏️ You mined ${find.name} (${find.quality})!\n+¥${money}\n+${ep} EP`);
    },
  },
  {
    name: 'fish', category: 'ECONOMY', menu: ['fish'],
    run: (ctx) => {
      const left = economy.cooldownLeft(ctx.senderNum, 'fish', economy.COOLDOWN_SHORT);
      if (left) return ctx.reply(`The fish aren't biting yet. Fish again in ${economy.fmtMs(left)}.`);
      const u = economy.getUser(ctx.senderNum);
      const catch_ = items.roll(items.FISH);
      const money = Math.floor(catch_.money * toolBonus(u.tools.fish));
      const ep = items.epFor(money);
      economy.addMoney(ctx.senderNum, money);
      economy.addEp(ctx.senderNum, ep);
      economy.setCooldown(ctx.senderNum, 'fish');
      return ctx.reply(`🎣 You caught a ${catch_.name}!\n+¥${money}\n+${ep} EP`);
    },
  },
  {
    name: 'dig', category: 'ECONOMY', menu: ['dig'],
    run: (ctx) => {
      const left = economy.cooldownLeft(ctx.senderNum, 'dig', economy.COOLDOWN_SHORT);
      if (left) return ctx.reply(`Your shovel needs rest. Dig again in ${economy.fmtMs(left)}.`);
      const u = economy.getUser(ctx.senderNum);
      const find = items.roll(items.DIG);
      const money = Math.floor(find.money * toolBonus(u.tools.dig));
      const ep = items.epFor(money);
      economy.addMoney(ctx.senderNum, money);
      economy.addEp(ctx.senderNum, ep);
      economy.setCooldown(ctx.senderNum, 'dig');
      return ctx.reply(money > 0 ? `⛏️ You dug up ${find.name}!\n+¥${money}\n+${ep} EP` : `You dug up ${find.name}. Nothing this time.`);
    },
  },
  {
    name: 'bal', category: 'ECONOMY', menu: ['bal'],
    run: (ctx) => {
      const u = economy.getUser(ctx.senderNum);
      return ctx.reply(`💰 *Balance*\nWallet: ¥${u.money}\nBank: ¥${u.bank}\nEP: ${u.ep}\nLevel: ${u.level}`);
    },
  },
  {
    name: 'rob', category: 'ECONOMY', menu: ['rob (reply or tag)'],
    run: (ctx) => {
      const targetNum = targetOf(ctx);
      if (!targetNum) return ctx.reply('Quote or tag the person you want to rob.');
      if (targetNum === ctx.senderNum) return ctx.reply("You can't rob yourself.");
      const left = economy.cooldownLeft(ctx.senderNum, 'rob', economy.COOLDOWN_SHORT);
      if (left) return ctx.reply(`Lay low. Try robbing again in ${economy.fmtMs(left)}.`);
      economy.setCooldown(ctx.senderNum, 'rob');
      const target = economy.getUser(targetNum);
      if (target.money <= 0) return ctx.reply("They're broke. Nothing to take.");
      const success = Math.random() < 0.5;
      if (!success) {
        const fine = Math.floor(Math.random() * 200) + 50;
        economy.removeMoney(ctx.senderNum, fine);
        return ctx.reply(`🚨 You got caught! You paid a ¥${fine} fine.`);
      }
      const pct = Math.random() * 0.3 + 0.1; // 10%–40%
      const amount = Math.floor(target.money * pct);
      economy.removeMoney(targetNum, amount);
      economy.addMoney(ctx.senderNum, amount);
      return ctx.reply(`🥷 You robbed ¥${amount} from them!`);
    },
  },
  {
    name: 'donate', category: 'ECONOMY', menu: ['donate <amount> (reply or tag)'],
    run: (ctx) => {
      const targetNum = targetOf(ctx);
      if (!targetNum) return ctx.reply('Quote or tag the person you want to send money to.');
      if (targetNum === ctx.senderNum) return ctx.reply("You can't donate to yourself.");
      const amount = parseInt(ctx.argText, 10);
      if (!amount || amount <= 0) return ctx.reply('Usage: .donate <amount> (reply or tag the person)');
      const taken = economy.removeMoney(ctx.senderNum, amount);
      if (taken < amount) return ctx.reply(`You only have ¥${taken}.`);
      economy.addMoney(targetNum, taken);
      return ctx.reply(`💸 You sent ¥${taken} to them.`);
    },
  },
  {
    name: 'dep', category: 'ECONOMY', menu: ['dep <amount>'],
    run: (ctx) => {
      const arg = (ctx.argText || '').trim().toLowerCase();
      const u = economy.getUser(ctx.senderNum);
      const amount = arg === 'all' ? u.money : parseInt(arg, 10);
      if (!amount || amount <= 0) return ctx.reply('Usage: .dep <amount> or .dep all');
      const moved = economy.deposit(ctx.senderNum, amount);
      if (!moved) return ctx.reply("You don't have that much in your wallet.");
      return ctx.reply(`🏦 Deposited ¥${moved}. Bank: ¥${economy.getUser(ctx.senderNum).bank}`);
    },
  },
  {
    name: 'withdraw', aliases: ['wd'], category: 'ECONOMY', menu: ['withdraw <amount>'],
    run: (ctx) => {
      const arg = (ctx.argText || '').trim().toLowerCase();
      const u = economy.getUser(ctx.senderNum);
      const amount = arg === 'all' ? u.bank : parseInt(arg, 10);
      if (!amount || amount <= 0) return ctx.reply('Usage: .withdraw <amount> or .withdraw all');
      const moved = economy.withdraw(ctx.senderNum, amount);
      if (!moved) return ctx.reply("You don't have that much in your bank.");
      return ctx.reply(`💵 Withdrew ¥${moved}. Wallet: ¥${economy.getUser(ctx.senderNum).money}`);
    },
  },
  {
    name: 'p', category: 'ECONOMY', menu: ['p'],
    run: async (ctx) => {
      const u = economy.getUser(ctx.senderNum);
      const nextCost = economy.levelCost(u.level);
      const m = guild.getMember(ctx.senderNum);
      const s = guild.getStats(ctx.senderNum);
      const cards = settings.getCards(ctx.senderNum).length;
      const caption =
        `👤 *${ctx.pushName || 'Player'}*\n\n` +
        `Level: ${u.level}\n` +
        `EP: ${u.ep} / ${nextCost} (to next level)\n` +
        `❤️ HP: ${m ? `${m.hp}/${m.maxHp}` : 'join a guild'}\n` +
        `🔵 Mana: ${m ? `${m.mana}/${m.maxMana}` : 'join a guild'}\n` +
        `📖 Magic: ${(s.spells || []).join(', ') || 'none'}\n` +
        `🃏 Cards: ${cards}\n` +
        `✅ Quests completed: ${s.questsDone}\n` +
        `⚔️ Duels: ${s.wins} wins, ${s.losses} losses\n` +
        `Wallet: ¥${u.money}\n` +
        `Bank: ¥${u.bank}\n` +
        `Tools: 🏹${u.tools.hunt} ⛏️${u.tools.mine} 🎣${u.tools.fish} 🪏${u.tools.dig}`;
      let pic;
      try {
        pic = await ctx.sock.profilePictureUrl(ctx.sender, 'image');
      } catch {}
      if (pic) {
        return ctx.sock.sendMessage(ctx.jid, { image: { url: pic }, caption }, { quoted: ctx.msg });
      }
      return ctx.reply(caption);
    },
  },
  {
    name: 'levelup', category: 'ECONOMY', menu: ['levelup'],
    run: (ctx) => {
      const u = economy.getUser(ctx.senderNum);
      const cost = economy.levelCost(u.level);
      const newLevel = economy.tryLevelUp(ctx.senderNum);
      if (!newLevel) return ctx.reply(`You need ${cost} EP to level up. You have ${u.ep}.`);
      return ctx.reply(`⬆️ Level up! You're now level ${newLevel}.`);
    },
  },
  {
    name: 'shop', category: 'ECONOMY', menu: ['shop', 'shop buy <item>', 'shop learn <magic>'],
    run: (ctx) => {
      const arg = (ctx.argText || '').trim().toLowerCase();
      const parts = arg.split(/\s+/);
      const spellList = Object.entries(guild.SPELLS)
        .map(([n, s]) => `.shop learn ${n}: ¥${s.price} (+${s.bonus} damage)`).join('\n');
      if (parts[0] === 'learn') {
        const name = parts[1];
        const spell = guild.SPELLS[name];
        if (!spell) return ctx.reply(`📖 *MAGIC*\n\n${spellList}`);
        if (guild.hasSpell(ctx.senderNum, name)) return ctx.reply('You already know that spell.');
        const taken = economy.removeMoney(ctx.senderNum, spell.price);
        if (taken < spell.price) {
          economy.addMoney(ctx.senderNum, taken);
          return ctx.reply(`You need ¥${spell.price} for that.`);
        }
        guild.learnSpell(ctx.senderNum, name);
        return ctx.reply(`📖 You learned ${name} magic!`);
      }
if (parts[0] === 'upgrade') {
  const kind = parts[1];
  if (kind !== 'sword' && kind !== 'magic') return ctx.reply('Use .shop upgrade sword or .shop upgrade magic');
  if (kind === 'sword' && !guild.getMember(ctx.senderNum)?.gear.weapon) return ctx.reply('Buy a sword first.');
  if (kind === 'magic' && !guild.magicBonus(ctx.senderNum)) return ctx.reply('Learn a spell first.');
  const level = guild.upgradeLevel(ctx.senderNum, kind);
  if (level >= 5) return ctx.reply('Already at max level.');
  const price = (level + 1) * 3000;
  const taken = economy.removeMoney(ctx.senderNum, price);
  if (taken < price) {
    economy.addMoney(ctx.senderNum, taken);
    return ctx.reply(`You need ¥${price} for that.`);
  }
  const now = guild.upgrade(ctx.senderNum, kind);
  const gained = kind === 'magic' ? '\n📖 New moves unlocked! Check .move' : '';
  return ctx.reply(`⬆️ ${kind} upgraded to level ${now}! +${now * 20} damage.${gained}`);
}
      if (parts[0] !== 'buy') {
        const prices = economy.TOOL_PRICES;
        const items = economy.ITEM_PRICES;
        return ctx.reply(
          `🛒 *SHOP*\n\n` +
          `Tools (upgrade with .shop buy hunt/mine/fish/dig):\n` +
          `Tier 2: ¥${prices[2]} | Tier 3: ¥${prices[3]} | Tier 4: ¥${prices[4]} | Tier 5: ¥${prices[5]}\n\n` +
          `Heist gear:\n` +
          `.shop buy heistkit — ¥${items.heistKit}\n` +
          `.shop buy accesscard — ¥${items.accessCard}\n\n` +
          `Quest gear:\n` +
          `.shop buy sword — ¥${items.sword}\n` +
          `.shop buy staff — ¥${items.magicStaff}\n` +
          `.shop buy healpotion — ¥${items.healPotion} (restores HP)\n` +
          `.shop buy manapotion — ¥${items.manaPotion} (restores mana)\n\n` +
          `Magic:\n${spellList}\n\n` +
          `Upgrades: .shop upgrade sword/magic (¥3000 × next level)\n\n` +
          `Use .levelup to spend EP and raise your level.`
        );
      }
      const kind = parts[1];
      if (['hunt', 'mine', 'fish', 'dig'].includes(kind)) {
        const res = economy.buyTool(ctx.senderNum, kind);
        if (!res.ok) {
          if (res.reason === 'maxed') return ctx.reply('That tool is already at max tier.');
          return ctx.reply(`You need ¥${res.price} for that upgrade.`);
        }
        return ctx.reply(`🔧 Upgraded ${kind} to tier ${res.tier} for ¥${res.price}!`);
      }
      if (kind === 'heistkit' || kind === 'accesscard') {
        const key = kind === 'heistkit' ? 'heistKit' : 'accessCard';
        const price = economy.ITEM_PRICES[key];
        const taken = economy.removeMoney(ctx.senderNum, price);
        if (taken < price) { economy.addMoney(ctx.senderNum, taken); return ctx.reply(`You need ¥${price} for that.`); }
        economy.addItem(ctx.senderNum, key);
        return ctx.reply(`✅ Bought 1 ${kind === 'heistkit' ? 'Master Heist Kit' : 'Access Card'} for ¥${price}.`);
      }
      if (kind === 'sword' || kind === 'staff') {
        const slot = kind === 'sword' ? 'weapon' : 'magic';
        const priceKey = kind === 'sword' ? 'sword' : 'magicStaff';
        const price = economy.ITEM_PRICES[priceKey];
        const m = guild.getMember(ctx.senderNum);
        if (!m) return ctx.reply('Join a guild first with .guild <1-5>.');
        const taken = economy.removeMoney(ctx.senderNum, price);
        if (taken < price) { economy.addMoney(ctx.senderNum, taken); return ctx.reply(`You need ¥${price} for that.`); }
        guild.setGear(ctx.senderNum, slot, kind === 'sword' ? 'Sword' : 'Magic Staff');
        return ctx.reply(`⚔️ Equipped ${kind === 'sword' ? 'a Sword' : 'a Magic Staff'} for ¥${price}!`);
      }
      if (kind === 'healpotion' || kind === 'manapotion') {
        const key = kind === 'healpotion' ? 'healPotion' : 'manaPotion';
        const price = economy.ITEM_PRICES[key];
        const taken = economy.removeMoney(ctx.senderNum, price);
        if (taken < price) { economy.addMoney(ctx.senderNum, taken); return ctx.reply(`You need ¥${price} for that.`); }
        economy.addItem(ctx.senderNum, key);
        return ctx.reply(`✅ Bought 1 ${kind === 'healpotion' ? 'Healing Potion' : 'Mana Potion'} for ¥${price}. Check .inv, use with .useheal/.usemana.`);
      }
      return ctx.reply('Usage: .shop buy hunt/mine/fish/dig/heistkit/accesscard/sword/staff/healpotion/manapotion');
    },
  },
  {
    name: 'inv', aliases: ['inventory'], category: 'ECONOMY', menu: ['inv'],
    run: (ctx) => {
      const u = economy.getUser(ctx.senderNum);
      const m = guild.getMember(ctx.senderNum);
      const matLines = Object.entries(u.materials).filter(([, n]) => n > 0).map(([k, n]) => `${k}: ${n}`);
      return ctx.reply(
        `🎒 *Inventory*\n\n` +
        `Heist Kits: ${u.items.heistKit || 0}\n` +
        `Access Cards: ${u.items.accessCard || 0}\n` +
        `Healing Potions: ${u.items.healPotion || 0}\n` +
        `Mana Potions: ${u.items.manaPotion || 0}\n\n` +
        `Weapon: ${m?.gear?.weapon || 'none'}\n` +
        `Magic: ${m?.gear?.magic || 'none'}\n\n` +
        `Materials:\n${matLines.length ? matLines.join('\n') : 'none yet'}`
      );
    },
  },
  {
    name: 'useheal', category: 'ECONOMY', menu: ['useheal'],
    run: (ctx) => {
      const m = guild.getMember(ctx.senderNum);
      if (!m) return ctx.reply('Join a guild first with .guild <1-5>.');
      if (m.hp >= m.maxHp) return ctx.reply("You're already at full HP.");
      if (!economy.useItem(ctx.senderNum, 'healPotion', 1)) return ctx.reply('No healing potions. Buy one in .shop.');
      guild.heal(ctx.senderNum, 40);
      return ctx.reply(`❤️ Used a Healing Potion. HP: ${guild.getMember(ctx.senderNum).hp}/${m.maxHp}`);
    },
  },
  {
    name: 'usemana', category: 'ECONOMY', menu: ['usemana'],
    run: (ctx) => {
      const m = guild.getMember(ctx.senderNum);
      if (!m) return ctx.reply('Join a guild first with .guild <1-5>.');
      if (m.mana >= m.maxMana) return ctx.reply("You're already at full mana.");
      if (!economy.useItem(ctx.senderNum, 'manaPotion', 1)) return ctx.reply('No mana potions. Buy one in .shop.');
      guild.restoreMana(ctx.senderNum, 30);
      return ctx.reply(`🔵 Used a Mana Potion. Mana: ${guild.getMember(ctx.senderNum).mana}/${m.maxMana}`);
    },
  },
  {
    name: 'give', category: 'ECONOMY', menu: ['give healpotion/manapotion <amount> (reply or tag)'],
    run: (ctx) => {
      const targetNum = targetOf(ctx);
      if (!targetNum) return ctx.reply('Reply to or tag the person you want to give an item to.\nUsage: .give healpotion/manapotion <amount>');
      if (targetNum === ctx.senderNum) return ctx.reply("You can't give to yourself.");

      const parts = ctx.argText.trim().split(/\s+/);
      const kind = (parts[0] || '').toLowerCase();
      const amount = parseInt(parts.find((x) => /^\d+$/.test(x)), 10) || 1;

      const map = { healpotion: 'healPotion', manapotion: 'manaPotion' };
      const key = map[kind];
      if (!key) return ctx.reply('Usage: .give healpotion/manapotion <amount> (reply or tag)');

      if (!economy.useItem(ctx.senderNum, key, amount)) {
        return ctx.reply(`You don't have ${amount} of that. Check .inv.`);
      }
      economy.addItem(targetNum, key, amount);
      return ctx.reply(`🎁 You gave ${amount} ${kind === 'healpotion' ? 'Healing Potion(s)' : 'Mana Potion(s)'}!`);
    },
  },
];