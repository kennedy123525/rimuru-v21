// Entry point. Express keeps a web port open (Replit needs one) and
// starts the WhatsApp connection.
const express = require('express');
const config = require('./config');
const log = require('./lib/logger');
const db = require('./lib/db');
const memory = require('./lib/memory');
const settings = require('./lib/settings');
const extras = require('./lib/extras');
const { start, state } = require('./lib/connection');
const { handleMessage } = require('./messageHandler');

const app = express();
app.get('/', (_req, res) => res.send('Rimuru is up.'));
app.get('/health', (_req, res) => res.json({ status: state.status, uptimeSec: Math.floor(process.uptime()) }));

app.listen(config.port, () => log.info(`Web server on port ${config.port}`));

process.on('unhandledRejection', (e) => log.error('Unhandled rejection:', e && e.message ? e.message : e));
process.on('uncaughtException', (e) => log.error('Uncaught exception:', e && e.message ? e.message : e));

(async () => {
  const safe = async (label, fn) => {
    try { await fn(); } catch (e) { log.error(`${label} init failed:`, e.message); }
  };
  await safe('db', () => db.init());
  await safe('memory', () => memory.init());
  await safe('settings', () => settings.init());
  await safe('extras', () => extras.init());
  await safe('economy', () => require('./lib/economy').init());
  await safe('guild', () => require('./lib/guild').init());
  require('./lib/cards').startCards(() => state.sock);
  require('./lib/quest').startQuests(() => state.sock, require('./lib/settings').questChats, require('./lib/quest-runner').onSpawnStart);
  require('./COMMANDS/dungeon').start(() => state.sock);
  await start(handleMessage);
})().catch((e) => log.error('Failed to start:', e.message));