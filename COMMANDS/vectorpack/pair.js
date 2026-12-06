module.exports = {
  name: "pair",
  async execute(sock, msg, args, sender) {
    const jid = msg.key.remoteJid
    await sock.sendMessage(jid, {
      text: "🔗 Pair your number here:\nhttps://anon-bot-1nq6.onrender.com/"
    }, { quoted: msg })
  }
}