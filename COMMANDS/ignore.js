const settings = require("../../lib/settings")
const { numberOf } = require("../../lib/jid")
const { unwrap, getContext } = require("../../lib/helpers")

module.exports = {
  name: "ignore",
  async execute(sock, msg, args) {
    const jid = msg.key.remoteJid
    const reply = (text) => sock.sendMessage(jid, { text }, { quoted: msg })

    const senderNum = numberOf(msg.key.participant || jid)
    if (!settings.isOwner(senderNum)) return reply("Owner only.")

    const info = getContext(unwrap(msg.message)) || {}
    const targets = [...new Set([info.participant, ...(info.mentionedJid || [])].filter(Boolean).map(numberOf))]

    if (!targets.length) {
      return reply("Quote or tag the person.\n\n.ignore (quote or tag) = ignore them\n.ignore off (quote or tag) = stop ignoring")
    }

    if (args[0] && args[0].toLowerCase() === "off") {
      settings.removeIgnored(targets)
      return reply("Fine. I'll talk to them again.")
    }

    const safe = targets.filter((n) => !settings.isOwner(n))
    if (!safe.length) return reply("I'm not ignoring an owner.")
    settings.addIgnored(safe)
    return reply("Done. I'll ignore them until you say .ignore off.")
  }
}