module.exports = {
  name: "rule",
  async execute(sock, msg, args, sender) {
    const jid = msg.key.remoteJid
    const text = `📜 *RIMURU RULES*

1. Do not add Rimuru to any group without Kennedy's approval. Ask first, or he leaves.

2. Do not pair the bot to your own number. If you know what's good for you, don't even try.

3. Do not spam commands. Spam and you get ignored, then blocked.

4. Do not insult Rimuru or his owner. He hits back and he's better at it.

5. No scams, no adult content, no illegal stuff through this bot.

6. Do not try to bypass the bot's limits or tamper with its commands.

7. Kennedy's word is final. Complaints go to the owner, not the group.

Break the rules and you're banned and blocked. No warnings, no second chances.

Rimuru Tempest is watching. 🖤`

    await sock.sendMessage(jid, { text }, { quoted: msg })
  }
}