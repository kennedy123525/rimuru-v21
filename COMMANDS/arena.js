const guild = require('../lib/guild');
const economy = require('../lib/economy');
const spells = require('../lib/spells');

const FOES = [
  { name: 'Rookie', hp: 150, atk: 15, money: 500, ep: 30, chance: 35 },
  { name: 'Knight', hp: 350, atk: 35, money: 1500, ep: 60, chance: 30 },
  { name: 'Champion', hp: 700, atk: 70, money: 3500, ep: 120, chance: 20 },
  { name: 'Warlord', hp: 1200, atk: 120, money: 7000, ep: 220, chance: 10 },
  { name: 'Demon King', hp: 2000, atk: 200, money: 15000, ep: 400, chance: 5 },
];
const TECHS = ['quick slash', 'cross cut', 'moon fang', 'dragon cleave', 'void edge', 'heaven splitter'];
const COOLDOWN = 25 * 60 * 1000;
const fights = new Map();

const key = (ctx) => `${ctx.jid}|${ctx.senderNum}`;
const rand = (n) => Math.floor(Math.random() * n);
const myTechs = (num) => TECHS.slice(0, guild.upgradeLevel(num, 'sword') + 1);

function randomFoe() {
  let roll = rand(100);
  return FOES.find((f) => (roll -= f.chance) < 0);
}

function strike(ctx, magic) {
  const f = fights.get(key(ctx));
  if (!f) return ctx.reply('Start a fight first: .arena');
  const me = ctx.senderNum;
  const m = guild.getMember(me);
  if (!m) return ctx.reply('Join a guild first.');
  const words = (ctx.argText || '').trim().toLowerCase();
  let dmg;
  let move;

  if (magic) {
    const spell = spells.pick(me, words);
    if (words && !spell) return ctx.reply("You haven't unlocked that. Check .move");
    if (!spell && !m.gear.magic) return ctx.reply('Learn a spell or buy a staff first.');
    if (m.mana < 15) return ctx.reply('Not enough mana (15). Use .tech instead.');
    guild.setMana(me, m.mana - 15);
    dmg = 25 + rand(15) + (m.gear.magic ? 15 : 0) + spells.power(spell);
    move = spell ? spell.name : 'magic';
  } else {
    const list = myTechs(me);
    move = words || list[list.length - 1];
    const tier = list.indexOf(move);
    if (tier < 0) return ctx.reply(`Your techniques: ${list.join(', ')}`);
    dmg = (m.gear.weapon ? 25 : 12) + rand(10) + tier * 20;
  }

  f.foeHp -= dmg;
  const text = `${magic ? '✨' : '⚔️'} *${move}* deals ${dmg} damage!`;

  if (f.foeHp <= 0) {
    clearTimeout(f.timer);
    fights.delete(key(ctx));
    economy.addMoney(me, f.foe.money);
    economy.addEp(me, f.foe.ep);
    return ctx.reply(`${text}\n🏆 You beat the ${f.foe.name}! +¥${f.foe.money}, +${f.foe.ep} EP`);
  }

  const taken = f.foe.atk + rand(10);
  f.hp -= taken;
  if (f.hp <= 0) {
    clearTimeout(f.timer);
    fights.delete(key(ctx));
    return ctx.reply(`${text}\n☠️ The ${f.foe.name} hit you for ${taken}. You lost.`);
  }
  return ctx.reply(`${text}\n${f.foe.name}: ${f.foeHp} HP\nIt hit you for ${taken}. Your HP: ${f.hp}`);
}

module.exports = [
  {
    name: 'arena', category: 'ECONOMY', menu: ['arena'],
    run: (ctx) => {
      const me = ctx.senderNum;
      const m = guild.getMember(me);
      if (!m) return ctx.reply('Join a guild first: .guild <1-5>');
      if (fights.has(key(ctx))) return ctx.reply("You're already fighting. Use .tech or .spell");
      const left = economy.cooldownLeft(me, 'arena', COOLDOWN);
      if (left) return ctx.reply(`Arena opens for you in ${economy.fmtMs(left)}.`);

      const foe = randomFoe();
      economy.setCooldown(me, 'arena');
      const f = { foe, foeHp: foe.hp, hp: m.maxHp };
      f.timer = setTimeout(() => fights.delete(key(ctx)), 5 * 60 * 1000);
      fights.set(key(ctx), f);

      return ctx.reply(
        `🏟️ You face the *${foe.name}* (${foe.hp} HP)\n` +
        `Reward: ¥${foe.money}, ${foe.ep} EP\nYour HP: ${f.hp}\n\n` +
        `.tech <technique> or .spell <spell>\nTechniques: ${myTechs(me).join(', ')}`);
    },
  },
  { name: 'tech', category: 'ECONOMY', menu: ['tech <technique>'], run: (ctx) => strike(ctx, false) },
  { name: 'spell', category: 'ECONOMY', menu: ['spell <name>'], run: (ctx) => strike(ctx, true) },
];