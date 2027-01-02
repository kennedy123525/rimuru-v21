
const spells = require('../lib/spells');
const guild = require('../lib/guild');
const economy = require('../lib/economy');
const { numberOf } = require('../lib/jid');

const duels = new Map(); // one duel per chat

const tag = (n, f) => `@${f.jids[n].split('@')[0]}`;
const canPay = (num, bet) => economy.getUser(num).money >= bet;

function setTimer(chat, f, ms) {
  clearTimeout(f.timer);
  f.timer = setTimeout(() => {
    if (f.started && f.bet) Object.keys(f.jids).forEach((n) => economy.addMoney(n, f.bet));
    duels.delete(chat);
  }, ms);
}

function finish(ctx, f, winner, loser, text) {
  clearTimeout(f.timer);
  duels.delete(ctx.jid);
  guild.addStat(winner, 'wins');
  guild.addStat(loser, 'losses');
  if (f.bet) economy.addMoney(winner, f.bet * 2);
  const prize = f.bet ? ` and takes ¥${f.bet * 2}` : '';
  return ctx.reply(`${text}\n🏆 ${tag(winner, f)} wins the duel${prize}!`,
    { mentions: Object.values(f.jids) });
}

function hit(ctx, magic) {
  const f = duels.get(ctx.jid);
  const me = ctx.senderNum;
  if (!f || !f.started || !f.jids[me]) return ctx.reply("You're not in a duel.");
  if (f.turn !== me) return ctx.reply('Wait for your turn.');

  const m = guild.getMember(me);
  if (!m) return ctx.reply('You need to be in a guild.');
  if (magic && m.mana < 15) return ctx.reply('Not enough mana (15). Use .strike, or .rest.');
  if (magic) guild.setMana(me, m.mana - 15);

  const foe = Object.keys(f.jids).find((n) => n !== me);
  let dmg = magic
    ? 25 + Math.floor(Math.random() * 16)
    : 10 + Math.floor(Math.random() * 11);
  if (magic ? m.gear.magic : m.gear.weapon) dmg += 5;
  const cast = magic ? spells.pick(me, ctx.spellName || '') : null;
  dmg += magic ? spells.power(cast) : guild.upgradeLevel(me, 'sword') * 20;

  f.hp[foe] = Math.max(0, f.hp[foe] - dmg);
  const spell = cast?.name;
  const text = `${magic ? '✨' : '⚔️'} ${tag(me, f)}${spell ? ` casts ${spell} and` : ''} deals ${dmg} damage!`;
  if (f.hp[foe] === 0) return finish(ctx, f, me, foe, text);

  f.turn = foe;
  setTimer(ctx.jid, f, 3 * 60 * 1000);
  return ctx.reply(
    `${text}\n❤️ ${tag(foe, f)}: ${f.hp[foe]} HP\n\nYour turn: .strike or .blast`,
    { mentions: Object.values(f.jids) });
}

module.exports = [
  {
    name: 'duel', category: 'GAMES', menu: ['duel @user <amount>'],
    run: (ctx) => {
      if (!ctx.isGroup) return ctx.reply('Groups only.');
      if (duels.has(ctx.jid)) return ctx.reply('A duel is already open here.');
      const jid = ctx.mentioned[0] || ctx.ctxInfo?.participant;
      if (!jid) return ctx.reply('Tag or reply to someone: .duel @user 500');
      const me = ctx.senderNum;
      const foe = numberOf(jid);
      if (foe === me) return ctx.reply("You can't duel yourself.");
      if (!guild.getMember(me) || !guild.getMember(foe)) {
        return ctx.reply('Both players must join a guild first.');
      }
      const bet = parseInt((ctx.args || []).find((a) => /^\d+$/.test(a)), 10) || 0;
      if (!canPay(me, bet)) return ctx.reply("You don't have that much in your wallet.");
      if (!canPay(foe, bet)) return ctx.reply("They don't have that much in their wallet.");
      const f = {
        jids: { [me]: ctx.sender, [foe]: jid },
        hp: { [me]: guild.getMember(me).maxHp, [foe]: guild.getMember(foe).maxHp },
        challenger: me, target: foe, turn: me, started: false, bet,
      };
      duels.set(ctx.jid, f);
      setTimer(ctx.jid, f, 2 * 60 * 1000);
      return ctx.reply(
        `⚔️ ${tag(me, f)} challenges ${tag(foe, f)}!${bet ? `\n💰 Bet: ¥${bet} each` : ''}\nReply .daccept or .ddecline within 2 minutes.`,
        { mentions: Object.values(f.jids) });
    },
  },
  {
    name: 'daccept', category: 'GAMES', menu: ['daccept'],
    run: (ctx) => {
      const f = duels.get(ctx.jid);
      if (!f || f.started || f.target !== ctx.senderNum) return ctx.reply('No challenge for you.');
      const players = Object.keys(f.jids);
      if (!players.every((n) => canPay(n, f.bet))) return ctx.reply("Someone can't cover the bet anymore.");
      if (f.bet) players.forEach((n) => economy.removeMoney(n, f.bet));
      f.started = true;
      setTimer(ctx.jid, f, 3 * 60 * 1000);
      return ctx.reply(
        `🔥 Duel started! ${tag(f.turn, f)} goes first: .strike or .blast (15 mana)`,
        { mentions: Object.values(f.jids) });
    },
  },
  {
    name: 'ddecline', category: 'GAMES', menu: ['ddecline'],
    run: (ctx) => {
      const f = duels.get(ctx.jid);
      if (!f || f.started || f.target !== ctx.senderNum) return ctx.reply('No challenge for you.');
      clearTimeout(f.timer);
      duels.delete(ctx.jid);
      return ctx.reply('Challenge declined.');
    },
  },
  { name: 'strike', category: 'GAMES', menu: ['strike'], run: (ctx) => hit(ctx, false) },
  { name: 'blast', category: 'GAMES', menu: ['blast'], run: (ctx) => hit(ctx, true) },
  {
    name: 'forfeit', category: 'GAMES', menu: ['forfeit'],
    run: (ctx) => {
      const f = duels.get(ctx.jid);
      const me = ctx.senderNum;
      if (!f || !f.started || !f.jids[me]) return ctx.reply("You're not in a duel.");
      const foe = Object.keys(f.jids).find((n) => n !== me);
      return finish(ctx, f, foe, me, `${tag(me, f)} gave up.`);
    },
  },
];