
require('../lib/ffmpeg');

const sharp = require('sharp');
const config = require('../config');
const { findMedia, download } = require('../lib/helpers');
const { gifToMp4 } = require('../lib/ffmpeg');

let Fancy = null;
try {
  Fancy = require('wa-sticker-formatter');
} catch (_) {}

const MAX_IMAGE = 10 * 1024 * 1024;
const MAX_VIDEO = 15 * 1024 * 1024;
const MAX_SECONDS = 10;
const MAX_STATIC_BYTES = 100 * 1024;
const MAX_ANIMATED_BYTES = 1024 * 1024;

const size = (node) => Number(node.fileLength) || 0;

async function liteSticker(buf) {
  for (const quality of [85, 70, 55, 40, 25]) {
    const out = await sharp(buf)
      .rotate()
      .resize(512, 512, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .webp({ quality, effort: 5 })
      .toBuffer();

    if (out.length <= MAX_STATIC_BYTES) return out;
  }

  return null;
}

async function fancySticker(buf) {
  for (const quality of [70, 50, 30]) {
    const sticker = new Fancy.Sticker(buf, {
      pack: config.sticker.pack,
      author: config.sticker.author,
      type: Fancy.StickerTypes.FULL,
      quality,
      background: 'transparent',
    });

    const out = await sticker.toBuffer();
    if (out.length <= MAX_ANIMATED_BYTES) return out;
  }

  return null;
}

async function makeSticker(ctx) {
  try {
    const media = findMedia(ctx.msg, ['image', 'video']);

    if (!media) {
      return ctx.reply('Reply to an image with .s');
    }

    if (media.kind === 'image' && size(media.node) > MAX_IMAGE) {
      return ctx.reply('That image is too big (10 MB max).');
    }

    if (media.kind === 'video') {
      if (!Fancy) {
        return ctx.reply("Video stickers aren't enabled. Images still work.");
      }

      if (size(media.node) > MAX_VIDEO) {
        return ctx.reply('That video is too big (15 MB max).');
      }

      if ((media.node.seconds || 0) > MAX_SECONDS) {
        return ctx.reply(`Videos must be ${MAX_SECONDS} seconds or less.`);
      }
    }

    const buf = await download(ctx.sock, media.source);

    const out = media.kind === 'video'
      ? await fancySticker(buf)
      : await liteSticker(buf);

    if (!out) {
      return ctx.reply("Couldn't fit that image under WhatsApp's sticker size limit.");
    }

    // Deliberately do not quote the original message.
    return ctx.sock.sendMessage(ctx.jid, { sticker: out });
  } catch (error) {
    console.error('[sticker] Error:', error);
    return ctx.reply('❌ Sticker conversion failed. Check Railway logs.');
  }
}

async function stickerToImage(ctx) {
  try {
    const media = findMedia(ctx.msg, ['sticker']);

    if (!media) {
      return ctx.reply('Reply to a sticker first.');
    }

    const buf = await download(ctx.sock, media.source);

    if (media.node.isAnimated) {
      try {
        const gif = await sharp(buf, { animated: true }).gif().toBuffer();
        const mp4 = await gifToMp4(gif);

        return ctx.sock.sendMessage(ctx.jid, {
          video: mp4,
          gifPlayback: true,
        });
      } catch (_) {
        return ctx.reply("I can't convert animated stickers on this server. Static ones work.");
      }
    }

    const png = await sharp(buf).png().toBuffer();

    return ctx.sock.sendMessage(ctx.jid, { image: png });
  } catch (error) {
    console.error('[sticker-to-image] Error:', error);
    return ctx.reply('❌ Conversion failed. Check Railway logs.');
  }
}

module.exports = [
  {
    name: 'take',
    category: 'STICKER TOOLS',
    menu: ['take'],
    run: stickerToImage,
  },
  {
    name: 'toimg',
    category: 'STICKER TOOLS',
    menu: ['toimg'],
    run: stickerToImage,
  },
  {
    name: 's',
    aliases: ['sticker'],
    category: 'STICKER TOOLS',
    menu: ['s'],
    run: makeSticker,
  },
];
