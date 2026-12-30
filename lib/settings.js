// Switches and small facts that survive restarts:
// AI on/off per chat, Kennedy protection, claimed owner ids, prefix, AFK list.
const config = require('../config');
const { createStore } = require('./jsonStore');

const store = createStore('settings', { aiOff: {}, protectEnabled: null, claimed: [], protectAlias: [], subOwners: [], prefix: null, afk: {}, sleeping: {}, ignored: [], jailed: [], cardChats: [], spawned: {}, collection: {}, questChats: [] });
function d() {
  const s = store.data;
  s.aiOff = s.aiOff || {};
  s.claimed = s.claimed || [];
  s.protectAlias = s.protectAlias || [];
  s.subOwners = s.subOwners || [];
  s.sleeping = s.sleeping || {};
  s.afk = s.afk || {};
  s.ignored = s.ignored || [];
  s.jailed = s.jailed || [];
  s.cardChats = s.cardChats || [];
  s.spawned = s.spawned || {};
  s.collection = s.collection || {};
  s.questChats = s.questChats || [];
  if (s.protectEnabled === undefined) s.protectEnabled = null;
  if (s.prefix === undefined) s.prefix = null;
  return s;
}
const uniq = (a) => [...new Set(a)];

// --- AI on/off per chat
const isAiOn = (chatId) => !d().aiOff[chatId];
function setAi(chatId, on) { if (on) delete d().aiOff[chatId]; else d().aiOff[chatId] = true; store.save(); }

// --- Kennedy protection switch
const isProtectOn = () => (d().protectEnabled === null ? config.protectedContact.enabled : d().protectEnabled);
function setProtect(on) { d().protectEnabled = Boolean(on); store.save(); }

// --- Command prefix
const prefix = () => d().prefix || config.prefix;
function setPrefix(p) { d().prefix = p && p !== config.prefix ? p : null; store.save(); }

// --- Owner / protected identities (phone numbers AND hidden LIDs, digits only)
const claimed = () => d().claimed.slice();
const isMainOwner = (num) => config.owner.ids.includes(num) || d().claimed.includes(num);
const isSubOwner = (num) => d().subOwners.includes(num);
const isOwner = (num) => isMainOwner(num) || isSubOwner(num); // may use owner-only commands
const subOwners = () => d().subOwners.slice();
function addSubOwners(nums) {
  const before = d().subOwners.length;
  d().subOwners = uniq([...d().subOwners, ...nums.filter((n) => n && !isMainOwner(n))]);
  if (d().subOwners.length !== before) store.save();
  return d().subOwners.length - before;
}
function removeSubOwners(nums) {
  const before = d().subOwners.length;
  d().subOwners = d().subOwners.filter((n) => !nums.includes(n));
  if (d().subOwners.length !== before) store.save();
  return before - d().subOwners.length;
}
function addClaimed(nums) {
  const before = d().claimed.length;
  d().claimed = uniq([...d().claimed, ...nums.filter(Boolean)]);
  if (d().claimed.length !== before) store.save();
  return d().claimed.length !== before;
}
function clearClaimed() { d().claimed = []; d().protectAlias = []; store.save(); }
function addProtectAlias(nums) {
  const before = d().protectAlias.length;
  d().protectAlias = uniq([...d().protectAlias, ...nums.filter(Boolean)]);
  if (d().protectAlias.length !== before) store.save();
}
const protectedIds = () => uniq([...config.protectedContact.ids, ...d().claimed, ...d().protectAlias]);

// --- Sleep: while asleep in a chat, Rimuru ignores everything there except the owner's wake-up
const isAsleep = (chatId) => Boolean(d().sleeping[chatId]);
function setSleep(chatId, on) { if (on) d().sleeping[chatId] = true; else delete d().sleeping[chatId]; store.save(); }

// --- AFK
const getAfk = (num) => d().afk[num] || null;
function setAfk(num, info) { d().afk[num] = info; store.save(); }
function clearAfk(num) { delete d().afk[num]; store.save(); }

// --- Ignore list (owner-controlled)
const isIgnored = (num) => d().ignored.includes(num);
function addIgnored(nums) {
  d().ignored = uniq([...d().ignored, ...nums.filter(Boolean)]);
  store.save();
}
function removeIgnored(nums) {
  d().ignored = d().ignored.filter((n) => !nums.includes(n));
  store.save();
}
// --- Jail list (per group: their messages get deleted)
const isJailed = (chatId, num) => d().jailed.includes(`${chatId}|${num}`);
function addJailed(chatId, nums) {
  d().jailed = uniq([...d().jailed, ...nums.filter(Boolean).map((n) => `${chatId}|${n}`)]);
  store.save();
}
function removeJailed(chatId, nums) {
  const gone = nums.map((n) => `${chatId}|${n}`);
  d().jailed = d().jailed.filter((k) => !gone.includes(k));
  store.save();
}
// --- Anime cards
const cardChats = () => d().cardChats.slice();
function setCardChat(chatId, on) {
  d().cardChats = on ? uniq([...d().cardChats, chatId]) : d().cardChats.filter((c) => c !== chatId);
  store.save();
}
const questChats = () => d().questChats.slice();
function setQuestChat(chatId, on) {
  d().questChats = on ? uniq([...d().questChats, chatId]) : d().questChats.filter((c) => c !== chatId);
  store.save();
}
const getSpawn = (chatId) => d().spawned[chatId] || null;
function setSpawn(chatId, card) {
  if (card) d().spawned[chatId] = card; else delete d().spawned[chatId];
  store.save();
}
const getCards = (num) => (d().collection[num] || []).slice();
function addCard(num, card) {
  d().collection[num] = [...(d().collection[num] || []), card];
  store.save();
}
function removeCardAt(num, index) {
  const list = d().collection[num] || [];
  if (index < 0 || index >= list.length) return null;
  const [card] = list.splice(index, 1);
  store.save();
  return card;
}
const topCards = (limit = 10) =>
  Object.entries(d().collection)
    .map(([num, cards]) => ({ num, count: cards.length }))
    .filter((p) => p.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);

module.exports = {
  isAiOn, setAi, isProtectOn, setProtect, prefix, setPrefix,
  claimed, isOwner, isMainOwner, isSubOwner, subOwners, addSubOwners, removeSubOwners,
  addClaimed, clearClaimed, addProtectAlias, protectedIds,
  isIgnored, addIgnored, removeIgnored, isJailed, addJailed, removeJailed,
  cardChats, setCardChat, questChats, setQuestChat, getSpawn, setSpawn,
  getCards, addCard, removeCardAt, topCards,
  getAfk, setAfk, clearAfk, isAsleep, setSleep,
  init: async () => { await store.load(); d(); },
};