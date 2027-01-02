module.exports = [
  {
    name: 'pinterest', category: 'AI', menu: ['pinterest <search>'],
    run: async (ctx) => {
      const q = (ctx.argText || '').trim();
      if (!q) return ctx.reply('Use .pinterest rimuru');
      const res = await fetch(`https://wallhaven.cc/api/v1/search?categories=010&purity=100&q=${encodeURIComponent(q)}`);
      const { data = [] } = await res.json();
      if (!data.length) return ctx.reply('No pictures found.');
      const picks = data.sort(() => Math.random() - 0.5).slice(0, 5);
      for (const p of picks) {
        await ctx.sock.sendMessage(ctx.jid, { image: { url: p.path } });
      }
    },
  },
];