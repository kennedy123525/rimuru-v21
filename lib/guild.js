const { createStore } = require('./jsonStore');
const economy = require('./economy');

const store = createStore('guild', { members: {} });

const BRACKETS = {
  1: [1, 10],
  2: [11, 20],
  3: [21, 30],
  4: [31, 50],
  5: [51, 100],
};

function d() {
  store.data.members = store.data.members || {};
  return store.data.members;
}

function defaultMember(guildId) {
  return { guildId, hp: 100, maxHp: 100, mana: 50, maxMana: 50, gear: { weapon: null, magic: null } };
}

function getMember(num) {
  const m = d()[num];
  if (!m) return null;
  const level = economy.getUser(num).level;
  const maxHp = 100 + (level - 1) * 30;
  const maxMana = 50 + (level - 1) * 20;
  if (m.maxHp !== maxHp || m.maxMana !== maxMana) {
    m.hp = Math.max(0, m.hp + (maxHp - m.maxHp));
    m.mana = Math.max(0, m.mana + (maxMana - m.maxMana));
    m.maxHp = maxHp;
    m.maxMana = maxMana;
    store.save();
  }
  return m;
}

function eligibleGuild(level, guildId) {
  const [min, max] = BRACKETS[guildId] || [];
  return min !== undefined && level >= min && level <= max;
}

function joinGuild(num, guildId) {
  const level = economy.getUser(num).level;
  if (!BRACKETS[guildId]) return { ok: false, reason: 'No such guild. Pick 1-5.' };
  if (!eligibleGuild(level, guildId)) {
    const [min, max] = BRACKETS[guildId];
    return { ok: false, reason: `Guild ${guildId} needs level ${min}-${max}. You're level ${level}.` };
  }
  d()[num] = defaultMember(guildId);
  store.save();
  return { ok: true };
}

function leaveGuild(num) {
  delete d()[num];
  store.save();
}

function setHp(num, hp) {
  const m = getMember(num);
  if (!m) return;
  m.hp = Math.max(0, Math.min(m.maxHp, hp));
  store.save();
}
function setMana(num, mana) {
  const m = getMember(num);
  if (!m) return;
  m.mana = Math.max(0, Math.min(m.maxMana, mana));
  store.save();
}
function heal(num, amount) { const m = getMember(num); if (m) setHp(num, m.hp + amount); }
function restoreMana(num, amount) { const m = getMember(num); if (m) setMana(num, m.mana + amount); }
function damage(num, amount) { const m = getMember(num); if (m) setHp(num, m.hp - amount); }
function setGear(num, slot, item) {
  const m = getMember(num);
  if (!m) return;
  m.gear[slot] = item;
  store.save();
}
function getStats(num) {
  store.data.stats = store.data.stats || {};
  store.data.stats[num] = store.data.stats[num] ||
    { questsDone: 0, questsFailed: 0, wins: 0, losses: 0 };
  return store.data.stats[num];
}
function addStat(num, key) {
  getStats(num)[key] += 1;
  store.save();
}
function rest(num) {
  const m = getMember(num);
  if (!m) return { ok: false, reason: 'Join a guild first.' };
  if (m.mana >= m.maxMana) return { ok: false, reason: 'Your mana is already full.' };
  const wait = 30 * 60 * 1000 - (Date.now() - (m.lastRest || 0));
  if (wait > 0) return { ok: false, reason: `Rest again in ${Math.ceil(wait / 60000)} min.` };
  m.lastRest = Date.now();
  m.mana = m.maxMana;
  store.save();
  return { ok: true, mana: m.mana };
}
const SPELLS = {
  fire: { bonus: 15, price: 6000 },
  water: { bonus: 15, price: 6000 },
  earth: { bonus: 15, price: 6000 },
  wind: { bonus: 15, price: 6000 },
  lightning: { bonus: 15, price: 6000 },
  dark: { bonus: 25, price: 10000 },
};
const hasSpell = (num, name) => (getStats(num).spells || []).includes(name);
function learnSpell(num, name) {
  const s = getStats(num);
  s.spells = [...(s.spells || []), name];
  store.save();
}
const magicBonus = (num) =>
  Math.max(0, ...(getStats(num).spells || []).map((n) => SPELLS[n]?.bonus || 0));
const UPGRADE_SPELLS = ['Meteor', 'Tsunami', 'Earthquake', 'Tempest', 'Black Hole'];
const upgradeLevel = (num, kind) => (getStats(num).up || {})[kind] || 0;
function upgrade(num, kind) {
  const s = getStats(num);
  s.up = s.up || {};
  s.up[kind] = (s.up[kind] || 0) + 1;
  store.save();
  return s.up[kind];
}
module.exports = {
  BRACKETS, getMember, joinGuild, leaveGuild, setHp, setMana, heal, restoreMana, damage, setGear,
  getStats, addStat, rest, SPELLS, hasSpell, learnSpell, magicBonus,
  UPGRADE_SPELLS, upgradeLevel, upgrade,
  init: async () => { await store.load(); },
};