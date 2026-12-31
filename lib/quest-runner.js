const quest = require('./quest');
const guild = require('./guild');

function mentionOf(num) { return `${num}@s.whatsapp.net`; }

async function onSpawnStart(sock, chatId) {
  const state = quest.spawn(chatId, async (startedState) => {
    if (!startedState) {
      await sock.sendMessage(chatId, { text: '⚔️ No one answered the call. The quest moved on.' });
      return;
    }
    runBattle(sock, chatId, startedState);
  });
  if (!state) return;
  await sock.sendMessage(chatId, {
    text: `⚔️ *QUEST:* ${state.name}\n\nGuild members, reply *.accept* within 2 minutes to join (max ${quest.MAX_PARTY}).`,
  });
}

function runBattle(sock, chatId, state) {
  state.onEnd = async (s, outcome) => {
    const mentions = [...s.party].map(mentionOf);
    if (outcome === 'victory') {
      const rewards = quest.rewardSurvivors(s);
      for (const n of s.party) {
        const survived = rewards.some((r) => r.num === n);
        guild.addStat(n, survived ? 'questsDone' : 'questsFailed');
      }
      const lines = rewards.map((r) => `@${r.num}: +¥${r.money}, +${r.ep} EP, +1 Monster Essence`);
      const diedLines = [...s.party].filter((n) => !rewards.some((r) => r.num === n))
        .map((n) => `@${n}: didn't make it out alive.`);
      await sock.sendMessage(chatId, {
        text: `🏆 *${s.monster.name} defeated!*\n\n${lines.join('\n')}${diedLines.length ? '\n' + diedLines.join('\n') : ''}`,
        mentions,
      });
    } else if (outcome === 'wipe') {
      s.party.forEach((n) => guild.addStat(n, 'questsFailed'));
      await sock.sendMessage(chatId, { text: `☠️ The party was wiped by *${s.monster.name}*. No rewards this time.`, mentions });
    } else {
      s.party.forEach((n) => guild.addStat(n, 'questsFailed'));
      await sock.sendMessage(chatId, { text: `⏱️ The quest timed out. *${s.monster.name}* got away.`, mentions });
    }
  };

  const mentions = [...state.party].map(mentionOf);
  sock.sendMessage(chatId, {
    text: `⚔️ Battle starts! A *${state.monster.name}* (${state.monster.hp} HP) appears!\n\nUse *.attack*, *.magic*, *.defend*, or *.flee* — everyone can act whenever they want until it's dead.`,
    mentions,
  });
}

module.exports = { onSpawnStart };