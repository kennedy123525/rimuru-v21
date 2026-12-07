
'use strict';

// RIMURU MUSIC — CHAD FDEV / VECTOR-MD
// Reliable iTunes search + official 30-second previews.
// Commands: .play, .song, .music

const config = require('../config');
const { request } = require('../lib/http');

const COUNTRY = config.music?.country || 'US';

function clean(value, max = 100) {
  return String(value || '').replace(/[\r\n]/g, ' ').trim().slice(0, max);
}

function youtubeSearch(artist, title) {
  const query = encodeURIComponent(`${artist} ${title}`);
  return `https://www.youtube.com/results?search_query=${query}`;
}

module.exports = [
  {
    name: 'play',
    aliases: ['song', 'music'],
    category: 'MEDIA',
    menu: ['play'],

    run: async (ctx) => {
      const query = clean(ctx.argText, 150);

      if (!query) {
        return ctx.reply('Tell me the song name and artist. Example: .play Rema - Calm Down');
      }

      await ctx.reply(`🔎 Searching for *${query}*...`);

      let data;

      // Search iTunes
      try {
        const url =
          `https://itunes.apple.com/search?term=${encodeURIComponent(query)}` +
          `&media=music&entity=song&limit=5&country=${encodeURIComponent(COUNTRY)}`;

        data = await request(url, { timeoutMs: 20000 });

        if (!data || !Array.isArray(data.results)) {
          throw new Error('Invalid music search response');
        }
      } catch (error) {
        console.error('[play] Search error:', error.message);
        return ctx.reply(
          '❌ Music search is temporarily unavailable. Please try again shortly.'
        );
      }

      if (!data.results.length) {
        return ctx.reply(
          `❌ I couldn't find *${query}*. Try the artist name and song title.`
        );
      }

      // Prefer a result that has a playable preview
      const track =
        data.results.find(item => item.previewUrl) ||
        data.results[0];

      const title = clean(track.trackName);
      const artist = clean(track.artistName);
      const album = clean(track.collectionName);
      const listenLink = track.trackViewUrl || '';
      const ytLink = youtubeSearch(artist, title);

      const caption = [
        `🎵 *${title || query}*`,
        `👤 Artist: ${artist || 'Unknown'}`,
        album ? `💿 Album: ${album}` : '',
        '',
        listenLink ? `🍎 Listen: ${listenLink}` : '',
        `▶️ YouTube: ${ytLink}`,
        '',
        track.previewUrl
          ? '🎧 Sending the available preview...'
          : 'ℹ️ No preview is available for this track. Use the listening links above.'
      ].filter(Boolean).join('\n');

      // Send artwork if available
      if (track.artworkUrl100) {
        try {
          const artworkUrl = track.artworkUrl100.replace('100x100', '600x600');
          const artwork = await request(artworkUrl, {
            as: 'buffer',
            timeoutMs: 15000
          });

          await ctx.sock.sendMessage(ctx.jid, {
            image: artwork,
            caption
          }, { quoted: ctx.msg });
        } catch (error) {
          console.error('[play] Artwork error:', error.message);
          await ctx.reply(caption);
        }
      } else {
        await ctx.reply(caption);
      }

      // Send official preview if available
      if (track.previewUrl) {
        try {
          const preview = await request(track.previewUrl, {
            as: 'buffer',
            timeoutMs: 25000
          });

          if (!Buffer.isBuffer(preview) || preview.length < 1000) {
            throw new Error('Preview was empty or invalid');
          }

          await ctx.sock.sendMessage(ctx.jid, {
            audio: preview,
            mimetype: 'audio/mp4',
            ptt: false,
            fileName: `${clean(title || 'music').replace(/[^\w\s-]/g, '')}.m4a`
          }, { quoted: ctx.msg });

        } catch (error) {
          console.error('[play] Preview error:', error.message);
          await ctx.reply(
            '⚠️ The preview could not be loaded this time. The listening links above are still available.'
          );
        }
      }
    }
  }
];
