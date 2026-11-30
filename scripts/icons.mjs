// Gera todos os ícones da tríade a partir de assets/logo.png e assets/real-world.png.
// Para trocar a logo: substitua assets/logo.png (quadrado, 1024x1024 de preferência) e rode `node scripts/icons.mjs`.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'web', 'package.json'));
const sharp = require('sharp');

const A = (p) => path.join(root, p);
const mk = (p) => fs.mkdirSync(path.dirname(p), { recursive: true });

async function ensureSource(png, svg, size) {
  if (!fs.existsSync(png)) {
    await sharp(svg, { density: 300 }).resize(size, size).png().toFile(png);
    console.log('placeholder criado:', path.relative(root, png));
  }
  return png;
}

async function out(src, size, file) {
  mk(file);
  await sharp(src).resize(size, size, { fit: 'cover' }).png().toFile(file);
}

function ico(pngBuffers) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngBuffers.length, 4);
  const entries = [];
  let offset = 6 + 16 * pngBuffers.length;
  for (const { size, buf } of pngBuffers) {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt8(0, 2);
    e.writeUInt8(0, 3);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(buf.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += buf.length;
    entries.push(e);
  }
  return Buffer.concat([header, ...entries, ...pngBuffers.map((p) => p.buf)]);
}

const logo = await ensureSource(A('assets/logo.png'), A('assets/logo-placeholder.svg'), 1024);
const rw = await ensureSource(A('assets/real-world.png'), A('assets/real-world-placeholder.svg'), 512);

// Web compartilhado (PC, celular e extensão usam esta pasta)
for (const s of [16, 32, 48, 128, 256, 512]) await out(logo, s, A(`web/public/icons/logo-${s}.png`));
await out(rw, 192, A('web/public/icons/real-world.png'));

// Windows (.ico) + PNG para a janela
const icoSizes = [16, 24, 32, 48, 64, 128, 256];
const bufs = [];
for (const s of icoSizes) bufs.push({ size: s, buf: await sharp(logo).resize(s, s).png().toBuffer() });
mk(A('desktop/packaging/Ingles.ico'));
fs.writeFileSync(A('desktop/packaging/Ingles.ico'), ico(bufs));
await out(logo, 256, A('desktop/src/main/resources/icon.png'));

// Android: ícones clássicos + adaptativos
const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [d, f] of Object.entries(dens)) {
  const res = A(`android/app/src/main/res/mipmap-${d}`);
  await out(logo, Math.round(48 * f), path.join(res, 'ic_launcher.png'));
  await out(logo, Math.round(48 * f), path.join(res, 'ic_launcher_round.png'));
  // adaptativo: 108dp, arte ocupando o quadro todo (o sistema recorta as bordas)
  const fg = Math.round(108 * f);
  await sharp(logo).resize(Math.round(fg * 0.86), Math.round(fg * 0.86)).extend({
    top: Math.round(fg * 0.07), bottom: fg - Math.round(fg * 0.86) - Math.round(fg * 0.07), left: Math.round(fg * 0.07), right: fg - Math.round(fg * 0.86) - Math.round(fg * 0.07),
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  }).png().toFile(path.join(res, 'ic_launcher_foreground.png'));
}
// cor de fundo do ícone adaptativo = cor média da logo
const { dominant } = await sharp(logo).stats();
const hex = '#' + [dominant.r, dominant.g, dominant.b].map((x) => x.toString(16).padStart(2, '0')).join('');
mk(A('android/app/src/main/res/values/ic_launcher_bg.xml'));
fs.writeFileSync(A('android/app/src/main/res/values/ic_launcher_bg.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="ic_launcher_bg">${hex}</color></resources>\n`);
// splash / notificação
await out(logo, 288, A('android/app/src/main/res/drawable-nodpi/logo_splash.png'));
console.log('ícones gerados ✔');
