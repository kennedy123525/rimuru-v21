const sharp = require('sharp');

const RARITY = {
  c: [1, '#9aa0a6'], common: [1, '#9aa0a6'],
  u: [2, '#3fbf6f'], uncommon: [2, '#3fbf6f'],
  r: [3, '#2f9bf0'], rare: [3, '#2f9bf0'],
  e: [4, '#b055e6'], epic: [4, '#b055e6'], sr: [4, '#b055e6'],
  l: [5, '#f2b01e'], legendary: [5, '#f2b01e'], ssr: [5, '#f2b01e'],
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function cleanBio(text) {
  return String(text || '')
    .replace(/~![\s\S]*?(!~|$)/g, '')            // spoilers
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')     // links
    .replace(/<[^>]+>/g, ' ')
    .replace(/__|\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrap(text, width = 50, max = 4) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const i = lines.length - 1;
    if ((lines[i] + ' ' + word).trim().length <= width) lines[i] = (lines[i] + ' ' + word).trim();
    else if (lines.length < max) lines.push(word);
    else { lines[i] += '...'; break; }
  }
  return lines;
}

function star(cx, cy, r) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r * 0.45 : r;
    pts.push(`${cx + rad * Math.cos(a)},${cy + rad * Math.sin(a)}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="url(#gold)" stroke="#fff4b0" stroke-width="3"/>`;
}

async function buildCardImage(card) {
  const key = String(card.rarity || '').toLowerCase();
  const [count, color] = RARITY[key] || [3, '#2f9bf0'];

  const res = await fetch(card.image);
  if (!res.ok) throw new Error('Could not download card art');
  const art = await sharp(Buffer.from(await res.arrayBuffer()))
    .resize(664, 864, { fit: 'cover', position: 'top', kernel: 'lanczos3' })
    .sharpen({ sigma: 1 })
    .modulate({ saturation: 1.1 })
    .toBuffer();

  const name = String(card.name || '').toUpperCase();
  const series = String(card.series || '').toUpperCase();
  const nameSize = Math.min(34, Math.floor(850 / Math.max(name.length, 1)));
  const seriesSize = Math.min(28, Math.floor(950 / Math.max(series.length, 1)));
  const stars = Array.from({ length: count }, (_, i) =>
    star(350 + (i - (count - 1) / 2) * 68, 620, 36)).join('');
  const bio = wrap(cleanBio(card.bio)).map((l, i) =>
    `<text x="350" y="${722 + i * 30}" font-size="21" fill="#fff" text-anchor="middle">${esc(l)}</text>`).join('');

  const overlay = `<svg width="700" height="900" xmlns="http://www.w3.org/2000/svg" font-family="DejaVu Sans, sans-serif">
    <defs>
      <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#000" stop-opacity="0"/>
        <stop offset="0.45" stop-color="#000" stop-opacity="0.75"/>
        <stop offset="1" stop-color="#000" stop-opacity="0.96"/>
      </linearGradient>
      <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff27a"/><stop offset="1" stop-color="#f0a500"/>
      </linearGradient>
    </defs>
    <rect x="18" y="540" width="664" height="342" fill="url(#fade)"/>
    <rect x="18" y="36" width="664" height="66" fill="#000" opacity="0.65"/>
    <circle cx="62" cy="69" r="30" fill="${color}" stroke="#fff" stroke-width="3"/>
    <text x="62" y="80" font-size="30" font-weight="bold" fill="#fff" text-anchor="middle">${esc(String(card.rarity || '?')[0].toUpperCase())}</text>
    <text x="108" y="81" font-size="${nameSize}" font-weight="bold" fill="#fff">${esc(name)}</text>
    ${stars}
    <polygon points="18,650 170,650 145,690 18,690" fill="#111" opacity="0.85"/>
    <text x="42" y="679" font-size="25" fill="#fff">INFO</text>
    ${bio}
    <text x="660" y="862" font-size="${seriesSize}" font-weight="bold" fill="${color}" text-anchor="end">${esc(series)}</text>
    <rect x="9" y="9" width="682" height="882" fill="none" stroke="${color}" stroke-width="18"/>
  </svg>`;

  return sharp({ create: { width: 700, height: 900, channels: 4, background: color } })
    .composite([{ input: art, left: 18, top: 18 }, { input: Buffer.from(overlay) }])
    .png()
    .toBuffer();
}

const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const run = require('util').promisify(require('child_process').execFile);
const ffmpeg = require('ffmpeg-static');

async function animateCard(png) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'card-'));
  const file = (n) => path.join(dir, n);
  try {
    const shine = `<svg width="260" height="900" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="g">
        <stop offset="0" stop-color="#fff" stop-opacity="0"/>
        <stop offset="0.5" stop-color="#fff" stop-opacity="0.5"/>
        <stop offset="1" stop-color="#fff" stop-opacity="0"/>
      </linearGradient></defs>
      <polygon points="80,0 260,0 180,900 0,900" fill="url(#g)"/>
    </svg>`;
    await fs.writeFile(file('card.png'), png);
    await sharp(Buffer.from(shine)).png().toFile(file('shine.png'));
    await run(ffmpeg, [
      '-loop', '1', '-framerate', '24', '-i', file('card.png'),
      '-loop', '1', '-framerate', '24', '-i', file('shine.png'),
      '-filter_complex', "overlay=x='-w+(W+w)*t/1.5':y=0,format=yuv420p",
      '-t', '2.5', '-c:v', 'libx264', '-movflags', '+faststart', file('out.mp4'),
    ]);
    return await fs.readFile(file('out.mp4'));
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

module.exports = { buildCardImage, animateCard };