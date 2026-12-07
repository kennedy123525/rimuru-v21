const sharp = require('sharp');

const RARITY = {
  Common: { color: '#9aa0a6', stars: 1 },
  Rare: { color: '#3b82f6', stars: 2 },
  Epic: { color: '#a855f7', stars: 3 },
  Legendary: { color: '#f5c518', stars: 4 },
};

async function toDataUri(url) {
  const res = await fetch(url);
  const buf = Buffer.from(await res.arrayBuffer());
  const type = res.headers.get('content-type') || 'image/jpeg';
  return `data:${type};base64,${buf.toString('base64')}`;
}

function escapeXml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function cleanBio(s) {
  return String(s || '')
    .replace(/\n+/g, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrapText(text, maxChars, maxLines) {
  const words = text.split(' ').filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (test.length > maxChars) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines) break;
    } else {
      line = test;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  const out = lines.slice(0, maxLines);
  if ((lines.length > maxLines || words.join(' ').length > out.join(' ').length) && out.length) {
    out[out.length - 1] = out[out.length - 1].replace(/\s*\S*$/, '') + '...';
  }
  return out;
}

async function buildCardImage(card) {
  const r = RARITY[card.rarity] || RARITY.Common;
  const imgData = await toDataUri(card.image);
  const bio = cleanBio(card.bio) || 'No info available.';
  const bioLines = wrapText(bio, 42, 5);
  const stars = Array.from({ length: r.stars })
    .map((_, i) => `<text x="${280 + i * 40}" y="610" font-size="34" fill="#f5c518" font-family="sans-serif">★</text>`)
    .join('');

  const svg = `
  <svg width="700" height="960" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
    <rect x="0" y="0" width="700" height="960" rx="28" fill="${r.color}"/>
    <rect x="14" y="14" width="672" height="932" rx="20" fill="#0d0d0d"/>
    <image href="${imgData}" xlink:href="${imgData}" x="30" y="30" width="640" height="440" preserveAspectRatio="xMidYMid slice"/>
    <rect x="30" y="30" width="640" height="440" fill="none" stroke="#222" stroke-width="2"/>

    <rect x="30" y="30" width="640" height="56" fill="#000000cc"/>
    <circle cx="60" cy="58" r="20" fill="${r.color}"/>
    <text x="60" y="65" font-size="20" font-weight="bold" fill="#000" text-anchor="middle" font-family="sans-serif">${escapeXml(card.rarity[0])}</text>
    <text x="95" y="66" font-size="26" font-weight="bold" fill="#fff" font-family="sans-serif">${escapeXml(card.name.toUpperCase())}</text>

    ${stars}

    <rect x="30" y="630" width="140" height="40" fill="#1a1a1a"/>
    <text x="50" y="657" font-size="22" font-weight="bold" fill="#fff" font-family="sans-serif">INFO</text>

    ${bioLines.map((l, i) => `<text x="350" y="${710 + i * 34}" font-size="24" fill="#eee" text-anchor="middle" font-family="sans-serif">${escapeXml(l)}</text>`).join('')}

    <text x="650" y="930" font-size="24" font-weight="bold" fill="${r.color}" text-anchor="end" font-family="sans-serif">${escapeXml(card.series.toUpperCase())}</text>
  </svg>`;

  return sharp(Buffer.from(svg)).png().toBuffer();
}

module.exports = { buildCardImage };