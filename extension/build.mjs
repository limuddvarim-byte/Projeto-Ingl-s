// Monta a extensão: empacota scripts, gera manifest com a versão e cria o .zip.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const esbuild = createRequire(path.join(root, 'web', 'package.json'))('esbuild');
const out = path.join(here, 'build', 'Ingles-extensao');
const base = fs.readFileSync(path.join(root, 'version.txt'), 'utf8').trim();
const version = process.env.APP_VERSION || `${base}.0`;

if (!fs.existsSync(path.join(here, 'ui', 'index.html'))) throw new Error('Rode antes: cd web && npm run build');
fs.rmSync(path.join(here, 'build'), { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

await esbuild.build({
  entryPoints: {
    background: path.join(here, 'src', 'background.js'),
    'content-streaming': path.join(here, 'src', 'content-streaming.js'),
    'content-ai': path.join(here, 'src', 'content-ai.js'),
  },
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['chrome110'],
  outdir: out,
  nodePaths: [path.join(root, 'web', 'node_modules')],
  logLevel: 'info',
});

const manifest = fs.readFileSync(path.join(here, 'manifest.template.json'), 'utf8').replace('__VERSION__', version);
JSON.parse(manifest);
fs.writeFileSync(path.join(out, 'manifest.json'), manifest);
fs.cpSync(path.join(here, 'ui'), path.join(out, 'ui'), { recursive: true });

const zip = path.join(root, 'dist', 'Ingles-extensao.zip');
fs.mkdirSync(path.dirname(zip), { recursive: true });
fs.rmSync(zip, { force: true });
execFileSync('zip', ['-qr', zip, 'Ingles-extensao'], { cwd: path.join(here, 'build') });
console.log(`✔ extensão ${version} → dist/Ingles-extensao.zip`);
