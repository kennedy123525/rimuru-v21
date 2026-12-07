
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { isPaired } = require('../../lib/auth');
const { groupInfo } = require('../../lib/groupTools');
const { numberOf } = require('../../lib/jid');

const STATUS_JID = 'status@broadcast';

async function downloadMedia(media, type) {
  const stream = await downloadContentFromMessage(media, type);
  const chunks = [];

  for await (const chunk of stream) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}

function unwrapMessage(message) {
  let current = message || {};

  for (let i = 0; i < 5; i++) {
    const next =
      current.ephemeralMessage?.message ||
      current.viewOnceMessage?.message ||
      current.viewOnceMessageV2?.message ||
      current.documentWithCaptionMessage?.message;

    if (!next) break;
    current = next;
  }

  return current;
}

function getMedia(message) {
  const root = unwrapMessage(message);
  const context =
    root.extendedTextMessage?.contextInfo ||
    root.imageMessage?.contextInfo ||
    root.videoMessage?.contextInfo ||
    root.audioMessage?.contextInfo;

  const quoted = unwrapMessage(context?.quotedMessage);

  return {
    image: root.imageMessage || quoted.imageMessage,
    video: root.videoMessage || quoted.videoMessage,
    audio: root.audioMessage || quoted.audioMessage,
  };
}

function getRecipients(meta, sock) {
  const own = new Set(
    [sock.user?.id, sock.user?.lid]
      .filter(Boolean)
      .map(numberOf)
  );

  const recipients = new Set();

  for (const p of meta.participants || []) {
    for (const candidate of [p.id, p.jid, p.lid, p.phoneNumber]) {
      if (!candidate) continue;

      let jid = String(candidate);

      if (!jid.includes('@')) {
        const digits = jid.replace(/\D/g, '');
        if (digits.length < 7) continue;
        jid = `${digits}@s.whatsapp.net`;
      }

      if (
        (jid.endsWith('@s.whatsapp.net') || jid.endsWith('@lid')) &&
        !own.has(numberOf(jid))
      ) {
        recipients.add(jid);
      }
    }
  }

  return [...recipients];
}

async function react(sock, msg, emoji) {
  try {
    await sock.sendMessage(msg.key.remoteJid, {
      react: { text: emoji, key: msg.key },
    });
  } catch {}
}

module.exports = {
  name: 'gcstatus',

  async execute(sock, msg, args, sender, runtime = {}) {
    const jid = msg.key.remoteJid;
    const isOwner = Boolean(runtime.isOwner);

    try {
      if (!jid || !jid.endsWith('@g.us')) {
        return sock.sendMessage(jid, {
          text: '❌ Use .gcstatus inside a group.',
        });
      }

      if (!isOwner && !isPaired(sender)) {
        return sock.sendMessage(jid, {
          text: '❌ Paired users only!',
        });
      }

      const info = await groupInfo(sock, jid);

      if (!isOwner && !info.admins.has(numberOf(sender))) {
        return sock.sendMessage(jid, {
          text: '❌ Only group admins can post this status.',
        });
      }

      const recipients = getRecipients(info.meta, sock);

      if (!recipients.length) {
        return sock.sendMessage(jid, {
          text: '❌ I could not find the group members for the status audience.',
        });
      }

      const media = getMedia(msg.message);
      const caption = args.join(' ').trim();

      if (!media.image && !media.video && !media.audio && !caption) {
        return sock.sendMessage(jid, {
          text:
            '📢 *GCSTATUS HELP*\n\n' +
            '• .gcstatus Your text → Text status\n' +
            '• Reply to an image + .gcstatus → Image status\n' +
            '• Reply to a video + .gcstatus → Video status\n' +
            '• Reply to audio + .gcstatus → Audio status\n\n' +
            'Status audience: members of this group.',
        });
      }

      await react(sock, msg, '⏳');

      let content;

      if (media.image) {
        const buffer = await downloadMedia(media.image, 'image');

        content = {
          image: buffer,
          caption: caption || media.image.caption || '',
        };
      } else if (media.video) {
        const buffer = await downloadMedia(media.video, 'video');

        content = {
          video: buffer,
          caption: caption || media.video.caption || '',
        };
      } else if (media.audio) {
        const buffer = await downloadMedia(media.audio, 'audio');

        content = {
          audio: buffer,
          mimetype: media.audio.mimetype || 'audio/ogg; codecs=opus',
          ptt: true,
        };
      } else {
        content = { text: caption };
      }

      await sock.sendMessage(STATUS_JID, content, {
        broadcast: true,
        statusJidList: recipients,
        backgroundColor: 0xFF000000,
        font: 1,
      });

      await react(sock, msg, '✅');

      return sock.sendMessage(jid, {
        text:
          '✅ *WhatsApp accepted the status request!*\n\n' +
          `👥 Audience: ${recipients.length} group members\n` +
          'Note: This does not confirm that everyone received or viewed it.',
      });
    } catch (error) {
      console.error('[gcstatus] Error:', error);

      await react(sock, msg, '❌');

      return sock.sendMessage(jid, {
        text:
          '❌ *Status failed.*\n\n' +
          `${String(error.message || error).slice(0, 250)}\n\n` +
          'Check the Railway logs for the full error.',
      });
    }
  },
};
