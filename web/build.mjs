// Build da interface compartilhada da tríade.
// Gera web/dist e copia para: app do PC (desktop), app Android e extensão do Chrome.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FONTS } from './src/core/fonts.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const dist = path.join(here, 'dist');
const watch = process.argv.includes('--watch');

const baseVersion = fs.readFileSync(path.join(root, 'version.txt'), 'utf8').trim();
const version = process.env.APP_VERSION || `${baseVersion}.0`;
const repo = process.env.GITHUB_REPOSITORY || 'limuddvarim-byte/Projeto-Ingl-s';
const syncUrl = process.env.SYNC_URL || '';

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(path.join(dist, 'fonts'), { recursive: true });

// config embutida (versão, repositório de atualizações e servidor de sincronização)
fs.writeFileSync(
  path.join(here, 'src', 'config.js'),
  `// Gerado por build.mjs — não editar.\nexport const CONFIG = ${JSON.stringify({ version, repo, syncUrl }, null, 2)};\n`,
);

// fontes offline
let css = '';
for (const f of FONTS) {
  const dir = path.join(here, 'node_modules', '@fontsource', f.pkg, 'files');
  for (const w of [400, 700]) {
    const file = `${f.pkg}-latin-${w}-normal.woff2`;
    if (!fs.existsSync(path.join(dir, file))) continue;
    fs.copyFileSync(path.join(dir, file), path.join(dist, 'fonts', file));
    // .woff de reserva: o WebView do Java (app do PC) não lê woff2
    const woff = file.replace(/\.woff2$/, '.woff');
    const hasWoff = fs.existsSync(path.join(dir, woff));
    if (hasWoff) fs.copyFileSync(path.join(dir, woff), path.join(dist, 'fonts', woff));
    css += `@font-face{font-family:'${f.name}';font-style:normal;font-display:swap;font-weight:${w};src:url(fonts/${file}) format('woff2')${hasWoff ? `,url(fonts/${woff}) format('woff')` : ''}}\n`;
  }
}
fs.writeFileSync(path.join(dist, 'fonts.css'), css);

// arquivos estáticos
fs.cpSync(path.join(here, 'public'), dist, { recursive: true });

const opts = {
  entryPoints: { app: path.join(here, 'src', 'main.jsx') },
  bundle: true,
  minify: !watch,
  sourcemap: false,
  target: ['chrome100', 'safari15'],
  format: 'iife',
  outdir: dist,
  jsx: 'automatic',
  jsxImportSource: 'preact',
  loader: { '.png': 'file' },
  legalComments: 'none',
  logLevel: 'info',
};

if (watch) {
  const ctx = await esbuild.context(opts);
  await ctx.watch();
} else {
  await esbuild.build(opts);
  const targets = [
    path.join(root, 'desktop', 'src', 'main', 'resources', 'web'),
    path.join(root, 'android', 'app', 'src', 'main', 'assets', 'web'),
    path.join(root, 'extension', 'ui'),
  ];
  for (const t of targets) {
    if (!fs.existsSync(path.dirname(t))) continue;
    fs.rmSync(t, { recursive: true, force: true });
    fs.cpSync(dist, t, { recursive: true });
  }
  console.log(`✔ interface ${version} gerada e copiada para PC, Android e extensão`);
}
