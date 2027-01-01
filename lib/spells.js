const guild = require('./guild');

const TREE = {
  fire: ['fire ball', 'flame lance', 'fire storm', 'lava burst', 'inferno', 'phoenix blaze'],
  water: ['water jet', 'ice spear', 'whirlpool', 'frost nova', 'tsunami', 'leviathan'],
  earth: ['earth spike', 'rock cannon', 'sand tomb', 'quake', 'meteor', 'titan fist'],
  wind: ['wind blade', 'gale slash', 'cyclone', 'vacuum cutter', 'tempest', 'sky breaker'],
  lightning: ['lightning bolt', 'spark chain', 'thunder lance', 'plasma orb', 'storm call', 'divine thunder'],
  dark: ['dark void', 'shadow claw', 'soul drain', 'abyss gate', 'eclipse', 'black hole'],
};

const chosen = new Map();

const power = (s) => s ? guild.SPELLS[s.element].bonus + s.tier * 20 : 0;

function unlocked(num) {
  const level = guild.upgradeLevel(num, 'magic');
  return Object.keys(TREE)
    .filter((e) => guild.hasSpell(num, e))
    .flatMap((element) => TREE[element].slice(0, level + 1)
      .map((name, tier) => ({ element, name, tier })));
}

function pick(num, words) {
  const list = unlocked(num);
  let spell;
  if (!words) spell = [...list].sort((a, b) => power(b) - power(a))[0];
  else spell = list.find((s) => s.name === words) ||
    list.filter((s) => s.element === words).pop();
  chosen.set(num, spell);
  return spell;
}

module.exports = { TREE, unlocked, pick, power, chosenPower: (num) => power(chosen.get(num)) };