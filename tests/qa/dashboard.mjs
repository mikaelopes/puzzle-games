// Builds the QA dashboard (qa-report/index.html) from Playwright's JSON report. CI publishes qa-report/ at /qa on the
// site, next to the full Playwright report (qa-report/playwright/). Run locally with:
//   npx playwright test; npm run qa:dashboard
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'qa-report');
const report = JSON.parse(fs.readFileSync(path.join(OUT, 'results.json'), 'utf8'));
const NAMES = { sudoku: 'Sudoku', shikaku: 'Shikaku', detetive: 'Detetive', cruzadas: 'Palavras cruzadas', caminho: 'Ligar os pontos', setas: 'Setas', rainhas: 'Rainhas', sollua: 'Sol e Lua', nonograma: 'Nonograma', minado: 'Campo Minado', kakuro: 'Kakuro', pontes: 'Pontes', naval: 'Batalha Naval', barracas: 'Barracas', contas: 'Contas', luzes: 'Interruptores', conexoes: 'Conexões', criptograma: 'Criptograma', quentefrio: 'Quente ou Frio', oculta: 'Palavra Oculta', letras: 'Sete Letras' };
const GAMES = Object.keys(NAMES);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// flatten: one row per test and project
const rows = [];
(function walk(suite, trail) {
  for (const sp of suite.specs || []) for (const t of sp.tests) {
    const last = t.results[t.results.length - 1] || {};
    rows.push({ file: path.basename(sp.file || suite.file || ''), title: [...trail, sp.title].join(' › '), project: t.projectName, status: t.status, duration: last.duration || 0, annotations: t.annotations || [] });
  }
  for (const s of suite.suites || []) walk(s, s.title && !s.title.endsWith('.mjs') ? [...trail, s.title] : trail);
})({ suites: report.suites }, []);

const ran = rows.filter(r => r.status !== 'skipped');
const count = st => ran.filter(r => r.status === st).length;
const passed = count('expected'), failed = count('unexpected'), flaky = count('flaky');
const ok = failed === 0;
const mark = r => !r ? '<td class="na">·</td>' : r.status === 'skipped' ? '<td class="na" title="skipped">–</td>' : r.status === 'expected' ? `<td class="ok" title="${(r.duration / 1000).toFixed(1)} s">✓</td>` : r.status === 'flaky' ? '<td class="warn" title="flaky">!</td>' : '<td class="bad" title="failed">✗</td>';
const find = (file, re, project) => rows.find(r => r.file === file && re.test(r.title) && r.project === project);

// solver bot: game × (tier, device)
const solverCols = [['desktop', 0], ['desktop', 2], ['mobile', 0]];
const solver = GAMES.map(id => `<tr><th scope="row">${NAMES[id]}</th>${solverCols.map(([p, t]) => mark(find('solve.spec.mjs', new RegExp(`^${id}: hints alone solve tier ${t}$`), p))).join('')}</tr>`).join('');

// accessibility: game × (scheme, device)
const a11yCols = [['light', 'desktop'], ['dark', 'desktop'], ['light', 'mobile'], ['dark', 'mobile']];
const a11yRow = (label, re) => `<tr><th scope="row">${label}</th>${a11yCols.map(([s, p]) => mark(find('a11y.spec.mjs', new RegExp(`^${s} mode › ${re}`), p))).join('')}</tr>`;
const a11y = a11yRow('Home screen', 'home screen$') + GAMES.map(id => a11yRow(NAMES[id], `${id}: `)).join('');

// engagement features: one row per test
const feats = rows.filter(r => (r.file === 'features.spec.mjs' || r.file === 'onboarding.spec.mjs') && r.project === 'desktop').map(r => `<tr><th scope="row">${esc(r.title)}</th>${mark(r)}</tr>`).join('');

// performance: every "metric" annotation, as a meter against its budget
const metrics = rows.flatMap(r => r.annotations.filter(a => a.type === 'metric').map(a => JSON.parse(a.description)));
const perf = metrics.map(m => {
  const pct = Math.min(100, Math.round(m.value / m.budget * 100)), over = m.value > m.budget;
  return `<tr><th scope="row">${esc(m.name.replace(/^([a-z]+) ready$/, (x, id) => `${NAMES[id] || id}: hardest level ready`))}</th><td class="num">${m.value} ${m.unit}</td><td class="num muted">${m.budget} ${m.unit}</td>
    <td class="meter"><div role="meter" aria-valuemin="0" aria-valuemax="${m.budget}" aria-valuenow="${m.value}" aria-label="${esc(m.name)}: ${pct}% of budget"><i class="${over ? 'over' : pct > 75 ? 'near' : ''}" style="width:${pct}%"></i></div></td></tr>`;
}).join('');

const failures = rows.filter(r => r.status === 'unexpected' || r.status === 'flaky');
const env = process.env, sha = (env.GITHUB_SHA || '').slice(0, 7);
const runUrl = env.GITHUB_RUN_ID ? `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}` : '';
const when = new Date(report.stats?.startTime || Date.now());
const secs = Math.round((report.stats?.duration || 0) / 1000);

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>QA dashboard · Caderno de Lógica</title>
<style>
:root{color-scheme:light dark;--ink:light-dark(#16171c,#ecedf1);--mute:light-dark(#5b5e6c,#a6a9b6);--paper:light-dark(#fff,#15161b);--card:light-dark(#f6f6f8,#1e2026);--line:light-dark(#dfe0e6,#33353e);
  --ok:light-dark(#1f7a33,#69db7c);--bad:light-dark(#c4262e,#ff8787);--warn:light-dark(#a35a00,#ffc078);--bar:light-dark(#2453c9,#86a8ff)}
*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink);background:var(--paper)}
main{max-width:1060px;margin:0 auto;padding:28px 20px 60px}h1{font-size:26px;margin:0 0 4px}h2{font-size:18px;margin:36px 0 6px}
p{margin:4px 0 12px}.muted{color:var(--mute)}a{color:var(--bar)}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:20px 0}
.tile{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 14px}.tile b{display:block;font-size:28px;line-height:1.2}.tile span{color:var(--mute);font-size:13px}
.status{display:inline-block;padding:2px 10px;border-radius:99px;font-weight:700;font-size:13px;color:var(--paper);background:var(--ok)}.status.bad{background:var(--bad)}
.wrap{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px}th,td{padding:6px 10px;border-bottom:1px solid var(--line);text-align:center}
th[scope=row]{text-align:left;font-weight:600}thead th{font-size:12px;color:var(--mute);font-weight:600;vertical-align:bottom}
td.ok{color:var(--ok);font-weight:800}td.bad{color:var(--bad);font-weight:800}td.warn{color:var(--warn);font-weight:800}td.na{color:var(--mute)}
td.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}td.meter{width:40%}
[role=meter]{height:10px;border-radius:5px;background:var(--card);border:1px solid var(--line);overflow:hidden}[role=meter] i{display:block;height:100%;background:var(--bar)}
[role=meter] i.near{background:var(--warn)}[role=meter] i.over{background:var(--bad)}
.layers td,.layers th{text-align:left}.fail{background:var(--card);border-left:3px solid var(--bad);padding:6px 10px;margin:6px 0;border-radius:4px}
</style>
</head>
<body>
<main>
<h1>QA dashboard</h1>
<p class="muted">Caderno de Lógica, <a href="../">the live site</a>. ${sha ? `Commit <code>${sha}</code>, ` : ''}${when.toISOString().slice(0, 16).replace('T', ' ')} UTC${runUrl ? `, <a href="${runUrl}">CI run</a>` : ''}.</p>
<p><span class="status${ok ? '' : ' bad'}">${ok ? 'All browser checks passing' : `${failed} failing`}</span></p>

<div class="tiles">
  <div class="tile"><b>${passed}</b><span>browser tests passed</span></div>
  <div class="tile"><b>${failed}</b><span>failed</span></div>
  <div class="tile"><b>${flaky}</b><span>flaky (no retries allowed)</span></div>
  <div class="tile"><b>${secs} s</b><span>suite run time</span></div>
</div>
${failures.length ? `<h2>Failures</h2>${failures.map(r => `<div class="fail">${esc(r.title)} <span class="muted">(${r.project})</span></div>`).join('')}` : ''}

<h2>Solver bot</h2>
<p class="muted">A browser plays a level of every game to the win screen using only the in-game hints. Proves every hint path ends in a solution and nothing throws, on desktop and on a phone.</p>
<div class="wrap"><table><thead><tr><th></th><th>Desktop · Iniciante</th><th>Desktop · Médio</th><th>Phone · Iniciante</th></tr></thead><tbody>${solver}</tbody></table></div>

<h2>Accessibility</h2>
<p class="muted"><a href="https://github.com/dequelabs/axe-core">axe-core</a>, WCAG 2.1 A and AA, on each game's page, first lesson, play screen and hint state.</p>
<div class="wrap"><table><thead><tr><th></th><th>Light · desktop</th><th>Dark · desktop</th><th>Light · phone</th><th>Dark · phone</th></tr></thead><tbody>${a11y}</tbody></table></div>

<h2>Streak, achievements and challenges</h2>
<p class="muted">The engagement features and the first-time tutorial, played end to end in the browser.</p>
<div class="wrap"><table><thead><tr><th></th><th>Desktop</th></tr></thead><tbody>${feats}</tbody></table></div>

<h2>Performance budgets</h2>
<p class="muted">Measured in CI on desktop Chromium. A bar turns amber past 75% of its budget; a test fails above it.</p>
<div class="wrap"><table><thead><tr><th></th><th>Measured</th><th>Budget</th><th>Use of budget</th></tr></thead><tbody>${perf}</tbody></table></div>

<h2>Every test layer</h2>
<p class="muted">The site is only deployed when all of these pass, so this page being live means they did.</p>
<div class="wrap"><table class="layers"><thead><tr><th>Layer</th><th>What it proves</th></tr></thead><tbody>
<tr><th scope="row">Unit</th><td>Merge rules on known cases; every game generates every tier in time</td></tr>
<tr><th scope="row">Property-based (fast-check)</th><td>Progress merge is commutative, associative, idempotent and lossless; devices converge; each generator honours its contract</td></tr>
<tr><th scope="row">Golden levels</th><td>Track levels never change silently</td></tr>
<tr><th scope="row">Security rules</th><td><code>firestore.rules</code> on the Firestore emulator</td></tr>
<tr><th scope="row">Account end to end</th><td>Real Firebase SDK in Chromium against the Auth and Firestore emulators</td></tr>
<tr><th scope="row">Browser (this page)</th><td>Solver bot, accessibility, engagement features and performance budgets</td></tr>
</tbody></table></div>

<p style="margin-top:28px"><a href="playwright/index.html">Full Playwright report</a> · <a href="results.json">results.json</a> · <a href="https://github.com/mikaelopes/puzzle-games">Source</a></p>
</main>
</body>
</html>
`;
fs.writeFileSync(path.join(OUT, 'index.html'), html);
console.log(`qa-report/index.html: ${passed} passed, ${failed} failed, ${flaky} flaky, ${metrics.length} metrics`);
