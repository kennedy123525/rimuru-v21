const economy = require('./economy');

const JOIN_WINDOW_MS = 2 * 60 * 1000;
const HEIST_COOLDOWN_MS = 60 * 60 * 1000; // 1 hour
const ROB_LOCK_MS = 60 * 60 * 1000; // can't heist someone you robbed in the last hour
const MIN_WALLET = 10000;
const MIN_TARGET_BANK = 50000;

const active = new Map(); // groupId -> heist state

function getActive(groupId) { return active.get(groupId) || null; }

function canStart(starterNum, targetNum, groupId) {
  if (active.has(groupId)) return { ok: false, reason: 'A heist is already running in this group.' };
  if (starterNum === targetNum) return { ok: false, reason: "You can't heist yourself." };

  const u = economy.getUser(starterNum);
  if (economy.itemCount(starterNum, 'heistKit') < 1) return { ok: false, reason: 'You need a Master Heist Kit. Buy one in .shop.' };
  if (economy.itemCount(starterNum, 'accessCard') < 1) return { ok: false, reason: 'You need an unused Access Card. Buy one in .shop.' };
  if (u.money < MIN_WALLET) return { ok: false, reason: `You need at least ¥${MIN_WALLET} in your wallet.` };

  const target = economy.getUser(targetNum);
  if (target.bank < MIN_TARGET_BANK) return { ok: false, reason: `Target needs at least ¥${MIN_TARGET_BANK} in their bank.` };

  if (economy.wasRecentlyRobbed(starterNum, targetNum, ROB_LOCK_MS)) {
    return { ok: false, reason: "You can't heist someone you've recently robbed." };
  }

  const left = economy.cooldownLeft(starterNum, 'heist', HEIST_COOLDOWN_MS);
  if (left) return { ok: false, reason: `You're still cooling down. Try again in ${economy.fmtMs(left)}.` };

  return { ok: true };
}

function start(groupId, starterNum, targetNum, onResolve) {
  economy.useItem(starterNum, 'heistKit', 1);
  economy.useItem(starterNum, 'accessCard', 1);
  economy.setCooldown(starterNum, 'heist');

  const state = {
    starterNum,
    targetNum,
    joined: new Set([starterNum]),
    endsAt: Date.now() + JOIN_WINDOW_MS,
  };
  active.set(groupId, state);

  const timer = setTimeout(() => {
    active.delete(groupId);
    onResolve(resolve(state));
  }, JOIN_WINDOW_MS);
  timer.unref && timer.unref();

  return state;
}

function join(groupId, num) {
  const state = active.get(groupId);
  if (!state) return { ok: false, reason: 'No heist is running right now.' };
  if (state.joined.has(num)) return { ok: false, reason: "You're already in." };
  if (num === state.targetNum) return { ok: false, reason: "You can't join a heist against yourself." };
  state.joined.add(num);
  return { ok: true, count: state.joined.size };
}

function resolve(state) {
  const crew = [...state.joined];
  const successChance = Math.min(0.85, 0.35 + crew.length * 0.08);
  const success = Math.random() < successChance;
  if (!success) return { success, crew, total: 0, each: 0 };

  const bank = economy.getUser(state.targetNum).bank;
  const loot = Math.floor(bank * (0.2 + Math.random() * 0.2));
  const total = economy.withdraw(state.targetNum, loot) || 0;
  economy.removeMoney(state.targetNum, total);
  const each = Math.floor(total / crew.length);
  crew.forEach((n) => economy.addMoney(n, each));
  return { success, crew, total, each };
}

module.exports = { getActive, canStart, start, join };