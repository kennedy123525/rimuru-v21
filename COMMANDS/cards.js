const settings = require('./settings');
const log = require('./logger');
const { buildCardImage } = require('./cardImage');

// Cards spawn 3 times a day at these UTC hours (8am, 2pm, 8pm Nigeria time).
const SPAWN_HOURS_UTC = [7, 13, 19];
let lastKey = '';

async function randomCard() {
  const page = Math.floor(Math.random() * 2000) + 1;
  const query = `query ($page: Int) { Page(page: $page, perPage: 1) { characters(sort: FAVOURITES_DESC) { id name { full } image { large } description media(perPage: 1, sort: POPULARITY_DESC) { nodes { title { romaji } } } } } }`;
  const res = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables: { page } }),
  });
  const json = await res.json();
  const c = json?.data?.Page?.characters?.[0];
  if (!c) throw new Error('No character returned');
  const rarity = page <= 50 ? 'Legendary' : page <= 300 ? 'Epic' : page <= 1000 ? 'Rare' : 'Common';
  return {
    id: c.id,
    name: c.name.full,
    series: c.media?.nodes?.[0]?.title?.romaji || 'Unknown',
    image: c.image.large,
    bio: c.description || '',
    rarity,
  };
}

async function spawnIn(sock, chatId) {
  const card = await randomCard();
  settings.setSpawn(chatId, card);
  const png = await buildCardImage(card);
  await sock.sendMessage(chatId, {
    image: png,
    caption: `🃏 *A card appeared!* First to send *.grab* keeps it!`,
  });
}

async function spawnAll(sock) {
  for (const chatId of settings.cardChats()) {
    try {
      await spawnIn(sock, chatId);
    } catch (e) {
      log.warn(`Card spawn failed in ${chatId}: ${e.message}`);
    }
  }
}

function startCards(getSock) {
  setInterval(() => {
    const now = new Date();
    if (!SPAWN_HOURS_UTC.includes(now.getUTCHours()) || now.getUTCMinutes() !== 0) return;
    const key = now.toISOString().slice(0, 13);
    if (key === lastKey) return;
    lastKey = key;
    const sock = getSock();
    if (sock) spawnAll(sock);
  }, 30 * 1000);
}

module.exports = { spawnIn, spawnAll, startCards };