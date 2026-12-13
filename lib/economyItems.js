function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

const ANIMALS = [
  { name: 'rabbit', money: [50, 150] },
  { name: 'squirrel', money: [30, 100] },
  { name: 'deer', money: [200, 500] },
  { name: 'wild boar', money: [300, 700] },
  { name: 'fox', money: [250, 600] },
  { name: 'wolf', money: [400, 900] },
  { name: 'bear', money: [700, 1500] },
  { name: 'golden eagle', money: [1000, 2000] },
];

const MINERALS = [
  { name: 'coal', quality: 'Common', money: [50, 150] },
  { name: 'iron ore', quality: 'Common', money: [100, 250] },
  { name: 'copper ore', quality: 'Rare', money: [250, 500] },
  { name: 'silver ore', quality: 'Rare', money: [400, 800] },
  { name: 'gold ore', quality: 'Epic', money: [800, 1500] },
  { name: 'emerald', quality: 'Epic', money: [1200, 2200] },
  { name: 'diamond', quality: 'Legendary', money: [2000, 4000] },
];

const FISH = [
  { name: 'sardine', money: [40, 120] },
  { name: 'catfish', money: [100, 250] },
  { name: 'salmon', money: [250, 500] },
  { name: 'tuna', money: [400, 800] },
  { name: 'swordfish', money: [700, 1300] },
  { name: 'golden koi', money: [1500, 2500] },
];

const DIG = [
  { name: 'old coin', money: [50, 150] },
  { name: 'broken pottery', money: [30, 100] },
  { name: 'rusty ring', money: [200, 400] },
  { name: 'ancient artifact', money: [800, 1600] },
  { name: 'buried treasure chest', money: [2000, 3500] },
  { name: 'nothing but dirt', money: [0, 0] },
];

function roll(list) {
  const item = pick(list);
  const [min, max] = item.money;
  const money = Math.floor(Math.random() * (max - min + 1)) + min;
  return { ...item, money };
}

function epFor(money) { return Math.max(1, Math.floor(money / 50)); }

module.exports = { ANIMALS, MINERALS, FISH, DIG, roll, epFor };