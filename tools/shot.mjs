// Opens the built page in a private headless Chrome and saves screenshots.
//   node tools/shot.mjs views.json|'[{...}]' [--w 1600 --h 900] [--page dev.html] [--prefix a]
// Each view: { name, pos:[x,y,z], look:[x,y,z], fov, time, wait, js }
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1]; };
const W = +opt('w', 1600), H = +opt('h', 900), page = opt('page', 'dev.html'), prefix = opt('prefix', '');
const query = opt('query', 'debug=1') + (args.includes('--game') ? '' : '&test=1');
const raw = args[0] && !args[0].startsWith('--') ? args[0] : '[]';
const views = JSON.parse(existsSync(raw) ? readFileSync(raw, 'utf8') : raw);

const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile = mkdtempSync(join(tmpdir(), 'hidamari-'));
const port = 10000 + (process.pid * 7 + Math.floor(Math.random() * 7)) % 38000;
const proc = spawn(chrome, [
  '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  `--window-size=${W},${H}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions',
  '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11', '--hide-scrollbars', '--mute-audio',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--allow-file-access-from-files',
  '--autoplay-policy=no-user-gesture-required', 'about:blank',
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0, traced; const trace = []; const wait = new Map(); const logs = [];
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; wait.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression, awaitPromise = true) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
let code = 0;
try {
  let target;
  for (let i = 0; i < 60 && !target; i++) { await sleep(120); try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch {} }
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id) { const w = wait.get(d.id); wait.delete(d.id); d.error ? w.rej(new Error(d.error.message)) : w.res(d.result); return; }
    if (d.method === 'Runtime.consoleAPICalled') logs.push(`[${d.params.type}] ` + d.params.args.map(a => a.value ?? a.description ?? '').join(' '));
    if (d.method === 'Tracing.dataCollected') trace.push(...d.params.value);
    if (d.method === 'Tracing.tracingComplete') traced?.();
    if (d.method === 'Runtime.exceptionThrown') logs.push('[EXCEPTION] ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
  };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  const t0 = Date.now();
  await send('Page.navigate', { url: pathToFileURL(resolve(root, 'dist', page)).href + '?' + query });
  let ready = false;
  for (let i = 0; i < 400 && !ready; i++) { await sleep(100); try { ready = await ev('!!window.__town?.ready'); } catch {} if (logs.some(l => l.startsWith('[EXCEPTION]'))) break; }
  console.log(ready ? `ready in ${Date.now() - t0} ms` : 'NOT READY');
  // --trace out.txt : what the browser did for longer than 20 ms while the views ran
  const tr = opt('trace', ''); if (tr) await send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'v8', 'disabled-by-default-v8.gc', 'gpu', 'toplevel', 'cc', 'viz', 'blink', 'disabled-by-default-devtools.timeline', 'loading'] } });
  if (ready) for (const v of views) {
    if (v.js) { const r = await ev(`(async()=>{${v.js}})()`); if (r?.files) { for (const k in r.files) writeFileSync(resolve(root, 'shots', k), Buffer.from(r.files[k], 'base64')); delete r.files; } if (r !== undefined && r !== null) console.log(v.name || 'js', JSON.stringify(r)); }
    if (v.pos || v.time !== undefined) await ev(`window.__town.view(${JSON.stringify(v)})`);
    await sleep(v.wait ?? 350);
    if (v.name && !v.noshot) {
      const s = await send('Page.captureScreenshot', { format: v.jpg === false ? 'png' : 'jpeg', quality: 88 });
      const f = resolve(root, 'shots', prefix + v.name + (v.jpg === false ? '.png' : '.jpg'));
      writeFileSync(f, Buffer.from(s.data, 'base64')); console.log(f);
    }
  }
  if (tr) { const done = new Promise(r => traced = r); await send('Tracing.end'); await done; const nm = {}; for (const e of trace) if (e.ph === 'M' && (e.name === 'thread_name' || e.name === 'process_name')) nm[e.name[0] + e.pid + (e.name === 'thread_name' ? '/' + e.tid : '')] = e.args.name; const m0 = trace.find(e => e.name === 'TimeStamp' || e.args?.data?.message === 'T0')?.ts ?? Math.min(...trace.filter(e => e.ts).map(e => e.ts)); writeFileSync(tr, trace.filter(e => e.ph === 'X' && e.dur > 20000).sort((a, b) => a.ts - b.ts).map(e => `${((e.ts - m0) / 1000).toFixed(0)} ms  ${(e.dur / 1000).toFixed(0)}  ${nm['p' + e.pid] ?? e.pid} ${nm['t' + e.pid + '/' + e.tid] ?? e.tid}  ${e.name} ${JSON.stringify(e.args ?? {}).slice(0, 160)}`).join('\n')); }
} catch (e) { console.log('FAILED', e.message); code = 1; }
const seen = new Map(); for (const l of logs) seen.set(l, (seen.get(l) || 0) + 1);
for (const [l, n] of [...seen].slice(0, 40)) console.log(l.slice(0, 1500), n > 1 ? `(x${n})` : '');
try { await send('Browser.close'); } catch {}
await sleep(300); try { proc.kill(); } catch {}
await sleep(200); try { rmSync(profile, { recursive: true, force: true }); } catch {}
process.exit(code);
