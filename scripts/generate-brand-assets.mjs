// Builds the favicon set and the social share image from the closed invitation:
// blue leather, the engraved seal and the five gold strings.
// Usage: npm run assets:brand  (needs Edge or Chrome installed, for the script typeface)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const root = fileURLToPath(new URL('../', import.meta.url));
const file = name => path.join(root, name);
const url = name => pathToFileURL(file(name)).href;
const wedding = JSON.parse(fs.readFileSync(file('src/data/wedding.json'), 'utf8'));
const { groom, bride } = wedding.couple;
const [year, month, lastDay] = wedding.date.iso.split('-');
const firstDay = wedding.brideDay.iso.split('-')[2];
fs.mkdirSync(file('public/icons'), { recursive: true });

/* ——— Large pictures: drawn as a page, photographed by the browser ——— */
const strings = (width, centre, rise, id) => {
  const spot = (x, y) => `${(x * width / 400).toFixed(1)} ${(centre + (y - 100) * rise).toFixed(1)}`;
  const line = i => `M${spot(0, 141 + i * 14)}C${spot(52, 158 + i * 13)} ${spot(74, 98 + i * 8)} ${spot(200, 100 + i * 5)}S${spot(348, 42 + i * 13)} ${spot(400, 59 + i * 14)}`;
  const all = [-2, -1, 0, 1, 2].map(line);
  return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${width}" y2="0">
    <stop stop-color="#b98f52"/><stop offset=".12" stop-color="#f3ddab"/><stop offset=".24" stop-color="#c39a5c"/><stop offset=".38" stop-color="#f9ebc6"/>
    <stop offset=".62" stop-color="#f9ebc6"/><stop offset=".76" stop-color="#c39a5c"/><stop offset=".88" stop-color="#f3ddab"/><stop offset="1" stop-color="#b98f52"/></linearGradient></defs>
    ${all.map(d => `<path d="${d}" stroke="#071c33" opacity=".5" transform="translate(0 2.4)"/>`).join('')}${all.map(d => `<path d="${d}" stroke="url(#${id})"/>`).join('')}`;
};
const note = (x, y, scale) => ['#071c33', '#f0d9a6'].map((ink, i) => `<g transform="translate(${x + (i ? 0 : 1)} ${y + (i ? 0 : 2.4)}) scale(${scale})" fill="${ink}" stroke="none" opacity="${i ? 1 : .5}">
  <ellipse rx="1.75" ry="1.2" transform="rotate(-20)"/><path d="M1.6-.4V-8" stroke="${ink}" stroke-width=".32"/><path d="M1.6-8.1C1.75-6 4.5-5.4 4.35-2.7 4.3-1.9 4-1.3 3.7-.9 4-3.2 2.9-4.3 1.6-4.8Z"/></g>`).join('');

const face = (family, weight, name) => ['latin', 'vietnamese'].map(part =>
  `@font-face{font-family:${family};font-weight:${weight};src:url(${url(`node_modules/@fontsource/${name}/files/${name}-${part}-${weight}-normal.woff2`)});${part === 'vietnamese' ? 'unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB' : ''}}`).join('');

const page = (width, height, damask, body) => `<!doctype html><meta charset="utf-8"><style>
  ${face('Script', 400, 'great-vibes')}${face('Display', 600, 'cormorant-garamond')}
  *{box-sizing:border-box;margin:0}body{position:relative;width:${width}px;height:${height}px;overflow:hidden;background:#24496d}
  .wing{position:absolute;inset:0 50% 0 0;background:radial-gradient(ellipse at 42% 20%,#7299b933,transparent 73%),linear-gradient(95deg,#0c2846,#24496d 82%,#142f4c)}
  .wing+.wing{inset:0 0 0 50%;background:radial-gradient(ellipse at 85% 25%,#a3c7db25,transparent 80%),linear-gradient(95deg,#224465,#345b80 70%,#1b3a59)}
  .grain{position:absolute;inset:0;background:url(${url('public/images/blue-paper.svg')});opacity:.32;mix-blend-mode:overlay}
  .damask{position:absolute;inset:0;background:url(${url('src/assets/cover-damask.webp')}) 50% 42%/${damask}px auto;opacity:.34}
  .fold{position:absolute;inset:0 auto 0 calc(50% - 1.5px);width:3px;background:linear-gradient(90deg,#081725 60%,#ffffff26)}
  svg{position:absolute;inset:0;width:100%;height:100%;fill:none}
  .seal{position:absolute;left:50%;translate:-50% -50%;filter:drop-shadow(-2px 6px 5px #06152366)}
</style><div class="wing"></div><div class="wing"></div><i class="grain"></i><i class="damask"></i>${body}`;

const share = page(1200, 630, 330, `<style>
  .rule{position:absolute;inset:18px;border:4px double #dcc08a99}
  .card{position:absolute;isolation:isolate;left:50%;top:496px;translate:-50% -50%;width:560px;height:172px;padding-top:27px;text-align:center;color:#7a5d33;font:600 17px/1 Display;letter-spacing:.24em;text-transform:uppercase;filter:drop-shadow(0 2px 2px #04142859) drop-shadow(0 12px 16px #04142866)}
  .card i{position:absolute;z-index:-1;inset:var(--in,0);--r:17px;--c:#fbf6ea;background:${[['0 0', '0 0'], ['100% 0', '100% 0'], ['0 100%', '0 100%'], ['100% 100%', '100% 100%']].map(([at, pos]) => `radial-gradient(circle at ${at},#0000 var(--r),var(--c) calc(var(--r) + .7px)) ${pos}/60% 60% no-repeat`)}}
  .card i:nth-child(2){--in:8px;--c:#c9a565}.card i:nth-child(3){--in:9.5px}
  .card b{display:block;margin:5px 0 3px;color:#274a63;font:400 50px/1.36 Script;letter-spacing:0;text-transform:none}
  .card span{letter-spacing:.16em;font-size:21px;font-variant-numeric:lining-nums;color:#496478}
  </style><div class="fold"></div><div class="rule"></div>
  <svg viewBox="0 0 1200 630" stroke-width="2.6">${strings(1200, 226, 1.75, 'foil')}${note(214, 285, 9)}${note(985, 154, 9)}</svg>
  <img class="seal" style="top:218px;height:372px" src="${url('src/assets/monogram-hm-engraved.png')}">
  <div class="card"><i></i><i></i><i></i>Thiệp cưới<b>${groom.givenName} &amp; ${bride.givenName}</b><span>${firstDay} – ${lastDay} . ${month} . ${year}</span></div>`);

// The icons are the middle of the closed invitation itself, at the cover's own proportions.
const onString = (i, t) => [0, 1].map(k => (1 - t) ** 3 * [0, 141 + i * 14][k] + 3 * (1 - t) ** 2 * t * [52, 158 + i * 13][k]
  + 3 * (1 - t) * t * t * [74, 98 + i * 8][k] + t ** 3 * [200, 100 + i * 5][k]);
const unit = 1024 / 400;
const [leftX, leftY] = onString(0, .34);
const [rightX, rightY] = onString(1, .37);
const icon = zoom => page(1024, 1024, 1024 * .52, `<style>
  body{background:#24496d}.view{position:absolute;inset:0;scale:${zoom}}
  .rule{position:absolute;inset:-60px 24px;border:7px double #dcc08a8c}.fold{width:5px;left:calc(50% - 2.5px)}
  </style><div class="view"><div class="fold"></div><div class="rule"></div>
  <svg viewBox="0 0 1024 1024" stroke-width="3.1" style="overflow:visible">${strings(1024, 512, unit, 'foil')}${note(leftX * unit, 512 + (leftY - 100) * unit, 4.4 * unit)}${note((400 - rightX) * unit, 512 + (100 - rightY) * unit, 4.4 * unit)}</svg>
  <img class="seal" style="top:50%;width:${1024 * .46}px" src="${url('src/assets/monogram-hm-engraved.png')}"></div>`);

const browser = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(fs.existsSync);
if (!browser) throw new Error('Cần cài Microsoft Edge hoặc Google Chrome để vẽ ảnh chia sẻ.');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'thiep-'));
async function photograph(name, html, width, height) {
  fs.writeFileSync(path.join(work, `${name}.html`), html);
  const shot = path.join(work, `${name}.png`);
  execFileSync(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', `--user-data-dir=${path.join(work, 'profile')}`,
    `--window-size=${width + 200},${height + 300}`, '--virtual-time-budget=4000', `--screenshot=${shot}`, pathToFileURL(path.join(work, `${name}.html`)).href], { stdio: 'ignore' });
  // Edge hands over to another process and returns early, so wait until the picture is whole.
  for (let tries = 0; tries < 60; tries++) {
    try { return await sharp(fs.readFileSync(shot)).extract({ left: 0, top: 0, width, height }).toBuffer(); }
    catch { await new Promise(done => setTimeout(done, 250)); }
  }
  throw new Error('Trình duyệt không chụp được ảnh.');
}

// favicon.ico, for whatever asks for that file by name.
function pack(sizes, images) {
  const head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(sizes.length, 4);
  let offset = head.length;
  images.forEach((image, i) => {
    const at = 6 + 16 * i;
    head[at] = head[at + 1] = sizes[i];
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(image.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += image.length;
  });
  return Buffer.concat([head, ...images]);
}

try {
  const cover = await photograph('share', share, 1200, 630);
  await sharp(cover).jpeg({ quality: 88, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(file('public/images/share.jpg'));
  const full = await photograph('icon', icon(1), 1024, 1024);
  // iPhone and Android cut their own corners, so those two stay square.
  const save = (from, size, name) => sharp(from).resize(size, size).png({ palette: true, quality: 90 }).toFile(file(name));
  await save(full, 180, 'public/apple-touch-icon.png');
  await save(full, 512, 'public/icons/icon-maskable-512.png');
  const corners = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" rx="200"/></svg>');
  const rounded = await sharp(full).ensureAlpha().composite([{ input: corners, blend: 'dest-in' }]).png().toBuffer();
  await save(rounded, 192, 'public/icons/icon-192.png');
  await save(rounded, 512, 'public/icons/icon-512.png');
  // Small sizes get a touch of sharpening so the seal and the strings stay clear.
  const tab = size => sharp(rounded).resize(size, size).sharpen({ sigma: .6 }).png().toBuffer();
  for (const size of [32, 48, 96]) fs.writeFileSync(file(`public/favicon-${size}x${size}.png`), await tab(size));
  const sizes = [16, 32, 48];
  fs.writeFileSync(file('public/favicon.ico'), pack(sizes, await Promise.all(sizes.map(tab))));
} finally {
  fs.rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
console.log('Brand assets written to public/.');
