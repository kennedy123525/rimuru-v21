const { createStore } = require('./jsonStore');

const store = createStore('economy', { users: {} });

function d() {
  store.data.users = store.data.users || {};
  return store.data.users;
}

const COOLDOWN_SHORT = 20 * 60 * 1000; // 20 min
const COOLDOWN_DAILY = 24 * 60 * 60 * 1000; // 24 hours

function defaultUser() {
  return {
    money: 0, bank: 0, ep: 0, level: 1, cooldowns: {},
    tools: { hunt: 1, mine: 1, fish: 1, dig: 1 },
    items: { heistKit: 0, accessCard: 0, healPotion: 0, manaPotion: 0 },
    materials: {},
    robbedTargets: {},
  };
}

function getUser(num) {
  const u = d();
  if (!u[num]) u[num] = defaultUser();
  u[num].cooldowns = u[num].cooldowns || {};
  u[num].tools = u[num].tools || { hunt: 1, mine: 1, fish: 1, dig: 1 };
  u[num].items = u[num].items || { heistKit: 0, accessCard: 0, healPotion: 0, manaPotion: 0 };
  u[num].materials = u[num].materials || {};
  u[num].robbedTargets = u[num].robbedTargets || {};
  if (u[num].level === undefined) u[num].level = 1;
  if (u[num].ep === undefined) u[num].ep = 0;
  if (u[num].bank === undefined) u[num].bank = 0;
  return u[num];
}

function save() { store.save(); }

// cooldown: 0 if ready, otherwise ms remaining
function cooldownLeft(num, key, lengthMs) {
  const u = getUser(num);
  const last = u.cooldowns[key] || 0;
  const left = last + lengthMs - Date.now();
  return left > 0 ? left : 0;
}
function setCooldown(num, key) {
  getUser(num).cooldowns[key] = Date.now();
  save();
}

function addMoney(num, amt) { getUser(num).money += amt; save(); }
function addEp(num, amt) { getUser(num).ep += amt; save(); }
function removeMoney(num, amt) {
  const u = getUser(num);
  const taken = Math.min(u.money, amt);
  u.money -= taken;
  save();
  return taken;
}

function deposit(num, amt) {
  const u = getUser(num);
  const take = Math.min(u.money, amt);
  u.money -= take;
  u.bank += take;
  save();
  return take;
}

function withdraw(num, amt) {
  const u = getUser(num);
  const take = Math.min(u.bank, amt);
  u.bank -= take;
  u.money += take;
  save();
  return take;
}

function levelCost(level) { return level * 100; }
function tryLevelUp(num) {
  const u = getUser(num);
  const cost = levelCost(u.level);
  if (u.ep < cost) return null;
  u.ep -= cost;
  u.level += 1;
  save();
  return u.level;
}

const TOOL_PRICES = { 2: 2000, 3: 5000, 4: 12000, 5: 30000 };
const ITEM_PRICES = {
  heistKit: 8000, accessCard: 6000,
  healPotion: 500, manaPotion: 400,
  sword: 3000, magicStaff: 3500,
};
function buyTool(num, kind) {
  const u = getUser(num);
  const current = u.tools[kind] || 1;
  const next = current + 1;
  const price = TOOL_PRICES[next];
  if (!price) return { ok: false, reason: 'maxed' };
  if (u.money < price) return { ok: false, reason: 'poor', price };
  u.money -= price;
  u.tools[kind] = next;
  save();
  return { ok: true, tier: next, price };
}

function fmtMs(ms) {
  const s = Math.ceil(ms / 1000);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m}m ${r}s` : `${r}s`;
}
function addItem(num, key, qty = 1) { getUser(num).items[key] = (getUser(num).items[key] || 0) + qty; save(); }
function addMaterial(num, key, qty = 1) { getUser(num).materials[key] = (getUser(num).materials[key] || 0) + qty; save(); }
function materialCount(num, key) { return getUser(num).materials[key] || 0; }
function itemCount(num, key) { return getUser(num).items[key] || 0; }
function useItem(num, key, qty = 1) {
  const u = getUser(num);
  if ((u.items[key] || 0) < qty) return false;
  u.items[key] -= qty;
  save();
  return true;
}
function recordRob(num, targetNum) { getUser(num).robbedTargets[targetNum] = Date.now(); save(); }
function wasRecentlyRobbed(num, targetNum, windowMs) {
  const t = getUser(num).robbedTargets[targetNum];
  return Boolean(t && Date.now() - t < windowMs);
}
function addBank(num, amt) { getUser(num).bank += amt; save(); }
function removeBank(num, amt) {
  const u = getUser(num);
  const taken = Math.min(u.bank, amt);
  u.bank -= taken;
  save();
  return taken;
}
function totalFunds(num) {
  const u = getUser(num);
  return u.money + u.bank;
}
function removeCombined(num, amt) {
  const u = getUser(num);
  const fromWallet = Math.min(u.money, amt);
  u.money -= fromWallet;
  let remaining = amt - fromWallet;
  const fromBank = Math.min(u.bank, remaining);
  u.bank -= fromBank;
  remaining -= fromBank;
  save();
  return amt - remaining;
}
const allUsers = () => Object.entries(d()).map(([num, u]) => ({ num, ...u }));
module.exports = {
  getUser, addMoney, addEp, removeMoney, deposit,withdraw, cooldownLeft, setCooldown, addMaterial, materialCount,
  tryLevelUp, levelCost, buyTool, TOOL_PRICES, totalFunds, removeCombined, fmtMs, ITEM_PRICES,
  COOLDOWN_SHORT, COOLDOWN_DAILY,
    addItem, itemCount, useItem, recordRob, wasRecentlyRobbed, addBank, removeBank, allUsers,
  init: async () => { await store.load(); d(); },
};