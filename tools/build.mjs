// Bundles src/main.js + three.js into one self-contained HTML file.
//   node tools/build.mjs          -> dist/hidamari.html (minified)
//   node tools/build.mjs --dev    -> dist/dev.html      (readable, for testing)
//   node tools/build.mjs --site   -> site/index.html    (for GitHub Pages, with a link preview)
import * as esbuild from 'esbuild';
import { copyFileSync, readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dev = process.argv.includes('--dev'), site = process.argv.includes('--site');
const t0 = Date.now();

const r = await esbuild.build({
  entryPoints: [resolve(root, 'src/main.js')],
  bundle: true, write: false, format: 'iife', target: 'es2022',
  minify: !dev, legalComments: 'none', logLevel: 'warning',
  alias: { three: resolve(root, 'vendor/three/three.module.js') },
  loader: { '.glsl': 'text', '.css': 'text' },
  define: { __DEV__: String(dev) },
});
// "</script" inside the bundle would end the tag early
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
// recordings travel inside the page as base64 text, so the game stays one file that works offline
const pack = d => existsSync(resolve(root, 'assets', d)) ? readdirSync(resolve(root, 'assets', d)).filter(f => /\.(webm|bin)$/.test(f)).map(f => `<script type="text/plain" id="${d === 'model' ? 'mdl' : 'snd'}-${f.replace(/\.\w+$/, '')}">${readFileSync(resolve(root, 'assets', d, f)).toString('base64')}</script>`).join('\n') : '';
const pics = existsSync(resolve(root, 'assets/pics')) ? readdirSync(resolve(root, 'assets/pics')).filter(f => f.endsWith('.jpg')).map(f => `<script type="text/plain" id="pic-${f.slice(0, -4)}">${readFileSync(resolve(root, 'assets/pics', f)).toString('base64')}</script>`).join('\n') : '';
const packed = ['music', 'sfx', 'model'].map(pack).join('\n') + '\n' + pics;
const css = readFileSync(resolve(root, 'src/ui/style.css'), 'utf8');
const url = process.env.SITE_URL ?? 'https://sripathy914.github.io/hidamari-town/', about = 'Glide over a hand-painted Japanese town, ring four bells and bring the seasons back. A cozy 3D adventure that plays in the browser.';
const share = site ? `<meta name="description" content="${about}">
<meta property="og:type" content="website"><meta property="og:title" content="Hidamari, a living town"><meta property="og:description" content="${about}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${url}cover.jpg"><meta name="twitter:card" content="summary_large_image">
</head>` : '</head>';
const html = readFileSync(resolve(root, 'src/index.html'), 'utf8')
  .replace('</head>', () => share)
  .replace('/*CSS*/', () => css)
  .replace('<!--SOUNDS-->', () => packed)
  .replace('/*APP*/', () => js)
  .replace('</body>', () => `<!--\nDrawn with three.js (https://threejs.org), used under the MIT License:\n\n${readFileSync(resolve(root, 'vendor/three/LICENSE'), 'utf8').trim()}\n-->\n</body>`);
const dir = resolve(root, site ? 'site' : 'dist'); mkdirSync(dir, { recursive: true });
if (site) copyFileSync(resolve(root, 'docs/cover.jpg'), resolve(dir, 'cover.jpg'));
const out = resolve(dir, site ? 'index.html' : dev ? 'dev.html' : 'hidamari.html');
writeFileSync(out, html);
console.log(`${out}  ${(html.length / 1024).toFixed(0)} KB  ${Date.now() - t0} ms`);
