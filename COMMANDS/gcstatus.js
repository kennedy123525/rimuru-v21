
'use strict';

const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const { numberOf } = require('../lib/jid');
const { unwrap, getText } = require('../lib/helpers');

async function canUse(ctx) {
  if (ctx.isOwner) return true;
  if (!ctx.isGroup) return false;

  try {
    const meta = await ctx.sock.groupMetadata(ctx.jid);

    return meta.participants.some((p) =>
      p.admin &&
      [p.id, p.lid, p.phoneNumber]
        .filter(Boolean)
        .map(numberOf)
        .includes(ctx.senderNum)
    );
  } catch {
    return false;
  }
}

module.exports = [
  {
    name: 'gcstatus',
    category: 'ADMIN',
    menu: ['gcstatus (reply to a message)'],

    run: async (ctx) => {
      if (!ctx.isGroup) {
        return ctx.reply('Groups only.');
      }

      if (!(await canUse(ctx))) {
        return ctx.reply('Owner or admins only.');
      }

      const quoted = ctx.ctxInfo?.quotedMessage;

      if (!quoted) {
        return ctx.reply(
          'Reply to a text, image or video to post it as group status.'
        );
      }

      try {
        const m = unwrap(quoted) || quoted;
        let content;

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
            {
              logger: console,
              reuploadRequest: ctx.sock.updateMediaMessage,
            }
          );

          const caption =
            m.imageMessage?.caption ||
            m.videoMessage?.caption ||
            '';

          content = m.imageMessage
            ? { image: buffer, caption }
            : { video: buffer, caption };

        } else {
          const text = getText(m);

          if (!text) {
            return ctx.reply(
              "Can't post that type of message as group status."
            );
          }

          content = { text };
        }

        // Publish to the actual WhatsApp group status.
        const result = await ctx.sock.sendMessage(
          ctx.jid,
           content,
          { groupStatus: true }
        );

        if (!result?.key?.id) {
          return ctx.reply(
            'Group status was not confirmed.'
          );
        }

        return ctx.reply(
          'Group Status posted successfully! ✅'
        );

      } catch (e) {
        console.error('[GCSTATUS ERROR]', e);

        return ctx.reply(
          "Couldn't post group status: " +
          (e.message || 'Unknown error')
        );
      }
    },
  },
];
