// Build desktop/web from the website in the repository root, with every CDN file replaced by a local copy
// from node_modules, so that the app works with no internet connection.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');            // the website
const desk = join(here, '..');
const nm = join(desk, 'node_modules');
const web = join(desk, 'web');
const vendor = join(web, 'vendor');

rmSync(web, { recursive: true, force: true });
mkdirSync(vendor, { recursive: true });

// Clang (YoWASP) and the WASI shim
cpSync(join(nm, '@yowasp/clang/gen'), join(vendor, 'yowasp'), { recursive: true });
cpSync(join(nm, '@bjorn3/browser_wasi_shim/dist'), join(vendor, 'wasi-shim'), { recursive: true, filter: f => !/\.(ts|tsbuildinfo|map)$/.test(f) });

// Python (Pyodide core: interpreter + standard library) and Java (javac + TeaVM)
mkdirSync(join(vendor, 'pyodide'), { recursive: true });
for (const f of ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'])
  cpSync(join(nm, 'pyodide', f), join(vendor, 'pyodide', f));
cpSync(join(nm, '@live-codes/java-wasm/dist'), join(vendor, 'java-wasm'), { recursive: true, filter: f => !/\.d\.ts$/.test(f) });

// notebook libraries: Pyodide wheels (checked against the lock file's sha256), cached between builds,
// plus pure-Python wheels from PyPI that Pyodide does not carry
const NB_PACKAGES = ['numpy', 'pandas', 'scipy', 'scikit-learn', 'matplotlib', 'statsmodels', 'sympy', 'networkx', 'micropip'];
const PYPI = [['seaborn', '0.13.2'], ['openpyxl', '3.1.5'], ['et-xmlfile', '2.0.0']];
const lockPkgs = JSON.parse(readFileSync(join(nm, 'pyodide', 'pyodide-lock.json'), 'utf8')).packages;
const pyVersion = JSON.parse(readFileSync(join(nm, 'pyodide', 'package.json'), 'utf8')).version;
const want = new Set();
(function walk(list) { for (const n of list) if (!want.has(n)) { want.add(n); walk(lockPkgs[n].depends || []); } })(NB_PACKAGES);
const cache = join(desk, '.cache', 'wheels');
mkdirSync(cache, { recursive: true });
async function fetchChecked(url, file, sha) {
  const dest = join(cache, file);
  if (!existsSync(dest) || createHash('sha256').update(readFileSync(dest)).digest('hex') !== sha) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`download failed (${r.status}): ${url}`);
    const buf = Buffer.from(await r.arrayBuffer());
    if (createHash('sha256').update(buf).digest('hex') !== sha) throw new Error('checksum mismatch: ' + file);
    writeFileSync(dest, buf);
  }
  return dest;
}
let wheelBytes = 0;
for (const n of want) {
  const p = lockPkgs[n];
  const src = await fetchChecked(`https://cdn.jsdelivr.net/pyodide/v${pyVersion}/full/${p.file_name}`, p.file_name, p.sha256);
  cpSync(src, join(vendor, 'pyodide', p.file_name)); wheelBytes += statSync(src).size;
}
mkdirSync(join(vendor, 'wheels'), { recursive: true });
const extraWheels = {};
for (const [name, ver] of PYPI) {
  const meta = await (await fetch(`https://pypi.org/pypi/${name}/${ver}/json`)).json();
  const w = meta.urls.find(x => x.packagetype === 'bdist_wheel' && /py3-none-any\.whl$/.test(x.filename));
  const src = await fetchChecked(w.url, w.filename, w.digests.sha256);
  cpSync(src, join(vendor, 'wheels', w.filename)); wheelBytes += statSync(src).size;
  extraWheels[name] = w.filename;
}
console.log(`notebook libraries: ${want.size} Pyodide packages + ${PYPI.length} from PyPI, ${(wheelBytes / 1e6).toFixed(1)} MB`);
const wheelUrl = f => `new URL('./vendor/wheels/${f}', self.location.href).href`;
const EXTRA_JS = `const EXTRA = { seaborn: [${wheelUrl(extraWheels.seaborn)}], openpyxl: [${wheelUrl(extraWheels.openpyxl)}, ${wheelUrl(extraWheels['et-xmlfile'])}] };`;
const OFFLINE_JS = `const OFFLINE = ${JSON.stringify([...want].sort())};`;

// the code parser for flowcharts (visualize.js): web-tree-sitter from npm, and the four grammars, downloaded from
// jsDelivr (their npm packages also build native Node add-ons, which the app does not need) and checked by sha256
const GRAMMARS = {
  'tree-sitter-c@0.24.1/tree-sitter-c.wasm': 'c852c2a85ebf2beb636aa3b0ef7f7e70458684d74f6741b20dcb296885bed9f9',
  'tree-sitter-cpp@0.23.4/tree-sitter-cpp.wasm': '174eb0deb75b2ec7881bcacda9f995648d8e683956e5c2267e69ab6dc503fcbf',
  'tree-sitter-java@0.23.5/tree-sitter-java.wasm': '4fdeac4ca6ca089f06c6f7e562abcac1733cd465728cc7031ebb73c2019122c4',
  'tree-sitter-python@0.25.0/tree-sitter-python.wasm': '16108b50df4ee9a30168794252ab55e7c93bfc5765d7fa0aa3e335752c515f47'
};
mkdirSync(join(vendor, 'tree-sitter', 'grammars'), { recursive: true });
for (const f of ['tree-sitter.js', 'tree-sitter.wasm']) cpSync(join(nm, 'web-tree-sitter', f), join(vendor, 'tree-sitter', f));
for (const [path, sha] of Object.entries(GRAMMARS)) {
  const src = await fetchChecked('https://cdn.jsdelivr.net/npm/' + path, path.replace('/', '_'), sha);
  mkdirSync(join(vendor, 'tree-sitter', 'grammars', dirname(path)), { recursive: true });
  cpSync(src, join(vendor, 'tree-sitter', 'grammars', path));
}
const tsLocal = "new URL('./vendor/tree-sitter/', import.meta.url).href";
writeFileSync(join(web, 'visualize.js'), readFileSync(join(root, 'visualize.js'), 'utf8')
  .replace(/^const TS = .*$/m, `const TS = ${tsLocal};`)
  .replace(/^const GRAMMARS = .*$/m, "const GRAMMARS = new URL('./vendor/tree-sitter/grammars/', import.meta.url).href;"));
for (const f of ['flowchart.js', 'instrument.js', 'visualize.css']) cpSync(join(root, f), join(web, f));
writeFileSync(join(web, 'python-tracer.js'), readFileSync(join(root, 'python-tracer.js'), 'utf8').replace(/^const PYODIDE = .*$/m, "const PYODIDE = new URL('./vendor/pyodide/', self.location.href).href;"));

// Verilog page: Icarus Verilog (GPL-2.0-or-later; its licence and source note go with it), Yosys, and the
// single-file libraries netlistsvg (+ its symbol set), ELK and JSZip, downloaded and checked by sha256
mkdirSync(join(vendor, 'iverilog'), { recursive: true });
cpSync(join(nm, '@veriflow/iverilog-wasm/dist/runtime'), join(vendor, 'iverilog'), { recursive: true });
for (const f of ['LICENSE', 'dist/SOURCE.md']) cpSync(join(nm, '@veriflow/iverilog-wasm', f), join(vendor, 'iverilog', f.split('/').pop()));
cpSync(join(nm, '@yowasp/yosys/gen'), join(vendor, 'yosys'), { recursive: true });
const SINGLE = {
  'netlistsvg@1.0.2/built/netlistsvg.bundle.js': ['netlistsvg.bundle.js', 'a6fa542e226f61ba27eddf2c889ce28f3f55fa26ca82fd58106b508001777625'],
  'netlistsvg@1.0.2/lib/default.svg': ['netlistsvg-default.svg', '922cacf59d4e54616a059b13a1c77f29e418268390741373a471216917de19d3'],
  'elkjs@0.9.3/lib/elk.bundled.js': ['elk.bundled.js', 'b0745abd7f23cd91690a1587e377edbe19fd7233c783300290936720546216d4'],
  'jszip@3.10.1/dist/jszip.min.js': ['jszip.min.js', 'acc7e41455a80765b5fd9c7ee1b8078a6d160bbbca455aeae854de65c947d59e']
};
for (const [path, [name, sha]] of Object.entries(SINGLE)) cpSync(await fetchChecked('https://cdn.jsdelivr.net/npm/' + path, name, sha), join(vendor, name));
writeFileSync(join(web, 'verilog-worker.js'), readFileSync(join(root, 'verilog-worker.js'), 'utf8').replace(/^const IVERILOG = .*$/m, "const IVERILOG = new URL('./vendor/iverilog/', self.location.href).href;"));
writeFileSync(join(web, 'circuit-worker.js'), readFileSync(join(root, 'circuit-worker.js'), 'utf8').replace(/^const YOSYS = .*$/m, "const YOSYS = new URL('./vendor/yosys/bundle.js', self.location.href).href;"));
writeFileSync(join(web, 'verilog-circuit.js'), readFileSync(join(root, 'verilog-circuit.js'), 'utf8')
  .replace(/^(\s*)const ELKJS = .*$/m, "$1const ELKJS = 'vendor/elk.bundled.js';")
  .replace(/^(\s*)const NETLISTSVG = .*$/m, "$1const NETLISTSVG = 'vendor/netlistsvg.bundle.js';")
  .replace(/^(\s*)const SKIN = .*$/m, "$1const SKIN = 'vendor/netlistsvg-default.svg';"));
writeFileSync(join(web, 'verilog.js'), readFileSync(join(root, 'verilog.js'), 'utf8').replace(/^(\s*)const ZIP = .*$/m, "$1const ZIP = 'vendor/jszip.min.js';"));
for (const f of ['logic.js', 'wave.js', 'verilog-examples.js']) cpSync(join(root, f), join(web, f));

// CodeMirror 5: only the parts the pages use
for (const d of ['lib', 'mode/clike', 'mode/python', 'mode/markdown', 'mode/verilog', 'addon/edit', 'addon/hint', 'addon/runmode', 'addon/comment', 'addon/search', 'addon/dialog', 'addon/fold', 'addon/selection'])
  cpSync(join(nm, 'codemirror', d), join(vendor, 'codemirror', d), { recursive: true });

// fonts (Latin subsets), replacing the Google Fonts stylesheet
const fonts = [
  ['Atkinson Hyperlegible', '@fontsource/atkinson-hyperlegible', 'atkinson-hyperlegible', [400, 700]],
  ['Bricolage Grotesque', '@fontsource/bricolage-grotesque', 'bricolage-grotesque', [600, 800]],
  ['JetBrains Mono', '@fontsource/jetbrains-mono', 'jetbrains-mono', [400, 600, 700]]
];
mkdirSync(join(vendor, 'fonts'), { recursive: true });
let css = '';
for (const [family, pkg, stem, weights] of fonts) for (const w of weights) {
  const f = `${stem}-latin-${w}-normal.woff2`;
  cpSync(join(nm, pkg, 'files', f), join(vendor, 'fonts', f));
  css += `@font-face{font-family:"${family}";font-style:normal;font-weight:${w};font-display:swap;src:url(fonts/${f}) format("woff2")}\n`;
}
writeFileSync(join(vendor, 'fonts.css'), css);

// editor settings and formatters (editor-kit.js): AStyle (wastyle, MIT), Ruff's formatter (MIT), and the code fonts
// one can pick, each as its own stylesheet loaded when chosen
mkdirSync(join(vendor, 'wastyle'), { recursive: true });
cpSync(join(nm, 'wastyle/dist/astyle.wasm'), join(vendor, 'wastyle/astyle.wasm'));
cpSync(join(nm, 'wastyle/LICENSE'), join(vendor, 'wastyle/LICENSE'));
mkdirSync(join(vendor, 'ruff'), { recursive: true });
for (const f of ['ruff_fmt_web.js', 'ruff_fmt_bg.js', 'ruff_fmt_bg.wasm', 'LICENSE']) cpSync(join(nm, '@wasm-fmt/ruff_fmt', f), join(vendor, 'ruff', f));
const CODE_FONTS = [['Fira Code', 'fira-code'], ['Source Code Pro', 'source-code-pro'], ['IBM Plex Mono', 'ibm-plex-mono'], ['Roboto Mono', 'roboto-mono'], ['Inconsolata', 'inconsolata'], ['Ubuntu Mono', 'ubuntu-mono']];
for (const [family, stem] of CODE_FONTS) {
  let fcss = '';
  for (const w of [400, 700]) {
    const f = `${stem}-latin-${w}-normal.woff2`;
    cpSync(join(nm, '@fontsource', stem, 'files', f), join(vendor, 'fonts', f));
    fcss += `@font-face{font-family:"${family}";font-style:normal;font-weight:${w};font-display:swap;src:url(${f}) format("woff2")}
`;
  }
  writeFileSync(join(vendor, 'fonts', stem + '.css'), fcss);
}
const kit = readFileSync(join(root, 'editor-kit.js'), 'utf8')
  .replace(/^(\s*)const ASTYLE = .*$/m, "$1const ASTYLE = new URL('vendor/wastyle/astyle.wasm', location.href).href;")
  .replace(/^(\s*)const RUFF = .*$/m, "$1const RUFF = new URL('vendor/ruff/ruff_fmt_web.js', location.href).href;")
  .replace(/^(\s*)const FONT_CSS = .*$/m, "$1const FONT_CSS = 'vendor/fonts/';");
if (/^\s*const (ASTYLE|RUFF|FONT_CSS) = .*https?:/m.test(kit)) throw new Error('editor-kit.js still points to the internet');
writeFileSync(join(web, 'editor-kit.js'), kit);
cpSync(join(root, 'circuit-designer.js'), join(web, 'circuit-designer.js'));
for (const f of ['git-panel.js', 'git-panel.css']) cpSync(join(root, f), join(web, f));   // Git panel (desktop only)

// the pages and their scripts, with CDN addresses rewritten
const localPage = f => readFileSync(join(root, f), 'utf8')
  .replace(/<link rel="preconnect"[^>]*>\n?/g, '')
  .replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^"]*">/, '<link rel="stylesheet" href="vendor/fonts.css">')
  .replace(/https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/codemirror\/5\.65\.16\/([\w/-]+?)(?:\.min)?\.(js|css)/g,
    (_, p, ext) => `vendor/codemirror/${p === 'codemirror' ? 'lib/codemirror' : p}.${ext}`)
  .replace(/'https:\/\/cdn\.jsdelivr\.net\/npm\/@live-codes\/java-wasm@[^/]+\/dist\/'/, "'./vendor/java-wasm/'");
writeFileSync(join(web, 'index.html'), localPage('index.html'));
writeFileSync(join(web, 'notebook.html'), localPage('notebook.html'));
writeFileSync(join(web, 'stl.html'), localPage('stl.html'));
writeFileSync(join(web, 'algorithms.html'), localPage('algorithms.html'));
for (const f of ['algorithms.js', 'examples-algo.js']) cpSync(join(root, f), join(web, f));
// the shared tab bar and the Practice page (its problem list is a saved copy; links open in the browser)
writeFileSync(join(web, 'practice.html'), localPage('practice.html'));
writeFileSync(join(web, 'verilog.html'), localPage('verilog.html'));
cpSync(join(desk, 'splash.html'), join(web, 'splash.html'));
cpSync(join(root, 'favicon.svg'), join(web, 'favicon.svg'));   // the start-up card (desktop only)
for (const f of ['shell.js', 'shell.css', 'split.js', 'practice.js', 'practice-hints.js', 'practice-data.js']) cpSync(join(root, f), join(web, f));
// the animated simulations (sims/, copied from the algorithm-simulations project by tools/sync-sims.mjs), with local fonts
cpSync(join(root, 'sims'), join(web, 'sims'), { recursive: true });
for (const d of readdirSync(join(web, 'sims'))) {
  const f = d === 'index.html' ? join(web, 'sims', d) : join(web, 'sims', d, 'index.html');
  if (!existsSync(f)) continue;
  const fonts = d === 'index.html' ? '../vendor/fonts.css' : '../../vendor/fonts.css';
  writeFileSync(f, readFileSync(f, 'utf8').replace(/<link rel="preconnect"[^>]*>\n?/g, '')
    .replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^"]*">/, `<link rel="stylesheet" href="${fonts}">`));
}
for (const f of ['examples-c.js', 'examples-cpp.js', 'examples-java.js', 'examples-python.js', 'examples-oop.js', 'stl-data.js', 'stl.js']) cpSync(join(root, f), join(web, f));
const pyLocal = "new URL('./vendor/pyodide/', self.location.href).href";
let nbRunner = readFileSync(join(root, 'notebook-runner.js'), 'utf8')
  .replace(/^const PYODIDE = .*$/m, `const PYODIDE = ${pyLocal};`)
  .replace(/^const PACKAGES = .*$/m, `const PACKAGES = ${pyLocal};`)
  .replace(/^const EXTRA = .*$/m, EXTRA_JS)
  .replace(/^const OFFLINE = .*$/m, OFFLINE_JS);
if (/https:\/\//.test(nbRunner.split('\n').filter(l => /^const (PYODIDE|PACKAGES|EXTRA|OFFLINE) /.test(l)).join('\n'))) throw new Error('notebook-runner.js still points to the internet');
writeFileSync(join(web, 'notebook-runner.js'), nbRunner);
cpSync(join(root, 'notebook.js'), join(web, 'notebook.js'));
cpSync(join(root, 'notebook-examples.js'), join(web, 'notebook-examples.js'));
writeFileSync(join(web, 'compiler.js'), readFileSync(join(root, 'compiler.js'), 'utf8').replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/@yowasp\/clang@[^/]+\/gen\/bundle\.js/, './vendor/yowasp/bundle.js'));
writeFileSync(join(web, 'runner.js'), readFileSync(join(root, 'runner.js'), 'utf8').replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/@bjorn3\/browser_wasi_shim@[^/]+\/dist\/index\.js/, './vendor/wasi-shim/index.js'));
writeFileSync(join(web, 'python-runner.js'), readFileSync(join(root, 'python-runner.js'), 'utf8').replace(/'https:\/\/cdn\.jsdelivr\.net\/npm\/pyodide@[^/]+\/'/, "new URL('./vendor/pyodide/', self.location.href).href"));
cpSync(join(root, 'guide.js'), join(web, 'guide.js'));
cpSync(join(root, 'guide-more.js'), join(web, 'guide-more.js'));

// every file the page loads must now be local: fail the build if a CDN address is left anywhere it would be fetched
const problems = [];
for (const f of ['index.html', 'notebook.html', 'stl.html', 'algorithms.html', 'practice.html', 'compiler.js', 'runner.js', 'python-runner.js', 'notebook-runner.js', 'visualize.js', 'python-tracer.js', 'verilog.html', 'verilog.js', 'verilog-worker.js', 'circuit-worker.js', 'verilog-circuit.js', 'editor-kit.js', 'circuit-designer.js']) {
  const text = readFileSync(join(web, f), 'utf8');
  for (const m of text.matchAll(/(?:src|href)="(https?:[^"]+)"|import\s*\(?\s*['"](https?:[^'"]+)|=\s*'(https?:\/\/cdn[^']+)'/g)) {
    const url = m[1] || m[2] || m[3];
    if (/^<a /.test(text.slice(text.lastIndexOf('<', m.index), m.index + 3))) continue;   // ordinary links are fine
    problems.push(`${f}: ${url}`);
  }
  for (const m of text.matchAll(/(?:src|href)="(vendor\/[^"]+)"/g)) if (!existsSync(join(web, m[1]))) problems.push(`${f}: missing ${m[1]}`);
}
for (const d of readdirSync(join(web, 'sims'))) {
  const f = d === 'index.html' ? join(web, 'sims', d) : join(web, 'sims', d, 'index.html');
  if (existsSync(f) && /googleapis|gstatic/.test(readFileSync(f, 'utf8'))) problems.push('sims/' + d + ': still loads fonts from the internet');
}
if (problems.length) { console.error('Still loads from the internet or missing:\n' + problems.join('\n')); process.exit(1); }
console.log('web/ is ready (offline).');
