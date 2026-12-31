const economy = require('./economy');
const guild = require('./guild');

const JOIN_WINDOW_MS = 2 * 60 * 1000;
const BATTLE_TIMEOUT_MS = 3 * 60 * 1000;
const MAX_PARTY = 5;
const SPAWN_HOURS_UTC = [6, 9, 13, 17, 20]; // 5x a day

const active = new Map(); // chatId -> quest state
let lastKey = '';

const QUEST_NAMES = ['Goblin ambush in the old mines', 'Cursed ruins exploration', 'Bandit camp raid', 'Dragon hatchling sighting', 'Haunted forest patrol', 'Smuggler den bust'];
const MONSTER_NAMES = ['Goblin Brute', 'Cursed Wraith', 'Bandit Chief', 'Young Drake', 'Forest Troll', 'Smuggler Boss'];

function getActive(chatId) { return active.get(chatId) || null; }

// ---- Phase 1: forming the party ----
function spawn(chatId, onJoinWindowEnd) {
  if (active.has(chatId)) return null;
  const state = { phase: 'joining', name: QUEST_NAMES[Math.floor(Math.random() * QUEST_NAMES.length)], party: new Set() };
  active.set(chatId, state);
  const timer = setTimeout(() => {
    if (getActive(chatId) !== state) return;
    if (state.party.size === 0) { active.delete(chatId); onJoinWindowEnd(null); return; }
    startBattle(state);
    onJoinWindowEnd(state);
  }, JOIN_WINDOW_MS);
  timer.unref && timer.unref();
  return state;
}

function join(chatId, num) {
  const state = active.get(chatId);
  if (!state || state.phase !== 'joining') return { ok: false, reason: 'No quest is open to join right now.' };
  if (state.party.has(num)) return { ok: false, reason: "You're already on this quest." };
  if (state.party.size >= MAX_PARTY) return { ok: false, reason: 'This quest party is full (5 max).' };
  const m = guild.getMember(num);
  if (!m) return { ok: false, reason: 'Join a guild first with .guild <1-5>.' };
  if (m.hp <= 0) return { ok: false, reason: "You're too hurt. Heal up with .useheal first." };
  state.party.add(num);
  return { ok: true, count: state.party.size };
}

// ---- Phase 2: battle (free-for-all moves until the monster dies) ----
function startBattle(state) {
  const size = state.party.size;
  state.phase = 'battle';
  state.monster = { name: MONSTER_NAMES[Math.floor(Math.random() * MONSTER_NAMES.length)], hp: 120 + size * 60, maxHp: 120 + size * 60 };
  state.status = {};
  for (const num of state.party) state.status[num] = { defending: false, fled: false };
  state.timeout = setTimeout(() => {
    if ([...active.values()].includes(state)) {
      for (const [chatId, s] of active) if (s === state) active.delete(chatId);
      if (state.onEnd) state.onEnd(state, 'timeout');
    }
  }, BATTLE_TIMEOUT_MS);
  state.timeout.unref && state.timeout.unref();
}

function chatIdOf(state) { for (const [chatId, s] of active) if (s === state) return chatId; return null; }

function inBattle(chatId, num) {
  const state = active.get(chatId);
  if (!state || state.phase !== 'battle' || !state.party.has(num)) return false;
  const st = state.status[num];
  return Boolean(st && !st.fled && guild.getMember(num).hp > 0);
}

function weaponPower(num) {
  const base = guild.getMember(num).gear.weapon ? 25 : 12;
  return base + guild.upgradeLevel(num, 'sword') * 20;
}
function magicPower(num) {
  const base = guild.getMember(num).gear.magic ? 40 : 0;
  return base + guild.magicBonus(num) + guild.upgradeLevel(num, 'magic') * 20;
}

function endIfOver(chatId, state) {
  if (state.monster.hp <= 0) {
    active.delete(chatId);
    clearTimeout(state.timeout);
    if (state.onEnd) state.onEnd(state, 'victory');
    return true;
  }
  const allDone = [...state.party].every((num) => state.status[num].fled || guild.getMember(num).hp <= 0);
  if (allDone) {
    active.delete(chatId);
    clearTimeout(state.timeout);
    if (state.onEnd) state.onEnd(state, 'wipe');
    return true;
  }
  return false;
}

function monsterRetaliate(num, reduced) {
  const dmg = Math.floor(Math.random() * 20) + 10;
  const taken = reduced ? Math.floor(dmg / 2) : dmg;
  guild.damage(num, taken);
  return taken;
}

function doMove(chatId, num, kind) {
  const state = active.get(chatId);
  if (!inBattle(chatId, num)) return { ok: false, reason: 'You are not in an active battle here.' };

  if (kind === 'defend') {
    state.status[num].defending = true;
    return { ok: true, move: 'defend' };
  }
  if (kind === 'flee') {
    state.status[num].fled = true;
    const over = endIfOver(chatId, state);
    return { ok: true, move: 'flee', over };
  }

  let dmg;
  if (kind === 'magic') {
    const m = guild.getMember(num);
    if (!m.gear.magic) return { ok: false, reason: "You don't have a magic staff. Buy one in .shop." };
    if (m.mana < 15) return { ok: false, reason: 'Not enough mana (need 15). Use .usemana to refill.' };
    guild.setMana(num, m.mana - 15);
    dmg = magicPower(num) + Math.floor(Math.random() * 15);
  } else {
    dmg = weaponPower(num) + Math.floor(Math.random() * 10);
  }

  state.monster.hp -= dmg;
  const wasDefending = state.status[num].defending;
  state.status[num].defending = false;
  let taken = 0;
  if (state.monster.hp > 0) taken = monsterRetaliate(num, wasDefending);
  const over = endIfOver(chatId, state);
  return { ok: true, move: kind, dmg, taken, monsterHp: Math.max(0, state.monster.hp), maxHp: state.monster.maxHp, died: guild.getMember(num).hp <= 0, over };
}

function rewardSurvivors(state) {
  const survivors = [...state.party].filter((num) => !state.status[num].fled && guild.getMember(num).hp > 0);
  const results = [];
  for (const num of survivors) {
    const money = Math.floor(Math.random() * 1200) + 600;
    const ep = Math.floor(money / 30);
    economy.addMoney(num, money);
    economy.addEp(num, ep);
    economy.addMaterial(num, 'monster_essence', 1);
    results.push({ num, money, ep });
  }
  return results;
}

// ---- auto-spawn scheduler (5x a day) ----
function startQuests(getSock, questChats, onSpawnStart) {
  setInterval(() => {
    const now = new Date();
    if (!SPAWN_HOURS_UTC.includes(now.getUTCHours()) || now.getUTCMinutes() !== 0) return;
    const key = now.toISOString().slice(0, 13);
    if (key === lastKey) return;
    lastKey = key;
    const sock = getSock();
    if (!sock) return;
    for (const chatId of questChats()) {
      if (active.has(chatId)) continue;
      onSpawnStart(sock, chatId);
    }
  }, 30 * 1000);
}

module.exports = { spawn, join, getActive, MAX_PARTY, doMove, rewardSurvivors, inBattle, startQuests };