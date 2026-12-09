
'use strict';

const {
  downloadMediaMessage
} = require('@whiskeysockets/baileys');

const { numberOf } = require('../lib/jid');
const { unwrap, getText } = require('../lib/helpers');

const TAG = '[GCSTATUS]';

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
  } catch (error) {
    console.error(TAG, 'Permission check failed:', error);
    return false;
  }
}

module.exports = [
  {
    name: 'gcstatus',
    category: 'ADMIN',
    menu: ['gcstatus (reply to a message)'],

    run: async (ctx) => {
      console.log(TAG, 'COMMAND EXECUTED', {
        group: ctx.jid,
        sender: ctx.senderNum,
        isGroup: ctx.isGroup,
        isOwner: ctx.isOwner
      });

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
        let mediaType = 'text';

        if (m.imageMessage || m.videoMessage) {
          console.log(TAG, 'Downloading quoted media');

          const quotedKey = {
            remoteJid: ctx.jid,
            id: ctx.ctxInfo.stanzaId,
            participant: ctx.ctxInfo.participant
          };

          const buffer = await downloadMediaMessage(
            {
              key: quotedKey,
              message: quoted
            },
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

          mediaType = m.imageMessage ? 'image' : 'video';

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

        console.log(TAG, 'Sending group status', {
          group: ctx.jid,
          type: mediaType
        });

        const result = await ctx.sock.sendMessage(
          ctx.jid,
          content,
          { groupStatus: true }
        );

        console.log(
          TAG,
          'SEND RESULT:',
          JSON.stringify(result, null, 2)
        );

        if (!result?.key?.id) {
          return ctx.reply(
            'No message ID returned. Check Railway logs.'
          );
        }

        return ctx.reply(
          'Group status send request completed. Check group Updates to confirm publication. ✅'
        );

      } catch (error) {
        console.error(TAG, 'SEND FAILED:', error);

        return ctx.reply(
          "Group status failed: " +
          (error.message || 'Unknown error')
        );
      }
    }
  }
];
