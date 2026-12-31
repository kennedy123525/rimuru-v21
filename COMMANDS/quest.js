const quest = require('../lib/quest');
const settings = require('../lib/settings');
const guild = require('../lib/guild');

function move(kind) {
  return (ctx) => {
    const res = quest.doMove(ctx.jid, ctx.senderNum, kind);
    if (!res.ok) return ctx.reply(res.reason);
    if (kind === 'defend') return ctx.reply('🛡️ You brace for the next hit.');
    if (kind === 'flee') return ctx.reply('🏃 You fled the battle.');

    const m = guild.getMember(ctx.senderNum);
    const hit = ctx.spellName ? `✨ You cast *${ctx.spellName}* for` : `${kind === 'magic' ? '✨' : '⚔️'} You hit for`;
    let text = `${hit} ${res.dmg} damage! Monster HP: ${res.monsterHp}/${res.maxHp}`;
    if (res.taken > 0) text += `\nIt hit you back for ${res.taken}. Your HP: ${m.hp}/${m.maxHp}`;
    if (res.died) text += '\n☠️ You went down!';
    return ctx.reply(text);
  };
}

function castMagic(ctx) {
  const words = (ctx.argText || '').trim().toLowerCase();
  if (words) {
    const element = words.split(/\s+/)[0];
    if (!guild.SPELLS[element]) return ctx.reply('Try .magic fire ball or .magic water jet. See .shop learn.');
    if (!guild.hasSpell(ctx.senderNum, element)) return ctx.reply(`Learn it first: .shop learn ${element}`);
    ctx.spellName = words.replace(/\b\w/g, (c) => c.toUpperCase());
  }
  if (quest.inBattle(ctx.jid, ctx.senderNum)) return move('magic')(ctx);
  const duel = require('./0duel').find((c) => c.name === 'blast');
  return duel.run(ctx);
}

module.exports = [
  {
    name: 'questchat', category: 'GUILD', menu: ['questchat on', 'questchat off'],
    run: (ctx) => {
      if (!ctx.isGroup) return ctx.reply('Groups only.');
      if (!ctx.isOwner) return ctx.reply('Owner only.');
      const arg = (ctx.argText || '').trim().toLowerCase();
      if (arg === 'on') { settings.setQuestChat(ctx.jid, true); return ctx.reply('Quests are on. They can spawn here up to 5 times a day.'); }
      if (arg === 'off') { settings.setQuestChat(ctx.jid, false); return ctx.reply('Quests are off in this group.'); }
      return ctx.reply('Use .questchat on or .questchat off');
    },
  },
  {
    name: 'accept', category: 'GUILD', menu: ['accept'],
    run: (ctx) => {
      const res = quest.join(ctx.jid, ctx.senderNum);
      if (!res.ok) return ctx.reply(res.reason);
      return ctx.reply(`🤝 You joined the quest! (${res.count}/${quest.MAX_PARTY})`);
    },
  },
  { name: 'attack', category: 'GUILD', menu: ['attack'], run: move('attack') },
  { name: 'magic', category: 'GUILD', menu: ['magic <spell>'], run: castMagic },
  { name: 'defend', category: 'GUILD', menu: ['defend'], run: move('defend') },
  { name: 'flee', category: 'GUILD', menu: ['flee'], run: move('flee') },
];