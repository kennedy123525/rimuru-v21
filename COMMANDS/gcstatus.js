
'use strict';

const {
  downloadMediaMessage,
  generateWAMessageFromContent,
  prepareWAMessageMedia
} = require('@whiskeysockets/baileys');

const { numberOf } = require('../lib/jid');
const { unwrap, getText } = require('../lib/helpers');

const TAG = '[GCSTATUS]';

const GROUP_STATUS_NODES = [
  {
    tag: 'meta',
    attrs: {
      is_group_status: 'true',
      origin: 'group_status'
    }
  }
];

async function canUse(ctx) {
  if (ctx.isOwner) return true;
  if (!ctx.isGroup) return false;

  try {
    const meta = await ctx.sock.groupMetadata(ctx.jid);

    return meta.participants.some((p) =>
      (p.admin === 'admin' || p.admin === 'superadmin') &&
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
        let innerMessage;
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

          const prepared = await prepareWAMessageMedia(
            m.imageMessage
              ? { image: buffer, caption }
              : { video: buffer, caption },
            {
              upload: ctx.sock.waUploadToServer
            }
          );

          const mediaKey = m.imageMessage
            ? 'imageMessage'
            : 'videoMessage';

          prepared[mediaKey].contextInfo = {
            isGroupStatus: true
          };

          innerMessage = prepared;

        } else {
          const text = getText(m);

          if (!text) {
            return ctx.reply(
              "Can't post that type of message as group status."
            );
          }

          innerMessage = {
            extendedTextMessage: {
              text,
              contextInfo: {
                isGroupStatus: true
              }
            }
          };
        }

        const userJid = ctx.sock.user?.id;

        if (!userJid) {
          throw new Error('WhatsApp user identity is unavailable.');
        }

        const generated = generateWAMessageFromContent(
          ctx.jid,
          {
            groupStatusMessageV2: {
              message: innerMessage
            }
          },
          { userJid }
        );

        console.log(TAG, 'Relaying group status with metadata', {
          group: ctx.jid,
          type: mediaType,
          messageId: generated.key.id
        });

        await ctx.sock.relayMessage(
          ctx.jid,
          generated.message,
          {
            messageId: generated.key.id,
            additionalNodes: GROUP_STATUS_NODES
          }
        );

        console.log(TAG, 'GROUP STATUS RELAY COMPLETED', {
          group: ctx.jid,
          messageId: generated.key.id
        });

        return ctx.reply(
          'Group status request sent. Check the group Updates section to confirm it appeared.'
        );

      } catch (error) {
        console.error(TAG, 'SEND FAILED:', error);

        return ctx.reply(
          'Group status failed: ' +
          (error.message || 'Unknown error')
        );
      }
    }
  }
];
