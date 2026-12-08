
const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const { numberOf } = require('../lib/jid');
const { unwrap, getText } = require('../lib/helpers');

async function canUse(ctx) {
  if (ctx.isOwner) return true;
  if (!ctx.isGroup) return false;
  try {
    const meta = await ctx.sock.groupMetadata(ctx.jid);
    return meta.participants.some(
      (p) =>
        p.admin &&
        [p.id, p.lid, p.phoneNumber].filter(Boolean).map(numberOf).includes(ctx.senderNum)
    );
  } catch {
    return false;
  }
}

module.exports = [
  {
    name: 'groupstatus', category: 'ADMIN', menu: ['xqz9status (reply to a message)'],
    run: async (ctx) => {
      console.log('rimustatus run() called, isOwner=' + ctx.isOwner + ' isGroup=' + ctx.isGroup);
      if (!ctx.isGroup) return ctx.reply('Groups only.');
      if (!(await canUse(ctx))) return ctx.reply('Owner or admins only.');

      const quoted = ctx.ctxInfo?.quotedMessage;
      if (!quoted) return ctx.reply('Reply to the text, image or video you want posted to my status.');

      const m = unwrap(quoted) || quoted;

      try {
        if (m.imageMessage || m.videoMessage) {
          const quotedKey = {
            remoteJid: ctx.jid,
            id: ctx.ctxInfo.stanzaId,
            participant: ctx.ctxInfo.participant,
          };
          const buffer = await downloadMediaMessage(
            { key: quotedKey, message: quoted },
            'buffer',
            {},
            { logger: console, reuploadRequest: ctx.sock.updateMediaMessage }
          );
          const caption = m.imageMessage?.caption || m.videoMessage?.caption || '';
          const field = m.imageMessage ? 'image' : 'video';
          await ctx.sock.sendMessage('status@broadcast', { [field]: buffer, caption });
        } else {
          const text = getText(m);
          if (!text) return ctx.reply("Can't post that type of message to status.");
          await ctx.sock.sendMessage('status@broadcast', { text });
        }

        return ctx.reply('Posted to my status. ✅');
      } catch (e) {
        return ctx.reply("Couldn't post that: " + e.message);
      }
    },
  },
];