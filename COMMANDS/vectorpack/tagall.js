module.exports = [
  {
    name: 'tagallx', category: 'GROUP', menu: ['tagallx [message]'],
    run: async (ctx) => {
      console.log('tagallx run() called');
      if (!ctx.isGroup) return ctx.reply('Groups only.');
      try {
        const meta = await ctx.sock.groupMetadata(ctx.jid);
        const members = meta.participants;
        const message = ctx.argText || 'Attention everyone!';
        const mentions = members.map((p) => p.id);
        const listText = members.map((p) => '• @' + p.id.split('@')[0]).join('\n');
        await ctx.sock.sendMessage(
          ctx.jid,
          {
            text: `📢 *ATTENTION ALL*\n\n💬 ${message}\n\n👥 *Members (${members.length}):*\n${listText}`,
            mentions,
          },
          { quoted: ctx.msg }
        );
      } catch (e) {
        return ctx.reply('Failed: ' + e.message);
      }
    },
  },
];