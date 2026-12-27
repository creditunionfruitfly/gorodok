// Requires FFmpeg built with libwebp for lossless two-color lettering.
// node tools/vocab-atlas.mjs after npm ci and npx playwright install chromium.
// Add bank names as arguments to rebuild a subset, e.g. zone_14 zone_15.
// To use an existing browser, set CHROMIUM_PATH to its executable.
// Entries match the 75 audio-bank slots in reading order from the top left.
import { chromium } from 'playwright';
import { spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const here = path => new URL(path, import.meta.url);
const out = here('../public/art/words/');
const words = JSON.parse(await readFile(here('../src/data/vocab.json'), 'utf8'));
const font = await readFile(here('../node_modules/@fontsource-variable/lora/files/lora-cyrillic-wght-normal.woff2'));
const cols = 5, rows = 15, w = 400, h = 80;
const slots = cols * rows;
const requested = new Set(process.argv.slice(2));
for (const name of requested) {
  if (!words.some(w => w.audioBank === name)) throw Error('Unknown atlas bank ' + name);
}
let rendered = 0;
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  await page.evaluate(async data => {
    const face = new FontFace('VillageLora', 'url(data:font/woff2;base64,' + data + ')', {weight:'400 700'});
    document.fonts.add(await face.load());
  }, font.toString('base64'));
  for (let start = 0; start < words.length; start += slots) {
    const bank = words.slice(start, start + slots);
    const name = bank[0].audioBank;
    if (requested.size && !requested.has(name)) continue;
    if (bank.length !== slots || bank.some(word => word.audioBank !== name)) throw Error(name + ' bank mismatch');
    const png = await page.evaluate(async ({cols, rows, w, h, bank}) => {
      const sheet = document.createElement('canvas');
      sheet.width = w * cols;
      sheet.height = h * rows;
      const ctx = sheet.getContext('2d', {willReadFrequently:true});
      const accent = '#ff9746', paper = '#fff3d9';
      for (const [slot, {ru, plain}] of bank.entries()) {
        const cx = (slot % cols + .5) * w;
        const cy = (Math.floor(slot / cols) + .5) * h;
        const text = plain.replace('ё', 'е');
        const width = t => ctx.measureText(t).width;
        // Leave room for ascending forms, descenders and the stress accent.
        let size = 56;
        ctx.font = '620 ' + size + 'px VillageLora';
        while (width(text) > w - 24) {
          size--;
          ctx.font = '620 ' + size + 'px VillageLora';
        }
        const x = cx - width(text) / 2;
        const baseline = Math.round(cy + size * .25);
        ctx.fillStyle = paper;
        ctx.fillText(text, x, baseline);
        const diaeresis = ru.includes('ё');
        const i = diaeresis ? ru.indexOf('ё') : ru.indexOf('\u0301') - 1;
        if (i < 0) continue;
        // Measure the actual advances to keep an acute centered on a narrow vowel.
        const middle = x + width(text.slice(0, i + 1)) - width(text[i]) / 2;
        const top = baseline - ctx.measureText(text[i]).actualBoundingBoxAscent;
        ctx.fillStyle = accent;
        ctx.beginPath();
        if (diaeresis) {
          for (const sign of [-1, 1]) {
            const dx = middle + sign * .092 * size;
            const dy = top - .14 * size;
            ctx.moveTo(dx,dy);
            ctx.arc(dx, dy, .062 * size, 0, Math.PI * 2);
          }
          ctx.fill();
        } else {
          ctx.strokeStyle = accent;
          ctx.lineWidth = .086 * size;
          ctx.lineCap = 'round';
          ctx.moveTo(middle - .044 * size, top - .104 * size);
          ctx.lineTo(middle + .083 * size, top - .226 * size);
          ctx.stroke();
        }
      }
      return sheet.toDataURL('image/png').split(',')[1];
    }, {cols, rows, w, h, bank});
    const encoded = spawnSync('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0',
      '-c:v', 'libwebp', '-lossless', '1', '-compression_level', '6', '-f', 'webp', 'pipe:1'
    ], {input: Buffer.from(png, 'base64')});
    if (encoded.error) throw encoded.error;
    if (encoded.status !== 0) throw Error(encoded.stderr.toString());
    await page.evaluate(async ({cols, rows, w, h, bank, webp}) => {
      const sheet = document.createElement('canvas');
      sheet.width = w * cols;
      sheet.height = h * rows;
      const ctx = sheet.getContext('2d', {willReadFrequently:true});
      const url = 'data:image/webp;base64,' + webp;
      const decoded = new Image();
      decoded.src = url;
      await decoded.decode();
      ctx.clearRect(0, 0, sheet.width, sheet.height);
      ctx.drawImage(decoded, 0, 0);
      for (const [slot, {ru}] of bank.entries()) {
        const pixels = ctx.getImageData(slot % cols * w, Math.floor(slot / cols) * h, w, h).data;
        let ink = 0, marks = 0;
        for (let p = 0; p < pixels.length; p += 4) {
          if (pixels[p+3] < 32) continue;
          ink++;
          const x = (p / 4) % w;
          const y = Math.floor(p / 4 / w);
          if (x < 4 || x >= w - 4 || y < 2 || y >= h - 2) throw Error('Clipped label ' + ru);
          if (pixels[p+1] < 190) marks++;
        }
        if (ink < 40 || (/[ё\u0301]/.test(ru) && marks < 4)) throw Error('Invalid label ' + ru);
      }
    }, {cols, rows, w, h, bank, webp:encoded.stdout.toString('base64')});

    await writeFile(new URL(name+'.webp', out), encoded.stdout);
    rendered += bank.length;
  }
  console.log(rendered + ' labels checked across ' + rendered/slots + ' WebP atlases');
} finally {
  await browser.close();
}
