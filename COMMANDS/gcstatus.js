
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
      if (!ctx.isGroup) return ctx.reply('Groups only.');

      if (!(await canUse(ctx))) {
        return ctx.reply('Owner or admins only.');
      }

      const quoted = ctx.ctxInfo?.quotedMessage;

      if (!quoted) {
        return ctx.reply(
          'Reply to the text, image or video you want posted to my status.'
        );
      }

      try {
        const meta = await ctx.sock.groupMetadata(ctx.jid);

        // Use group members as the status audience.
        const statusJidList = [
          ...new Set(
            meta.participants
              .map(p => p.id || p.phoneNumber)
              .filter(jid => jid && jid.includes('@'))
          )
        ];

        if (!statusJidList.length) {
          return ctx.reply('No valid status recipients found.');
        }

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
              reuploadRequest: ctx.sock.updateMediaMessage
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
              "Can't post that type of message to status."
            );
          }

          content = { text };
        }

        const result = await ctx.sock.sendMessage(
          'status@broadcast',
          content,
          {
            broadcast: true,
            statusJidList
          }
        );

        if (!result?.key?.id) {
          return ctx.reply(
            'WhatsApp did not return a valid status message ID.'
          );
        }

        return ctx.reply(
          `Status send request accepted. ✅\nAudience: ${statusJidList.length} group members.\nCheck your WhatsApp Status to confirm publication.`
        );

      } catch (e) {
        console.error('[GCSTATUS ERROR]', e);

        return ctx.reply(
          "Couldn't post status: " + (e.message || 'Unknown error')
        );
      }
    },
  },
];
