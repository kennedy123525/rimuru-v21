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
    let text = `${kind === 'magic' ? '✨' : '⚔️'} You hit for ${res.dmg} damage! Monster HP: ${res.monsterHp}/${res.maxHp}`;
    if (res.taken > 0) text += `\nIt hit you back for ${res.taken}. Your HP: ${m.hp}/${m.maxHp}`;
    if (res.died) text += '\n☠️ You went down!';
    return ctx.reply(text);
  };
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
  { name: 'magic', category: 'GUILD', menu: ['magic'], run: move('magic') },
  { name: 'defend', category: 'GUILD', menu: ['defend'], run: move('defend') },
  { name: 'flee', category: 'GUILD', menu: ['flee'], run: move('flee') },
];