// The code parser (tree-sitter): one grammar per language, loaded on first use. Used by the editor's naming tips and
// rename (editor-kit.js, through window.PGParser) and by Visualize (visualize.js imports it). It is its own file so
// the editor keeps these when Visualize is not there (the free website).
const TS = 'https://cdn.jsdelivr.net/npm/web-tree-sitter@0.25.10/';
const GRAMMARS = 'https://cdn.jsdelivr.net/npm/';
const GRAMMAR = { c: 'tree-sitter-c@0.24.1/tree-sitter-c.wasm', cpp: 'tree-sitter-cpp@0.23.4/tree-sitter-cpp.wasm', java: 'tree-sitter-java@0.23.5/tree-sitter-java.wasm', python: 'tree-sitter-python@0.25.0/tree-sitter-python.wasm' };

/* ---------------- parser (tree-sitter, loaded on first use; one grammar per language) ---------------- */
let tsMod = null;
const langs = {};
export async function parserFor(lang) {
  if (!tsMod) {
    tsMod = (async () => {
      const m = await import(TS + 'tree-sitter.js');
      await m.Parser.init({ locateFile: f => TS + f });
      return m;
    })();
  }
  const m = await tsMod;
  if (!langs[lang]) langs[lang] = m.Language.load(GRAMMARS + GRAMMAR[lang]).then(L => { const p = new m.Parser(); p.setLanguage(L); return p; });
  return langs[lang];
}
if (typeof window !== 'undefined') window.PGParser = parserFor;
