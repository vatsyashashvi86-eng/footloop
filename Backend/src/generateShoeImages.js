// Draws a stylised sneaker image for every shoe in the catalogue (no downloads, no copyright issues).
// Output: ../../frontend/public/shoes/<slug>.svg
// These are placeholders: replace image_url with real photos via the admin page whenever you like.
const fs = require('fs');
const path = require('path');
const shoes = require('./data/shoes');

const outDir = path.join(__dirname, '../../frontend/public/shoes');
fs.mkdirSync(outDir, { recursive: true });

// Mix a hex colour with black (amount 0 to 1) to get a darker shade
function darken(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.round(c * (1 - amount)).toString(16).padStart(2, '0');
  return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`;
}

function shoeSvg({ colors: [bg1, bg2, main, accent], slug, brand, name }) {
  const dark = darken(main, 0.3);
  let laces = '';
  for (let i = 0; i < 5; i++) {
    const x = 166 + i * 25, y = 82 + i * 11;
    laces += `<path d="M${x} ${y} l-16 22" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".92"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280" role="img" aria-label="${brand} ${name}">
  <defs><linearGradient id="bg-${slug}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs>
  <rect width="400" height="280" fill="url(#bg-${slug})"/>
  <ellipse cx="205" cy="244" rx="160" ry="10" fill="#000" opacity=".12"/>
  <path d="M46 208 C40 170 44 126 66 94 C76 80 100 76 122 82 L150 64 C170 56 184 66 200 80 C230 108 262 124 300 138 C344 154 368 178 372 208 Z" fill="${main}"/>
  <path d="M300 138 C344 154 368 178 372 208 L300 208 C306 180 304 160 300 138 Z" fill="${dark}" opacity=".55"/>
  <path d="M66 94 C76 80 100 76 122 82 L118 112 C100 108 80 110 62 120 Z" fill="${dark}"/>
  <path d="M122 82 L150 64 C160 62 168 66 172 72 L146 104 Z" fill="${accent}" opacity=".9"/>
  <path d="M40 152 C40 132 44 116 54 104 L66 108 C57 122 55 138 57 158 Z" fill="${accent}"/>
  <path d="M92 196 C140 190 200 172 262 142" stroke="${accent}" stroke-width="13" stroke-linecap="round" fill="none"/>
  ${laces}
  <path d="M38 206 H368 C377 206 377 214 375 222 C371 238 346 238 340 238 H72 C48 238 40 230 38 218 Z" fill="#fafafa"/>
  <path d="M41 216 H373" stroke="${accent}" stroke-width="4" opacity=".7"/>
</svg>
`;
}

for (const s of shoes) fs.writeFileSync(path.join(outDir, `${s.slug}.svg`), shoeSvg(s));
console.log(`Wrote ${shoes.length} images to ${outDir}`);
