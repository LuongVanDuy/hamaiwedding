// Resize the photographer's full-size JPGs (10–15 MB each) into web-ready sources.
// Usage: node scripts/prepare-photos.mjs <folder-with-originals>
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const input = process.argv[2];
if (!input) throw new Error('Pass the folder that holds the original photos.');
const output = new URL('../src/assets/photos/', import.meta.url);
fs.mkdirSync(output, { recursive: true });

for (const name of fs.readdirSync(input).filter((file) => /\.jpe?g$/i.test(file))) {
  const target = new URL(name.replace(/\.jpe?g$/i, '.jpg'), output);
  await sharp(path.join(input, name))
    .rotate()
    .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(target.pathname.replace(/^\/([A-Za-z]:)/, '$1'));
  console.log('✓', name);
}
